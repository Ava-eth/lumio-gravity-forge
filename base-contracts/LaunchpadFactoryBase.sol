// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

/**
 * @title LaunchpadFactory for Base Chain
 * @notice Port of LaunchpadFactory for Base — platform fees paid in ERC20 $G token.
 * @dev Key differences from Gravity version:
 *      - deploymentFee & launchFee collected in ERC20 $G via transferFrom (not native ETH)
 *      - Presale contributions remain in native ETH (sent to escrow)
 *      - Platform % fee on contributions converted: taken in native ETH, sent to treasury
 *      - Users must approve this factory for $G before deploying tokens or creating presales
 *
 * $G on Base: 0x9C7BEBa8F6eF6643aBd725e45a4E8387eF260649
 * @custom:security-contact security@lumio.markets
 */

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

contract LaunchpadFactoryBase is Ownable, ReentrancyGuard, Pausable {
    using SafeERC20 for IERC20;

    // ============================================================
    // CONSTANTS
    // ============================================================

    uint256 public constant MIN_PRESALE_DURATION = 1 hours;
    uint256 public constant MAX_PRESALE_DURATION = 30 days;
    uint256 public constant MIN_LIQUIDITY_LOCK = 30 days;

    // ============================================================
    // ENUMS
    // ============================================================

    enum LaunchMode { DEPLOY_ONLY, PRESALE, DEGEN, ICO, IDO, TGE, FAIR_LAUNCH }
    enum ProjectStatus { PENDING, PRESALE_ACTIVE, PRESALE_ENDED, LAUNCHED, FAILED, CANCELLED }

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
        uint256 softCap;            // In native ETH
        uint256 hardCap;            // In native ETH
        uint256 minContribution;
        uint256 maxContribution;
        uint256 presaleRate;        // Tokens per ETH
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
        uint256 totalRaised;        // In native ETH
        uint256 participants;
        uint256 createdAt;
        uint256 launchedAt;
        uint256 reputationScore;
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
        uint256 ethAmount;
        uint256 lpTokens;
        uint256 lockUntil;
        bool burned;
    }

    // ============================================================
    // STATE VARIABLES
    // ============================================================

    address public treasury;

    /// @notice ERC20 token used for platform fees (bridged $G on Base)
    IERC20 public feeToken;

    /// @notice Token deployment fee in $G
    uint256 public deploymentFee = 2000 ether; // 2000 $G

    /// @notice Launch fee in $G (for presale/degen modes)
    uint256 public launchFee = 2000 ether; // 2000 $G

    /// @notice Platform fee % on native ETH contributions (default 10%)
    uint256 public platformFeePercent = 10;

    mapping(uint256 => Project) public projects;
    uint256 public projectCount;
    mapping(address => uint256) public tokenToProject;
    mapping(uint256 => mapping(address => Contribution)) public contributions;
    mapping(uint256 => mapping(address => bool)) public whitelist;
    mapping(uint256 => LiquidityPosition) public liquidityPositions;
    mapping(address => uint8) public userTier;
    mapping(address => uint256) public creatorReputation;
    mapping(address => bool) public blacklisted;
    uint256 public totalVolume;
    uint256 public totalFeesCollected;
    mapping(uint256 => bool) public creatorWithdrawn;

    // ============================================================
    // EVENTS
    // ============================================================

    event TokenDeployed(uint256 indexed projectId, address indexed token, address indexed creator, string name, string symbol, uint256 totalSupply);
    event ProjectCreated(uint256 indexed projectId, address indexed creator, LaunchMode mode, address token, address escrow);
    event PresaleStarted(uint256 indexed projectId, uint256 softCap, uint256 hardCap, uint256 startTime, uint256 endTime);
    event ContributionMade(uint256 indexed projectId, address indexed contributor, uint256 amount, uint256 totalRaised);
    event TokensClaimed(uint256 indexed projectId, address indexed claimer, uint256 amount);
    event RefundProcessed(uint256 indexed projectId, address indexed contributor, uint256 amount);
    event ProjectLaunched(uint256 indexed projectId, uint256 liquidityAdded, uint256 lockDuration);
    event LiquidityAdded(uint256 indexed projectId, uint256 tokenAmount, uint256 ethAmount, uint256 lpTokens);
    event LiquidityLocked(uint256 indexed projectId, uint256 lpTokens, uint256 lockUntil);
    event LiquidityBurned(uint256 indexed projectId, uint256 lpTokens);
    event ReputationUpdated(address indexed creator, uint256 oldScore, uint256 newScore);
    event FeesUpdated(uint256 deploymentFee, uint256 launchFee);
    event PlatformFeeUpdated(uint256 newPercent);
    event TokensDeposited(uint256 indexed projectId, address indexed depositor, uint256 amount);
    event TreasuryUpdated(address indexed newTreasury);
    event FeeTokenUpdated(address indexed oldToken, address indexed newToken);
    event DegenModeEnabled(uint256 indexed projectId, uint256 initialPrice);
    event RaisedFundsWithdrawn(uint256 indexed projectId, address indexed creator, uint256 amount);
    event AdminEscrowWithdrawal(uint256 indexed projectId, address indexed escrow, uint256 tokenAmount, uint256 ethAmount);

    // ============================================================
    // CUSTOM ERRORS
    // ============================================================

    error IsBlacklisted();
    error ProjectNotFound();
    error NotProjectCreator();
    error InvalidTreasury();
    error InvalidFeeToken();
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
    error InvalidMode();
    error InvalidPrice();
    error InvalidAmount();
    error InvalidTokenAmount();
    error InvalidEthAmount();
    error LockTooShort();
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

    /// @param _treasury Treasury address
    /// @param _feeToken ERC20 $G token on Base
    constructor(address _treasury, address _feeToken) Ownable(msg.sender) {
        if (_treasury == address(0)) revert InvalidTreasury();
        if (_feeToken == address(0)) revert InvalidFeeToken();
        treasury = _treasury;
        feeToken = IERC20(_feeToken);
    }

    // ============================================================
    // TOKEN DEPLOYMENT (DEPLOY ONLY)
    // ============================================================

    /// @notice Deploy a project token. Fee paid in ERC20 $G (requires prior approval).
    function deployToken(TokenConfig memory config)
        external
        nonReentrant
        whenNotPaused
        notBlacklisted
        returns (address projectToken)
    {
        if (bytes(config.name).length == 0) revert NameRequired();
        if (bytes(config.symbol).length == 0) revert SymbolRequired();
        if (config.totalSupply == 0) revert InvalidSupply();
        if (config.decimals < 6 || config.decimals > 18) revert InvalidDecimals();

        // Pull $G fee
        feeToken.safeTransferFrom(msg.sender, treasury, deploymentFee);
        totalFeesCollected += deploymentFee;

        projectToken = _deployProjectToken(config, msg.sender);

        projectCount++;
        uint256 projectId = projectCount;

        projects[projectId] = Project({
            token: projectToken,
            creator: msg.sender,
            mode: LaunchMode.DEPLOY_ONLY,
            status: ProjectStatus.LAUNCHED,
            escrow: address(0),
            totalRaised: 0,
            participants: 0,
            createdAt: block.timestamp,
            launchedAt: block.timestamp,
            reputationScore: 50,
            presaleConfig: PresaleConfig(0,0,0,0,0,0,0,0,0,0,false,0,0)
        });

        tokenToProject[projectToken] = projectId;

        emit TokenDeployed(projectId, projectToken, msg.sender, config.name, config.symbol, config.totalSupply);
        emit ProjectCreated(projectId, msg.sender, LaunchMode.DEPLOY_ONLY, projectToken, address(0));
    }

    // ============================================================
    // PRESALE MODE
    // ============================================================

    /// @notice Create a presale. Fee paid in ERC20 $G.
    function createPresale(
        TokenConfig memory tokenConfig,
        PresaleConfig memory presaleConfig
    )
        external
        nonReentrant
        whenNotPaused
        notBlacklisted
        returns (uint256 projectId)
    {
        uint256 totalFee = deploymentFee + launchFee;

        _validatePresaleConfig(presaleConfig);

        // Pull $G fee
        feeToken.safeTransferFrom(msg.sender, treasury, totalFee);
        totalFeesCollected += totalFee;

        address projectToken = _deployProjectToken(tokenConfig, msg.sender);
        address escrow = _deployEscrow(projectToken);

        projectCount++;
        projectId = projectCount;

        projects[projectId] = Project({
            token: projectToken,
            creator: msg.sender,
            mode: LaunchMode.PRESALE,
            status: ProjectStatus.PENDING,
            escrow: escrow,
            totalRaised: 0,
            participants: 0,
            createdAt: block.timestamp,
            launchedAt: 0,
            reputationScore: 50,
            presaleConfig: presaleConfig
        });

        tokenToProject[projectToken] = projectId;

        emit ProjectCreated(projectId, msg.sender, LaunchMode.PRESALE, projectToken, escrow);

        if (presaleConfig.startTime <= block.timestamp) {
            _startPresale(projectId);
        }
    }

    function depositTokensToEscrow(uint256 projectId, uint256 amount)
        external nonReentrant projectExists(projectId) onlyProjectCreator(projectId)
    {
        Project storage project = projects[projectId];
        if (project.status != ProjectStatus.PENDING) revert NotPending();
        if (project.escrow == address(0)) revert NoBalance();
        IERC20(project.token).safeTransferFrom(msg.sender, project.escrow, amount);
        emit TokensDeposited(projectId, msg.sender, amount);
    }

    function getRequiredTokens(uint256 projectId)
        external view projectExists(projectId)
        returns (uint256 required, uint256 deposited)
    {
        Project storage project = projects[projectId];
        PresaleConfig storage config = project.presaleConfig;
        required = config.hardCap * config.presaleRate / 1 ether;
        deposited = project.escrow != address(0) ? IERC20(project.token).balanceOf(project.escrow) : 0;
    }

    function startPresale(uint256 projectId)
        external projectExists(projectId) onlyProjectCreator(projectId)
    {
        Project storage project = projects[projectId];
        if (project.status != ProjectStatus.PENDING) revert NotPending();
        if (block.timestamp < project.presaleConfig.startTime) revert TooEarly();
        PresaleConfig storage config = project.presaleConfig;
        uint256 requiredTokens = config.hardCap * config.presaleRate / 1 ether;
        uint256 escrowBalance = IERC20(project.token).balanceOf(project.escrow);
        if (escrowBalance < requiredTokens) revert InsufficientEscrowTokens();
        _startPresale(projectId);
    }

    /// @notice Contribute native ETH to a presale (platform % fee taken in ETH)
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
        uint256 newTotal = contrib.amount + msg.value;
        if (newTotal > config.maxContribution) revert ExceedsMaxContribution();
        if (project.totalRaised + msg.value > config.hardCap) revert ExceedsHardCap();

        // Platform fee in native ETH
        uint256 platformFee = (msg.value * platformFeePercent) / 100;
        uint256 netContribution = msg.value - platformFee;

        if (contrib.amount == 0) project.participants++;
        contrib.amount += netContribution;
        project.totalRaised += netContribution;
        totalVolume += msg.value;

        // Send platform fee to treasury in native ETH
        if (platformFee > 0) {
            (bool success, ) = payable(treasury).call{value: platformFee}("");
            require(success, "Platform fee transfer failed");
        }

        // Send contribution to escrow
        payable(project.escrow).transfer(netContribution);

        emit ContributionMade(projectId, msg.sender, netContribution, project.totalRaised);

        if (project.totalRaised >= config.hardCap) {
            _finalizePresale(projectId);
        }
    }

    function finalizePresale(uint256 projectId) external projectExists(projectId) {
        Project storage project = projects[projectId];
        if (project.status != ProjectStatus.PRESALE_ACTIVE) revert PresaleNotActive();
        if (block.timestamp <= project.presaleConfig.endTime &&
            project.totalRaised < project.presaleConfig.hardCap) revert CannotFinalizeYet();
        _finalizePresale(projectId);
    }

    function claimTokens(uint256 projectId) external nonReentrant projectExists(projectId) {
        Project storage project = projects[projectId];
        if (project.status != ProjectStatus.LAUNCHED) revert NotLaunched();
        Contribution storage contrib = contributions[projectId][msg.sender];
        if (contrib.amount == 0) revert NoContribution();
        if (contrib.refunded) revert AlreadyRefunded();
        uint256 tokenAmount = contrib.amount * project.presaleConfig.presaleRate / 1 ether;
        uint256 claimable = _calculateClaimable(projectId, msg.sender, tokenAmount);
        if (claimable <= contrib.claimed) revert NoContribution();
        uint256 toClaim = claimable - contrib.claimed;
        contrib.claimed = claimable;
        EscrowVaultBase(payable(project.escrow)).releaseTokens(msg.sender, toClaim);
        emit TokensClaimed(projectId, msg.sender, toClaim);
    }

    function requestRefund(uint256 projectId) external nonReentrant projectExists(projectId) {
        Project storage project = projects[projectId];
        if (project.status != ProjectStatus.FAILED) revert NotFailed();
        Contribution storage contrib = contributions[projectId][msg.sender];
        if (contrib.amount == 0) revert NoContribution();
        if (contrib.refunded) revert AlreadyRefunded();
        uint256 refundAmount = contrib.amount;
        contrib.refunded = true;
        EscrowVaultBase(payable(project.escrow)).releaseETH(msg.sender, refundAmount);
        emit RefundProcessed(projectId, msg.sender, refundAmount);
    }

    // ============================================================
    // ADMIN FUNCTIONS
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

    function setFeeToken(address _feeToken) external onlyOwner {
        if (_feeToken == address(0)) revert InvalidFeeToken();
        address oldToken = address(feeToken);
        feeToken = IERC20(_feeToken);
        emit FeeTokenUpdated(oldToken, _feeToken);
    }

    function setBlacklist(address user, bool status) external onlyOwner { blacklisted[user] = status; }
    function setUserTier(address user, uint8 tier) external onlyOwner { userTier[user] = tier; }
    function pause() external onlyOwner { _pause(); }
    function unpause() external onlyOwner { _unpause(); }

    /// @notice Withdraw native ETH held by factory (dust/stuck funds)
    function withdrawNative() external onlyOwner {
        uint256 balance = address(this).balance;
        if (balance == 0) revert NoBalance();
        (bool success, ) = payable(treasury).call{value: balance}("");
        require(success, "Withdrawal failed");
    }

    /// @notice Withdraw $G fees held by factory
    function withdrawFeeToken() external onlyOwner {
        uint256 balance = feeToken.balanceOf(address(this));
        if (balance == 0) revert NoBalance();
        feeToken.safeTransfer(treasury, balance);
    }

    function withdrawRaisedFunds(uint256 projectId)
        external nonReentrant projectExists(projectId) onlyProjectCreator(projectId)
    {
        Project storage project = projects[projectId];
        if (project.status != ProjectStatus.LAUNCHED) revert NotLaunched();
        if (creatorWithdrawn[projectId]) revert AlreadyWithdrawn();
        PresaleConfig storage config = project.presaleConfig;
        uint256 liquidityETH = (project.totalRaised * config.liquidityPercent) / 100;
        uint256 withdrawable = project.totalRaised - liquidityETH;
        if (withdrawable == 0) revert NothingToWithdraw();
        creatorWithdrawn[projectId] = true;
        EscrowVaultBase(payable(project.escrow)).releaseETH(project.creator, withdrawable);
        emit RaisedFundsWithdrawn(projectId, project.creator, withdrawable);
    }

    function adminWithdrawEscrow(uint256 projectId, bool withdrawTokens, bool withdrawETH)
        external onlyOwner projectExists(projectId)
    {
        Project storage project = projects[projectId];
        if (project.escrow == address(0)) revert NoBalance();
        EscrowVaultBase escrow = EscrowVaultBase(payable(project.escrow));
        uint256 tokenAmount = 0;
        uint256 ethAmount = 0;
        if (withdrawTokens) {
            tokenAmount = escrow.getTokenBalance();
            if (tokenAmount > 0) escrow.releaseTokens(treasury, tokenAmount);
        }
        if (withdrawETH) {
            ethAmount = escrow.getETHBalance();
            if (ethAmount > 0) escrow.releaseETH(treasury, ethAmount);
        }
        emit AdminEscrowWithdrawal(projectId, project.escrow, tokenAmount, ethAmount);
    }

    // ============================================================
    // VIEW FUNCTIONS
    // ============================================================

    function getProject(uint256 projectId) external view returns (Project memory) { return projects[projectId]; }
    function getContribution(uint256 projectId, address user) external view returns (Contribution memory) { return contributions[projectId][user]; }
    function getLiquidityPosition(uint256 projectId) external view returns (LiquidityPosition memory) { return liquidityPositions[projectId]; }
    function isWhitelisted(uint256 projectId, address user) external view returns (bool) { return whitelist[projectId][user]; }

    function getClaimableTokens(uint256 projectId, address user) external view returns (uint256) {
        Project storage project = projects[projectId];
        Contribution storage contrib = contributions[projectId][user];
        if (contrib.amount == 0 || contrib.refunded) return 0;
        uint256 tokenAmount = contrib.amount * project.presaleConfig.presaleRate / 1 ether;
        uint256 claimable = _calculateClaimable(projectId, user, tokenAmount);
        return claimable > contrib.claimed ? claimable - contrib.claimed : 0;
    }

    function getCreatorWithdrawable(uint256 projectId) external view returns (uint256 withdrawable, bool alreadyWithdrawn) {
        Project storage project = projects[projectId];
        alreadyWithdrawn = creatorWithdrawn[projectId];
        if (project.status != ProjectStatus.LAUNCHED || alreadyWithdrawn) return (0, alreadyWithdrawn);
        PresaleConfig storage config = project.presaleConfig;
        uint256 liquidityETH = (project.totalRaised * config.liquidityPercent) / 100;
        withdrawable = project.totalRaised - liquidityETH;
    }

    // ============================================================
    // INTERNAL FUNCTIONS
    // ============================================================

    function _deployProjectToken(TokenConfig memory config, address tokenOwner) internal returns (address) {
        bytes memory bytecode = abi.encodePacked(
            type(ProjectTokenBase).creationCode,
            abi.encode(
                config.name, config.symbol, config.decimals, config.totalSupply,
                config.maxSupply, config.mintable, config.burnable, config.pausable,
                config.burnOnTransferBps, config.taxOnTransferBps, config.taxReceiver,
                config.hasReflections, config.reflectionBps, tokenOwner
            )
        );
        address token;
        assembly { token := create(0, add(bytecode, 32), mload(bytecode)) }
        if (token == address(0)) revert TokenDeploymentFailed();
        return token;
    }

    function _deployEscrow(address token) internal returns (address) {
        bytes memory bytecode = abi.encodePacked(
            type(EscrowVaultBase).creationCode,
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
        if (config.endTime - config.startTime < MIN_PRESALE_DURATION) revert DurationTooShort();
        if (config.endTime - config.startTime > MAX_PRESALE_DURATION) revert DurationTooLong();
        if (config.liquidityPercent < 30 || config.liquidityPercent > 100) revert InvalidLiquidityPercent();
        if (config.liquidityLockDays * 1 days < MIN_LIQUIDITY_LOCK) revert LiquidityLockTooShort();
    }

    function _startPresale(uint256 projectId) internal {
        projects[projectId].status = ProjectStatus.PRESALE_ACTIVE;
        PresaleConfig storage c = projects[projectId].presaleConfig;
        emit PresaleStarted(projectId, c.softCap, c.hardCap, c.startTime, c.endTime);
    }

    function _finalizePresale(uint256 projectId) internal {
        Project storage project = projects[projectId];
        PresaleConfig storage config = project.presaleConfig;

        if (project.totalRaised >= config.softCap) {
            project.status = ProjectStatus.LAUNCHED;
            project.launchedAt = block.timestamp;
            uint256 liquidityETH = (project.totalRaised * config.liquidityPercent) / 100;
            uint256 liquidityTokens = liquidityETH * config.listingRate / 1 ether;
            liquidityPositions[projectId] = LiquidityPosition({
                token: project.token,
                tokenAmount: liquidityTokens,
                ethAmount: liquidityETH,
                lpTokens: liquidityTokens,
                lockUntil: block.timestamp + (config.liquidityLockDays * 1 days),
                burned: false
            });
            _updateReputation(project.creator, 10);
            emit ProjectLaunched(projectId, liquidityETH, config.liquidityLockDays);
        } else {
            project.status = ProjectStatus.FAILED;
            _updateReputation(project.creator, -5);
        }
    }

    function _calculateClaimable(uint256 projectId, address, uint256 totalTokens) internal view returns (uint256) {
        Project storage project = projects[projectId];
        PresaleConfig storage config = project.presaleConfig;
        if (config.vestingDuration == 0) return totalTokens;
        if (block.timestamp < project.launchedAt + config.vestingCliff) return 0;
        uint256 vestingStart = project.launchedAt + config.vestingCliff;
        uint256 elapsed = block.timestamp - vestingStart;
        if (elapsed >= config.vestingDuration) return totalTokens;
        return (totalTokens * elapsed) / config.vestingDuration;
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

    // Whitelist management
    function addToWhitelist(uint256 projectId, address[] calldata addresses) external projectExists(projectId) onlyProjectCreator(projectId) {
        for (uint256 i = 0; i < addresses.length; i++) whitelist[projectId][addresses[i]] = true;
    }
    function removeFromWhitelist(uint256 projectId, address[] calldata addresses) external projectExists(projectId) onlyProjectCreator(projectId) {
        for (uint256 i = 0; i < addresses.length; i++) whitelist[projectId][addresses[i]] = false;
    }

    receive() external payable {}
}

// ============================================================
// PROJECT TOKEN (Base) - Identical to Gravity version
// ============================================================

contract ProjectTokenBase is IERC20 {
    string public name;
    string public symbol;
    uint8 public immutable decimals;
    uint256 public totalSupply;
    uint256 public maxSupply;
    bool public mintable;
    bool public burnable;
    bool public pausable;
    bool public paused;
    uint256 public burnOnTransferBps;
    uint256 public taxOnTransferBps;
    address public taxReceiver;
    bool public hasReflections;
    uint256 public reflectionBps;
    address public owner;
    address public immutable factory;
    mapping(address => uint256) private _balances;
    mapping(address => mapping(address => uint256)) private _allowances;
    mapping(address => bool) public blacklisted;
    mapping(address => bool) public excludedFromFees;

    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);
    error NotOwner();
    error IsPaused();
    error IsBlacklisted();
    error NotMintable();
    error NotBurnable();
    error NotPausable();
    error ExceedsMaxSupply();
    error InsufficientBalance();
    error InsufficientAllowance();
    error ZeroAddress();

    modifier onlyOwner() { if (msg.sender != owner) revert NotOwner(); _; }
    modifier whenNotPaused() { if (paused && pausable) revert IsPaused(); _; }

    constructor(
        string memory _name, string memory _symbol, uint8 _decimals,
        uint256 _totalSupply, uint256 _maxSupply, bool _mintable,
        bool _burnable, bool _pausable, uint256 _burnBps, uint256 _taxBps,
        address _taxReceiver, bool _hasReflections, uint256 _reflectionBps, address _owner
    ) {
        if (_owner == address(0)) revert ZeroAddress();
        name = _name; symbol = _symbol; decimals = _decimals;
        totalSupply = _totalSupply; maxSupply = _maxSupply;
        mintable = _mintable; burnable = _burnable; pausable = _pausable;
        burnOnTransferBps = _burnBps; taxOnTransferBps = _taxBps;
        taxReceiver = _taxReceiver; hasReflections = _hasReflections;
        reflectionBps = _reflectionBps; owner = _owner; factory = msg.sender;
        _balances[_owner] = _totalSupply;
        excludedFromFees[_owner] = true;
        excludedFromFees[factory] = true;
        emit Transfer(address(0), _owner, _totalSupply);
    }

    function balanceOf(address account) public view override returns (uint256) { return _balances[account]; }
    function transfer(address to, uint256 amount) public override whenNotPaused returns (bool) { _transfer(msg.sender, to, amount); return true; }
    function allowance(address _o, address spender) public view override returns (uint256) { return _allowances[_o][spender]; }
    function approve(address spender, uint256 amount) public override returns (bool) { _allowances[msg.sender][spender] = amount; emit Approval(msg.sender, spender, amount); return true; }
    function transferFrom(address from, address to, uint256 amount) public override whenNotPaused returns (bool) {
        uint256 a = _allowances[from][msg.sender];
        if (a < amount) revert InsufficientAllowance();
        _allowances[from][msg.sender] = a - amount;
        _transfer(from, to, amount);
        return true;
    }

    function _transfer(address from, address to, uint256 amount) internal {
        if (blacklisted[from] || blacklisted[to]) revert IsBlacklisted();
        if (_balances[from] < amount) revert InsufficientBalance();
        uint256 burnAmt = 0; uint256 taxAmt = 0; uint256 transferAmt = amount;
        if (!excludedFromFees[from] && !excludedFromFees[to]) {
            if (burnOnTransferBps > 0) { burnAmt = (amount * burnOnTransferBps) / 10000; transferAmt -= burnAmt; }
            if (taxOnTransferBps > 0 && taxReceiver != address(0)) { taxAmt = (amount * taxOnTransferBps) / 10000; transferAmt -= taxAmt; _balances[taxReceiver] += taxAmt; emit Transfer(from, taxReceiver, taxAmt); }
        }
        _balances[from] -= amount; _balances[to] += transferAmt;
        if (burnAmt > 0) { totalSupply -= burnAmt; emit Transfer(from, address(0), burnAmt); }
        emit Transfer(from, to, transferAmt);
    }

    function mint(address to, uint256 amount) external onlyOwner {
        if (!mintable) revert NotMintable();
        if (maxSupply != 0 && totalSupply + amount > maxSupply) revert ExceedsMaxSupply();
        totalSupply += amount; _balances[to] += amount; emit Transfer(address(0), to, amount);
    }
    function burn(uint256 amount) external {
        if (!burnable) revert NotBurnable();
        if (_balances[msg.sender] < amount) revert InsufficientBalance();
        _balances[msg.sender] -= amount; totalSupply -= amount; emit Transfer(msg.sender, address(0), amount);
    }
    function setPaused(bool _paused) external onlyOwner { if (!pausable) revert NotPausable(); paused = _paused; }
    function setBlacklist(address account, bool status) external onlyOwner { blacklisted[account] = status; }
    function setExcludedFromFees(address account, bool status) external onlyOwner { excludedFromFees[account] = status; }
    function transferOwnership(address newOwner) external onlyOwner { if (newOwner == address(0)) revert ZeroAddress(); emit OwnershipTransferred(owner, newOwner); owner = newOwner; }
}

// ============================================================
// ESCROW VAULT (Base) - Uses ETH instead of G
// ============================================================

contract EscrowVaultBase {
    address public immutable token;
    address public immutable factory;

    error OnlyFactory();
    error TransferFailed();
    error ZeroAddress();

    constructor(address _token, address _factory) {
        if (_token == address(0)) revert ZeroAddress();
        if (_factory == address(0)) revert ZeroAddress();
        token = _token; factory = _factory;
    }

    modifier onlyFactory() { if (msg.sender != factory) revert OnlyFactory(); _; }

    function releaseTokens(address to, uint256 amount) external onlyFactory {
        bool success = IERC20(token).transfer(to, amount);
        if (!success) revert TransferFailed();
    }

    function releaseETH(address to, uint256 amount) external onlyFactory {
        if (to == address(0)) revert ZeroAddress();
        (bool success, ) = payable(to).call{value: amount}("");
        if (!success) revert TransferFailed();
    }

    function getTokenBalance() external view returns (uint256) { return IERC20(token).balanceOf(address(this)); }
    function getETHBalance() external view returns (uint256) { return address(this).balance; }

    receive() external payable {}
}
