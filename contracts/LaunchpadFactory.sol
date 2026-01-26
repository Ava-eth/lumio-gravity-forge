// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

/**
 * @title LaunchpadFactory
 * @notice The root contract of the LUMIO Launchpad ecosystem.
 * This factory governs token creation, presales, degen listings,
 * ICO/IDO/TGE events, escrow settlement, rewards, burns, and swaps.
 * 
 * All fees are paid in G token (native Gravity Chain currency).
 * Newly created project tokens are NEVER used to pay the platform.
 */
contract LaunchpadFactory is Ownable, ReentrancyGuard, Pausable {
    using SafeERC20 for IERC20;

    // ============================================================
    // CONSTANTS & IMMUTABLES
    // ============================================================
    
    /// @notice Minimum presale duration (1 hour)
    uint256 public constant MIN_PRESALE_DURATION = 1 hours;
    
    /// @notice Maximum presale duration (30 days)
    uint256 public constant MAX_PRESALE_DURATION = 30 days;
    
    /// @notice Minimum liquidity lock duration (30 days)
    uint256 public constant MIN_LIQUIDITY_LOCK = 30 days;

    // ============================================================
    // ENUMS
    // ============================================================
    
    /// @notice Launch modes available on the platform
    enum LaunchMode {
        DEPLOY_ONLY,    // Just deploy token, no launch features
        PRESALE,        // Traditional presale with soft/hard cap
        DEGEN,          // Instant price discovery, no presale
        ICO,            // Initial Coin Offering (structured)
        IDO,            // Initial DEX Offering
        TGE,            // Token Generation Event
        FAIR_LAUNCH     // No presale, direct listing
    }
    
    /// @notice Project status
    enum ProjectStatus {
        PENDING,        // Awaiting configuration
        PRESALE_ACTIVE, // Presale in progress
        PRESALE_ENDED,  // Presale completed
        LAUNCHED,       // Token is live
        FAILED,         // Did not meet soft cap
        CANCELLED       // Cancelled by creator
    }

    // ============================================================
    // STRUCTS
    // ============================================================
    
    /// @notice Token configuration for deployment
    struct TokenConfig {
        string name;
        string symbol;
        uint8 decimals;
        uint256 totalSupply;
        uint256 maxSupply;          // 0 = no max (unlimited minting if mintable)
        bool mintable;
        bool burnable;
        bool pausable;
        uint256 burnOnTransferBps;  // Burn % on transfer (basis points, 100 = 1%)
        uint256 taxOnTransferBps;   // Tax % on transfer (basis points)
        address taxReceiver;        // Where tax goes
        bool hasReflections;        // Enable holder rewards
        uint256 reflectionBps;      // Reflection % (basis points)
    }
    
    /// @notice Presale configuration
    struct PresaleConfig {
        uint256 softCap;            // Minimum to raise (in G)
        uint256 hardCap;            // Maximum to raise (in G)
        uint256 minContribution;    // Min per wallet
        uint256 maxContribution;    // Max per wallet
        uint256 presaleRate;        // Tokens per G in presale
        uint256 listingRate;        // Tokens per G at listing
        uint256 startTime;
        uint256 endTime;
        uint256 liquidityPercent;   // % of raised funds for liquidity
        uint256 liquidityLockDays;  // Days to lock liquidity
        bool whitelistEnabled;
        uint256 vestingCliff;       // Seconds before vesting starts
        uint256 vestingDuration;    // Total vesting duration
    }
    
    /// @notice Project information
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
        PresaleConfig presaleConfig;
    }
    
    /// @notice User contribution to a project
    struct Contribution {
        uint256 amount;
        uint256 claimed;
        bool refunded;
    }
    
    /// @notice Liquidity position
    struct LiquidityPosition {
        address token;
        uint256 tokenAmount;
        uint256 gAmount;
        uint256 lpTokens;
        uint256 lockUntil;
        bool burned;
    }
    
    /// @notice Vesting schedule
    struct VestingSchedule {
        address beneficiary;
        uint256 totalAmount;
        uint256 startTime;
        uint256 cliffDuration;
        uint256 vestingDuration;
        uint256 released;
        bool revoked;
    }

    // ============================================================
    // STATE VARIABLES
    // ============================================================
    
    /// @notice Treasury address for platform fees
    address public treasury;
    
    /// @notice Token deployment fee in G
    uint256 public deploymentFee = 2000 ether; // 2000 G
    
    /// @notice Launch fee in G (for presale/degen modes)
    uint256 public launchFee = 2000 ether; // 2000 G
    
    /// @notice Platform fee percentage on contributions (default 10%)
    uint256 public platformFeePercent = 10;
    
    /// @notice All deployed projects
    mapping(uint256 => Project) public projects;
    uint256 public projectCount;
    
    /// @notice Project ID by token address
    mapping(address => uint256) public tokenToProject;
    
    /// @notice User contributions per project
    mapping(uint256 => mapping(address => Contribution)) public contributions;
    
    /// @notice Whitelist per project
    mapping(uint256 => mapping(address => bool)) public whitelist;
    
    /// @notice Liquidity positions per project
    mapping(uint256 => LiquidityPosition) public liquidityPositions;
    
    /// @notice Vesting schedules
    mapping(uint256 => VestingSchedule[]) public vestingSchedules;
    
    /// @notice User tier based on G staking/badges
    mapping(address => uint8) public userTier;
    
    /// @notice Reputation score per project creator
    mapping(address => uint256) public creatorReputation;
    
    /// @notice Blacklisted addresses
    mapping(address => bool) public blacklisted;
    
    /// @notice Total platform volume
    uint256 public totalVolume;
    
    /// @notice Total fees collected
    uint256 public totalFeesCollected;
    
    /// @notice Track if creator has withdrawn raised funds
    mapping(uint256 => bool) public creatorWithdrawn;

    // ============================================================
    // EVENTS
    // ============================================================
    
    event TokenDeployed(
        uint256 indexed projectId,
        address indexed token,
        address indexed creator,
        string name,
        string symbol,
        uint256 totalSupply
    );
    
    event ProjectCreated(
        uint256 indexed projectId,
        address indexed creator,
        LaunchMode mode,
        address token,
        address escrow
    );
    
    event PresaleStarted(
        uint256 indexed projectId,
        uint256 softCap,
        uint256 hardCap,
        uint256 startTime,
        uint256 endTime
    );
    
    event ContributionMade(
        uint256 indexed projectId,
        address indexed contributor,
        uint256 amount,
        uint256 totalRaised
    );
    
    event TokensClaimed(
        uint256 indexed projectId,
        address indexed claimer,
        uint256 amount
    );
    
    event RefundProcessed(
        uint256 indexed projectId,
        address indexed contributor,
        uint256 amount
    );
    
    event ProjectLaunched(
        uint256 indexed projectId,
        uint256 liquidityAdded,
        uint256 lockDuration
    );
    
    event LiquidityAdded(
        uint256 indexed projectId,
        uint256 tokenAmount,
        uint256 gAmount,
        uint256 lpTokens
    );
    
    event LiquidityLocked(
        uint256 indexed projectId,
        uint256 lpTokens,
        uint256 lockUntil
    );
    
    event LiquidityBurned(
        uint256 indexed projectId,
        uint256 lpTokens
    );
    
    event SwapExecuted(
        address indexed user,
        address indexed tokenIn,
        address indexed tokenOut,
        uint256 amountIn,
        uint256 amountOut
    );
    
    event RewardsDistributed(
        uint256 indexed projectId,
        uint256 totalRewards,
        uint256 holders
    );
    
    event ReputationUpdated(
        address indexed creator,
        uint256 oldScore,
        uint256 newScore
    );
    
    event FeesUpdated(
        uint256 deploymentFee,
        uint256 launchFee
    );
    
    event PlatformFeeUpdated(uint256 newPercent);
    
    event TokensDeposited(
        uint256 indexed projectId,
        address indexed depositor,
        uint256 amount
    );
    
    event TreasuryUpdated(address indexed newTreasury);
    
    event UserTierUpdated(address indexed user, uint8 tier);
    
    event ProjectCancelled(uint256 indexed projectId);
    
    event DegenModeEnabled(uint256 indexed projectId, uint256 initialPrice);
    
    event RaisedFundsWithdrawn(
        uint256 indexed projectId,
        address indexed creator,
        uint256 amount
    );
    
    event AdminEscrowWithdrawal(
        uint256 indexed projectId,
        address indexed escrow,
        uint256 tokenAmount,
        uint256 gAmount
    );

    // ============================================================
    // CUSTOM ERRORS (Gas Optimized)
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
    error InvalidMode();
    error InvalidPrice();
    error InvalidAmount();
    error SameToken();
    error SlippageExceeded();
    error InvalidTokenAmount();
    error InvalidGAmount();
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
    
    constructor(address _treasury) Ownable(msg.sender) {
        if (_treasury == address(0)) revert InvalidTreasury();
        treasury = _treasury;
    }

    // ============================================================
    // TOKEN DEPLOYMENT (DEPLOY ONLY MODE)
    // ============================================================
    
    /**
     * @notice Deploy a new project token with standardized security
     * @param config Token configuration
     * @return projectToken The deployed token address
     */
    function deployToken(TokenConfig memory config)
        external
        payable
        nonReentrant
        whenNotPaused
        notBlacklisted
        returns (address projectToken)
    {
        if (msg.value < deploymentFee) revert InsufficientFee();
        if (bytes(config.name).length == 0) revert NameRequired();
        if (bytes(config.symbol).length == 0) revert SymbolRequired();
        if (config.totalSupply == 0) revert InvalidSupply();
        if (config.decimals < 6 || config.decimals > 18) revert InvalidDecimals();
        
        // Deploy the project token
        projectToken = _deployProjectToken(config, msg.sender);
        
        // Create project record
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
            reputationScore: 50, // Base score
            presaleConfig: PresaleConfig({
                softCap: 0,
                hardCap: 0,
                minContribution: 0,
                maxContribution: 0,
                presaleRate: 0,
                listingRate: 0,
                startTime: 0,
                endTime: 0,
                liquidityPercent: 0,
                liquidityLockDays: 0,
                whitelistEnabled: false,
                vestingCliff: 0,
                vestingDuration: 0
            })
        });
        
        tokenToProject[projectToken] = projectId;
        
        // Transfer fee to treasury
        _transferFee(deploymentFee);
        
        // Refund excess
        if (msg.value > deploymentFee) {
            payable(msg.sender).transfer(msg.value - deploymentFee);
        }
        
        emit TokenDeployed(
            projectId,
            projectToken,
            msg.sender,
            config.name,
            config.symbol,
            config.totalSupply
        );
        
        emit ProjectCreated(
            projectId,
            msg.sender,
            LaunchMode.DEPLOY_ONLY,
            projectToken,
            address(0)
        );
    }
    
    // ============================================================
    // PRESALE MODE
    // ============================================================
    
    /**
     * @notice Create a presale for a new token
     * @param tokenConfig Token configuration
     * @param presaleConfig Presale configuration
     * @return projectId The created project ID
     */
    function createPresale(
        TokenConfig memory tokenConfig,
        PresaleConfig memory presaleConfig
    )
        external
        payable
        nonReentrant
        whenNotPaused
        notBlacklisted
        returns (uint256 projectId)
    {
        uint256 totalFee = deploymentFee + launchFee;
        if (msg.value < totalFee) revert InsufficientFee();
        
        // Validate presale config
        _validatePresaleConfig(presaleConfig);
        
        // Deploy the project token - owned by deployer
        address projectToken = _deployProjectToken(tokenConfig, msg.sender);
        
        // Deploy escrow vault
        address escrow = _deployEscrow(projectToken);
        
        // Create project record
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
        
        // NOTE: Creator must call depositTokensToEscrow() before presale starts
        // Token is owned by creator who will transfer tokens to escrow
        
        // Transfer fee to treasury
        _transferFee(totalFee);
        
        // Refund excess
        if (msg.value > totalFee) {
            payable(msg.sender).transfer(msg.value - totalFee);
        }
        
        emit ProjectCreated(
            projectId,
            msg.sender,
            LaunchMode.PRESALE,
            projectToken,
            escrow
        );
        
        // Auto-start if startTime is now or past
        if (presaleConfig.startTime <= block.timestamp) {
            _startPresale(projectId);
        }
    }
    
    /**
     * @notice Deposit tokens to escrow for presale
     * @dev Creator must approve this contract before calling
     * @param projectId The project ID
     * @param amount Amount of tokens to deposit
     */
    function depositTokensToEscrow(uint256 projectId, uint256 amount)
        external
        nonReentrant
        projectExists(projectId)
        onlyProjectCreator(projectId)
    {
        Project storage project = projects[projectId];
        if (project.status != ProjectStatus.PENDING) revert NotPending();
        if (project.escrow == address(0)) revert NoBalance();
        
        // Transfer tokens from creator to escrow
        IERC20(project.token).safeTransferFrom(msg.sender, project.escrow, amount);
        
        emit TokensDeposited(projectId, msg.sender, amount);
    }
    
    /**
     * @notice Get required tokens for presale
     * @param projectId The project ID
     * @return required The amount of tokens required
     * @return deposited The amount already deposited
     */
    function getRequiredTokens(uint256 projectId) 
        external 
        view 
        projectExists(projectId)
        returns (uint256 required, uint256 deposited) 
    {
        Project storage project = projects[projectId];
        PresaleConfig storage config = project.presaleConfig;
        
        required = config.hardCap * config.presaleRate / 1 ether;
        deposited = project.escrow != address(0) 
            ? IERC20(project.token).balanceOf(project.escrow) 
            : 0;
    }
    
    /**
     * @notice Start a presale (auto-called if startTime reached)
     */
    function startPresale(uint256 projectId) 
        external 
        projectExists(projectId) 
        onlyProjectCreator(projectId) 
    {
        Project storage project = projects[projectId];
        if (project.status != ProjectStatus.PENDING) revert NotPending();
        if (block.timestamp < project.presaleConfig.startTime) revert TooEarly();
        
        // Verify sufficient tokens in escrow
        PresaleConfig storage config = project.presaleConfig;
        uint256 requiredTokens = config.hardCap * config.presaleRate / 1 ether;
        uint256 escrowBalance = IERC20(project.token).balanceOf(project.escrow);
        if (escrowBalance < requiredTokens) revert InsufficientEscrowTokens();
        
        _startPresale(projectId);
    }
    
    /**
     * @notice Contribute to a presale
     */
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
        
        // Whitelist check
        if (config.whitelistEnabled) {
            if (!whitelist[projectId][msg.sender]) revert NotWhitelisted();
        }
        
        Contribution storage contrib = contributions[projectId][msg.sender];
        uint256 newTotal = contrib.amount + msg.value;
        if (newTotal > config.maxContribution) revert ExceedsMaxContribution();
        if (project.totalRaised + msg.value > config.hardCap) revert ExceedsHardCap();
        
        // Platform fee
        uint256 platformFee = (msg.value * platformFeePercent) / 100;
        uint256 netContribution = msg.value - platformFee;
        
        // Update state
        if (contrib.amount == 0) {
            project.participants++;
        }
        contrib.amount += netContribution;
        project.totalRaised += netContribution;
        totalVolume += msg.value;
        
        // Transfer platform fee
        _transferFee(platformFee);
        
        // Transfer contribution to escrow
        payable(project.escrow).transfer(netContribution);
        
        emit ContributionMade(projectId, msg.sender, netContribution, project.totalRaised);
        
        // Auto-finalize if hard cap reached
        if (project.totalRaised >= config.hardCap) {
            _finalizePresale(projectId);
        }
    }
    
    /**
     * @notice Finalize presale (called after end time or when hard cap reached)
     */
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
    
    /**
     * @notice Claim tokens after presale (with vesting if configured)
     */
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
        
        uint256 tokenAmount = contrib.amount * project.presaleConfig.presaleRate / 1 ether;
        uint256 claimable = _calculateClaimable(projectId, msg.sender, tokenAmount);
        if (claimable <= contrib.claimed) revert NoContribution();
        
        uint256 toClaim = claimable - contrib.claimed;
        contrib.claimed = claimable;
        
        // Transfer from escrow using releaseTokens
        EscrowVault(payable(project.escrow)).releaseTokens(msg.sender, toClaim);
        
        emit TokensClaimed(projectId, msg.sender, toClaim);
    }
    
    /**
     * @notice Request refund if presale failed
     */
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
        
        // Refund from escrow using releaseG (no platform fee refund)
        EscrowVault(payable(project.escrow)).releaseG(msg.sender, refundAmount);
        
        emit RefundProcessed(projectId, msg.sender, refundAmount);
    }
    
    // ============================================================
    // DEGEN MODE
    // ============================================================
    
    /**
     * @notice Enable Degen Mode for instant trading
     * @param projectId The project to enable degen mode for
     * @param initialPriceInG Initial token price in G (wei)
     */
    function enableDegenMode(uint256 projectId, uint256 initialPriceInG)
        external
        projectExists(projectId)
        onlyProjectCreator(projectId)
    {
        Project storage project = projects[projectId];
        if (project.mode != LaunchMode.DEPLOY_ONLY && project.mode != LaunchMode.DEGEN) revert InvalidMode();
        if (project.status != ProjectStatus.LAUNCHED) revert NotLaunched();
        if (initialPriceInG == 0) revert InvalidPrice();
        require(initialPriceInG > 0, "Price must be > 0");
        
        project.mode = LaunchMode.DEGEN;
        
        emit DegenModeEnabled(projectId, initialPriceInG);
    }
    
    // ============================================================
    // SWAP ENGINE
    // ============================================================
    
    /**
     * @notice Swap tokens (simplified AMM)
     * @param tokenIn Token to sell
     * @param tokenOut Token to buy
     * @param amountIn Amount to sell
     * @param minAmountOut Minimum amount to receive (slippage protection)
     */
    function swap(
        address tokenIn,
        address tokenOut,
        uint256 amountIn,
        uint256 minAmountOut
    )
        external
        nonReentrant
        whenNotPaused
        notBlacklisted
        returns (uint256 amountOut)
    {
        if (amountIn == 0) revert InvalidAmount();
        if (tokenIn == tokenOut) revert SameToken();
        
        // Calculate output amount (simplified constant product)
        amountOut = _calculateSwapOutput(tokenIn, tokenOut, amountIn);
        if (amountOut < minAmountOut) revert SlippageExceeded();
        
        // Transfer tokens
        IERC20(tokenIn).safeTransferFrom(msg.sender, address(this), amountIn);
        IERC20(tokenOut).safeTransfer(msg.sender, amountOut);
        
        totalVolume += amountIn;
        
        emit SwapExecuted(msg.sender, tokenIn, tokenOut, amountIn, amountOut);
    }
    
    // ============================================================
    // LIQUIDITY
    // ============================================================
    
    /**
     * @notice Add liquidity for a project token
     */
    function addLiquidity(
        uint256 projectId,
        uint256 tokenAmount,
        uint256 lockDays
    )
        external
        payable
        nonReentrant
        projectExists(projectId)
        onlyProjectCreator(projectId)
    {
        if (tokenAmount == 0) revert InvalidTokenAmount();
        if (msg.value == 0) revert InvalidGAmount();
        if (lockDays < 30) revert LockTooShort();
        
        Project storage project = projects[projectId];
        
        // Transfer tokens
        IERC20(project.token).safeTransferFrom(msg.sender, address(this), tokenAmount);
        
        // Create liquidity position
        liquidityPositions[projectId] = LiquidityPosition({
            token: project.token,
            tokenAmount: tokenAmount,
            gAmount: msg.value,
            lpTokens: tokenAmount, // Simplified: LP = token amount
            lockUntil: block.timestamp + (lockDays * 1 days),
            burned: false
        });
        
        emit LiquidityAdded(projectId, tokenAmount, msg.value, tokenAmount);
        emit LiquidityLocked(projectId, tokenAmount, block.timestamp + (lockDays * 1 days));
    }
    
    /**
     * @notice Burn liquidity (permanent lock)
     */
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
        
        // Increase reputation for burning liquidity
        _updateReputation(projects[projectId].creator, 20);
    }
    
    // ============================================================
    // WHITELIST MANAGEMENT
    // ============================================================
    
    /**
     * @notice Add addresses to whitelist
     */
    function addToWhitelist(uint256 projectId, address[] calldata addresses)
        external
        projectExists(projectId)
        onlyProjectCreator(projectId)
    {
        for (uint256 i = 0; i < addresses.length; i++) {
            whitelist[projectId][addresses[i]] = true;
        }
    }
    
    /**
     * @notice Remove addresses from whitelist
     */
    function removeFromWhitelist(uint256 projectId, address[] calldata addresses)
        external
        projectExists(projectId)
        onlyProjectCreator(projectId)
    {
        for (uint256 i = 0; i < addresses.length; i++) {
            whitelist[projectId][addresses[i]] = false;
        }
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
        if (_percent > 50) revert InvalidFeePercent(); // Max 50%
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
    
    function pause() external onlyOwner {
        _pause();
    }
    
    function unpause() external onlyOwner {
        _unpause();
    }
    
    function withdrawTreasury() external onlyOwner {
        uint256 balance = address(this).balance;
        if (balance == 0) revert NoBalance();
        (bool success, ) = payable(treasury).call{value: balance}("");
        require(success, "Withdrawal failed");
    }
    
    /**
     * @notice Creator withdraws raised funds after successful presale
     * @param projectId The project to withdraw from
     */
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
        
        // Calculate withdrawable amount (total raised minus liquidity portion)
        uint256 liquidityG = (project.totalRaised * config.liquidityPercent) / 100;
        uint256 withdrawable = project.totalRaised - liquidityG;
        
        if (withdrawable == 0) revert NothingToWithdraw();
        
        creatorWithdrawn[projectId] = true;
        
        // Transfer from escrow to creator
        EscrowVault(payable(project.escrow)).releaseG(project.creator, withdrawable);
        
        emit RaisedFundsWithdrawn(projectId, project.creator, withdrawable);
    }
    
    /**
     * @notice Admin: Get all project escrow addresses with balances
     * @return projectIds Array of project IDs
     * @return escrows Array of escrow addresses
     * @return tokenBalances Array of token balances in each escrow
     * @return gBalances Array of G balances in each escrow
     */
    function getAllEscrows()
        external
        view
        returns (
            uint256[] memory projectIds,
            address[] memory escrows,
            uint256[] memory tokenBalances,
            uint256[] memory gBalances
        )
    {
        // Count escrows
        uint256 escrowCount = 0;
        for (uint256 i = 1; i <= projectCount; i++) {
            if (projects[i].escrow != address(0)) {
                escrowCount++;
            }
        }
        
        projectIds = new uint256[](escrowCount);
        escrows = new address[](escrowCount);
        tokenBalances = new uint256[](escrowCount);
        gBalances = new uint256[](escrowCount);
        
        uint256 index = 0;
        for (uint256 i = 1; i <= projectCount; i++) {
            if (projects[i].escrow != address(0)) {
                projectIds[index] = i;
                escrows[index] = projects[i].escrow;
                tokenBalances[index] = EscrowVault(payable(projects[i].escrow)).getTokenBalance();
                gBalances[index] = EscrowVault(payable(projects[i].escrow)).getGBalance();
                index++;
            }
        }
    }
    
    /**
     * @notice Admin: Emergency withdraw from a specific escrow
     * @param projectId The project escrow to withdraw from
     * @param withdrawTokens Whether to withdraw tokens
     * @param withdrawG Whether to withdraw G
     */
    function adminWithdrawEscrow(
        uint256 projectId,
        bool withdrawTokens,
        bool withdrawG
    )
        external
        onlyOwner
        projectExists(projectId)
    {
        Project storage project = projects[projectId];
        if (project.escrow == address(0)) revert NoBalance();
        
        EscrowVault escrow = EscrowVault(payable(project.escrow));
        
        uint256 tokenAmount = 0;
        uint256 gAmount = 0;
        
        if (withdrawTokens) {
            tokenAmount = escrow.getTokenBalance();
            if (tokenAmount > 0) {
                escrow.releaseTokens(treasury, tokenAmount);
            }
        }
        
        if (withdrawG) {
            gAmount = escrow.getGBalance();
            if (gAmount > 0) {
                escrow.releaseG(treasury, gAmount);
            }
        }
        
        emit AdminEscrowWithdrawal(projectId, project.escrow, tokenAmount, gAmount);
    }
    
    // ============================================================
    // VIEW FUNCTIONS
    // ============================================================
    
    function getProject(uint256 projectId) external view returns (Project memory) {
        return projects[projectId];
    }
    
    function getContribution(uint256 projectId, address user) external view returns (Contribution memory) {
        return contributions[projectId][user];
    }
    
    function getLiquidityPosition(uint256 projectId) external view returns (LiquidityPosition memory) {
        return liquidityPositions[projectId];
    }
    
    function isWhitelisted(uint256 projectId, address user) external view returns (bool) {
        return whitelist[projectId][user];
    }
    
    function getClaimableTokens(uint256 projectId, address user) external view returns (uint256) {
        Project storage project = projects[projectId];
        Contribution storage contrib = contributions[projectId][user];
        
        if (contrib.amount == 0 || contrib.refunded) return 0;
        
        uint256 tokenAmount = contrib.amount * project.presaleConfig.presaleRate / 1 ether;
        uint256 claimable = _calculateClaimable(projectId, user, tokenAmount);
        
        return claimable > contrib.claimed ? claimable - contrib.claimed : 0;
    }
    
    /**
     * @notice Get the amount a creator can withdraw from a project
     * @param projectId The project ID
     * @return withdrawable Amount available to withdraw
     * @return alreadyWithdrawn Whether creator has already withdrawn
     */
    function getCreatorWithdrawable(uint256 projectId) 
        external 
        view 
        returns (uint256 withdrawable, bool alreadyWithdrawn) 
    {
        Project storage project = projects[projectId];
        alreadyWithdrawn = creatorWithdrawn[projectId];
        
        if (project.status != ProjectStatus.LAUNCHED || alreadyWithdrawn) {
            return (0, alreadyWithdrawn);
        }
        
        PresaleConfig storage config = project.presaleConfig;
        uint256 liquidityG = (project.totalRaised * config.liquidityPercent) / 100;
        withdrawable = project.totalRaised - liquidityG;
    }
    
    /**
     * @notice Get escrow info for a project
     * @param projectId The project ID
     * @return escrowAddress The escrow contract address
     * @return tokenBalance Token balance in escrow
     * @return gBalance G balance in escrow
     */
    function getEscrowInfo(uint256 projectId)
        external
        view
        returns (address escrowAddress, uint256 tokenBalance, uint256 gBalance)
    {
        Project storage project = projects[projectId];
        escrowAddress = project.escrow;
        
        if (escrowAddress != address(0)) {
            EscrowVault escrow = EscrowVault(payable(escrowAddress));
            tokenBalance = escrow.getTokenBalance();
            gBalance = escrow.getGBalance();
        }
    }
    
    // ============================================================
    // INTERNAL FUNCTIONS
    // ============================================================
    
    function _deployProjectToken(TokenConfig memory config, address owner) internal returns (address) {
        // Deploy ProjectToken contract (simplified - would deploy actual contract)
        // For now, return a placeholder that would be replaced with actual deployment
        bytes memory bytecode = abi.encodePacked(
            type(ProjectToken).creationCode,
            abi.encode(
                config.name,
                config.symbol,
                config.decimals,
                config.totalSupply,
                config.maxSupply,
                config.mintable,
                config.burnable,
                config.pausable,
                config.burnOnTransferBps,
                config.taxOnTransferBps,
                config.taxReceiver,
                config.hasReflections,
                config.reflectionBps,
                owner
            )
        );
        
        address token;
        assembly {
            token := create(0, add(bytecode, 32), mload(bytecode))
        }
        if (token == address(0)) revert TokenDeploymentFailed();
        
        return token;
    }
    
    function _deployEscrow(address token) internal returns (address) {
        // Deploy EscrowVault contract
        bytes memory bytecode = abi.encodePacked(
            type(EscrowVault).creationCode,
            abi.encode(token, address(this))
        );
        
        address escrow;
        assembly {
            escrow := create(0, add(bytecode, 32), mload(bytecode))
        }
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
        Project storage project = projects[projectId];
        project.status = ProjectStatus.PRESALE_ACTIVE;
        
        emit PresaleStarted(
            projectId,
            project.presaleConfig.softCap,
            project.presaleConfig.hardCap,
            project.presaleConfig.startTime,
            project.presaleConfig.endTime
        );
    }
    
    function _finalizePresale(uint256 projectId) internal {
        Project storage project = projects[projectId];
        PresaleConfig storage config = project.presaleConfig;
        
        if (project.totalRaised >= config.softCap) {
            // Success - launch the token
            project.status = ProjectStatus.LAUNCHED;
            project.launchedAt = block.timestamp;
            
            // Add liquidity
            uint256 liquidityG = (project.totalRaised * config.liquidityPercent) / 100;
            uint256 liquidityTokens = liquidityG * config.listingRate / 1 ether;
            
            liquidityPositions[projectId] = LiquidityPosition({
                token: project.token,
                tokenAmount: liquidityTokens,
                gAmount: liquidityG,
                lpTokens: liquidityTokens,
                lockUntil: block.timestamp + (config.liquidityLockDays * 1 days),
                burned: false
            });
            
            // Update reputation
            _updateReputation(project.creator, 10);
            
            emit ProjectLaunched(projectId, liquidityG, config.liquidityLockDays);
        } else {
            // Failed - enable refunds
            project.status = ProjectStatus.FAILED;
            
            // Decrease reputation
            _updateReputation(project.creator, -5);
        }
        
        project.status = project.totalRaised >= config.softCap 
            ? ProjectStatus.LAUNCHED 
            : ProjectStatus.FAILED;
    }
    
    function _calculateClaimable(
        uint256 projectId,
        address user,
        uint256 totalTokens
    ) internal view returns (uint256) {
        Project storage project = projects[projectId];
        PresaleConfig storage config = project.presaleConfig;
        
        // No vesting
        if (config.vestingDuration == 0) {
            return totalTokens;
        }
        
        // Cliff not reached
        if (block.timestamp < project.launchedAt + config.vestingCliff) {
            return 0;
        }
        
        // Calculate vested amount
        uint256 vestingStart = project.launchedAt + config.vestingCliff;
        uint256 elapsed = block.timestamp - vestingStart;
        
        if (elapsed >= config.vestingDuration) {
            return totalTokens;
        }
        
        return (totalTokens * elapsed) / config.vestingDuration;
    }
    
    function _calculateSwapOutput(
        address tokenIn,
        address tokenOut,
        uint256 amountIn
    ) internal view returns (uint256) {
        // Simplified: would implement actual AMM logic
        // For now, use 1:1 with 0.3% fee
        uint256 fee = (amountIn * 3) / 1000;
        return amountIn - fee;
    }
    
    function _transferFee(uint256 amount) internal {
        if (amount > 0) {
            // CEI: Update state before external call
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
// PROJECT TOKEN CONTRACT (Embedded for deployment)
// ============================================================

contract ProjectToken is IERC20 {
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
    
    // Transfer and Approval events inherited from IERC20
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
    
    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }
    
    modifier whenNotPaused() {
        if (paused && pausable) revert IsPaused();
        _;
    }
    
    constructor(
        string memory _name,
        string memory _symbol,
        uint8 _decimals,
        uint256 _totalSupply,
        uint256 _maxSupply,
        bool _mintable,
        bool _burnable,
        bool _pausable,
        uint256 _burnOnTransferBps,
        uint256 _taxOnTransferBps,
        address _taxReceiver,
        bool _hasReflections,
        uint256 _reflectionBps,
        address _owner
    ) {
        if (_owner == address(0)) revert ZeroAddress();
        name = _name;
        symbol = _symbol;
        decimals = _decimals;
        totalSupply = _totalSupply;
        maxSupply = _maxSupply;
        mintable = _mintable;
        burnable = _burnable;
        pausable = _pausable;
        burnOnTransferBps = _burnOnTransferBps;
        taxOnTransferBps = _taxOnTransferBps;
        taxReceiver = _taxReceiver;
        hasReflections = _hasReflections;
        reflectionBps = _reflectionBps;
        owner = _owner;
        factory = msg.sender;
        
        _balances[_owner] = _totalSupply;
        excludedFromFees[_owner] = true;
        excludedFromFees[factory] = true;
        
        emit Transfer(address(0), _owner, _totalSupply);
    }
    
    function balanceOf(address account) public view override returns (uint256) {
        return _balances[account];
    }
    
    function transfer(address to, uint256 amount) public override whenNotPaused returns (bool) {
        _transfer(msg.sender, to, amount);
        return true;
    }
    
    function allowance(address _owner, address spender) public view override returns (uint256) {
        return _allowances[_owner][spender];
    }
    
    function approve(address spender, uint256 amount) public override returns (bool) {
        _allowances[msg.sender][spender] = amount;
        emit Approval(msg.sender, spender, amount);
        return true;
    }
    
    function transferFrom(address from, address to, uint256 amount) public override whenNotPaused returns (bool) {
        uint256 currentAllowance = _allowances[from][msg.sender];
        if (currentAllowance < amount) revert InsufficientAllowance();
        _allowances[from][msg.sender] = currentAllowance - amount;
        _transfer(from, to, amount);
        return true;
    }
    
    function _transfer(address from, address to, uint256 amount) internal {
        if (blacklisted[from] || blacklisted[to]) revert IsBlacklisted();
        if (_balances[from] < amount) revert InsufficientBalance();
        
        uint256 burnAmount = 0;
        uint256 taxAmount = 0;
        uint256 transferAmount = amount;
        
        if (!excludedFromFees[from] && !excludedFromFees[to]) {
            // Apply burn
            if (burnOnTransferBps > 0) {
                burnAmount = (amount * burnOnTransferBps) / 10000;
                transferAmount -= burnAmount;
            }
            
            // Apply tax
            if (taxOnTransferBps > 0 && taxReceiver != address(0)) {
                taxAmount = (amount * taxOnTransferBps) / 10000;
                transferAmount -= taxAmount;
                _balances[taxReceiver] += taxAmount;
                emit Transfer(from, taxReceiver, taxAmount);
            }
        }
        
        _balances[from] -= amount;
        _balances[to] += transferAmount;
        
        if (burnAmount > 0) {
            totalSupply -= burnAmount;
            emit Transfer(from, address(0), burnAmount);
        }
        
        emit Transfer(from, to, transferAmount);
    }
    
    function mint(address to, uint256 amount) external onlyOwner {
        if (!mintable) revert NotMintable();
        if (maxSupply != 0 && totalSupply + amount > maxSupply) revert ExceedsMaxSupply();
        
        totalSupply += amount;
        _balances[to] += amount;
        emit Transfer(address(0), to, amount);
    }
    
    function burn(uint256 amount) external {
        if (!burnable) revert NotBurnable();
        if (_balances[msg.sender] < amount) revert InsufficientBalance();
        
        _balances[msg.sender] -= amount;
        totalSupply -= amount;
        emit Transfer(msg.sender, address(0), amount);
    }
    
    function setPaused(bool _paused) external onlyOwner {
        if (!pausable) revert NotPausable();
        paused = _paused;
    }
    
    function setBlacklist(address account, bool status) external onlyOwner {
        blacklisted[account] = status;
    }
    
    function setExcludedFromFees(address account, bool status) external onlyOwner {
        excludedFromFees[account] = status;
    }
    
    function transferOwnership(address newOwner) external onlyOwner {
        if (newOwner == address(0)) revert ZeroAddress();
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }
}

// ============================================================
// ESCROW VAULT CONTRACT (Embedded for deployment)
// ============================================================

contract EscrowVault {
    address public immutable token;
    address public immutable factory;
    
    error OnlyFactory();
    error TransferFailed();
    error ZeroAddress();
    
    constructor(address _token, address _factory) {
        if (_token == address(0)) revert ZeroAddress();
        if (_factory == address(0)) revert ZeroAddress();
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
    
    function getTokenBalance() external view returns (uint256) {
        return IERC20(token).balanceOf(address(this));
    }
    
    function getGBalance() external view returns (uint256) {
        return address(this).balance;
    }
    
    receive() external payable {}
}
