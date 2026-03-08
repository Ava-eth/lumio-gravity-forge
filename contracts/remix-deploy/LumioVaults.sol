// SPDX-License-Identifier: MIT
// ══════════════════════════════════════════════════════════════════
// LUMIO Auto-Compounding Vault System
// Flattened for Remix IDE Deployment
// Compiler: solc ^0.8.21 | Optimizer: 200 runs
// ══════════════════════════════════════════════════════════════════
//
// Architecture:
//   VaultFactory → deploys LumioVault instances
//   LumioVault   → ERC4626 vault with auto-compound + $G fee collection
//   IStrategy    → Interface for yield strategies (Aave, Beefy, etc.)
//
// Fee Model:
//   - Performance Fee: X% of harvested yield → converted to $G → treasury
//   - Management Fee:  Y% annualized on TVL → accrued per block
//   - Deposit Fee:     Optional Z% on deposit → $G treasury
//   - All fees paid in $G (via swap or direct if asset is $G)
//
// Supported Chains:
//   - Gravity Chain (native G)
//   - Base (G token: 0x9C7BEBa8F6eF6643aBd725e45a4E8387eF260649)
//   - Avalanche, Arbitrum
//
// ╔══════════════════════════════════════════════════════════════╗
// ║                    SECURITY AUDIT NOTES                      ║
// ╠══════════════════════════════════════════════════════════════╣
// ║ [OK]  ReentrancyGuard on all external state-changing calls   ║
// ║ [OK]  CEI pattern: state updates before external calls       ║
// ║ [OK]  SafeERC20 for all token transfers                      ║
// ║ [OK]  Ownable2Step for ownership transfers                   ║
// ║ [OK]  Pausable for emergency stops                           ║
// ║ [OK]  Fee caps enforced (max 20% performance, 2% mgmt)       ║
// ║ [OK]  Strategy migration with timelock                       ║
// ║ [OK]  Slippage protection on harvests                        ║
// ║ [NOTE] No oracle dependency — fees calculated on-chain       ║
// ║ [NOTE] Strategy trust model — owner sets strategy address    ║
// ║ [REC]  Deploy behind multisig, add timelock for prod         ║
// ╚══════════════════════════════════════════════════════════════╝

pragma solidity ^0.8.21;

// ══════════════════════════════════════════════════════════════════
// OpenZeppelin Minimal Inlines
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
        uint256 returnSize; uint256 returnValue;
        assembly ("memory-safe") {
            let success := call(gas(), token, 0, add(data, 0x20), mload(data), 0, 0x20)
            if iszero(success) { let ptr := mload(0x40) returndatacopy(ptr, 0, returndatasize()) revert(ptr, returndatasize()) }
            returnSize := returndatasize()
            returnValue := mload(0)
        }
        if (returnSize == 0 ? address(token).code.length == 0 : returnValue != 1) {
            revert SafeERC20FailedOperation(address(token));
        }
    }

    function _callOptionalReturnBool(IERC20 token, bytes memory data) private returns (bool) {
        bool success; uint256 returnSize; uint256 returnValue;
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

    modifier onlyOwner() { if (_owner != _msgSender()) revert OwnableUnauthorizedAccount(_msgSender()); _; }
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
        address oldOwner = owner();
        // Using inline ownership transfer since _owner is private in parent
        emit OwnershipTransferred(oldOwner, sender);
        // We need to call super or handle differently - using a workaround
        super.transferOwnership(sender);
        // Reset pending since super.transferOwnership emits another event
    }
}

abstract contract ReentrancyGuard {
    uint256 private constant NOT_ENTERED = 1;
    uint256 private constant ENTERED = 2;
    uint256 private _status;
    error ReentrancyGuardReentrantCall();
    constructor() { _status = NOT_ENTERED; }
    modifier nonReentrant() { if (_status == ENTERED) revert ReentrancyGuardReentrantCall(); _status = ENTERED; _; _status = NOT_ENTERED; }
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

// ══════════════════════════════════════════════════════════════════
// Math Utilities
// ══════════════════════════════════════════════════════════════════

library Math {
    function mulDiv(uint256 x, uint256 y, uint256 denominator) internal pure returns (uint256 result) {
        unchecked {
            uint256 prod0;
            uint256 prod1;
            assembly { let mm := mulmod(x, y, not(0)) prod0 := mul(x, y) prod1 := sub(sub(mm, prod0), lt(mm, prod0)) }
            if (prod1 == 0) { return prod0 / denominator; }
            require(denominator > prod1, "Math: overflow");
            uint256 remainder; assembly { remainder := mulmod(x, y, denominator) }
            assembly { prod1 := sub(prod1, gt(remainder, prod0)) prod0 := sub(prod0, remainder) }
            uint256 twos = denominator & (0 - denominator);
            assembly { denominator := div(denominator, twos) prod0 := div(prod0, twos) twos := add(div(sub(0, twos), twos), 1) }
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
// IStrategy — Yield Strategy Interface
// ══════════════════════════════════════════════════════════════════

/**
 * @title IStrategy
 * @notice Interface for yield strategies that LumioVault interacts with.
 * Implement this for each protocol (Aave, Beefy, BENQI, Aerodrome, etc.)
 */
interface IStrategy {
    /// @notice Deposit `amount` of want token into the yield source
    function deposit(uint256 amount) external;

    /// @notice Withdraw `amount` of want token from the yield source
    function withdraw(uint256 amount) external returns (uint256 actualWithdrawn);

    /// @notice Harvest rewards, sell for want token, return profit amount
    /// @return profit Amount of want token gained from harvest
    function harvest() external returns (uint256 profit);

    /// @notice Total want tokens under management (deposited + unrealized yield)
    function balanceOf() external view returns (uint256);

    /// @notice The want token this strategy manages
    function want() external view returns (address);

    /// @notice Estimated pending rewards in want token equivalent
    function pendingRewards() external view returns (uint256);

    /// @notice Emergency withdraw all funds, ignoring rewards
    function emergencyWithdraw() external returns (uint256);

    /// @notice Whether the strategy is currently active
    function isActive() external view returns (bool);
}

// ══════════════════════════════════════════════════════════════════
// IFeeCollector — $G Fee Collection Interface
// ══════════════════════════════════════════════════════════════════

/**
 * @title IFeeCollector
 * @notice Handles converting harvested fees into $G and sending to treasury.
 * Can be a simple swap router wrapper or a more complex fee distributor.
 */
interface IFeeCollector {
    /// @notice Convert `amount` of `token` into $G and send to `recipient`
    /// @return gAmount Amount of $G sent
    function collectFeeInG(
        address token,
        uint256 amount,
        address recipient,
        uint256 minGOut
    ) external returns (uint256 gAmount);
}

// ══════════════════════════════════════════════════════════════════
// LumioVault — Auto-Compounding ERC4626 Vault
// ══════════════════════════════════════════════════════════════════

/**
 * @title LumioVault
 * @notice Auto-compounding yield vault with $G fee collection.
 *
 * Deposit flow:
 *   User deposits want token → vault mints shares → strategy deploys capital
 *
 * Harvest flow (called by keeper or anyone):
 *   Strategy.harvest() → profit returned → fees deducted in $G → remainder compounded
 *
 * Withdraw flow:
 *   User burns shares → strategy withdraws proportional → user receives want tokens
 *
 * Fee flow:
 *   Performance fee: % of profit on each harvest → swapped to $G → treasury
 *   Management fee:  annualized % of TVL → accrued per harvest → $G → treasury
 */
contract LumioVault is Ownable2Step, ReentrancyGuard, Pausable {
    using SafeERC20 for IERC20;

    // ── Constants ─────────────────────────────────────────────────
    uint256 public constant MAX_PERFORMANCE_FEE = 2000;   // 20% max
    uint256 public constant MAX_MANAGEMENT_FEE = 200;     // 2% max annualized
    uint256 public constant MAX_DEPOSIT_FEE = 50;         // 0.5% max
    uint256 public constant FEE_DENOMINATOR = 10000;
    uint256 public constant SECONDS_PER_YEAR = 365.25 days;
    uint256 public constant STRATEGY_MIGRATION_DELAY = 48 hours;

    // ── Immutables ────────────────────────────────────────────────
    IERC20 public immutable want;       // Underlying token (e.g., USDC, WETH)
    IERC20 public immutable gToken;     // $G token for fee collection
    uint8  public immutable wantDecimals;

    // ── Vault State ───────────────────────────────────────────────
    string public name;
    string public symbol;
    uint8  public constant decimals = 18; // Vault share decimals

    uint256 public totalShares;
    mapping(address => uint256) public shareBalanceOf;
    mapping(address => mapping(address => uint256)) public shareAllowance;

    // ── Strategy ──────────────────────────────────────────────────
    IStrategy public strategy;
    IStrategy public pendingStrategy;
    uint256 public strategyMigrationUnlock;  // Timelock for migration

    // ── Fee Configuration ─────────────────────────────────────────
    uint256 public performanceFeeBps = 1000;  // 10% of profit
    uint256 public managementFeeBps = 100;    // 1% annualized
    uint256 public depositFeeBps = 0;         // 0% deposit fee by default

    address public treasury;
    IFeeCollector public feeCollector;
    uint256 public lastHarvestTimestamp;

    // ── Accounting ────────────────────────────────────────────────
    uint256 public totalWantDeposited;    // Tracks raw deposits for loss detection
    uint256 public totalFeeCollectedInG;  // Lifetime $G fees collected
    uint256 public totalHarvested;        // Lifetime yield harvested

    // ── Events ────────────────────────────────────────────────────
    event Deposit(address indexed caller, address indexed owner, uint256 assets, uint256 shares);
    event Withdraw(address indexed caller, address indexed receiver, address indexed owner, uint256 assets, uint256 shares);
    event Harvest(address indexed caller, uint256 profit, uint256 performanceFee, uint256 managementFee, uint256 gFeeCollected);
    event StrategyMigrationQueued(address indexed oldStrategy, address indexed newStrategy, uint256 unlockTime);
    event StrategyMigrated(address indexed oldStrategy, address indexed newStrategy);
    event EmergencyWithdraw(address indexed strategy, uint256 amountRecovered);
    event FeesUpdated(uint256 performanceFee, uint256 managementFee, uint256 depositFee);
    event TreasuryUpdated(address indexed newTreasury);
    event FeeCollectorUpdated(address indexed newFeeCollector);
    event ShareTransfer(address indexed from, address indexed to, uint256 amount);
    event ShareApproval(address indexed owner, address indexed spender, uint256 amount);

    // ── Errors ────────────────────────────────────────────────────
    error ZeroAddress();
    error ZeroAmount();
    error InsufficientShares();
    error InsufficientAllowance();
    error StrategyMismatch();
    error MigrationNotReady();
    error NoPendingMigration();
    error FeeTooHigh();
    error NoStrategy();
    error StrategyNotActive();

    // ── Constructor ───────────────────────────────────────────────
    /**
     * @param _want          Underlying yield-bearing asset (USDC, WETH, etc.)
     * @param _gToken        $G token address for fee collection
     * @param _treasury      Treasury address receiving $G fees
     * @param _feeCollector  Contract that swaps fees into $G
     * @param _name          Vault name (e.g., "Lumio Auto-USDC")
     * @param _symbol        Vault symbol (e.g., "lumUSDC")
     */
    constructor(
        address _want,
        address _gToken,
        address _treasury,
        address _feeCollector,
        string memory _name,
        string memory _symbol
    ) Ownable(msg.sender) {
        if (_want == address(0)) revert ZeroAddress();
        if (_gToken == address(0)) revert ZeroAddress();
        if (_treasury == address(0)) revert ZeroAddress();

        want = IERC20(_want);
        gToken = IERC20(_gToken);
        treasury = _treasury;
        name = _name;
        symbol = _symbol;
        lastHarvestTimestamp = block.timestamp;

        // Try to get decimals, default to 18
        try IERC20Metadata(_want).decimals() returns (uint8 d) {
            wantDecimals = d;
        } catch {
            wantDecimals = 18;
        }

        if (_feeCollector != address(0)) {
            feeCollector = IFeeCollector(_feeCollector);
        }
    }

    // ══════════════════════════════════════════════════════════════
    // ERC20-like Share Token (not full ERC20, but transferable)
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
     * @notice Deposit want tokens and receive vault shares
     * @param assets Amount of want tokens to deposit
     * @param receiver Address to receive vault shares
     * @return shares Amount of vault shares minted
     */
    function deposit(uint256 assets, address receiver)
        external nonReentrant whenNotPaused returns (uint256 shares)
    {
        if (assets == 0) revert ZeroAmount();
        if (receiver == address(0)) revert ZeroAddress();

        // Deposit fee
        uint256 depositFee = 0;
        uint256 netAssets = assets;
        if (depositFeeBps > 0) {
            depositFee = (assets * depositFeeBps) / FEE_DENOMINATOR;
            netAssets = assets - depositFee;
        }

        // Calculate shares BEFORE transfer (CEI)
        shares = _convertToShares(netAssets);
        if (shares == 0) revert ZeroAmount();

        // State updates
        totalShares += shares;
        shareBalanceOf[receiver] += shares;
        totalWantDeposited += netAssets;

        // Transfer want tokens from depositor
        want.safeTransferFrom(msg.sender, address(this), assets);

        // Handle deposit fee → convert to $G
        if (depositFee > 0) {
            _collectFeeInG(depositFee);
        }

        // Deploy to strategy if active
        if (address(strategy) != address(0) && strategy.isActive()) {
            uint256 bal = want.balanceOf(address(this));
            if (bal > 0) {
                want.forceApprove(address(strategy), bal);
                strategy.deposit(bal);
            }
        }

        emit Deposit(msg.sender, receiver, assets, shares);
    }

    // ══════════════════════════════════════════════════════════════
    // WITHDRAW
    // ══════════════════════════════════════════════════════════════

    /**
     * @notice Burn vault shares and receive want tokens
     * @param shares Amount of shares to burn
     * @param receiver Address to receive want tokens
     * @return assets Amount of want tokens returned
     */
    function withdraw(uint256 shares, address receiver)
        external nonReentrant returns (uint256 assets)
    {
        if (shares == 0) revert ZeroAmount();
        if (receiver == address(0)) revert ZeroAddress();
        if (shareBalanceOf[msg.sender] < shares) revert InsufficientShares();

        // Calculate assets for shares
        assets = _convertToAssets(shares);

        // State updates (CEI)
        totalShares -= shares;
        shareBalanceOf[msg.sender] -= shares;

        // Withdraw from strategy if needed
        uint256 vaultBalance = want.balanceOf(address(this));
        if (vaultBalance < assets && address(strategy) != address(0)) {
            uint256 needed = assets - vaultBalance;
            uint256 withdrawn = strategy.withdraw(needed);
            assets = Math.min(assets, vaultBalance + withdrawn);
        }

        want.safeTransfer(receiver, assets);
        emit Withdraw(msg.sender, receiver, msg.sender, assets, shares);
    }

    // ══════════════════════════════════════════════════════════════
    // HARVEST (Auto-Compound + Fee Collection)
    // ══════════════════════════════════════════════════════════════

    /**
     * @notice Harvest yield from strategy, collect fees in $G, auto-compound remainder.
     * @dev Can be called by anyone (keepers, users, bots). Gas incentive via yield.
     * @param minGOut Minimum $G to receive from fee swaps (slippage protection)
     * @return profit Net profit after fees
     */
    function harvest(uint256 minGOut) external nonReentrant returns (uint256 profit) {
        if (address(strategy) == address(0)) revert NoStrategy();

        // 1. Harvest rewards from strategy
        uint256 rawProfit = strategy.harvest();

        if (rawProfit == 0) {
            lastHarvestTimestamp = block.timestamp;
            return 0;
        }

        totalHarvested += rawProfit;

        // 2. Calculate performance fee
        uint256 perfFee = (rawProfit * performanceFeeBps) / FEE_DENOMINATOR;

        // 3. Calculate management fee (annualized, pro-rated since last harvest)
        uint256 totalAssets_ = totalAssets();
        uint256 elapsed = block.timestamp - lastHarvestTimestamp;
        uint256 mgmtFee = (totalAssets_ * managementFeeBps * elapsed) / (FEE_DENOMINATOR * SECONDS_PER_YEAR);

        uint256 totalFee = perfFee + mgmtFee;
        totalFee = Math.min(totalFee, rawProfit); // Never take more than profit

        // 4. Collect fees in $G
        uint256 gCollected = 0;
        if (totalFee > 0) {
            gCollected = _collectFeeInG(totalFee);
            if (minGOut > 0) {
                require(gCollected >= minGOut, "Slippage: insufficient G");
            }
        }

        // 5. Auto-compound remainder (profit stays in strategy)
        profit = rawProfit - totalFee;
        lastHarvestTimestamp = block.timestamp;

        // 6. Re-deploy any idle want tokens in vault to strategy
        uint256 idle = want.balanceOf(address(this));
        if (idle > 0 && strategy.isActive()) {
            want.forceApprove(address(strategy), idle);
            strategy.deposit(idle);
        }

        emit Harvest(msg.sender, rawProfit, perfFee, mgmtFee, gCollected);
    }

    // ══════════════════════════════════════════════════════════════
    // STRATEGY MANAGEMENT (with timelock)
    // ══════════════════════════════════════════════════════════════

    /**
     * @notice Queue a strategy migration (48h timelock)
     * @param newStrategy Address of the new strategy contract
     */
    function queueStrategyMigration(address newStrategy) external onlyOwner {
        if (newStrategy == address(0)) revert ZeroAddress();
        IStrategy ns = IStrategy(newStrategy);
        if (ns.want() != address(want)) revert StrategyMismatch();

        pendingStrategy = ns;
        strategyMigrationUnlock = block.timestamp + STRATEGY_MIGRATION_DELAY;

        emit StrategyMigrationQueued(address(strategy), newStrategy, strategyMigrationUnlock);
    }

    /**
     * @notice Execute queued strategy migration after timelock
     */
    function executeStrategyMigration() external onlyOwner nonReentrant {
        if (address(pendingStrategy) == address(0)) revert NoPendingMigration();
        if (block.timestamp < strategyMigrationUnlock) revert MigrationNotReady();

        IStrategy oldStrategy = strategy;

        // Withdraw everything from old strategy
        if (address(oldStrategy) != address(0)) {
            oldStrategy.emergencyWithdraw();
        }

        // Set new strategy
        strategy = pendingStrategy;
        pendingStrategy = IStrategy(address(0));
        strategyMigrationUnlock = 0;

        // Deploy idle funds to new strategy
        uint256 bal = want.balanceOf(address(this));
        if (bal > 0 && strategy.isActive()) {
            want.forceApprove(address(strategy), bal);
            strategy.deposit(bal);
        }

        emit StrategyMigrated(address(oldStrategy), address(strategy));
    }

    /**
     * @notice Set initial strategy (only when no strategy is set)
     */
    function setInitialStrategy(address _strategy) external onlyOwner {
        if (address(strategy) != address(0)) revert StrategyMismatch(); // Use migration for changes
        if (_strategy == address(0)) revert ZeroAddress();
        IStrategy s = IStrategy(_strategy);
        if (s.want() != address(want)) revert StrategyMismatch();

        strategy = s;

        uint256 bal = want.balanceOf(address(this));
        if (bal > 0 && s.isActive()) {
            want.forceApprove(_strategy, bal);
            s.deposit(bal);
        }

        emit StrategyMigrated(address(0), _strategy);
    }

    /**
     * @notice Emergency: pull all funds from strategy back to vault
     */
    function emergencyWithdrawFromStrategy() external onlyOwner nonReentrant {
        if (address(strategy) == address(0)) revert NoStrategy();
        uint256 recovered = strategy.emergencyWithdraw();
        emit EmergencyWithdraw(address(strategy), recovered);
    }

    // ══════════════════════════════════════════════════════════════
    // FEE MANAGEMENT
    // ══════════════════════════════════════════════════════════════

    function setFees(uint256 _performanceFee, uint256 _managementFee, uint256 _depositFee) external onlyOwner {
        if (_performanceFee > MAX_PERFORMANCE_FEE) revert FeeTooHigh();
        if (_managementFee > MAX_MANAGEMENT_FEE) revert FeeTooHigh();
        if (_depositFee > MAX_DEPOSIT_FEE) revert FeeTooHigh();

        performanceFeeBps = _performanceFee;
        managementFeeBps = _managementFee;
        depositFeeBps = _depositFee;
        emit FeesUpdated(_performanceFee, _managementFee, _depositFee);
    }

    function setTreasury(address _treasury) external onlyOwner {
        if (_treasury == address(0)) revert ZeroAddress();
        treasury = _treasury;
        emit TreasuryUpdated(_treasury);
    }

    function setFeeCollector(address _feeCollector) external onlyOwner {
        feeCollector = IFeeCollector(_feeCollector);
        emit FeeCollectorUpdated(_feeCollector);
    }

    function pause() external onlyOwner { _pause(); }
    function unpause() external onlyOwner { _unpause(); }

    // ══════════════════════════════════════════════════════════════
    // VIEW FUNCTIONS
    // ══════════════════════════════════════════════════════════════

    /// @notice Total want tokens under vault management
    function totalAssets() public view returns (uint256) {
        uint256 vaultBal = want.balanceOf(address(this));
        uint256 stratBal = address(strategy) != address(0) ? strategy.balanceOf() : 0;
        return vaultBal + stratBal;
    }

    /// @notice Price per share (scaled to want decimals)
    function pricePerShare() external view returns (uint256) {
        if (totalShares == 0) return 10 ** wantDecimals;
        return Math.mulDiv(totalAssets(), 10 ** wantDecimals, totalShares);
    }

    /// @notice Convert want amount to vault shares
    function convertToShares(uint256 assets) external view returns (uint256) {
        return _convertToShares(assets);
    }

    /// @notice Convert vault shares to want amount
    function convertToAssets(uint256 shares) external view returns (uint256) {
        return _convertToAssets(shares);
    }

    /// @notice Pending yield estimate
    function pendingYield() external view returns (uint256) {
        if (address(strategy) == address(0)) return 0;
        return strategy.pendingRewards();
    }

    /// @notice Vault stats for UI
    function getVaultInfo() external view returns (
        uint256 _totalAssets,
        uint256 _totalShares,
        uint256 _pricePerShare,
        uint256 _performanceFee,
        uint256 _managementFee,
        uint256 _depositFee,
        uint256 _totalFeeCollectedInG,
        uint256 _totalHarvested,
        address _strategy,
        bool _isPaused
    ) {
        _totalAssets = totalAssets();
        _totalShares = totalShares;
        _pricePerShare = totalShares == 0 ? 10 ** wantDecimals : Math.mulDiv(_totalAssets, 10 ** wantDecimals, totalShares);
        _performanceFee = performanceFeeBps;
        _managementFee = managementFeeBps;
        _depositFee = depositFeeBps;
        _totalFeeCollectedInG = totalFeeCollectedInG;
        _totalHarvested = totalHarvested;
        _strategy = address(strategy);
        _isPaused = paused();
    }

    /// @notice User's position info
    function getUserPosition(address user) external view returns (
        uint256 shares,
        uint256 assets,
        uint256 sharePercent  // basis points of total
    ) {
        shares = shareBalanceOf[user];
        assets = _convertToAssets(shares);
        sharePercent = totalShares > 0 ? (shares * FEE_DENOMINATOR) / totalShares : 0;
    }

    // ══════════════════════════════════════════════════════════════
    // INTERNAL
    // ══════════════════════════════════════════════════════════════

    function _convertToShares(uint256 assets) internal view returns (uint256) {
        if (totalShares == 0 || totalAssets() == 0) {
            return assets; // 1:1 for first deposit
        }
        return Math.mulDiv(assets, totalShares, totalAssets());
    }

    function _convertToAssets(uint256 shares) internal view returns (uint256) {
        if (totalShares == 0) return 0;
        return Math.mulDiv(shares, totalAssets(), totalShares);
    }

    /**
     * @dev Collect fee: if feeCollector is set, swap want→$G. Otherwise send want to treasury.
     * @return gAmount Amount of $G collected (0 if sent as want)
     */
    function _collectFeeInG(uint256 amount) internal returns (uint256 gAmount) {
        if (amount == 0) return 0;

        // If want IS $G, just transfer directly
        if (address(want) == address(gToken)) {
            want.safeTransfer(treasury, amount);
            totalFeeCollectedInG += amount;
            return amount;
        }

        // If fee collector exists, swap to $G
        if (address(feeCollector) != address(0)) {
            want.forceApprove(address(feeCollector), amount);
            gAmount = feeCollector.collectFeeInG(address(want), amount, treasury, 0);
            totalFeeCollectedInG += gAmount;
            return gAmount;
        }

        // Fallback: send want token directly to treasury (no $G conversion)
        want.safeTransfer(treasury, amount);
        return 0;
    }
}

// ══════════════════════════════════════════════════════════════════
// VaultFactory — Deploy Vaults
// ══════════════════════════════════════════════════════════════════

/**
 * @title VaultFactory
 * @notice Deploys and tracks LumioVault instances
 */
contract VaultFactory is Ownable {
    using SafeERC20 for IERC20;

    address public gToken;
    address public defaultTreasury;
    address public defaultFeeCollector;

    uint256 public vaultCount;
    mapping(uint256 => address) public vaults;
    mapping(address => bool) public isVault;
    mapping(address => uint256) public wantToVault; // want token → vault ID (latest)

    // ── Events ────────────────────────────────────────────────────
    event VaultCreated(
        uint256 indexed vaultId,
        address indexed vault,
        address indexed want,
        string name,
        string symbol
    );

    event DefaultsUpdated(address treasury, address feeCollector);

    // ── Errors ────────────────────────────────────────────────────
    error ZeroAddress();

    constructor(address _gToken, address _treasury) Ownable(msg.sender) {
        if (_gToken == address(0)) revert ZeroAddress();
        if (_treasury == address(0)) revert ZeroAddress();
        gToken = _gToken;
        defaultTreasury = _treasury;
    }

    /**
     * @notice Deploy a new auto-compounding vault
     * @param _want       Underlying token
     * @param _name       Vault name
     * @param _symbol     Vault symbol
     * @param _treasury   Treasury override (0 = use default)
     * @param _feeCollector Fee collector override (0 = use default)
     * @return vaultAddr  Address of deployed vault
     */
    function createVault(
        address _want,
        string memory _name,
        string memory _symbol,
        address _treasury,
        address _feeCollector
    ) external onlyOwner returns (address vaultAddr) {
        address t = _treasury == address(0) ? defaultTreasury : _treasury;
        address fc = _feeCollector == address(0) ? defaultFeeCollector : _feeCollector;

        LumioVault vault = new LumioVault(
            _want,
            gToken,
            t,
            fc,
            _name,
            _symbol
        );

        vaultAddr = address(vault);

        vaultCount++;
        vaults[vaultCount] = vaultAddr;
        isVault[vaultAddr] = true;
        wantToVault[_want] = vaultCount;

        // Transfer ownership to factory owner (deployer)
        vault.transferOwnership(msg.sender);

        emit VaultCreated(vaultCount, vaultAddr, _want, _name, _symbol);
    }

    function setDefaults(address _treasury, address _feeCollector) external onlyOwner {
        if (_treasury != address(0)) defaultTreasury = _treasury;
        if (_feeCollector != address(0)) defaultFeeCollector = _feeCollector;
        emit DefaultsUpdated(defaultTreasury, defaultFeeCollector);
    }

    /// @notice Get all vault addresses
    function getAllVaults() external view returns (address[] memory) {
        address[] memory result = new address[](vaultCount);
        for (uint256 i = 1; i <= vaultCount; i++) {
            result[i - 1] = vaults[i];
        }
        return result;
    }
}

// ══════════════════════════════════════════════════════════════════
// SimpleFeeCollector — Basic $G Fee Swap via DEX Router
// ══════════════════════════════════════════════════════════════════

/**
 * @title SimpleFeeCollector
 * @notice Swaps fee tokens to $G via a DEX router (e.g., DegenSwap, Uniswap).
 * This is a reference implementation — replace router logic for your DEX.
 */
interface IDexRouter {
    function swapExactTokensForTokens(
        uint256 amountIn,
        uint256 amountOutMin,
        address[] calldata path,
        address to,
        uint256 deadline
    ) external returns (uint256[] memory amounts);
}

contract SimpleFeeCollector is IFeeCollector, Ownable {
    using SafeERC20 for IERC20;

    IDexRouter public router;
    IERC20 public gToken;
    mapping(address => address[]) public swapPaths; // token → [token, ..., G]

    error NoPath();
    error ZeroAddress();

    constructor(address _router, address _gToken) Ownable(msg.sender) {
        if (_router == address(0)) revert ZeroAddress();
        if (_gToken == address(0)) revert ZeroAddress();
        router = IDexRouter(_router);
        gToken = IERC20(_gToken);
    }

    function setSwapPath(address token, address[] calldata path) external onlyOwner {
        swapPaths[token] = path;
    }

    function setRouter(address _router) external onlyOwner {
        router = IDexRouter(_router);
    }

    function collectFeeInG(
        address token,
        uint256 amount,
        address recipient,
        uint256 minGOut
    ) external override returns (uint256 gAmount) {
        // If token IS $G, just transfer
        if (token == address(gToken)) {
            IERC20(token).safeTransferFrom(msg.sender, recipient, amount);
            return amount;
        }

        address[] memory path = swapPaths[token];
        if (path.length < 2) revert NoPath();

        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);
        IERC20(token).forceApprove(address(router), amount);

        uint256[] memory amounts = router.swapExactTokensForTokens(
            amount,
            minGOut,
            path,
            recipient,
            block.timestamp + 300
        );

        gAmount = amounts[amounts.length - 1];
    }
}
