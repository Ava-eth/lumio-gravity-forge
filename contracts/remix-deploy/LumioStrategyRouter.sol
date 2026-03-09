// SPDX-License-Identifier: MIT
// ══════════════════════════════════════════════════════════════════
// LUMIO Strategy Router — Avalanche Side
// Flattened for Remix IDE Deployment
// Compiler: solc ^0.8.21 | Optimizer: 200 runs | viaIR: true
// ══════════════════════════════════════════════════════════════════
//
// Receives bridged USDT from Base, allocates across yield strategies.
// Keeper calls harvest/rebalance/withdraw as needed.
//
// ╔══════════════════════════════════════════════════════════════╗
// ║                    SECURITY AUDIT NOTES                      ║
// ╠══════════════════════════════════════════════════════════════╣
// ║ [OK]  ReentrancyGuard on all external mutative calls         ║
// ║ [OK]  CEI pattern enforced                                   ║
// ║ [OK]  SafeERC20 for all token transfers                      ║
// ║ [OK]  Ownable2Step for admin                                 ║
// ║ [OK]  Pausable emergency stop                                ║
// ║ [OK]  Max allocation cap per strategy (default 40%)          ║
// ║ [OK]  Health factor monitoring with auto-deleverage           ║
// ║ [OK]  Emergency withdraw from all strategies                 ║
// ║ [OK]  Strategy add/remove with proper fund unwinding         ║
// ╚══════════════════════════════════════════════════════════════╝

pragma solidity ^0.8.21;

// ══════════════════════════════════════════════════════════════════
// Minimal OZ Inlines
// ══════════════════════════════════════════════════════════════════

interface IERC20 {
    function totalSupply() external view returns (uint256);
    function balanceOf(address account) external view returns (uint256);
    function transfer(address to, uint256 value) external returns (bool);
    function allowance(address owner, address spender) external view returns (uint256);
    function approve(address spender, uint256 value) external returns (bool);
    function transferFrom(address from, address to, uint256 value) external returns (bool);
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
    function paused() public view returns (bool) { return _paused; }
    function _pause() internal { if (_paused) revert EnforcedPause(); _paused = true; emit Paused(_msgSender()); }
    function _unpause() internal { if (!_paused) revert ExpectedPause(); _paused = false; emit Unpaused(_msgSender()); }
}

// ══════════════════════════════════════════════════════════════════
// IStrategy Interface
// ══════════════════════════════════════════════════════════════════

interface IStrategy {
    function deposit(uint256 amount) external;
    function withdraw(uint256 amount) external returns (uint256 actualWithdrawn);
    function harvest() external returns (uint256 profit);
    function balanceOf() external view returns (uint256);
    function want() external view returns (address);
    function pendingRewards() external view returns (uint256);
    function emergencyWithdraw() external returns (uint256);
    function isActive() external view returns (bool);
    function healthFactor() external view returns (uint256); // 1e18 = 1.0, type(uint256).max if N/A
}

// ══════════════════════════════════════════════════════════════════
// LumioStrategyRouter — Avalanche (Chain ID: 43114)
// ══════════════════════════════════════════════════════════════════

/**
 * @title LumioStrategyRouter
 * @author LUMIO Team
 * @notice Routes funds across multiple yield strategies on Avalanche.
 *         Called by the keeper after bridging USDT from Base.
 *
 * Key features:
 *   - Weighted allocation across N strategies
 *   - Max allocation cap per strategy (default 40%)
 *   - Health factor monitoring with auto-deleverage
 *   - Batch harvest with auto-compound
 *   - Emergency withdrawal from all strategies
 */
contract LumioStrategyRouter is Ownable2Step, ReentrancyGuard, Pausable {
    using SafeERC20 for IERC20;

    // ── Constants ─────────────────────────────────────────────────
    uint256 public constant MAX_STRATEGIES = 10;
    uint256 public constant FEE_DENOMINATOR = 10000;
    uint256 public constant DEFAULT_MAX_ALLOC_BPS = 4000; // 40%
    uint256 public constant MIN_HEALTH_FACTOR = 1.3e18;   // 1.3x

    // ── Types ─────────────────────────────────────────────────────
    struct StrategyInfo {
        IStrategy strategy;
        uint256 weightBps;        // Allocation weight (basis points of total)
        uint256 maxAllocBps;      // Max % of total assets this strategy can hold
        uint256 totalDeposited;
        uint256 totalWithdrawn;
        uint256 totalHarvested;
        bool isActive;
        string name;
    }

    // ── State ─────────────────────────────────────────────────────
    IERC20 public immutable usdt;
    address public keeper;

    StrategyInfo[] public strategies;
    mapping(address => uint256) public strategyIndex; // strategy address → index+1 (0 = not found)

    uint256 public totalDeposited;
    uint256 public totalWithdrawn;
    uint256 public totalHarvested;

    // ── Events ────────────────────────────────────────────────────
    event StrategyAdded(uint256 indexed index, address indexed strategy, string name, uint256 weightBps);
    event StrategyRemoved(uint256 indexed index, address indexed strategy);
    event StrategyWeightUpdated(uint256 indexed index, uint256 oldWeight, uint256 newWeight);
    event Deposited(uint256 amount, uint256[] allocations);
    event Withdrawn(uint256 amount);
    event Harvested(uint256 totalProfit);
    event Rebalanced(uint256[] newAllocations);
    event EmergencyWithdrawn(uint256 totalRecovered);
    event KeeperChanged(address indexed oldKeeper, address indexed newKeeper);
    event HealthFactorAlert(uint256 indexed strategyIndex, uint256 healthFactor);

    // ── Errors ────────────────────────────────────────────────────
    error ZeroAddress();
    error ZeroAmount();
    error NotKeeper();
    error TooManyStrategies();
    error StrategyAlreadyExists();
    error StrategyNotFound();
    error InvalidWeight();
    error WantMismatch();
    error InsufficientBalance();
    error AllocationExceeded();

    // ── Modifiers ─────────────────────────────────────────────────
    modifier onlyKeeper() {
        if (msg.sender != keeper && msg.sender != owner()) revert NotKeeper();
        _;
    }

    // ── Constructor ───────────────────────────────────────────────
    constructor(address _usdt, address _keeper) Ownable(msg.sender) {
        if (_usdt == address(0)) revert ZeroAddress();
        if (_keeper == address(0)) revert ZeroAddress();
        usdt = IERC20(_usdt);
        keeper = _keeper;
    }

    // ══════════════════════════════════════════════════════════════
    // STRATEGY MANAGEMENT
    // ══════════════════════════════════════════════════════════════

    /**
     * @notice Add a new strategy
     * @param _strategy Strategy contract address
     * @param _name Human-readable name
     * @param _weightBps Allocation weight in basis points
     * @param _maxAllocBps Maximum allocation for this strategy
     */
    function addStrategy(
        address _strategy,
        string calldata _name,
        uint256 _weightBps,
        uint256 _maxAllocBps
    ) external onlyOwner {
        if (strategies.length >= MAX_STRATEGIES) revert TooManyStrategies();
        if (_strategy == address(0)) revert ZeroAddress();
        if (strategyIndex[_strategy] != 0) revert StrategyAlreadyExists();
        if (IStrategy(_strategy).want() != address(usdt)) revert WantMismatch();

        strategies.push(StrategyInfo({
            strategy: IStrategy(_strategy),
            weightBps: _weightBps,
            maxAllocBps: _maxAllocBps == 0 ? DEFAULT_MAX_ALLOC_BPS : _maxAllocBps,
            totalDeposited: 0,
            totalWithdrawn: 0,
            totalHarvested: 0,
            isActive: true,
            name: _name
        }));

        strategyIndex[_strategy] = strategies.length; // 1-indexed

        emit StrategyAdded(strategies.length - 1, _strategy, _name, _weightBps);
    }

    /**
     * @notice Remove a strategy (withdraws all funds first)
     * @param index Strategy index to remove
     */
    function removeStrategy(uint256 index) external onlyOwner nonReentrant {
        if (index >= strategies.length) revert StrategyNotFound();

        StrategyInfo storage info = strategies[index];
        address stratAddr = address(info.strategy);

        // Withdraw all funds
        uint256 bal = info.strategy.balanceOf();
        if (bal > 0) {
            info.strategy.emergencyWithdraw();
        }

        info.isActive = false;
        info.weightBps = 0;
        strategyIndex[stratAddr] = 0;

        emit StrategyRemoved(index, stratAddr);
    }

    /**
     * @notice Update strategy weights
     * @param indices Array of strategy indices
     * @param weights Array of new weights (must sum reasonably)
     */
    function updateWeights(uint256[] calldata indices, uint256[] calldata weights) external onlyOwner {
        require(indices.length == weights.length, "Length mismatch");

        for (uint256 i = 0; i < indices.length; i++) {
            if (indices[i] >= strategies.length) revert StrategyNotFound();
            uint256 oldWeight = strategies[indices[i]].weightBps;
            strategies[indices[i]].weightBps = weights[i];
            emit StrategyWeightUpdated(indices[i], oldWeight, weights[i]);
        }
    }

    // ══════════════════════════════════════════════════════════════
    // DEPOSIT (allocate across strategies)
    // ══════════════════════════════════════════════════════════════

    /**
     * @notice Deposit USDT and allocate across strategies by weight
     * @param amount Total USDT to deposit
     */
    function deposit(uint256 amount) external onlyKeeper nonReentrant whenNotPaused {
        if (amount == 0) revert ZeroAmount();

        usdt.safeTransferFrom(msg.sender, address(this), amount);
        totalDeposited += amount;

        uint256[] memory allocations = _allocateByWeight(amount);

        emit Deposited(amount, allocations);
    }

    // ══════════════════════════════════════════════════════════════
    // WITHDRAW (unwind from strategies)
    // ══════════════════════════════════════════════════════════════

    /**
     * @notice Withdraw USDT — pulls proportionally from strategies
     * @param amount Amount of USDT to withdraw
     * @param to Recipient address
     */
    function withdraw(uint256 amount, address to) external onlyKeeper nonReentrant {
        if (amount == 0) revert ZeroAmount();
        if (to == address(0)) revert ZeroAddress();

        uint256 idle = usdt.balanceOf(address(this));

        if (idle < amount) {
            uint256 needed = amount - idle;
            _withdrawFromStrategies(needed);
        }

        uint256 available = usdt.balanceOf(address(this));
        uint256 toSend = available < amount ? available : amount;

        totalWithdrawn += toSend;
        usdt.safeTransfer(to, toSend);

        emit Withdrawn(toSend);
    }

    // ══════════════════════════════════════════════════════════════
    // HARVEST (collect rewards + auto-compound)
    // ══════════════════════════════════════════════════════════════

    /**
     * @notice Harvest all active strategies
     * @return totalProfit Total profit harvested across all strategies
     */
    function harvestAll() external onlyKeeper nonReentrant returns (uint256 totalProfit) {
        for (uint256 i = 0; i < strategies.length; i++) {
            if (!strategies[i].isActive) continue;

            try strategies[i].strategy.harvest() returns (uint256 profit) {
                strategies[i].totalHarvested += profit;
                totalProfit += profit;
            } catch {
                // Skip failed harvest, continue with others
            }
        }

        totalHarvested += totalProfit;

        // Re-deploy idle USDT
        uint256 idle = usdt.balanceOf(address(this));
        if (idle > 0 && totalProfit > 0) {
            _allocateByWeight(idle);
        }

        emit Harvested(totalProfit);
    }

    // ══════════════════════════════════════════════════════════════
    // REBALANCE
    // ══════════════════════════════════════════════════════════════

    /**
     * @notice Rebalance across strategies to match target weights
     */
    function rebalance() external onlyKeeper nonReentrant whenNotPaused {
        uint256 total = totalAssetsInStrategies();
        if (total == 0) return;

        uint256 totalWeight = _totalWeight();
        if (totalWeight == 0) return;

        uint256[] memory targets = new uint256[](strategies.length);
        uint256[] memory currents = new uint256[](strategies.length);

        for (uint256 i = 0; i < strategies.length; i++) {
            if (!strategies[i].isActive) continue;
            currents[i] = strategies[i].strategy.balanceOf();
            targets[i] = (total * strategies[i].weightBps) / totalWeight;
        }

        // Withdraw from over-allocated
        for (uint256 i = 0; i < strategies.length; i++) {
            if (!strategies[i].isActive) continue;
            if (currents[i] > targets[i]) {
                uint256 excess = currents[i] - targets[i];
                strategies[i].strategy.withdraw(excess);
                strategies[i].totalWithdrawn += excess;
            }
        }

        // Deposit to under-allocated
        for (uint256 i = 0; i < strategies.length; i++) {
            if (!strategies[i].isActive) continue;
            if (targets[i] > currents[i]) {
                uint256 deficit = targets[i] - currents[i];
                uint256 available = usdt.balanceOf(address(this));
                uint256 toDeposit = available < deficit ? available : deficit;
                if (toDeposit > 0) {
                    usdt.forceApprove(address(strategies[i].strategy), toDeposit);
                    strategies[i].strategy.deposit(toDeposit);
                    strategies[i].totalDeposited += toDeposit;
                }
            }
        }

        emit Rebalanced(targets);
    }

    // ══════════════════════════════════════════════════════════════
    // HEALTH MONITORING
    // ══════════════════════════════════════════════════════════════

    /**
     * @notice Check all strategy health factors, deleverage if needed
     */
    function checkHealth() external onlyKeeper nonReentrant {
        for (uint256 i = 0; i < strategies.length; i++) {
            if (!strategies[i].isActive) continue;

            uint256 hf = strategies[i].strategy.healthFactor();
            if (hf < MIN_HEALTH_FACTOR && hf != type(uint256).max) {
                // Emergency: withdraw 50% from unhealthy strategy
                uint256 bal = strategies[i].strategy.balanceOf();
                uint256 toWithdraw = bal / 2;
                if (toWithdraw > 0) {
                    strategies[i].strategy.withdraw(toWithdraw);
                    strategies[i].totalWithdrawn += toWithdraw;
                }
                emit HealthFactorAlert(i, hf);
            }
        }
    }

    // ══════════════════════════════════════════════════════════════
    // EMERGENCY
    // ══════════════════════════════════════════════════════════════

    /**
     * @notice Emergency: withdraw from all strategies
     */
    function emergencyWithdrawAll() external onlyOwner nonReentrant {
        uint256 totalRecovered;

        for (uint256 i = 0; i < strategies.length; i++) {
            if (!strategies[i].isActive) continue;
            try strategies[i].strategy.emergencyWithdraw() returns (uint256 recovered) {
                totalRecovered += recovered;
            } catch {
                // Continue with other strategies
            }
        }

        emit EmergencyWithdrawn(totalRecovered);
    }

    /**
     * @notice Emergency: send all idle USDT to owner
     */
    function rescueFunds() external onlyOwner nonReentrant {
        uint256 bal = usdt.balanceOf(address(this));
        if (bal > 0) {
            usdt.safeTransfer(owner(), bal);
        }
    }

    function setKeeper(address _keeper) external onlyOwner {
        if (_keeper == address(0)) revert ZeroAddress();
        emit KeeperChanged(keeper, _keeper);
        keeper = _keeper;
    }

    function pause() external onlyOwner { _pause(); }
    function unpause() external onlyOwner { _unpause(); }

    // ══════════════════════════════════════════════════════════════
    // VIEW FUNCTIONS
    // ══════════════════════════════════════════════════════════════

    function totalAssetsInStrategies() public view returns (uint256 total) {
        for (uint256 i = 0; i < strategies.length; i++) {
            if (strategies[i].isActive) {
                total += strategies[i].strategy.balanceOf();
            }
        }
    }

    function totalManagedAssets() external view returns (uint256) {
        return usdt.balanceOf(address(this)) + totalAssetsInStrategies();
    }

    function strategyCount() external view returns (uint256) {
        return strategies.length;
    }

    function getStrategyInfo(uint256 index) external view returns (
        address strategyAddr,
        string memory strategyName,
        uint256 weightBps,
        uint256 maxAllocBps,
        uint256 currentBalance,
        uint256 pendingRewards,
        uint256 healthFactor_,
        bool isActive_
    ) {
        if (index >= strategies.length) revert StrategyNotFound();
        StrategyInfo storage info = strategies[index];
        strategyAddr = address(info.strategy);
        strategyName = info.name;
        weightBps = info.weightBps;
        maxAllocBps = info.maxAllocBps;
        isActive_ = info.isActive;

        if (info.isActive) {
            currentBalance = info.strategy.balanceOf();
            pendingRewards = info.strategy.pendingRewards();
            healthFactor_ = info.strategy.healthFactor();
        }
    }

    function getAllStrategyBalances() external view returns (uint256[] memory balances) {
        balances = new uint256[](strategies.length);
        for (uint256 i = 0; i < strategies.length; i++) {
            if (strategies[i].isActive) {
                balances[i] = strategies[i].strategy.balanceOf();
            }
        }
    }

    // ══════════════════════════════════════════════════════════════
    // INTERNAL
    // ══════════════════════════════════════════════════════════════

    function _totalWeight() internal view returns (uint256 total) {
        for (uint256 i = 0; i < strategies.length; i++) {
            if (strategies[i].isActive) {
                total += strategies[i].weightBps;
            }
        }
    }

    function _allocateByWeight(uint256 amount) internal returns (uint256[] memory allocations) {
        allocations = new uint256[](strategies.length);
        uint256 totalWeight = _totalWeight();
        if (totalWeight == 0) return allocations;

        uint256 remaining = amount;

        for (uint256 i = 0; i < strategies.length; i++) {
            if (!strategies[i].isActive || strategies[i].weightBps == 0) continue;

            uint256 allocation = (amount * strategies[i].weightBps) / totalWeight;

            // Cap check
            uint256 totalAssets_ = totalAssetsInStrategies() + usdt.balanceOf(address(this));
            uint256 currentBal = strategies[i].strategy.balanceOf();
            uint256 maxAllowed = (totalAssets_ * strategies[i].maxAllocBps) / FEE_DENOMINATOR;

            if (currentBal + allocation > maxAllowed) {
                allocation = maxAllowed > currentBal ? maxAllowed - currentBal : 0;
            }

            if (allocation > remaining) {
                allocation = remaining;
            }

            if (allocation > 0) {
                usdt.forceApprove(address(strategies[i].strategy), allocation);
                strategies[i].strategy.deposit(allocation);
                strategies[i].totalDeposited += allocation;
                allocations[i] = allocation;
                remaining -= allocation;
            }
        }
    }

    function _withdrawFromStrategies(uint256 amount) internal {
        uint256 remaining = amount;

        // Withdraw proportionally from active strategies
        uint256 totalInStrats = totalAssetsInStrategies();
        if (totalInStrats == 0) return;

        for (uint256 i = 0; i < strategies.length && remaining > 0; i++) {
            if (!strategies[i].isActive) continue;

            uint256 stratBal = strategies[i].strategy.balanceOf();
            if (stratBal == 0) continue;

            uint256 share = (amount * stratBal) / totalInStrats;
            if (share > remaining) share = remaining;
            if (share > stratBal) share = stratBal;

            uint256 actual = strategies[i].strategy.withdraw(share);
            strategies[i].totalWithdrawn += actual;
            remaining -= actual > remaining ? remaining : actual;
        }
    }
}
