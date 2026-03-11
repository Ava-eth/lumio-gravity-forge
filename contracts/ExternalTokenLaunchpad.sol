// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

/**
 * @title ExternalTokenLaunchpad
 * @author LUMIO
 * @notice Presale/ICO/IEO contract for EXTERNAL (already deployed) ERC-20 tokens.
 *         Does NOT deploy new tokens — creators bring their own token address.
 *
 *         Supported modes: PRESALE · ICO · IEO
 *
 *         Fund flow (native G currency):
 *           contributor → escrow (held) → creator (on success) / refund (on failure)
 *           platformFee  → treasury (immediately on contribution)
 *
 *         Token flow:
 *           creator → escrow (deposit before start) → contributors (claim / vested)
 */
contract ExternalTokenLaunchpad is Ownable, ReentrancyGuard, Pausable {
    using SafeERC20 for IERC20;

    // ──────────────────────────────────────────────
    // Enums
    // ──────────────────────────────────────────────

    enum LaunchMode   { PRESALE, ICO, IEO }
    enum SaleStatus   { PENDING, ACTIVE, SUCCESS, FAILED, CANCELLED }

    // ──────────────────────────────────────────────
    // Structs
    // ──────────────────────────────────────────────

    struct SaleConfig {
        address      token;              // External ERC-20 token address
        LaunchMode   mode;
        uint256      softCap;            // Min raise (wei, native G)
        uint256      hardCap;            // Max raise (wei, native G)
        uint256      minContribution;    // Per-wallet minimum
        uint256      maxContribution;    // Per-wallet maximum
        uint256      tokenPrice;         // Tokens per 1 ether of G contributed
        uint256      startTime;
        uint256      endTime;
        bool         whitelistEnabled;
        uint256      vestingCliff;       // Seconds after launch before vesting starts
        uint256      vestingDuration;    // Total vesting period (0 = instant claim)
        uint256      tgeUnlockBps;       // % unlocked at TGE (basis points, 10000 = 100%)
    }

    struct Sale {
        SaleConfig   config;
        SaleStatus   status;
        address      creator;
        uint256      totalRaised;        // Net contributions (after fee)
        uint256      participantCount;
        uint256      launchedAt;         // Timestamp when finalized as SUCCESS
        uint256      createdAt;
        bool         creatorWithdrawn;
    }

    struct Contribution {
        uint256 amount;          // Net G contributed (post-fee)
        uint256 claimed;         // Tokens already claimed
        bool    refunded;
    }

    // ──────────────────────────────────────────────
    // Constants
    // ──────────────────────────────────────────────

    uint256 public constant MIN_SALE_DURATION    = 1 hours;
    uint256 public constant MAX_SALE_DURATION    = 60 days;
    uint256 public constant MAX_PLATFORM_FEE_BPS = 2000;  // 20 %
    uint256 public constant BPS_DENOMINATOR      = 10000;

    // ──────────────────────────────────────────────
    // State
    // ──────────────────────────────────────────────

    address public treasury;

    /// @notice Platform fee in basis points (default 1000 = 10 %)
    uint256 public platformFeeBps = 1000;

    /// @notice Flat creation fee in native G (wei)
    uint256 public creationFee = 2000 ether;

    /// @notice All sales
    mapping(uint256 => Sale) public sales;
    uint256 public saleCount;

    /// @notice Contributions per sale per wallet
    mapping(uint256 => mapping(address => Contribution)) public contributions;

    /// @notice Whitelist per sale
    mapping(uint256 => mapping(address => bool)) public whitelist;

    /// @notice Blacklisted wallets (global)
    mapping(address => bool) public blacklisted;

    /// @notice Tracks deposited token balance per sale (explicit accounting)
    mapping(uint256 => uint256) public depositedTokens;

    // ──────────────────────────────────────────────
    // Events
    // ──────────────────────────────────────────────

    event SaleCreated(
        uint256 indexed saleId,
        address indexed creator,
        address indexed token,
        LaunchMode mode,
        uint256 softCap,
        uint256 hardCap,
        uint256 startTime,
        uint256 endTime
    );

    event TokensDeposited(uint256 indexed saleId, address indexed depositor, uint256 amount);
    event SaleStarted(uint256 indexed saleId);
    event ContributionMade(uint256 indexed saleId, address indexed contributor, uint256 netAmount, uint256 totalRaised);
    event SaleFinalized(uint256 indexed saleId, SaleStatus status);
    event TokensClaimed(uint256 indexed saleId, address indexed claimer, uint256 amount);
    event RefundProcessed(uint256 indexed saleId, address indexed contributor, uint256 amount);
    event RaisedFundsWithdrawn(uint256 indexed saleId, address indexed creator, uint256 amount);
    event SaleCancelled(uint256 indexed saleId);
    event WhitelistUpdated(uint256 indexed saleId, address[] addresses, bool status);
    event FeesUpdated(uint256 creationFee, uint256 platformFeeBps);
    event TreasuryUpdated(address indexed newTreasury);

    // ──────────────────────────────────────────────
    // Errors
    // ──────────────────────────────────────────────

    error ZeroAddress();
    error Blacklisted();
    error InvalidToken();
    error InvalidCaps();
    error InvalidContribLimits();
    error InvalidPrice();
    error InvalidTiming();
    error DurationOutOfRange();
    error InvalidVesting();
    error InsufficientFee();
    error SaleNotFound();
    error NotCreator();
    error WrongStatus();
    error NotStarted();
    error SaleEnded();
    error NotWhitelisted();
    error BelowMinContrib();
    error ExceedsMaxContrib();
    error ExceedsHardCap();
    error CannotFinalizeYet();
    error NoContribution();
    error AlreadyRefunded();
    error NothingToClaim();
    error AlreadyWithdrawn();
    error NothingToWithdraw();
    error InsufficientDeposit();
    error InvalidFeeBps();
    error TransferFailed();
    error TgeUnlockTooHigh();

    // ──────────────────────────────────────────────
    // Modifiers
    // ──────────────────────────────────────────────

    modifier notBlacklisted() {
        if (blacklisted[msg.sender]) revert Blacklisted();
        _;
    }

    modifier saleExists(uint256 saleId) {
        if (saleId == 0 || saleId > saleCount) revert SaleNotFound();
        _;
    }

    modifier onlyCreator(uint256 saleId) {
        if (sales[saleId].creator != msg.sender) revert NotCreator();
        _;
    }

    // ──────────────────────────────────────────────
    // Constructor
    // ──────────────────────────────────────────────

    constructor(address _treasury) Ownable(msg.sender) {
        if (_treasury == address(0)) revert ZeroAddress();
        treasury = _treasury;
    }

    // ════════════════════════════════════════════════
    //  SALE LIFECYCLE
    // ════════════════════════════════════════════════

    /**
     * @notice Create a new presale / ICO / IEO for an existing ERC-20 token.
     * @param cfg  Sale configuration (token address must be a deployed ERC-20).
     * @return saleId  The ID assigned to the new sale.
     *
     * @dev Creator pays `creationFee` in native G.
     *      Creator must later call `depositTokens()` before sale can go ACTIVE.
     */
    function createSale(SaleConfig calldata cfg)
        external
        payable
        nonReentrant
        whenNotPaused
        notBlacklisted
        returns (uint256 saleId)
    {
        // --- Fee ---
        if (msg.value < creationFee) revert InsufficientFee();

        // --- Validate token ---
        if (cfg.token == address(0)) revert InvalidToken();
        // Basic code-size check (not foolproof, but filters out EOAs)
        address tokenAddr = cfg.token;
        uint256 codeSize;
        assembly { codeSize := extcodesize(tokenAddr) } // solhint-disable-line no-inline-assembly
        if (codeSize == 0) revert InvalidToken();

        // --- Validate caps ---
        if (cfg.softCap == 0 || cfg.hardCap < cfg.softCap) revert InvalidCaps();

        // --- Validate contribution limits ---
        if (cfg.minContribution == 0 || cfg.maxContribution < cfg.minContribution) revert InvalidContribLimits();

        // --- Validate price ---
        if (cfg.tokenPrice == 0) revert InvalidPrice();

        // --- Validate timing ---
        if (cfg.startTime < block.timestamp) revert InvalidTiming();
        if (cfg.endTime <= cfg.startTime) revert InvalidTiming();
        uint256 duration = cfg.endTime - cfg.startTime;
        if (duration < MIN_SALE_DURATION || duration > MAX_SALE_DURATION) revert DurationOutOfRange();

        // --- Validate vesting ---
        if (cfg.tgeUnlockBps > BPS_DENOMINATOR) revert TgeUnlockTooHigh();
        if (cfg.vestingDuration > 0 && cfg.vestingCliff > cfg.vestingDuration) revert InvalidVesting();

        // --- Persist ---
        unchecked { saleCount++; }
        saleId = saleCount;

        sales[saleId] = Sale({
            config:           cfg,
            status:           SaleStatus.PENDING,
            creator:          msg.sender,
            totalRaised:      0,
            participantCount: 0,
            launchedAt:       0,
            createdAt:        block.timestamp,
            creatorWithdrawn: false
        });

        // --- Fee to treasury ---
        _sendNative(treasury, creationFee);

        // --- Refund excess ---
        uint256 excess = msg.value - creationFee;
        if (excess > 0) {
            _sendNative(msg.sender, excess);
        }

        emit SaleCreated(saleId, msg.sender, cfg.token, cfg.mode, cfg.softCap, cfg.hardCap, cfg.startTime, cfg.endTime);
    }

    /**
     * @notice Deposit sale tokens into escrow.
     * @dev Creator must `approve()` this contract before calling.
     *      Required deposit = hardCap * tokenPrice / 1 ether.
     */
    function depositTokens(uint256 saleId, uint256 amount)
        external
        nonReentrant
        saleExists(saleId)
        onlyCreator(saleId)
    {
        Sale storage sale = sales[saleId];
        if (sale.status != SaleStatus.PENDING) revert WrongStatus();
        if (amount == 0) revert InvalidPrice();

        uint256 balBefore = IERC20(sale.config.token).balanceOf(address(this));
        IERC20(sale.config.token).safeTransferFrom(msg.sender, address(this), amount);
        uint256 received = IERC20(sale.config.token).balanceOf(address(this)) - balBefore;
        depositedTokens[saleId] += received;

        emit TokensDeposited(saleId, msg.sender, amount);
    }

    /**
     * @notice Activate a sale once sufficient tokens are deposited and start time is reached.
     */
    function startSale(uint256 saleId)
        external
        saleExists(saleId)
        onlyCreator(saleId)
    {
        Sale storage sale = sales[saleId];
        if (sale.status != SaleStatus.PENDING) revert WrongStatus();
        if (block.timestamp < sale.config.startTime) revert NotStarted();

        uint256 required = _requiredTokens(sale.config);
        if (depositedTokens[saleId] < required) revert InsufficientDeposit();

        sale.status = SaleStatus.ACTIVE;
        emit SaleStarted(saleId);
    }

    /**
     * @notice Contribute native G to an active sale.
     */
    function contribute(uint256 saleId)
        external
        payable
        nonReentrant
        saleExists(saleId)
        notBlacklisted
    {
        Sale storage sale = sales[saleId];
        if (sale.status != SaleStatus.ACTIVE) revert WrongStatus();
        if (block.timestamp < sale.config.startTime) revert NotStarted();
        if (block.timestamp > sale.config.endTime) revert SaleEnded();
        if (msg.value < sale.config.minContribution) revert BelowMinContrib();

        if (sale.config.whitelistEnabled && !whitelist[saleId][msg.sender]) {
            revert NotWhitelisted();
        }

        Contribution storage contrib = contributions[saleId][msg.sender];
        uint256 newTotal = contrib.amount + msg.value; // Check against gross to be conservative
        // We compare against maxContribution using the gross amount (before fee)
        // to give users clarity on the cap they see in UI
        if (newTotal > sale.config.maxContribution) revert ExceedsMaxContrib();

        // Platform fee
        uint256 fee = (msg.value * platformFeeBps) / BPS_DENOMINATOR;
        uint256 net = msg.value - fee;

        if (sale.totalRaised + net > sale.config.hardCap) revert ExceedsHardCap();

        // State updates (CEI)
        if (contrib.amount == 0) {
            sale.participantCount++;
        }
        contrib.amount += net;
        sale.totalRaised += net;

        // External calls
        if (fee > 0) {
            _sendNative(treasury, fee);
        }

        emit ContributionMade(saleId, msg.sender, net, sale.totalRaised);

        // Auto-finalize on hard cap
        if (sale.totalRaised >= sale.config.hardCap) {
            _finalize(saleId);
        }
    }

    /**
     * @notice Finalize a sale after end time or when hard cap is hit.
     */
    function finalizeSale(uint256 saleId)
        external
        saleExists(saleId)
    {
        Sale storage sale = sales[saleId];
        if (sale.status != SaleStatus.ACTIVE) revert WrongStatus();
        if (block.timestamp <= sale.config.endTime && sale.totalRaised < sale.config.hardCap) {
            revert CannotFinalizeYet();
        }
        _finalize(saleId);
    }

    /**
     * @notice Creator cancels a PENDING sale and recovers deposited tokens.
     */
    function cancelSale(uint256 saleId)
        external
        nonReentrant
        saleExists(saleId)
        onlyCreator(saleId)
    {
        Sale storage sale = sales[saleId];
        if (sale.status != SaleStatus.PENDING) revert WrongStatus();

        sale.status = SaleStatus.CANCELLED;

        // Return deposited tokens
        uint256 deposited = depositedTokens[saleId];
        if (deposited > 0) {
            depositedTokens[saleId] = 0;
            IERC20(sale.config.token).safeTransfer(msg.sender, deposited);
        }

        emit SaleCancelled(saleId);
    }

    // ════════════════════════════════════════════════
    //  CLAIM & REFUND
    // ════════════════════════════════════════════════

    /**
     * @notice Claim purchased tokens (respects vesting schedule).
     */
    function claimTokens(uint256 saleId)
        external
        nonReentrant
        saleExists(saleId)
        notBlacklisted
    {
        Sale storage sale = sales[saleId];
        if (sale.status != SaleStatus.SUCCESS) revert WrongStatus();

        Contribution storage contrib = contributions[saleId][msg.sender];
        if (contrib.amount == 0) revert NoContribution();
        if (contrib.refunded) revert AlreadyRefunded();

        uint256 totalTokens = (contrib.amount * sale.config.tokenPrice) / 1 ether;
        uint256 vested = _vestedAmount(sale, totalTokens);
        if (vested <= contrib.claimed) revert NothingToClaim();

        uint256 toClaim = vested - contrib.claimed;
        contrib.claimed = vested;

        IERC20(sale.config.token).safeTransfer(msg.sender, toClaim);

        emit TokensClaimed(saleId, msg.sender, toClaim);
    }

    /**
     * @notice Request a refund if the sale FAILED (soft cap not reached).
     */
    function requestRefund(uint256 saleId)
        external
        nonReentrant
        saleExists(saleId)
    {
        Sale storage sale = sales[saleId];
        if (sale.status != SaleStatus.FAILED) revert WrongStatus();

        Contribution storage contrib = contributions[saleId][msg.sender];
        if (contrib.amount == 0) revert NoContribution();
        if (contrib.refunded) revert AlreadyRefunded();

        uint256 refundAmount = contrib.amount;
        contrib.refunded = true;

        _sendNative(msg.sender, refundAmount);

        emit RefundProcessed(saleId, msg.sender, refundAmount);
    }

    /**
     * @notice Creator withdraws raised funds after a successful sale.
     */
    function withdrawRaisedFunds(uint256 saleId)
        external
        nonReentrant
        saleExists(saleId)
        onlyCreator(saleId)
    {
        Sale storage sale = sales[saleId];
        if (sale.status != SaleStatus.SUCCESS) revert WrongStatus();
        if (sale.creatorWithdrawn) revert AlreadyWithdrawn();

        uint256 amount = sale.totalRaised;
        if (amount == 0) revert NothingToWithdraw();

        sale.creatorWithdrawn = true;

        _sendNative(msg.sender, amount);

        emit RaisedFundsWithdrawn(saleId, msg.sender, amount);
    }

    /**
     * @notice Creator recovers excess deposited tokens after a successful sale.
     *         (deposited - actually sold)
     */
    function withdrawExcessTokens(uint256 saleId)
        external
        nonReentrant
        saleExists(saleId)
        onlyCreator(saleId)
    {
        Sale storage sale = sales[saleId];
        if (sale.status != SaleStatus.SUCCESS) revert WrongStatus();

        uint256 soldTokens = (sale.totalRaised * sale.config.tokenPrice) / 1 ether;
        uint256 deposited = depositedTokens[saleId];
        uint256 excess = deposited > soldTokens ? deposited - soldTokens : 0;

        if (excess == 0) revert NothingToWithdraw();

        depositedTokens[saleId] = deposited - excess;
        IERC20(sale.config.token).safeTransfer(msg.sender, excess);
    }

    /**
     * @notice Creator recovers ALL deposited tokens after a FAILED sale.
     */
    function withdrawFailedTokens(uint256 saleId)
        external
        nonReentrant
        saleExists(saleId)
        onlyCreator(saleId)
    {
        Sale storage sale = sales[saleId];
        if (sale.status != SaleStatus.FAILED) revert WrongStatus();

        uint256 deposited = depositedTokens[saleId];
        if (deposited == 0) revert NothingToWithdraw();

        depositedTokens[saleId] = 0;
        IERC20(sale.config.token).safeTransfer(msg.sender, deposited);
    }

    // ════════════════════════════════════════════════
    //  WHITELIST
    // ════════════════════════════════════════════════

    function addToWhitelist(uint256 saleId, address[] calldata addrs)
        external
        saleExists(saleId)
        onlyCreator(saleId)
    {
        for (uint256 i; i < addrs.length; ) {
            whitelist[saleId][addrs[i]] = true;
            unchecked { i++; }
        }
        emit WhitelistUpdated(saleId, addrs, true);
    }

    function removeFromWhitelist(uint256 saleId, address[] calldata addrs)
        external
        saleExists(saleId)
        onlyCreator(saleId)
    {
        for (uint256 i; i < addrs.length; ) {
            whitelist[saleId][addrs[i]] = false;
            unchecked { i++; }
        }
        emit WhitelistUpdated(saleId, addrs, false);
    }

    // ════════════════════════════════════════════════
    //  ADMIN
    // ════════════════════════════════════════════════

    function setFees(uint256 _creationFee, uint256 _platformFeeBps) external onlyOwner {
        if (_platformFeeBps > MAX_PLATFORM_FEE_BPS) revert InvalidFeeBps();
        creationFee = _creationFee;
        platformFeeBps = _platformFeeBps;
        emit FeesUpdated(_creationFee, _platformFeeBps);
    }

    function setTreasury(address _treasury) external onlyOwner {
        if (_treasury == address(0)) revert ZeroAddress();
        treasury = _treasury;
        emit TreasuryUpdated(_treasury);
    }

    function setBlacklist(address user, bool status) external onlyOwner {
        blacklisted[user] = status;
    }

    function pause() external onlyOwner { _pause(); }
    function unpause() external onlyOwner { _unpause(); }

    /**
     * @notice Emergency: owner can force-fail an ACTIVE sale (e.g. scam detected).
     */
    function emergencyFailSale(uint256 saleId)
        external
        onlyOwner
        saleExists(saleId)
    {
        Sale storage sale = sales[saleId];
        if (sale.status != SaleStatus.ACTIVE && sale.status != SaleStatus.PENDING) revert WrongStatus();
        sale.status = SaleStatus.FAILED;
        emit SaleFinalized(saleId, SaleStatus.FAILED);
    }

    // ════════════════════════════════════════════════
    //  VIEW HELPERS
    // ════════════════════════════════════════════════

    function getSale(uint256 saleId) external view returns (Sale memory) {
        return sales[saleId];
    }

    function getContribution(uint256 saleId, address user) external view returns (Contribution memory) {
        return contributions[saleId][user];
    }

    function getRequiredTokens(uint256 saleId) external view saleExists(saleId) returns (uint256 required, uint256 deposited) {
        required = _requiredTokens(sales[saleId].config);
        deposited = depositedTokens[saleId];
    }

    function getClaimable(uint256 saleId, address user) external view returns (uint256) {
        Sale storage sale = sales[saleId];
        Contribution storage contrib = contributions[saleId][user];
        if (contrib.amount == 0 || contrib.refunded || sale.status != SaleStatus.SUCCESS) return 0;

        uint256 totalTokens = (contrib.amount * sale.config.tokenPrice) / 1 ether;
        uint256 vested = _vestedAmount(sale, totalTokens);
        return vested > contrib.claimed ? vested - contrib.claimed : 0;
    }

    function isWhitelisted(uint256 saleId, address user) external view returns (bool) {
        return whitelist[saleId][user];
    }

    // ════════════════════════════════════════════════
    //  INTERNALS
    // ════════════════════════════════════════════════

    function _finalize(uint256 saleId) internal {
        Sale storage sale = sales[saleId];

        if (sale.totalRaised >= sale.config.softCap) {
            sale.status = SaleStatus.SUCCESS;
            sale.launchedAt = block.timestamp;
        } else {
            sale.status = SaleStatus.FAILED;
        }

        emit SaleFinalized(saleId, sale.status);
    }

    function _requiredTokens(SaleConfig storage cfg) internal view returns (uint256) {
        return (cfg.hardCap * cfg.tokenPrice) / 1 ether;
    }

    function _vestedAmount(Sale storage sale, uint256 totalTokens) internal view returns (uint256) {
        SaleConfig storage cfg = sale.config;

        // No vesting → fully claimable
        if (cfg.vestingDuration == 0) {
            return totalTokens;
        }

        // TGE unlock
        uint256 tgeAmount = (totalTokens * cfg.tgeUnlockBps) / BPS_DENOMINATOR;
        uint256 vestingAmount = totalTokens - tgeAmount;

        // Cliff not passed
        if (block.timestamp < sale.launchedAt + cfg.vestingCliff) {
            return tgeAmount;
        }

        // Linear vesting
        uint256 vestStart = sale.launchedAt + cfg.vestingCliff;
        uint256 elapsed = block.timestamp - vestStart;

        if (elapsed >= cfg.vestingDuration) {
            return totalTokens;
        }

        return tgeAmount + (vestingAmount * elapsed) / cfg.vestingDuration;
    }

    /**
     * @dev Gas-safe native transfer using .call (no 2300 gas limit).
     */
    function _sendNative(address to, uint256 amount) internal {
        if (to == address(0)) revert ZeroAddress();
        (bool ok, ) = payable(to).call{value: amount}("");
        if (!ok) revert TransferFailed();
    }

    /// @notice Accept native G for contributions & fees
    receive() external payable {}
}
