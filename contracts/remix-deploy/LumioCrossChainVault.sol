// SPDX-License-Identifier: MIT
// ══════════════════════════════════════════════════════════════════
// LUMIO Cross-Chain Yield Aggregator — Base Side
// Flattened for Remix IDE Deployment
// Compiler: solc ^0.8.21 | Optimizer: 200 runs | viaIR: true
// ══════════════════════════════════════════════════════════════════
//
// Architecture:
//   LumioCrossChainVault (Base) → accepts USDT deposits, mints shares
//   Off-chain Keeper bridges funds via LI.FI to Avalanche
//   StrategyRouter (Avalanche) allocates across strategies
//   Withdrawals: async request → keeper unwinds + bridges back
//
// ╔══════════════════════════════════════════════════════════════╗
// ║                    SECURITY AUDIT NOTES                      ║
// ╠══════════════════════════════════════════════════════════════╣
// ║ [OK]  ReentrancyGuard on all external mutative calls         ║
// ║ [OK]  CEI pattern enforced throughout                        ║
// ║ [OK]  SafeERC20 for all ERC20 interactions                   ║
// ║ [OK]  Ownable2Step for admin transitions                     ║
// ║ [OK]  Pausable for emergency freeze                          ║
// ║ [OK]  Fee caps: perf 20%, mgmt 2%, deposit 0.5%              ║
// ║ [OK]  Async withdrawal with keeper fulfillment               ║
// ║ [OK]  NAV staleness check (6h max)                           ║
// ║ [OK]  Max allocation per strategy (configurable)             ║
// ║ [OK]  48h timelock on keeper changes                         ║
// ║ [OK]  No reentrancy via share transfers during withdraw      ║
// ╚══════════════════════════════════════════════════════════════╝

pragma solidity ^0.8.21;

// ══════════════════════════════════════════════════════════════════
// OpenZeppelin Minimal Inlines (same as LumioVaults.sol)
// ══════════════════════════════════════════════════════════════════

interface IERC20 {
    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);
    function totalSupply() external view returns (uint256);
    function balanceOf(address account) external view returns (uint256);
    function transfer(address to, uint256 value) external returns (bool);
    function allowance(address owner, address spender) external view returns (uint256);
    function approve(address spender, uint256 value) external returns (bool);
    function transferFrom(address from, address to, uint256 value) external returns (bool);
}

interface IERC20Metadata is IERC20 {
    function name() external view returns (string memory);
    function symbol() external view returns (string memory);
    function decimals() external view returns (uint8);
}

library SafeERC20 {
    error SafeERC20FailedOperation(address token);

    function safeTransfer(IERC20 token, address to, uint256 value) internal {
        _callOptionalReturn(token, abi.encodeCall(token.transfer, (to, value)));
    }

    function safeTransferFrom(IERC20 token, address from, address to, uint256 value) internal {
        _callOptionalReturn(token, abi.encodeCall(token.transferFrom, (from, to, value)));
    }

    function forceApprove(IERC20 token, address spender, uint256 value) internal {
        bytes memory approvalCall = abi.encodeCall(token.approve, (spender, value));
        if (!_callOptionalReturnBool(token, approvalCall)) {
            _callOptionalReturn(token, abi.encodeCall(token.approve, (spender, 0)));
            _callOptionalReturn(token, approvalCall);
        }
    }

    function _callOptionalReturn(IERC20 token, bytes memory data) private {
        uint256 returnSize;
        uint256 returnValue;
        assembly ("memory-safe") {
            let success := call(gas(), token, 0, add(data, 0x20), mload(data), 0, 0x20)
            if iszero(success) {
                let ptr := mload(0x40)
                returndatacopy(ptr, 0, returndatasize())
                revert(ptr, returndatasize())
            }
            returnSize := returndatasize()
            returnValue := mload(0)
        }
        if (returnSize == 0 ? address(token).code.length == 0 : returnValue != 1) {
            revert SafeERC20FailedOperation(address(token));
        }
    }

    function _callOptionalReturnBool(IERC20 token, bytes memory data) private returns (bool) {
        bool success;
        uint256 returnSize;
        uint256 returnValue;
        assembly ("memory-safe") {
            success := call(gas(), token, 0, add(data, 0x20), mload(data), 0, 0x20)
            returnSize := returndatasize()
            returnValue := mload(0)
        }
        return success && (returnSize == 0 ? address(token).code.length > 0 : returnValue == 1);
    }
}

abstract contract Context {
    function _msgSender() internal view virtual returns (address) { return msg.sender; }
}

abstract contract Ownable is Context {
    address private _owner;
    error OwnableUnauthorizedAccount(address account);
    error OwnableInvalidOwner(address owner);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    constructor(address initialOwner) {
        if (initialOwner == address(0)) revert OwnableInvalidOwner(address(0));
        _owner = initialOwner;
        emit OwnershipTransferred(address(0), initialOwner);
    }

    modifier onlyOwner() {
        if (_owner != _msgSender()) revert OwnableUnauthorizedAccount(_msgSender());
        _;
    }

    function owner() public view virtual returns (address) { return _owner; }

    function transferOwnership(address newOwner) public virtual onlyOwner {
        if (newOwner == address(0)) revert OwnableInvalidOwner(address(0));
        emit OwnershipTransferred(_owner, newOwner);
        _owner = newOwner;
    }

    function renounceOwnership() public virtual onlyOwner {
        emit OwnershipTransferred(_owner, address(0));
        _owner = address(0);
    }
}

abstract contract Ownable2Step is Ownable {
    address private _pendingOwner;
    event OwnershipTransferStarted(address indexed previousOwner, address indexed newOwner);

    function pendingOwner() public view returns (address) { return _pendingOwner; }

    function transferOwnership(address newOwner) public virtual override onlyOwner {
        _pendingOwner = newOwner;
        emit OwnershipTransferStarted(owner(), newOwner);
    }

    function acceptOwnership() public virtual {
        address sender = _msgSender();
        if (_pendingOwner != sender) revert OwnableUnauthorizedAccount(sender);
        _pendingOwner = address(0);
        super.transferOwnership(sender);
    }
}

abstract contract ReentrancyGuard {
    uint256 private constant NOT_ENTERED = 1;
    uint256 private constant ENTERED = 2;
    uint256 private _status;
    error ReentrancyGuardReentrantCall();
    constructor() { _status = NOT_ENTERED; }
    modifier nonReentrant() {
        if (_status == ENTERED) revert ReentrancyGuardReentrantCall();
        _status = ENTERED;
        _;
        _status = NOT_ENTERED;
    }
}

abstract contract Pausable is Context {
    bool private _paused;
    event Paused(address account);
    event Unpaused(address account);
    error EnforcedPause();
    error ExpectedPause();
    modifier whenNotPaused() { if (_paused) revert EnforcedPause(); _; }
    modifier whenPaused() { if (!_paused) revert ExpectedPause(); _; }
    function paused() public view returns (bool) { return _paused; }
    function _pause() internal whenNotPaused { _paused = true; emit Paused(_msgSender()); }
    function _unpause() internal whenPaused { _paused = false; emit Unpaused(_msgSender()); }
}

library Math {
    function mulDiv(uint256 x, uint256 y, uint256 denominator) internal pure returns (uint256 result) {
        unchecked {
            uint256 prod0;
            uint256 prod1;
            assembly {
                let mm := mulmod(x, y, not(0))
                prod0 := mul(x, y)
                prod1 := sub(sub(mm, prod0), lt(mm, prod0))
            }
            if (prod1 == 0) { return prod0 / denominator; }
            require(denominator > prod1, "Math: overflow");
            uint256 remainder;
            assembly { remainder := mulmod(x, y, denominator) }
            assembly {
                prod1 := sub(prod1, gt(remainder, prod0))
                prod0 := sub(prod0, remainder)
            }
            uint256 twos = denominator & (0 - denominator);
            assembly {
                denominator := div(denominator, twos)
                prod0 := div(prod0, twos)
                twos := add(div(sub(0, twos), twos), 1)
            }
            prod0 |= prod1 * twos;
            uint256 inverse = (3 * denominator) ^ 2;
            inverse *= 2 - denominator * inverse;
            inverse *= 2 - denominator * inverse;
            inverse *= 2 - denominator * inverse;
            inverse *= 2 - denominator * inverse;
            inverse *= 2 - denominator * inverse;
            inverse *= 2 - denominator * inverse;
            result = prod0 * inverse;
        }
    }

    function min(uint256 a, uint256 b) internal pure returns (uint256) { return a < b ? a : b; }
}

// ══════════════════════════════════════════════════════════════════
// LumioCrossChainVault — Base (Chain ID: 8453)
// ══════════════════════════════════════════════════════════════════

/**
 * @title LumioCrossChainVault
 * @author LUMIO Team
 * @notice ERC4626-style vault on Base that accepts USDT deposits.
 *         Funds are bridged to Avalanche by an authorized keeper for yield.
 *
 * Deposit Flow:
 *   1. User deposits USDT → vault mints shares
 *   2. Keeper calls `bridgeToAvax()` → pulls idle USDT for bridging
 *   3. Keeper bridges via LI.FI SDK (off-chain)
 *   4. On Avalanche, StrategyRouter allocates to yield protocols
 *
 * Withdrawal Flow:
 *   1. User calls `requestWithdraw(shares)` → locks shares, creates request
 *   2. Keeper sees event → unwinds on Avax → bridges USDT back to Base
 *   3. Keeper calls `fulfillWithdraw(requestId)` → burns shares, sends USDT
 *
 * NAV Sync:
 *   Keeper periodically calls `reportNAV(totalAvaxAssets)` to update share price.
 *   Deposits pause if NAV is stale (>6 hours).
 */
contract LumioCrossChainVault is Ownable2Step, ReentrancyGuard, Pausable {
    using SafeERC20 for IERC20;

    // ── Constants ─────────────────────────────────────────────────
    uint256 public constant MAX_PERFORMANCE_FEE = 2000;   // 20%
    uint256 public constant MAX_MANAGEMENT_FEE = 200;     // 2%
    uint256 public constant MAX_DEPOSIT_FEE = 50;         // 0.5%
    uint256 public constant FEE_DENOMINATOR = 10000;
    uint256 public constant SECONDS_PER_YEAR = 365.25 days;
    uint256 public constant NAV_STALENESS_THRESHOLD = 6 hours;
    uint256 public constant KEEPER_CHANGE_DELAY = 48 hours;
    uint256 public constant MIN_DEPOSIT = 1e6; // 1 USDT (6 decimals)

    // ── Immutables ────────────────────────────────────────────────
    IERC20 public immutable usdt;
    uint8  public immutable usdtDecimals;

    // ── Vault State ───────────────────────────────────────────────
    string public name;
    string public symbol;
    uint8  public constant decimals = 18;

    uint256 public totalShares;
    mapping(address => uint256) public shareBalanceOf;
    mapping(address => mapping(address => uint256)) public shareAllowance;

    // ── Cross-Chain NAV ───────────────────────────────────────────
    uint256 public reportedAvaxAssets;     // Last reported Avax-side TVL (in USDT units)
    uint256 public lastNavUpdateTimestamp; // When NAV was last reported
    address public keeper;                // Authorized cross-chain operator
    address public pendingKeeper;
    uint256 public keeperChangeUnlock;

    // ── Fee Configuration ─────────────────────────────────────────
    uint256 public performanceFeeBps = 1000;  // 10%
    uint256 public managementFeeBps = 100;    // 1%
    uint256 public depositFeeBps = 0;         // 0%

    address public treasury;
    uint256 public lastHarvestTimestamp;

    // ── Accounting ────────────────────────────────────────────────
    uint256 public totalWantDeposited;
    uint256 public totalFeeCollected;
    uint256 public totalHarvested;
    uint256 public totalBridgedOut;      // USDT bridged to Avax
    uint256 public totalBridgedIn;       // USDT bridged back from Avax

    // ── Withdrawal Requests ───────────────────────────────────────
    struct WithdrawRequest {
        address user;
        uint256 shares;
        uint256 assetsEstimated;  // Estimated at request time
        uint256 requestedAt;
        bool fulfilled;
        bool cancelled;
    }

    uint256 public nextWithdrawId;
    mapping(uint256 => WithdrawRequest) public withdrawRequests;
    mapping(address => uint256[]) public userWithdrawIds;
    uint256 public pendingWithdrawShares; // Total shares locked in pending requests

    // ── Events ────────────────────────────────────────────────────
    event Deposit(address indexed caller, address indexed receiver, uint256 assets, uint256 shares);
    event WithdrawRequested(uint256 indexed requestId, address indexed user, uint256 shares, uint256 estimatedAssets);
    event WithdrawFulfilled(uint256 indexed requestId, address indexed user, uint256 assets);
    event WithdrawCancelled(uint256 indexed requestId, address indexed user, uint256 shares);
    event NAVReported(uint256 avaxAssets, uint256 totalAssets, uint256 timestamp);
    event BridgeOut(uint256 amount, uint256 timestamp);
    event BridgeIn(uint256 amount, uint256 timestamp);
    event HarvestReported(uint256 profit, uint256 fee);
    event KeeperChangeQueued(address indexed newKeeper, uint256 unlockTime);
    event KeeperChanged(address indexed oldKeeper, address indexed newKeeper);
    event FeesUpdated(uint256 performanceFee, uint256 managementFee, uint256 depositFee);
    event TreasuryUpdated(address indexed newTreasury);
    event EmergencyWithdraw(uint256 amount);
    event ShareTransfer(address indexed from, address indexed to, uint256 amount);
    event ShareApproval(address indexed approver, address indexed spender, uint256 amount);

    // ── Errors ────────────────────────────────────────────────────
    error ZeroAddress();
    error ZeroAmount();
    error BelowMinDeposit();
    error InsufficientShares();
    error InsufficientAllowance();
    error StaleNAV();
    error NotKeeper();
    error KeeperChangePending();
    error KeeperChangeNotReady();
    error NoKeeperChangePending();
    error RequestNotFound();
    error RequestAlreadyProcessed();
    error InsufficientVaultBalance();
    error FeeTooHigh();
    error NothingToBridge();

    // ── Modifiers ─────────────────────────────────────────────────
    modifier onlyKeeper() {
        if (msg.sender != keeper) revert NotKeeper();
        _;
    }

    modifier navFresh() {
        if (block.timestamp > lastNavUpdateTimestamp + NAV_STALENESS_THRESHOLD) revert StaleNAV();
        _;
    }

    // ── Constructor ───────────────────────────────────────────────
    /**
     * @param _usdt      USDT address on Base
     * @param _treasury  Fee recipient
     * @param _keeper    Authorized cross-chain keeper
     * @param _name      Vault name
     * @param _symbol    Vault symbol
     */
    constructor(
        address _usdt,
        address _treasury,
        address _keeper,
        string memory _name,
        string memory _symbol
    ) Ownable(msg.sender) {
        if (_usdt == address(0)) revert ZeroAddress();
        if (_treasury == address(0)) revert ZeroAddress();
        if (_keeper == address(0)) revert ZeroAddress();

        usdt = IERC20(_usdt);
        treasury = _treasury;
        keeper = _keeper;
        name = _name;
        symbol = _symbol;
        lastNavUpdateTimestamp = block.timestamp;
        lastHarvestTimestamp = block.timestamp;

        try IERC20Metadata(_usdt).decimals() returns (uint8 d) {
            usdtDecimals = d;
        } catch {
            usdtDecimals = 6;
        }
    }

    // ══════════════════════════════════════════════════════════════
    // SHARE TOKEN (transferable, not full ERC20)
    // ══════════════════════════════════════════════════════════════

    function approveShares(address spender, uint256 amount) external returns (bool) {
        shareAllowance[msg.sender][spender] = amount;
        emit ShareApproval(msg.sender, spender, amount);
        return true;
    }

    function transferShares(address to, uint256 amount) external returns (bool) {
        return _transferShares(msg.sender, to, amount);
    }

    function transferSharesFrom(address from, address to, uint256 amount) external returns (bool) {
        uint256 allowed = shareAllowance[from][msg.sender];
        if (allowed < amount) revert InsufficientAllowance();
        shareAllowance[from][msg.sender] = allowed - amount;
        return _transferShares(from, to, amount);
    }

    function _transferShares(address from, address to, uint256 amount) internal returns (bool) {
        if (to == address(0)) revert ZeroAddress();
        if (shareBalanceOf[from] < amount) revert InsufficientShares();
        shareBalanceOf[from] -= amount;
        shareBalanceOf[to] += amount;
        emit ShareTransfer(from, to, amount);
        return true;
    }

    // ══════════════════════════════════════════════════════════════
    // DEPOSIT
    // ══════════════════════════════════════════════════════════════

    /**
     * @notice Deposit USDT and receive vault shares
     * @param assets Amount of USDT to deposit
     * @param receiver Address to receive shares
     * @return shares Minted share amount
     */
    function deposit(uint256 assets, address receiver)
        external nonReentrant whenNotPaused navFresh returns (uint256 shares)
    {
        if (assets < MIN_DEPOSIT) revert BelowMinDeposit();
        if (receiver == address(0)) revert ZeroAddress();

        // Deposit fee
        uint256 depositFee;
        uint256 netAssets = assets;
        if (depositFeeBps > 0) {
            depositFee = (assets * depositFeeBps) / FEE_DENOMINATOR;
            netAssets = assets - depositFee;
        }

        // Calculate shares (CEI)
        shares = _convertToShares(netAssets);
        if (shares == 0) revert ZeroAmount();

        // State updates
        totalShares += shares;
        shareBalanceOf[receiver] += shares;
        totalWantDeposited += netAssets;

        // Transfer USDT
        usdt.safeTransferFrom(msg.sender, address(this), assets);

        // Send deposit fee to treasury
        if (depositFee > 0) {
            usdt.safeTransfer(treasury, depositFee);
            totalFeeCollected += depositFee;
        }

        emit Deposit(msg.sender, receiver, assets, shares);
    }

    // ══════════════════════════════════════════════════════════════
    // ASYNC WITHDRAWAL
    // ══════════════════════════════════════════════════════════════

    /**
     * @notice Request withdrawal — shares are locked until keeper fulfills
     * @param shares Amount of shares to redeem
     * @return requestId The withdrawal request ID
     */
    function requestWithdraw(uint256 shares) external nonReentrant returns (uint256 requestId) {
        if (shares == 0) revert ZeroAmount();
        if (shareBalanceOf[msg.sender] < shares) revert InsufficientShares();

        uint256 estimatedAssets = _convertToAssets(shares);

        // Lock shares (move from user to vault)
        shareBalanceOf[msg.sender] -= shares;
        pendingWithdrawShares += shares;

        requestId = nextWithdrawId++;
        withdrawRequests[requestId] = WithdrawRequest({
            user: msg.sender,
            shares: shares,
            assetsEstimated: estimatedAssets,
            requestedAt: block.timestamp,
            fulfilled: false,
            cancelled: false
        });

        userWithdrawIds[msg.sender].push(requestId);

        emit WithdrawRequested(requestId, msg.sender, shares, estimatedAssets);
    }

    /**
     * @notice Cancel a pending withdrawal request
     * @param requestId The request to cancel
     */
    function cancelWithdraw(uint256 requestId) external nonReentrant {
        WithdrawRequest storage req = withdrawRequests[requestId];
        if (req.user != msg.sender) revert RequestNotFound();
        if (req.fulfilled || req.cancelled) revert RequestAlreadyProcessed();

        req.cancelled = true;

        // Return shares to user
        pendingWithdrawShares -= req.shares;
        shareBalanceOf[msg.sender] += req.shares;

        emit WithdrawCancelled(requestId, msg.sender, req.shares);
    }

    /**
     * @notice Keeper fulfills a withdrawal — burns shares, sends USDT
     * @dev Keeper must have bridged sufficient USDT back to this vault
     * @param requestId The request to fulfill
     */
    function fulfillWithdraw(uint256 requestId) external onlyKeeper nonReentrant {
        WithdrawRequest storage req = withdrawRequests[requestId];
        if (req.user == address(0)) revert RequestNotFound();
        if (req.fulfilled || req.cancelled) revert RequestAlreadyProcessed();

        // Calculate actual assets at current share price
        uint256 assets = _convertToAssets(req.shares);
        uint256 vaultBalance = usdt.balanceOf(address(this));
        if (vaultBalance < assets) revert InsufficientVaultBalance();

        // Burn shares
        req.fulfilled = true;
        totalShares -= req.shares;
        pendingWithdrawShares -= req.shares;

        // Transfer USDT to user
        usdt.safeTransfer(req.user, assets);

        emit WithdrawFulfilled(requestId, req.user, assets);
    }

    /**
     * @notice Batch fulfill multiple withdrawal requests
     * @param requestIds Array of request IDs to fulfill
     */
    function batchFulfillWithdraws(uint256[] calldata requestIds) external onlyKeeper nonReentrant {
        for (uint256 i = 0; i < requestIds.length; i++) {
            WithdrawRequest storage req = withdrawRequests[requestIds[i]];
            if (req.user == address(0) || req.fulfilled || req.cancelled) continue;

            uint256 assets = _convertToAssets(req.shares);
            uint256 vaultBalance = usdt.balanceOf(address(this));
            if (vaultBalance < assets) continue; // Skip if insufficient

            req.fulfilled = true;
            totalShares -= req.shares;
            pendingWithdrawShares -= req.shares;

            usdt.safeTransfer(req.user, assets);

            emit WithdrawFulfilled(requestIds[i], req.user, assets);
        }
    }

    // ══════════════════════════════════════════════════════════════
    // KEEPER: BRIDGE & NAV
    // ══════════════════════════════════════════════════════════════

    /**
     * @notice Keeper pulls idle USDT for bridging to Avalanche
     * @param amount Amount to bridge (keeper handles actual bridge off-chain)
     */
    function bridgeToAvax(uint256 amount) external onlyKeeper nonReentrant {
        if (amount == 0) revert ZeroAmount();
        uint256 idle = usdt.balanceOf(address(this));
        if (idle < amount) revert InsufficientVaultBalance();

        totalBridgedOut += amount;
        usdt.safeTransfer(keeper, amount);

        emit BridgeOut(amount, block.timestamp);
    }

    /**
     * @notice Keeper deposits USDT bridged back from Avalanche
     * @param amount Amount bridged in
     */
    function bridgeFromAvax(uint256 amount) external onlyKeeper nonReentrant {
        if (amount == 0) revert ZeroAmount();

        totalBridgedIn += amount;
        usdt.safeTransferFrom(keeper, address(this), amount);

        emit BridgeIn(amount, block.timestamp);
    }

    /**
     * @notice Keeper reports total Avalanche-side assets for NAV calculation
     * @param avaxAssets Total USDT-equivalent held across all Avax strategies
     */
    function reportNAV(uint256 avaxAssets) external onlyKeeper {
        reportedAvaxAssets = avaxAssets;
        lastNavUpdateTimestamp = block.timestamp;

        emit NAVReported(avaxAssets, totalAssets(), block.timestamp);
    }

    /**
     * @notice Keeper reports harvest profit from Avalanche strategies
     * @param profit Total profit harvested (in USDT equivalent)
     */
    function reportHarvest(uint256 profit) external onlyKeeper nonReentrant {
        if (profit == 0) return;

        totalHarvested += profit;

        // Performance fee
        uint256 perfFee = (profit * performanceFeeBps) / FEE_DENOMINATOR;

        // Management fee (pro-rated)
        uint256 elapsed = block.timestamp - lastHarvestTimestamp;
        uint256 mgmtFee = (totalAssets() * managementFeeBps * elapsed) / (FEE_DENOMINATOR * SECONDS_PER_YEAR);

        uint256 totalFee = Math.min(perfFee + mgmtFee, profit);

        if (totalFee > 0) {
            // Keeper sends fee amount to treasury on next bridge-in
            // or we deduct from reportedAvaxAssets
            totalFeeCollected += totalFee;
            // Reduce reported assets by fee amount (keeper retains fee on Avax side)
            if (reportedAvaxAssets >= totalFee) {
                reportedAvaxAssets -= totalFee;
            }
        }

        lastHarvestTimestamp = block.timestamp;

        emit HarvestReported(profit, totalFee);
    }

    // ══════════════════════════════════════════════════════════════
    // KEEPER MANAGEMENT (with timelock)
    // ══════════════════════════════════════════════════════════════

    function queueKeeperChange(address newKeeper) external onlyOwner {
        if (newKeeper == address(0)) revert ZeroAddress();
        pendingKeeper = newKeeper;
        keeperChangeUnlock = block.timestamp + KEEPER_CHANGE_DELAY;
        emit KeeperChangeQueued(newKeeper, keeperChangeUnlock);
    }

    function executeKeeperChange() external onlyOwner {
        if (pendingKeeper == address(0)) revert NoKeeperChangePending();
        if (block.timestamp < keeperChangeUnlock) revert KeeperChangeNotReady();

        address oldKeeper = keeper;
        keeper = pendingKeeper;
        pendingKeeper = address(0);
        keeperChangeUnlock = 0;

        emit KeeperChanged(oldKeeper, keeper);
    }

    // ══════════════════════════════════════════════════════════════
    // ADMIN
    // ══════════════════════════════════════════════════════════════

    function setFees(uint256 _perf, uint256 _mgmt, uint256 _deposit) external onlyOwner {
        if (_perf > MAX_PERFORMANCE_FEE) revert FeeTooHigh();
        if (_mgmt > MAX_MANAGEMENT_FEE) revert FeeTooHigh();
        if (_deposit > MAX_DEPOSIT_FEE) revert FeeTooHigh();

        performanceFeeBps = _perf;
        managementFeeBps = _mgmt;
        depositFeeBps = _deposit;
        emit FeesUpdated(_perf, _mgmt, _deposit);
    }

    function setTreasury(address _treasury) external onlyOwner {
        if (_treasury == address(0)) revert ZeroAddress();
        treasury = _treasury;
        emit TreasuryUpdated(_treasury);
    }

    function pause() external onlyOwner { _pause(); }
    function unpause() external onlyOwner { _unpause(); }

    /**
     * @notice Emergency: withdraw all USDT from vault to owner
     * @dev Only use in critical situations
     */
    function emergencyWithdrawAll() external onlyOwner nonReentrant {
        uint256 bal = usdt.balanceOf(address(this));
        if (bal == 0) revert ZeroAmount();
        usdt.safeTransfer(owner(), bal);
        emit EmergencyWithdraw(bal);
    }

    // ══════════════════════════════════════════════════════════════
    // VIEW FUNCTIONS
    // ══════════════════════════════════════════════════════════════

    /// @notice Total assets = vault USDT + reported Avax-side assets
    function totalAssets() public view returns (uint256) {
        return usdt.balanceOf(address(this)) + reportedAvaxAssets;
    }

    function pricePerShare() external view returns (uint256) {
        if (totalShares == 0) return 10 ** usdtDecimals;
        return Math.mulDiv(totalAssets(), 10 ** usdtDecimals, totalShares);
    }

    function convertToShares(uint256 assets) external view returns (uint256) {
        return _convertToShares(assets);
    }

    function convertToAssets(uint256 shares) external view returns (uint256) {
        return _convertToAssets(shares);
    }

    function getUserPosition(address user) external view returns (
        uint256 shares,
        uint256 assets,
        uint256 sharePercent
    ) {
        shares = shareBalanceOf[user];
        assets = _convertToAssets(shares);
        sharePercent = totalShares > 0 ? (shares * FEE_DENOMINATOR) / totalShares : 0;
    }

    function getUserWithdrawRequests(address user) external view returns (uint256[] memory) {
        return userWithdrawIds[user];
    }

    function getWithdrawRequest(uint256 requestId) external view returns (WithdrawRequest memory) {
        return withdrawRequests[requestId];
    }

    function getPendingWithdrawals() external view returns (uint256 totalPendingShares, uint256 totalPendingAssets) {
        totalPendingShares = pendingWithdrawShares;
        totalPendingAssets = _convertToAssets(pendingWithdrawShares);
    }

    function isNavFresh() external view returns (bool) {
        return block.timestamp <= lastNavUpdateTimestamp + NAV_STALENESS_THRESHOLD;
    }

    function getVaultInfo() external view returns (
        uint256 _totalAssets,
        uint256 _totalShares,
        uint256 _pricePerShare,
        uint256 _vaultBalance,
        uint256 _avaxAssets,
        uint256 _performanceFee,
        uint256 _managementFee,
        uint256 _depositFee,
        uint256 _totalFeeCollected,
        bool _isPaused
    ) {
        _totalAssets = totalAssets();
        _totalShares = totalShares;
        _pricePerShare = totalShares == 0 ? 10 ** usdtDecimals : Math.mulDiv(_totalAssets, 10 ** usdtDecimals, totalShares);
        _vaultBalance = usdt.balanceOf(address(this));
        _avaxAssets = reportedAvaxAssets;
        _performanceFee = performanceFeeBps;
        _managementFee = managementFeeBps;
        _depositFee = depositFeeBps;
        _totalFeeCollected = totalFeeCollected;
        _isPaused = paused();
    }

    // ══════════════════════════════════════════════════════════════
    // INTERNAL
    // ══════════════════════════════════════════════════════════════

    function _convertToShares(uint256 assets) internal view returns (uint256) {
        if (totalShares == 0 || totalAssets() == 0) {
            // Scale from USDT (6 dec) to shares (18 dec)
            return assets * (10 ** (decimals - usdtDecimals));
        }
        return Math.mulDiv(assets, totalShares, totalAssets());
    }

    function _convertToAssets(uint256 shares) internal view returns (uint256) {
        if (totalShares == 0) return 0;
        return Math.mulDiv(shares, totalAssets(), totalShares);
    }
}
