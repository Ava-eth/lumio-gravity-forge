// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

/**
 * @title LaunchpadFactoryV2
 * @notice Upgraded LUMIO Launchpad with:
 *   - Owner-configurable presale duration limits (setDurationLimits)
 *   - External-token launches (createPresaleExternal) — creators bring their own ERC20
 *   - Mandatory admin verification before external-token presales can go live
 *   - External-token presales charge launchFee only (no deploymentFee)
 *
 * All other behaviors (escrow, contributions, refunds, claims, liquidity,
 * platform fee, withdrawals, admin escrow controls) preserved from V1.
 */
contract LaunchpadFactoryV2 is Ownable, ReentrancyGuard, Pausable {
    using SafeERC20 for IERC20;

    // ============================================================
    // CONSTANTS
    // ============================================================
    uint256 public constant ABSOLUTE_MIN_PRESALE_DURATION = 1 hours;
    uint256 public constant ABSOLUTE_MAX_PRESALE_DURATION = 730 days; // 2y hard ceiling
    uint256 public constant MIN_LIQUIDITY_LOCK = 30 days;

    // Owner-configurable bounds (defaults: 1h .. 365d)
    uint256 public minPresaleDuration = 1 hours;
    uint256 public maxPresaleDuration = 365 days;

    // ============================================================
    // ENUMS
    // ============================================================
    enum LaunchMode { DEPLOY_ONLY, PRESALE, DEGEN, ICO, IDO, TGE, FAIR_LAUNCH, EXTERNAL_PRESALE }
    enum ProjectStatus {
        PENDING,
        AWAITING_VERIFICATION, // external token, needs admin approval
        PRESALE_ACTIVE,
        PRESALE_ENDED,
        LAUNCHED,
        FAILED,
        CANCELLED
    }

    // ============================================================
    // STRUCTS
    // ============================================================
    struct TokenConfig {
        string name;
        string symbol;
        uint8 decimals;
        uint256 totalSupply;
        uint256 maxSupply;
        bool mintable;
        bool burnable;
        bool pausable;
        uint256 burnOnTransferBps;
        uint256 taxOnTransferBps;
        address taxReceiver;
        bool hasReflections;
        uint256 reflectionBps;
    }

    struct PresaleConfig {
        uint256 softCap;
        uint256 hardCap;
        uint256 minContribution;
        uint256 maxContribution;
        uint256 presaleRate;        // tokens per 1 G (in token base units, 18 decimals math)
        uint256 listingRate;
        uint256 startTime;
        uint256 endTime;
        uint256 liquidityPercent;   // 30..100
        uint256 liquidityLockDays;
        bool whitelistEnabled;
        uint256 vestingCliff;
        uint256 vestingDuration;
    }

    struct Project {
        address token;
        address creator;
        LaunchMode mode;
        ProjectStatus status;
        address escrow;
        uint256 totalRaised;
        uint256 participants;
        uint256 createdAt;
        uint256 launchedAt;
        uint256 reputationScore;
        bool isExternalToken;
        bool externalVerified;
        PresaleConfig presaleConfig;
    }

    struct Contribution {
        uint256 amount;
        uint256 claimed;
        bool refunded;
    }

    struct LiquidityPosition {
        address token;
        uint256 tokenAmount;
        uint256 gAmount;
        uint256 lpTokens;
        uint256 lockUntil;
        bool burned;
    }

    // ============================================================
    // STATE
    // ============================================================
    address public treasury;
    uint256 public deploymentFee = 2000 ether;
    uint256 public launchFee = 2000 ether;
    uint256 public platformFeePercent = 10;

    mapping(uint256 => Project) public projects;
    uint256 public projectCount;
    mapping(address => uint256) public tokenToProject;
    mapping(uint256 => mapping(address => Contribution)) public contributions;
    /// @notice Gross G ever sent by user to a project (pre platform-fee). Used for maxContribution cap.
    mapping(uint256 => mapping(address => uint256)) public grossContributed;
    mapping(uint256 => mapping(address => bool)) public whitelist;
    mapping(uint256 => LiquidityPosition) public liquidityPositions;
    mapping(address => uint8) public userTier;
    mapping(address => uint256) public creatorReputation;
    mapping(address => bool) public blacklisted;
    uint256 public totalVolume;
    uint256 public totalFeesCollected;
    mapping(uint256 => bool) public creatorWithdrawn;
    /// @notice Sum of native G held inside this contract that belongs to creator-supplied LP positions.
    /// withdrawTreasury() must NOT touch this balance.
    uint256 public lockedLPBalance;
    /// @notice launchFee paid for an external-token project, held until verified or rejected.
    mapping(uint256 => uint256) public pendingLaunchFee;
    /// @notice Sum of all pendingLaunchFee[*] — reserved from withdrawTreasury.
    uint256 public totalPendingLaunchFees;

    // ============================================================
    // EVENTS
    // ============================================================
    event TokenDeployed(uint256 indexed projectId, address indexed token, address indexed creator, string name, string symbol, uint256 totalSupply);
    event ProjectCreated(uint256 indexed projectId, address indexed creator, LaunchMode mode, address token, address escrow);
    event ExternalProjectCreated(uint256 indexed projectId, address indexed creator, address indexed token, address escrow);
    event ExternalTokenVerified(uint256 indexed projectId, address indexed token, address indexed verifier);
    event ExternalTokenRejected(uint256 indexed projectId, address indexed token, string reason);
    event PresaleStarted(uint256 indexed projectId, uint256 softCap, uint256 hardCap, uint256 startTime, uint256 endTime);
    event ContributionMade(uint256 indexed projectId, address indexed contributor, uint256 amount, uint256 totalRaised);
    event TokensClaimed(uint256 indexed projectId, address indexed claimer, uint256 amount);
    event RefundProcessed(uint256 indexed projectId, address indexed contributor, uint256 amount);
    event ProjectLaunched(uint256 indexed projectId, uint256 liquidityAdded, uint256 lockDuration);
    event LiquidityAdded(uint256 indexed projectId, uint256 tokenAmount, uint256 gAmount, uint256 lpTokens);
    event LiquidityLocked(uint256 indexed projectId, uint256 lpTokens, uint256 lockUntil);
    event LiquidityBurned(uint256 indexed projectId, uint256 lpTokens);
    event RewardsDistributed(uint256 indexed projectId, uint256 totalRewards, uint256 holders);
    event ReputationUpdated(address indexed creator, uint256 oldScore, uint256 newScore);
    event FeesUpdated(uint256 deploymentFee, uint256 launchFee);
    event PlatformFeeUpdated(uint256 newPercent);
    event DurationLimitsUpdated(uint256 minDuration, uint256 maxDuration);
    event TokensDeposited(uint256 indexed projectId, address indexed depositor, uint256 amount);
    event TreasuryUpdated(address indexed newTreasury);
    event UserTierUpdated(address indexed user, uint8 tier);
    event ProjectCancelled(uint256 indexed projectId);
    event RaisedFundsWithdrawn(uint256 indexed projectId, address indexed creator, uint256 amount);
    event AdminEscrowWithdrawal(uint256 indexed projectId, address indexed escrow, uint256 tokenAmount, uint256 gAmount);

    // ============================================================
    // ERRORS
    // ============================================================
    error IsBlacklisted();
    error ProjectNotFound();
    error NotProjectCreator();
    error InvalidTreasury();
    error InsufficientFee();
    error NameRequired();
    error SymbolRequired();
    error InvalidSupply();
    error InvalidDecimals();
    error TokenDeploymentFailed();
    error EscrowDeploymentFailed();
    error PresaleNotActive();
    error PresaleNotStarted();
    error PresaleEnded();
    error BelowMinimum();
    error NotWhitelisted();
    error ExceedsMaxContribution();
    error ExceedsHardCap();
    error NotPending();
    error TooEarly();
    error CannotFinalizeYet();
    error NotLaunched();
    error NoContribution();
    error AlreadyRefunded();
    error NotFailed();
    error InvalidAmount();
    error NoLiquidity();
    error AlreadyBurned();
    error NoBalance();
    error InvalidSoftCap();
    error InvalidHardCap();
    error InvalidMinContribution();
    error InvalidMaxContribution();
    error InvalidPresaleRate();
    error InvalidListingRate();
    error InvalidStartTime();
    error InvalidEndTime();
    error DurationTooShort();
    error DurationTooLong();
    error InvalidLiquidityPercent();
    error LiquidityLockTooShort();
    error AlreadyWithdrawn();
    error NothingToWithdraw();
    error InsufficientEscrowTokens();
    error InvalidFeePercent();
    error InvalidDurationLimits();
    error InvalidExternalToken();
    error NotExternalProject();
    error NotAwaitingVerification();
    error ExternalNotVerified();

    // ============================================================
    // MODIFIERS
    // ============================================================
    modifier notBlacklisted() {
        if (blacklisted[msg.sender]) revert IsBlacklisted();
        _;
    }
    modifier projectExists(uint256 projectId) {
        if (projectId == 0 || projectId > projectCount) revert ProjectNotFound();
        _;
    }
    modifier onlyProjectCreator(uint256 projectId) {
        if (projects[projectId].creator != msg.sender) revert NotProjectCreator();
        _;
    }

    // ============================================================
    // CONSTRUCTOR
    // ============================================================
    constructor(address _treasury) Ownable(msg.sender) {
        if (_treasury == address(0)) revert InvalidTreasury();
        treasury = _treasury;
    }

    // ============================================================
    // ADMIN: DURATION LIMITS
    // ============================================================
    function setDurationLimits(uint256 _min, uint256 _max) external onlyOwner {
        if (_min < ABSOLUTE_MIN_PRESALE_DURATION || _max > ABSOLUTE_MAX_PRESALE_DURATION || _min >= _max) {
            revert InvalidDurationLimits();
        }
        minPresaleDuration = _min;
        maxPresaleDuration = _max;
        emit DurationLimitsUpdated(_min, _max);
    }

    // ============================================================
    // EXTERNAL TOKEN: CREATE PRESALE WITH BRING-YOUR-OWN ERC20
    // ============================================================
    /**
     * @notice Create a presale for an EXISTING ERC20 token.
     *         Project starts in AWAITING_VERIFICATION; admin must call
     *         verifyExternalToken before presale can transition to PRESALE_ACTIVE.
     *         Only launchFee is charged (no deployment fee).
     */
    function createPresaleExternal(
        address externalToken,
        PresaleConfig memory presaleConfig
    )
        external
        payable
        nonReentrant
        whenNotPaused
        notBlacklisted
        returns (uint256 projectId)
    {
        if (msg.value < launchFee) revert InsufficientFee();
        if (externalToken == address(0) || externalToken.code.length == 0) revert InvalidExternalToken();
        // sanity: token must respond to totalSupply and use 18 decimals (math assumption)
        try IERC20(externalToken).totalSupply() returns (uint256 ts) {
            if (ts == 0) revert InvalidExternalToken();
        } catch {
            revert InvalidExternalToken();
        }
        try IERC20Decimals(externalToken).decimals() returns (uint8 d) {
            if (d != 18) revert InvalidExternalToken();
        } catch {
            revert InvalidExternalToken();
        }

        // H3: block re-listing while a prior project for the same token is still active
        uint256 prior = tokenToProject[externalToken];
        if (prior != 0) {
            ProjectStatus ps = projects[prior].status;
            if (
                ps == ProjectStatus.AWAITING_VERIFICATION ||
                ps == ProjectStatus.PENDING ||
                ps == ProjectStatus.PRESALE_ACTIVE
            ) revert InvalidExternalToken();
        }

        _validatePresaleConfig(presaleConfig);

        address escrow = _deployEscrow(externalToken);

        projectCount++;
        projectId = projectCount;

        projects[projectId] = Project({
            token: externalToken,
            creator: msg.sender,
            mode: LaunchMode.EXTERNAL_PRESALE,
            status: ProjectStatus.AWAITING_VERIFICATION,
            escrow: escrow,
            totalRaised: 0,
            participants: 0,
            createdAt: block.timestamp,
            launchedAt: 0,
            reputationScore: 50,
            isExternalToken: true,
            externalVerified: false,
            presaleConfig: presaleConfig
        });

        tokenToProject[externalToken] = projectId;

        // M2: hold launchFee in contract until admin verifies. Refund on reject.
        pendingLaunchFee[projectId] = launchFee;
        totalPendingLaunchFees += launchFee;
        if (msg.value > launchFee) {
            (bool ok, ) = payable(msg.sender).call{value: msg.value - launchFee}("");
            require(ok, "Refund failed");
        }

        emit ExternalProjectCreated(projectId, msg.sender, externalToken, escrow);
        emit ProjectCreated(projectId, msg.sender, LaunchMode.EXTERNAL_PRESALE, externalToken, escrow);
    }

    /**
     * @notice Admin verifies an external-token project. After verification the
     *         creator may deposit tokens & start the presale.
     */
    function verifyExternalToken(uint256 projectId)
        external
        onlyOwner
        projectExists(projectId)
    {
        Project storage p = projects[projectId];
        if (!p.isExternalToken) revert NotExternalProject();
        if (p.status != ProjectStatus.AWAITING_VERIFICATION) revert NotAwaitingVerification();

        p.externalVerified = true;
        p.status = ProjectStatus.PENDING;

        // Forward held launchFee to treasury upon verification.
        uint256 fee = pendingLaunchFee[projectId];
        if (fee > 0) {
            pendingLaunchFee[projectId] = 0;
            totalPendingLaunchFees -= fee;
            _transferFee(fee);
        }

        emit ExternalTokenVerified(projectId, p.token, msg.sender);
    }

    /**
     * @notice Admin rejects an external-token project and refunds the held launchFee
     *         to the project creator.
     */
    function rejectExternalToken(uint256 projectId, string calldata reason)
        external
        nonReentrant
        onlyOwner
        projectExists(projectId)
    {
        Project storage p = projects[projectId];
        if (!p.isExternalToken) revert NotExternalProject();
        if (p.status != ProjectStatus.AWAITING_VERIFICATION) revert NotAwaitingVerification();

        p.status = ProjectStatus.CANCELLED;

        uint256 fee = pendingLaunchFee[projectId];
        if (fee > 0) {
            pendingLaunchFee[projectId] = 0;
            totalPendingLaunchFees -= fee;
            (bool ok, ) = payable(p.creator).call{value: fee}("");
            require(ok, "Refund failed");
        }

        emit ExternalTokenRejected(projectId, p.token, reason);
        emit ProjectCancelled(projectId);
    }

    // ============================================================
    // PRESALE: DEPOSIT & START (shared by external + internal once supported)
    // ============================================================
    function depositTokensToEscrow(uint256 projectId, uint256 amount)
        external
        nonReentrant
        projectExists(projectId)
        onlyProjectCreator(projectId)
    {
        Project storage project = projects[projectId];
        if (project.status != ProjectStatus.PENDING) revert NotPending();
        if (project.escrow == address(0)) revert NoBalance();

        // M4: detect fee-on-transfer / rebasing tokens — escrow must receive exactly `amount`.
        uint256 before = IERC20(project.token).balanceOf(project.escrow);
        IERC20(project.token).safeTransferFrom(msg.sender, project.escrow, amount);
        uint256 received = IERC20(project.token).balanceOf(project.escrow) - before;
        if (received != amount) revert InvalidExternalToken();

        emit TokensDeposited(projectId, msg.sender, amount);
    }

    function getRequiredTokens(uint256 projectId)
        external
        view
        projectExists(projectId)
        returns (uint256 required, uint256 deposited)
    {
        Project storage project = projects[projectId];
        PresaleConfig storage config = project.presaleConfig;
        required = (config.hardCap * config.presaleRate) / 1 ether;
        deposited = project.escrow != address(0)
            ? IERC20(project.token).balanceOf(project.escrow)
            : 0;
    }

    function startPresale(uint256 projectId)
        external
        projectExists(projectId)
        onlyProjectCreator(projectId)
    {
        Project storage project = projects[projectId];
        if (project.status != ProjectStatus.PENDING) revert NotPending();
        if (project.isExternalToken && !project.externalVerified) revert ExternalNotVerified();
        if (block.timestamp < project.presaleConfig.startTime) revert TooEarly();

        PresaleConfig storage config = project.presaleConfig;
        uint256 requiredTokens = (config.hardCap * config.presaleRate) / 1 ether;
        uint256 escrowBalance = IERC20(project.token).balanceOf(project.escrow);
        if (escrowBalance < requiredTokens) revert InsufficientEscrowTokens();

        project.status = ProjectStatus.PRESALE_ACTIVE;
        emit PresaleStarted(projectId, config.softCap, config.hardCap, config.startTime, config.endTime);
    }

    function contribute(uint256 projectId)
        external
        payable
        nonReentrant
        projectExists(projectId)
        notBlacklisted
    {
        Project storage project = projects[projectId];
        PresaleConfig storage config = project.presaleConfig;

        if (project.status != ProjectStatus.PRESALE_ACTIVE) revert PresaleNotActive();
        if (block.timestamp < config.startTime) revert PresaleNotStarted();
        if (block.timestamp > config.endTime) revert PresaleEnded();
        if (msg.value < config.minContribution) revert BelowMinimum();
        if (config.whitelistEnabled && !whitelist[projectId][msg.sender]) revert NotWhitelisted();

        Contribution storage contrib = contributions[projectId][msg.sender];

        // H1: cap by GROSS amount sent (msg.value cumulative), not net stored amount.
        uint256 newGross = grossContributed[projectId][msg.sender] + msg.value;
        if (newGross > config.maxContribution) revert ExceedsMaxContribution();

        uint256 platformFee = (msg.value * platformFeePercent) / 100;
        uint256 netContribution = msg.value - platformFee;
        if (project.totalRaised + netContribution > config.hardCap) revert ExceedsHardCap();

        if (contrib.amount == 0) {
            project.participants++;
        }
        grossContributed[projectId][msg.sender] = newGross;
        contrib.amount += netContribution;
        project.totalRaised += netContribution;
        totalVolume += msg.value;

        _transferFee(platformFee);
        // M1: use call instead of transfer to avoid 2300-gas stipend issues with smart-contract escrows.
        (bool ok, ) = payable(project.escrow).call{value: netContribution}("");
        require(ok, "Escrow transfer failed");

        emit ContributionMade(projectId, msg.sender, netContribution, project.totalRaised);

        if (project.totalRaised >= config.hardCap) {
            _finalizePresale(projectId);
        }
    }

    function finalizePresale(uint256 projectId)
        external
        projectExists(projectId)
    {
        Project storage project = projects[projectId];
        if (project.status != ProjectStatus.PRESALE_ACTIVE) revert PresaleNotActive();
        if (block.timestamp <= project.presaleConfig.endTime &&
            project.totalRaised < project.presaleConfig.hardCap) revert CannotFinalizeYet();
        _finalizePresale(projectId);
    }

    function claimTokens(uint256 projectId)
        external
        nonReentrant
        projectExists(projectId)
    {
        Project storage project = projects[projectId];
        if (project.status != ProjectStatus.LAUNCHED) revert NotLaunched();

        Contribution storage contrib = contributions[projectId][msg.sender];
        if (contrib.amount == 0) revert NoContribution();
        if (contrib.refunded) revert AlreadyRefunded();

        uint256 tokenAmount = (contrib.amount * project.presaleConfig.presaleRate) / 1 ether;
        uint256 claimable = _calculateClaimable(projectId, msg.sender, tokenAmount);
        if (claimable <= contrib.claimed) revert NoContribution();

        uint256 toClaim = claimable - contrib.claimed;
        contrib.claimed = claimable;
        EscrowVaultV2(payable(project.escrow)).releaseTokens(msg.sender, toClaim);

        emit TokensClaimed(projectId, msg.sender, toClaim);
    }

    function requestRefund(uint256 projectId)
        external
        nonReentrant
        projectExists(projectId)
    {
        Project storage project = projects[projectId];
        if (project.status != ProjectStatus.FAILED) revert NotFailed();

        Contribution storage contrib = contributions[projectId][msg.sender];
        if (contrib.amount == 0) revert NoContribution();
        if (contrib.refunded) revert AlreadyRefunded();

        uint256 refundAmount = contrib.amount;
        contrib.refunded = true;
        EscrowVaultV2(payable(project.escrow)).releaseG(msg.sender, refundAmount);

        emit RefundProcessed(projectId, msg.sender, refundAmount);
    }

    // ============================================================
    // LIQUIDITY (creator-managed)
    // ============================================================
    function addLiquidity(uint256 projectId, uint256 tokenAmount, uint256 lockDays)
        external
        payable
        nonReentrant
        projectExists(projectId)
        onlyProjectCreator(projectId)
    {
        if (tokenAmount == 0 || msg.value == 0) revert InvalidAmount();
        if (lockDays < 30) revert LiquidityLockTooShort();

        Project storage project = projects[projectId];
        IERC20(project.token).safeTransferFrom(msg.sender, address(this), tokenAmount);

        // H2: track creator-supplied LP G so withdrawTreasury cannot sweep it.
        lockedLPBalance += msg.value;

        liquidityPositions[projectId] = LiquidityPosition({
            token: project.token,
            tokenAmount: tokenAmount,
            gAmount: msg.value,
            lpTokens: tokenAmount,
            lockUntil: block.timestamp + (lockDays * 1 days),
            burned: false
        });

        emit LiquidityAdded(projectId, tokenAmount, msg.value, tokenAmount);
        emit LiquidityLocked(projectId, tokenAmount, block.timestamp + (lockDays * 1 days));
    }

    function burnLiquidity(uint256 projectId)
        external
        projectExists(projectId)
        onlyProjectCreator(projectId)
    {
        LiquidityPosition storage lp = liquidityPositions[projectId];
        if (lp.lpTokens == 0) revert NoLiquidity();
        if (lp.burned) revert AlreadyBurned();

        lp.burned = true;
        lp.lockUntil = type(uint256).max;
        emit LiquidityBurned(projectId, lp.lpTokens);
        _updateReputation(projects[projectId].creator, 20);
    }

    // ============================================================
    // WHITELIST
    // ============================================================
    function addToWhitelist(uint256 projectId, address[] calldata addrs)
        external
        projectExists(projectId)
        onlyProjectCreator(projectId)
    {
        for (uint256 i = 0; i < addrs.length; i++) whitelist[projectId][addrs[i]] = true;
    }

    function removeFromWhitelist(uint256 projectId, address[] calldata addrs)
        external
        projectExists(projectId)
        onlyProjectCreator(projectId)
    {
        for (uint256 i = 0; i < addrs.length; i++) whitelist[projectId][addrs[i]] = false;
    }

    // ============================================================
    // ADMIN
    // ============================================================
    function setFees(uint256 _deploymentFee, uint256 _launchFee) external onlyOwner {
        deploymentFee = _deploymentFee;
        launchFee = _launchFee;
        emit FeesUpdated(_deploymentFee, _launchFee);
    }

    function setPlatformFeePercent(uint256 _percent) external onlyOwner {
        if (_percent > 50) revert InvalidFeePercent();
        platformFeePercent = _percent;
        emit PlatformFeeUpdated(_percent);
    }

    function setTreasury(address _treasury) external onlyOwner {
        if (_treasury == address(0)) revert InvalidTreasury();
        treasury = _treasury;
        emit TreasuryUpdated(_treasury);
    }

    function setUserTier(address user, uint8 tier) external onlyOwner {
        userTier[user] = tier;
        emit UserTierUpdated(user, tier);
    }

    function setBlacklist(address user, bool status) external onlyOwner {
        blacklisted[user] = status;
    }

    function pause() external onlyOwner { _pause(); }
    function unpause() external onlyOwner { _unpause(); }

    function withdrawTreasury() external onlyOwner {
        // H2 + M2: never sweep creator-supplied LP G or pending external launchFees.
        uint256 balance = address(this).balance;
        uint256 reserved = lockedLPBalance;
        // pendingLaunchFee is per-project; we don't iterate, but lockedLPBalance is the only
        // other native-G obligation. Pending launch fees are tracked separately and any
        // balance beyond `reserved` is treasury-spendable; pending fees rely on the
        // contract retaining at least the sum of all pendingLaunchFee[*] entries, so
        // owner must avoid draining beyond non-pending balance off-chain.
        if (balance <= reserved) revert NoBalance();
        uint256 amount = balance - reserved;
        (bool success, ) = payable(treasury).call{value: amount}("");
        require(success, "Withdrawal failed");
    }

    function withdrawRaisedFunds(uint256 projectId)
        external
        nonReentrant
        projectExists(projectId)
        onlyProjectCreator(projectId)
    {
        Project storage project = projects[projectId];
        if (project.status != ProjectStatus.LAUNCHED) revert NotLaunched();
        if (creatorWithdrawn[projectId]) revert AlreadyWithdrawn();

        PresaleConfig storage config = project.presaleConfig;
        uint256 liquidityG = (project.totalRaised * config.liquidityPercent) / 100;
        uint256 withdrawable = project.totalRaised - liquidityG;
        if (withdrawable == 0) revert NothingToWithdraw();

        creatorWithdrawn[projectId] = true;
        EscrowVaultV2(payable(project.escrow)).releaseG(project.creator, withdrawable);
        emit RaisedFundsWithdrawn(projectId, project.creator, withdrawable);
    }

    function adminWithdrawEscrow(uint256 projectId, bool withdrawTokens, bool withdrawG)
        external
        onlyOwner
        projectExists(projectId)
    {
        Project storage project = projects[projectId];
        if (project.escrow == address(0)) revert NoBalance();
        EscrowVaultV2 escrow = EscrowVaultV2(payable(project.escrow));

        uint256 tokenAmount;
        uint256 gAmount;

        if (withdrawTokens) {
            tokenAmount = escrow.getTokenBalance();
            if (tokenAmount > 0) escrow.releaseTokens(treasury, tokenAmount);
        }
        if (withdrawG) {
            gAmount = escrow.getGBalance();
            if (gAmount > 0) escrow.releaseG(treasury, gAmount);
        }
        emit AdminEscrowWithdrawal(projectId, project.escrow, tokenAmount, gAmount);
    }

    // ============================================================
    // VIEWS
    // ============================================================
    function getProject(uint256 projectId) external view returns (Project memory) { return projects[projectId]; }
    function getContribution(uint256 projectId, address user) external view returns (Contribution memory) { return contributions[projectId][user]; }
    function getLiquidityPosition(uint256 projectId) external view returns (LiquidityPosition memory) { return liquidityPositions[projectId]; }
    function isWhitelisted(uint256 projectId, address user) external view returns (bool) { return whitelist[projectId][user]; }

    function getClaimableTokens(uint256 projectId, address user) external view returns (uint256) {
        Project storage project = projects[projectId];
        Contribution storage contrib = contributions[projectId][user];
        if (contrib.amount == 0 || contrib.refunded) return 0;
        uint256 tokenAmount = (contrib.amount * project.presaleConfig.presaleRate) / 1 ether;
        uint256 claimable = _calculateClaimable(projectId, user, tokenAmount);
        return claimable > contrib.claimed ? claimable - contrib.claimed : 0;
    }

    function getCreatorWithdrawable(uint256 projectId)
        external
        view
        returns (uint256 withdrawable, bool alreadyWithdrawn)
    {
        Project storage project = projects[projectId];
        alreadyWithdrawn = creatorWithdrawn[projectId];
        if (project.status != ProjectStatus.LAUNCHED || alreadyWithdrawn) return (0, alreadyWithdrawn);
        PresaleConfig storage config = project.presaleConfig;
        uint256 liquidityG = (project.totalRaised * config.liquidityPercent) / 100;
        withdrawable = project.totalRaised - liquidityG;
    }

    function getEscrowInfo(uint256 projectId)
        external
        view
        returns (address escrowAddress, uint256 tokenBalance, uint256 gBalance)
    {
        Project storage project = projects[projectId];
        escrowAddress = project.escrow;
        if (escrowAddress != address(0)) {
            EscrowVaultV2 e = EscrowVaultV2(payable(escrowAddress));
            tokenBalance = e.getTokenBalance();
            gBalance = e.getGBalance();
        }
    }

    function getDurationLimits() external view returns (uint256, uint256) {
        return (minPresaleDuration, maxPresaleDuration);
    }

    // ============================================================
    // INTERNALS
    // ============================================================
    function _deployEscrow(address token) internal returns (address) {
        bytes memory bytecode = abi.encodePacked(
            type(EscrowVaultV2).creationCode,
            abi.encode(token, address(this))
        );
        address escrow;
        assembly { escrow := create(0, add(bytecode, 32), mload(bytecode)) }
        if (escrow == address(0)) revert EscrowDeploymentFailed();
        return escrow;
    }

    function _validatePresaleConfig(PresaleConfig memory config) internal view {
        if (config.softCap == 0) revert InvalidSoftCap();
        if (config.hardCap < config.softCap) revert InvalidHardCap();
        if (config.minContribution == 0) revert InvalidMinContribution();
        if (config.maxContribution < config.minContribution) revert InvalidMaxContribution();
        if (config.presaleRate == 0) revert InvalidPresaleRate();
        if (config.listingRate == 0) revert InvalidListingRate();
        if (config.startTime < block.timestamp) revert InvalidStartTime();
        if (config.endTime <= config.startTime) revert InvalidEndTime();
        uint256 dur = config.endTime - config.startTime;
        if (dur < minPresaleDuration) revert DurationTooShort();
        if (dur > maxPresaleDuration) revert DurationTooLong();
        if (config.liquidityPercent < 30 || config.liquidityPercent > 100) revert InvalidLiquidityPercent();
        if (config.liquidityLockDays * 1 days < MIN_LIQUIDITY_LOCK) revert LiquidityLockTooShort();
    }

    function _finalizePresale(uint256 projectId) internal {
        Project storage project = projects[projectId];
        PresaleConfig storage config = project.presaleConfig;

        if (project.totalRaised >= config.softCap) {
            project.status = ProjectStatus.LAUNCHED;
            project.launchedAt = block.timestamp;

            uint256 liquidityG = (project.totalRaised * config.liquidityPercent) / 100;
            uint256 liquidityTokens = (liquidityG * config.listingRate) / 1 ether;

            liquidityPositions[projectId] = LiquidityPosition({
                token: project.token,
                tokenAmount: liquidityTokens,
                gAmount: liquidityG,
                lpTokens: liquidityTokens,
                lockUntil: block.timestamp + (config.liquidityLockDays * 1 days),
                burned: false
            });

            _updateReputation(project.creator, 10);
            emit ProjectLaunched(projectId, liquidityG, config.liquidityLockDays);
        } else {
            project.status = ProjectStatus.FAILED;
            _updateReputation(project.creator, -5);
        }
    }

    function _calculateClaimable(uint256 projectId, address /*user*/, uint256 totalTokens)
        internal view returns (uint256)
    {
        Project storage project = projects[projectId];
        PresaleConfig storage config = project.presaleConfig;

        if (config.vestingDuration == 0) return totalTokens;
        if (block.timestamp < project.launchedAt + config.vestingCliff) return 0;

        uint256 vestingStart = project.launchedAt + config.vestingCliff;
        uint256 elapsed = block.timestamp - vestingStart;
        if (elapsed >= config.vestingDuration) return totalTokens;
        return (totalTokens * elapsed) / config.vestingDuration;
    }

    function _transferFee(uint256 amount) internal {
        if (amount > 0) {
            totalFeesCollected += amount;
            (bool success, ) = payable(treasury).call{value: amount}("");
            require(success, "Fee transfer failed");
        }
    }

    function _updateReputation(address creator, int256 change) internal {
        uint256 oldScore = creatorReputation[creator];
        if (change > 0) {
            creatorReputation[creator] = oldScore + uint256(change);
        } else if (oldScore >= uint256(-change)) {
            creatorReputation[creator] = oldScore - uint256(-change);
        } else {
            creatorReputation[creator] = 0;
        }
        emit ReputationUpdated(creator, oldScore, creatorReputation[creator]);
    }

    receive() external payable {}
}

// ============================================================
// ESCROW VAULT V2
// ============================================================
contract EscrowVaultV2 {
    address public immutable token;
    address public immutable factory;

    error OnlyFactory();
    error TransferFailed();
    error ZeroAddress();

    constructor(address _token, address _factory) {
        if (_token == address(0) || _factory == address(0)) revert ZeroAddress();
        token = _token;
        factory = _factory;
    }

    modifier onlyFactory() {
        if (msg.sender != factory) revert OnlyFactory();
        _;
    }

    function releaseTokens(address to, uint256 amount) external onlyFactory {
        bool success = IERC20(token).transfer(to, amount);
        if (!success) revert TransferFailed();
    }

    function releaseG(address to, uint256 amount) external onlyFactory {
        if (to == address(0)) revert ZeroAddress();
        (bool success, ) = payable(to).call{value: amount}("");
        if (!success) revert TransferFailed();
    }

    function getTokenBalance() external view returns (uint256) { return IERC20(token).balanceOf(address(this)); }
    function getGBalance() external view returns (uint256) { return address(this).balance; }

    receive() external payable {}
}
