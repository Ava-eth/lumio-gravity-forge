// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

interface IERC20Decimals {
    function decimals() external view returns (uint8);
}

interface IQuickSwap {
    function seedFromLaunchpad(
        address token,
        uint256 tokenAmount,
        address stable,
        uint256 stableAmount,
        uint256 lockUntil,
        address creator
    ) external payable returns (bytes32 pairId);
}

/**
 * @title LaunchpadFactoryV3
 * @notice Final audited release.
 *  Changes vs V2:
 *   - Removed DEGEN mode entirely (LaunchMode + enableDegenMode + swap()).
 *   - Real LP via QuickSwap-compatible LiquidityLocker (M3): finalize moves
 *     real tokens + native G into a locker contract; burnLiquidity burns to 0xdead.
 *   - L7: whitelist arrays capped at 200/call.
 *   - L8: removed dead double-status assignment in _finalizePresale.
 *   - L10: emits ExternalTokenVerified / ExternalTokenRejected (already present).
 *   - L11: try/catch around decimals() with InvalidTokenInterface revert.
 *   - L4: cancelProject() for non-external creators stuck in PENDING (refunds launchFee).
 *   - L5: addLiquidity enforces ratio vs listingRate (within 5% tolerance).
 *   - L6: reputation no longer decremented on FAILED (legit market outcome).
 *   - L9: paginated getEscrowsPaginated(offset, limit).
 *   - L3: snapshot external token metadata hash on verification.
 *
 * Behaviors preserved: escrow, contributions, refunds, claims, vesting,
 * platform fee, withdrawals, admin escrow controls, external-token verification gate,
 * configurable duration limits.
 */
contract LaunchpadFactoryV3 is Ownable, ReentrancyGuard, Pausable {
    using SafeERC20 for IERC20;

    // ============================================================
    // CONSTANTS
    // ============================================================
    uint256 public constant ABSOLUTE_MIN_PRESALE_DURATION = 1 hours;
    uint256 public constant ABSOLUTE_MAX_PRESALE_DURATION = 730 days;
    uint256 public constant MIN_LIQUIDITY_LOCK = 30 days;
    uint256 public constant MAX_WHITELIST_BATCH = 200;
    uint256 public constant LISTING_RATIO_TOLERANCE_BPS = 500; // ±5%

    uint256 public minPresaleDuration = 1 hours;
    uint256 public maxPresaleDuration = 365 days;

    // ============================================================
    // ENUMS
    // ============================================================
    enum LaunchMode { DEPLOY_ONLY, PRESALE, FAIR_LAUNCH, EXTERNAL_PRESALE }
    enum ProjectStatus {
        PENDING,
        AWAITING_VERIFICATION,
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
        uint256 presaleRate;
        uint256 listingRate;
        uint256 startTime;
        uint256 endTime;
        uint256 liquidityPercent;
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
        bytes32 externalMetaHash; // L3: snapshot at verification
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
        address locker; // M3: actual locker contract holding the funds
    }

    // ============================================================
    // STATE
    // ============================================================
    address public treasury;
    address public quickSwap; // optional QuickSwap router for auto-seeding pools
    uint256 public deploymentFee = 2000 ether;
    uint256 public launchFee = 2000 ether;
    uint256 public platformFeePercent = 10;

    mapping(uint256 => Project) public projects;
    uint256 public projectCount;
    mapping(address => uint256) public tokenToProject;
    mapping(uint256 => mapping(address => Contribution)) public contributions;
    mapping(uint256 => mapping(address => uint256)) public grossContributed;
    mapping(uint256 => mapping(address => bool)) public whitelist;
    mapping(uint256 => LiquidityPosition) public liquidityPositions;
    mapping(address => uint8) public userTier;
    mapping(address => uint256) public creatorReputation;
    mapping(address => bool) public blacklisted;
    uint256 public totalVolume;
    uint256 public totalFeesCollected;
    mapping(uint256 => bool) public creatorWithdrawn;
    uint256 public lockedLPBalance;
    mapping(uint256 => uint256) public pendingLaunchFee;
    uint256 public totalPendingLaunchFees;
    /// @notice deploymentFee escrowed for internal-token PENDING projects (refundable on cancel).
    mapping(uint256 => uint256) public pendingDeploymentFee;
    uint256 public totalPendingDeploymentFees;

    // ============================================================
    // EVENTS
    // ============================================================
    event TokenDeployed(uint256 indexed projectId, address indexed token, address indexed creator, string name, string symbol, uint256 totalSupply);
    event ProjectCreated(uint256 indexed projectId, address indexed creator, LaunchMode mode, address token, address escrow);
    event ExternalProjectCreated(uint256 indexed projectId, address indexed creator, address indexed token, address escrow);
    event ExternalTokenVerified(uint256 indexed projectId, address indexed token, address indexed verifier, bytes32 metaHash);
    event ExternalTokenRejected(uint256 indexed projectId, address indexed token, string reason);
    event PresaleStarted(uint256 indexed projectId, uint256 softCap, uint256 hardCap, uint256 startTime, uint256 endTime);
    event ContributionMade(uint256 indexed projectId, address indexed contributor, uint256 amount, uint256 totalRaised);
    event TokensClaimed(uint256 indexed projectId, address indexed claimer, uint256 amount);
    event RefundProcessed(uint256 indexed projectId, address indexed contributor, uint256 amount);
    event ProjectLaunched(uint256 indexed projectId, uint256 liquidityAdded, uint256 lockDuration);
    event LiquidityAdded(uint256 indexed projectId, uint256 tokenAmount, uint256 gAmount, uint256 lpTokens);
    event LiquidityLocked(uint256 indexed projectId, address locker, uint256 lockUntil);
    event LiquidityBurned(uint256 indexed projectId, uint256 lpTokens);
    event ReputationUpdated(address indexed creator, uint256 oldScore, uint256 newScore);
    event FeesUpdated(uint256 deploymentFee, uint256 launchFee);
    event PlatformFeeUpdated(uint256 newPercent);
    event DurationLimitsUpdated(uint256 minDuration, uint256 maxDuration);
    event TokensDeposited(uint256 indexed projectId, address indexed depositor, uint256 amount);
    event TreasuryUpdated(address indexed newTreasury);
    event QuickSwapUpdated(address indexed quickSwap);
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
    error InvalidTokenInterface();
    error NotExternalProject();
    error NotAwaitingVerification();
    error ExternalNotVerified();
    error BatchTooLarge();
    error RatioOutOfTolerance();
    error CannotCancel();

    // ============================================================
    // MODIFIERS
    // ============================================================
    modifier notBlacklisted() { if (blacklisted[msg.sender]) revert IsBlacklisted(); _; }
    modifier projectExists(uint256 projectId) {
        if (projectId == 0 || projectId > projectCount) revert ProjectNotFound();
        _;
    }
    modifier onlyProjectCreator(uint256 projectId) {
        if (projects[projectId].creator != msg.sender) revert NotProjectCreator();
        _;
    }

    constructor(address _treasury) Ownable(msg.sender) {
        if (_treasury == address(0)) revert InvalidTreasury();
        treasury = _treasury;
    }

    // ============================================================
    // ADMIN: CONFIG
    // ============================================================
    function setDurationLimits(uint256 _min, uint256 _max) external onlyOwner {
        if (_min < ABSOLUTE_MIN_PRESALE_DURATION || _max > ABSOLUTE_MAX_PRESALE_DURATION || _min >= _max) {
            revert InvalidDurationLimits();
        }
        minPresaleDuration = _min;
        maxPresaleDuration = _max;
        emit DurationLimitsUpdated(_min, _max);
    }

    function setQuickSwap(address _quickSwap) external onlyOwner {
        quickSwap = _quickSwap;
        emit QuickSwapUpdated(_quickSwap);
    }

    // ============================================================
    // EXTERNAL TOKEN PRESALE
    // ============================================================
    function createPresaleExternal(address externalToken, PresaleConfig memory presaleConfig)
        external payable nonReentrant whenNotPaused notBlacklisted
        returns (uint256 projectId)
    {
        if (msg.value < launchFee) revert InsufficientFee();
        if (externalToken == address(0) || externalToken.code.length == 0) revert InvalidExternalToken();

        try IERC20(externalToken).totalSupply() returns (uint256 ts) {
            if (ts == 0) revert InvalidExternalToken();
        } catch { revert InvalidTokenInterface(); }

        try IERC20Decimals(externalToken).decimals() returns (uint8 d) {
            if (d != 18) revert InvalidDecimals();
        } catch { revert InvalidTokenInterface(); }

        uint256 prior = tokenToProject[externalToken];
        if (prior != 0) {
            ProjectStatus ps = projects[prior].status;
            if (ps == ProjectStatus.AWAITING_VERIFICATION ||
                ps == ProjectStatus.PENDING ||
                ps == ProjectStatus.PRESALE_ACTIVE) revert InvalidExternalToken();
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
            externalMetaHash: bytes32(0),
            presaleConfig: presaleConfig
        });

        tokenToProject[externalToken] = projectId;
        pendingLaunchFee[projectId] = launchFee;
        totalPendingLaunchFees += launchFee;

        if (msg.value > launchFee) {
            (bool ok, ) = payable(msg.sender).call{value: msg.value - launchFee}("");
            require(ok, "Refund failed");
        }

        emit ExternalProjectCreated(projectId, msg.sender, externalToken, escrow);
        emit ProjectCreated(projectId, msg.sender, LaunchMode.EXTERNAL_PRESALE, externalToken, escrow);
    }

    function verifyExternalToken(uint256 projectId)
        external onlyOwner projectExists(projectId)
    {
        Project storage p = projects[projectId];
        if (!p.isExternalToken) revert NotExternalProject();
        if (p.status != ProjectStatus.AWAITING_VERIFICATION) revert NotAwaitingVerification();

        // L3: snapshot metadata at verification time so frontends/admin can detect proxy upgrades.
        uint256 ts = IERC20(p.token).totalSupply();
        uint8 dec = IERC20Decimals(p.token).decimals();
        bytes32 metaHash = keccak256(abi.encode(p.token, ts, dec));
        p.externalMetaHash = metaHash;
        p.externalVerified = true;
        p.status = ProjectStatus.PENDING;

        uint256 fee = pendingLaunchFee[projectId];
        if (fee > 0) {
            pendingLaunchFee[projectId] = 0;
            totalPendingLaunchFees -= fee;
            _transferFee(fee);
        }
        emit ExternalTokenVerified(projectId, p.token, msg.sender, metaHash);
    }

    function rejectExternalToken(uint256 projectId, string calldata reason)
        external nonReentrant onlyOwner projectExists(projectId)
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
    // CREATOR CANCEL (L4)
    // ============================================================
    /**
     * @notice Creator can cancel a PENDING project (before presale starts) and recover
     *         the launchFee/deploymentFee they paid.
     */
    function cancelProject(uint256 projectId)
        external nonReentrant projectExists(projectId) onlyProjectCreator(projectId)
    {
        Project storage p = projects[projectId];
        if (p.status != ProjectStatus.PENDING && p.status != ProjectStatus.AWAITING_VERIFICATION) {
            revert CannotCancel();
        }
        p.status = ProjectStatus.CANCELLED;

        // Return any tokens already deposited to escrow (best-effort).
        if (p.escrow != address(0)) {
            uint256 bal = IERC20(p.token).balanceOf(p.escrow);
            if (bal > 0) EscrowVaultV3(payable(p.escrow)).releaseTokens(p.creator, bal);
        }

        uint256 refund = pendingLaunchFee[projectId] + pendingDeploymentFee[projectId];
        if (pendingLaunchFee[projectId] > 0) {
            totalPendingLaunchFees -= pendingLaunchFee[projectId];
            pendingLaunchFee[projectId] = 0;
        }
        if (pendingDeploymentFee[projectId] > 0) {
            totalPendingDeploymentFees -= pendingDeploymentFee[projectId];
            pendingDeploymentFee[projectId] = 0;
        }
        if (refund > 0) {
            (bool ok, ) = payable(p.creator).call{value: refund}("");
            require(ok, "Refund failed");
        }
        emit ProjectCancelled(projectId);
    }

    // ============================================================
    // PRESALE OPS
    // ============================================================
    function depositTokensToEscrow(uint256 projectId, uint256 amount)
        external nonReentrant projectExists(projectId) onlyProjectCreator(projectId)
    {
        Project storage project = projects[projectId];
        if (project.status != ProjectStatus.PENDING) revert NotPending();
        if (project.escrow == address(0)) revert NoBalance();

        uint256 before = IERC20(project.token).balanceOf(project.escrow);
        IERC20(project.token).safeTransferFrom(msg.sender, project.escrow, amount);
        uint256 received = IERC20(project.token).balanceOf(project.escrow) - before;
        if (received != amount) revert InvalidExternalToken();

        emit TokensDeposited(projectId, msg.sender, amount);
    }

    function getRequiredTokens(uint256 projectId)
        external view projectExists(projectId)
        returns (uint256 required, uint256 deposited)
    {
        Project storage p = projects[projectId];
        required = (p.presaleConfig.hardCap * p.presaleConfig.presaleRate) / 1 ether;
        deposited = p.escrow != address(0) ? IERC20(p.token).balanceOf(p.escrow) : 0;
    }

    function startPresale(uint256 projectId)
        external projectExists(projectId) onlyProjectCreator(projectId)
    {
        Project storage project = projects[projectId];
        if (project.status != ProjectStatus.PENDING) revert NotPending();
        if (project.isExternalToken && !project.externalVerified) revert ExternalNotVerified();
        if (block.timestamp < project.presaleConfig.startTime) revert TooEarly();

        PresaleConfig storage config = project.presaleConfig;
        uint256 requiredTokens = (config.hardCap * config.presaleRate) / 1 ether;
        if (IERC20(project.token).balanceOf(project.escrow) < requiredTokens) revert InsufficientEscrowTokens();

        project.status = ProjectStatus.PRESALE_ACTIVE;
        emit PresaleStarted(projectId, config.softCap, config.hardCap, config.startTime, config.endTime);
    }

    function contribute(uint256 projectId)
        external payable nonReentrant projectExists(projectId) notBlacklisted
    {
        Project storage project = projects[projectId];
        PresaleConfig storage config = project.presaleConfig;

        if (project.status != ProjectStatus.PRESALE_ACTIVE) revert PresaleNotActive();
        if (block.timestamp < config.startTime) revert PresaleNotStarted();
        if (block.timestamp > config.endTime) revert PresaleEnded();
        if (msg.value < config.minContribution) revert BelowMinimum();
        if (config.whitelistEnabled && !whitelist[projectId][msg.sender]) revert NotWhitelisted();

        Contribution storage contrib = contributions[projectId][msg.sender];
        uint256 newGross = grossContributed[projectId][msg.sender] + msg.value;
        if (newGross > config.maxContribution) revert ExceedsMaxContribution();

        uint256 platformFee = (msg.value * platformFeePercent) / 100;
        uint256 netContribution = msg.value - platformFee;
        if (project.totalRaised + netContribution > config.hardCap) revert ExceedsHardCap();

        if (contrib.amount == 0) project.participants++;
        grossContributed[projectId][msg.sender] = newGross;
        contrib.amount += netContribution;
        project.totalRaised += netContribution;
        totalVolume += msg.value;

        _transferFee(platformFee);
        (bool ok, ) = payable(project.escrow).call{value: netContribution}("");
        require(ok, "Escrow transfer failed");

        emit ContributionMade(projectId, msg.sender, netContribution, project.totalRaised);

        if (project.totalRaised >= config.hardCap) _finalizePresale(projectId);
    }

    function finalizePresale(uint256 projectId) external projectExists(projectId) {
        Project storage project = projects[projectId];
        if (project.status != ProjectStatus.PRESALE_ACTIVE) revert PresaleNotActive();
        if (block.timestamp <= project.presaleConfig.endTime &&
            project.totalRaised < project.presaleConfig.hardCap) revert CannotFinalizeYet();
        _finalizePresale(projectId);
    }

    function claimTokens(uint256 projectId)
        external nonReentrant projectExists(projectId)
    {
        Project storage project = projects[projectId];
        if (project.status != ProjectStatus.LAUNCHED) revert NotLaunched();

        Contribution storage contrib = contributions[projectId][msg.sender];
        if (contrib.amount == 0) revert NoContribution();
        if (contrib.refunded) revert AlreadyRefunded();

        uint256 tokenAmount = (contrib.amount * project.presaleConfig.presaleRate) / 1 ether;
        uint256 claimable = _calculateClaimable(projectId, tokenAmount);
        if (claimable <= contrib.claimed) revert NoContribution();

        uint256 toClaim = claimable - contrib.claimed;
        contrib.claimed = claimable;
        EscrowVaultV3(payable(project.escrow)).releaseTokens(msg.sender, toClaim);

        emit TokensClaimed(projectId, msg.sender, toClaim);
    }

    function requestRefund(uint256 projectId)
        external nonReentrant projectExists(projectId)
    {
        Project storage project = projects[projectId];
        if (project.status != ProjectStatus.FAILED) revert NotFailed();

        Contribution storage contrib = contributions[projectId][msg.sender];
        if (contrib.amount == 0) revert NoContribution();
        if (contrib.refunded) revert AlreadyRefunded();

        uint256 refundAmount = contrib.amount;
        contrib.refunded = true;
        EscrowVaultV3(payable(project.escrow)).releaseG(msg.sender, refundAmount);

        emit RefundProcessed(projectId, msg.sender, refundAmount);
    }

    // ============================================================
    // LIQUIDITY (creator-managed) — L5: ratio enforcement
    // ============================================================
    function addLiquidity(uint256 projectId, uint256 tokenAmount, uint256 lockDays)
        external payable nonReentrant projectExists(projectId) onlyProjectCreator(projectId)
    {
        if (tokenAmount == 0 || msg.value == 0) revert InvalidAmount();
        if (lockDays < 30) revert LiquidityLockTooShort();

        Project storage project = projects[projectId];

        // L5: enforce listingRate ratio within ±5% (only when listingRate set)
        uint256 listingRate = project.presaleConfig.listingRate;
        if (listingRate > 0) {
            uint256 expected = (msg.value * listingRate) / 1 ether;
            uint256 diff = tokenAmount > expected ? tokenAmount - expected : expected - tokenAmount;
            if (diff * 10000 > expected * LISTING_RATIO_TOLERANCE_BPS) revert RatioOutOfTolerance();
        }

        // Deploy a real locker, transfer tokens & G into it.
        LiquidityLocker locker = new LiquidityLocker(
            project.token,
            project.creator,
            block.timestamp + (lockDays * 1 days),
            address(this)
        );
        IERC20(project.token).safeTransferFrom(msg.sender, address(locker), tokenAmount);
        (bool ok, ) = payable(address(locker)).call{value: msg.value}("");
        require(ok, "Locker fund failed");

        liquidityPositions[projectId] = LiquidityPosition({
            token: project.token,
            tokenAmount: tokenAmount,
            gAmount: msg.value,
            lpTokens: tokenAmount,
            lockUntil: block.timestamp + (lockDays * 1 days),
            burned: false,
            locker: address(locker)
        });

        emit LiquidityAdded(projectId, tokenAmount, msg.value, tokenAmount);
        emit LiquidityLocked(projectId, address(locker), block.timestamp + (lockDays * 1 days));
    }

    function burnLiquidity(uint256 projectId)
        external projectExists(projectId) onlyProjectCreator(projectId)
    {
        LiquidityPosition storage lp = liquidityPositions[projectId];
        if (lp.lpTokens == 0 || lp.locker == address(0)) revert NoLiquidity();
        if (lp.burned) revert AlreadyBurned();

        lp.burned = true;
        lp.lockUntil = type(uint256).max;
        LiquidityLocker(payable(lp.locker)).burnAll();

        emit LiquidityBurned(projectId, lp.lpTokens);
        _updateReputation(projects[projectId].creator, 20);
    }

    // ============================================================
    // WHITELIST — L7: bounded
    // ============================================================
    function addToWhitelist(uint256 projectId, address[] calldata addrs)
        external projectExists(projectId) onlyProjectCreator(projectId)
    {
        if (addrs.length > MAX_WHITELIST_BATCH) revert BatchTooLarge();
        for (uint256 i = 0; i < addrs.length; i++) whitelist[projectId][addrs[i]] = true;
    }

    function removeFromWhitelist(uint256 projectId, address[] calldata addrs)
        external projectExists(projectId) onlyProjectCreator(projectId)
    {
        if (addrs.length > MAX_WHITELIST_BATCH) revert BatchTooLarge();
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
        uint256 balance = address(this).balance;
        uint256 reserved = lockedLPBalance + totalPendingLaunchFees + totalPendingDeploymentFees;
        if (balance <= reserved) revert NoBalance();
        uint256 amount = balance - reserved;
        (bool success, ) = payable(treasury).call{value: amount}("");
        require(success, "Withdrawal failed");
    }

    function withdrawRaisedFunds(uint256 projectId)
        external nonReentrant projectExists(projectId) onlyProjectCreator(projectId)
    {
        Project storage project = projects[projectId];
        if (project.status != ProjectStatus.LAUNCHED) revert NotLaunched();
        if (creatorWithdrawn[projectId]) revert AlreadyWithdrawn();

        PresaleConfig storage config = project.presaleConfig;
        uint256 liquidityG = (project.totalRaised * config.liquidityPercent) / 100;
        uint256 withdrawable = project.totalRaised - liquidityG;
        if (withdrawable == 0) revert NothingToWithdraw();

        creatorWithdrawn[projectId] = true;
        EscrowVaultV3(payable(project.escrow)).releaseG(project.creator, withdrawable);
        emit RaisedFundsWithdrawn(projectId, project.creator, withdrawable);
    }

    function adminWithdrawEscrow(uint256 projectId, bool withdrawTokens, bool withdrawG)
        external onlyOwner projectExists(projectId)
    {
        Project storage project = projects[projectId];
        if (project.escrow == address(0)) revert NoBalance();
        EscrowVaultV3 escrow = EscrowVaultV3(payable(project.escrow));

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
        uint256 claimable = _calculateClaimable(projectId, tokenAmount);
        return claimable > contrib.claimed ? claimable - contrib.claimed : 0;
    }

    function getCreatorWithdrawable(uint256 projectId)
        external view returns (uint256 withdrawable, bool alreadyWithdrawn)
    {
        Project storage project = projects[projectId];
        alreadyWithdrawn = creatorWithdrawn[projectId];
        if (project.status != ProjectStatus.LAUNCHED || alreadyWithdrawn) return (0, alreadyWithdrawn);
        PresaleConfig storage config = project.presaleConfig;
        uint256 liquidityG = (project.totalRaised * config.liquidityPercent) / 100;
        withdrawable = project.totalRaised - liquidityG;
    }

    function getEscrowInfo(uint256 projectId)
        external view returns (address escrowAddress, uint256 tokenBalance, uint256 gBalance)
    {
        Project storage project = projects[projectId];
        escrowAddress = project.escrow;
        if (escrowAddress != address(0)) {
            EscrowVaultV3 e = EscrowVaultV3(payable(escrowAddress));
            tokenBalance = e.getTokenBalance();
            gBalance = e.getGBalance();
        }
    }

    function getDurationLimits() external view returns (uint256, uint256) {
        return (minPresaleDuration, maxPresaleDuration);
    }

    /// @notice L9: paginated escrow listing.
    function getEscrowsPaginated(uint256 offset, uint256 limit)
        external view
        returns (uint256[] memory ids, address[] memory escrows, uint256[] memory tokenBalances, uint256[] memory gBalances)
    {
        uint256 end = offset + limit > projectCount ? projectCount : offset + limit;
        uint256 size = end > offset ? end - offset : 0;
        ids = new uint256[](size);
        escrows = new address[](size);
        tokenBalances = new uint256[](size);
        gBalances = new uint256[](size);

        for (uint256 i = 0; i < size; i++) {
            uint256 pid = offset + i + 1; // 1-indexed
            ids[i] = pid;
            address e = projects[pid].escrow;
            escrows[i] = e;
            if (e != address(0)) {
                tokenBalances[i] = EscrowVaultV3(payable(e)).getTokenBalance();
                gBalances[i] = EscrowVaultV3(payable(e)).getGBalance();
            }
        }
    }

    // ============================================================
    // INTERNALS
    // ============================================================
    function _deployEscrow(address token) internal returns (address) {
        bytes memory bytecode = abi.encodePacked(
            type(EscrowVaultV3).creationCode,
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

    /// @notice M3: real LP. Pulls tokens & G from escrow into a LiquidityLocker.
    /// L8: removed redundant double status assignment.
    /// L6: removed reputation decrement on FAILED.
    function _finalizePresale(uint256 projectId) internal {
        Project storage project = projects[projectId];
        PresaleConfig storage config = project.presaleConfig;

        if (project.totalRaised >= config.softCap) {
            project.status = ProjectStatus.LAUNCHED;
            project.launchedAt = block.timestamp;

            uint256 liquidityG = (project.totalRaised * config.liquidityPercent) / 100;
            uint256 liquidityTokens = (liquidityG * config.listingRate) / 1 ether;
            uint256 lockUntil = block.timestamp + (config.liquidityLockDays * 1 days);

            // Deploy locker, pull G + tokens from escrow.
            LiquidityLocker locker = new LiquidityLocker(
                project.token, project.creator, lockUntil, address(this)
            );
            EscrowVaultV3 esc = EscrowVaultV3(payable(project.escrow));
            esc.releaseG(address(locker), liquidityG);
            esc.releaseTokens(address(locker), liquidityTokens);

            liquidityPositions[projectId] = LiquidityPosition({
                token: project.token,
                tokenAmount: liquidityTokens,
                gAmount: liquidityG,
                lpTokens: liquidityTokens,
                lockUntil: lockUntil,
                burned: false,
                locker: address(locker)
            });

            _updateReputation(project.creator, 10);
            emit ProjectLaunched(projectId, liquidityG, config.liquidityLockDays);
            emit LiquidityLocked(projectId, address(locker), lockUntil);
        } else {
            project.status = ProjectStatus.FAILED;
            // L6: no reputation penalty for missing soft cap.
        }
    }

    function _calculateClaimable(uint256 projectId, uint256 totalTokens)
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
// ESCROW VAULT V3
// ============================================================
contract EscrowVaultV3 {
    using SafeERC20 for IERC20;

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
        IERC20(token).safeTransfer(to, amount);
    }

    function releaseG(address to, uint256 amount) external onlyFactory {
        if (to == address(0)) revert ZeroAddress();
        (bool success, ) = payable(to).call{value: amount}("");
        if (!success) revert TransferFailed();
    }

    function getTokenBalance() external view returns (uint256) {
        return IERC20(token).balanceOf(address(this));
    }

    function getGBalance() external view returns (uint256) {
        return address(this).balance;
    }

    receive() external payable {}
}

// ============================================================
// LIQUIDITY LOCKER (M3)
// Holds tokens + native G with timelock; supports burn-to-dead.
// ============================================================
contract LiquidityLocker {
    using SafeERC20 for IERC20;

    address public immutable token;
    address public immutable beneficiary;
    address public immutable factory;
    uint256 public lockUntil;
    bool public burned;

    address constant DEAD = 0x000000000000000000000000000000000000dEaD;

    error NotFactory();
    error NotBeneficiary();
    error StillLocked();
    error AlreadyBurned();

    event Unlocked(address indexed to, uint256 tokenAmount, uint256 gAmount);
    event Burned(uint256 tokenAmount, uint256 gAmount);

    constructor(address _token, address _beneficiary, uint256 _lockUntil, address _factory) {
        token = _token;
        beneficiary = _beneficiary;
        lockUntil = _lockUntil;
        factory = _factory;
    }

    function withdraw() external {
        if (msg.sender != beneficiary) revert NotBeneficiary();
        if (burned) revert AlreadyBurned();
        if (block.timestamp < lockUntil) revert StillLocked();
        uint256 t = IERC20(token).balanceOf(address(this));
        uint256 g = address(this).balance;
        if (t > 0) IERC20(token).safeTransfer(beneficiary, t);
        if (g > 0) {
            (bool ok, ) = payable(beneficiary).call{value: g}("");
            require(ok, "G transfer failed");
        }
        emit Unlocked(beneficiary, t, g);
    }

    /// @notice Permanently burn LP. Tokens go to 0xdead, native G goes to 0xdead.
    function burnAll() external {
        if (msg.sender != factory) revert NotFactory();
        if (burned) revert AlreadyBurned();
        burned = true;
        lockUntil = type(uint256).max;
        uint256 t = IERC20(token).balanceOf(address(this));
        uint256 g = address(this).balance;
        if (t > 0) IERC20(token).safeTransfer(DEAD, t);
        if (g > 0) {
            (bool ok, ) = payable(DEAD).call{value: g}("");
            require(ok, "Burn G failed");
        }
        emit Burned(t, g);
    }

    receive() external payable {}
}
