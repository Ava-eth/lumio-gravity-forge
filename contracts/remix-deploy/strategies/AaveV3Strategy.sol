// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

/**
 * @title AaveV3Strategy
 * @notice Yield strategy for Aave V3 lending pools
 * @dev Deposits want tokens into Aave V3 to earn lending yield
 * 
 * Supported Networks:
 *   - Base: Pool 0xA238Dd80C259a72e81d7e4664a9801593F98d1c5
 *   - Avalanche: Pool 0x794a61358D6845594F94dc1DB02A252b5b4814aD
 *   - Arbitrum: Pool 0x794a61358D6845594F94dc1DB02A252b5b4814aD
 */

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

// ============================================================
// AAVE V3 INTERFACES
// ============================================================

interface IPool {
    function supply(address asset, uint256 amount, address onBehalfOf, uint16 referralCode) external;
    function withdraw(address asset, uint256 amount, address to) external returns (uint256);
    function getReserveData(address asset) external view returns (
        uint256 configuration,
        uint128 liquidityIndex,
        uint128 currentLiquidityRate,
        uint128 variableBorrowIndex,
        uint128 currentVariableBorrowRate,
        uint128 currentStableBorrowRate,
        uint40 lastUpdateTimestamp,
        uint16 id,
        address aTokenAddress,
        address stableDebtTokenAddress,
        address variableDebtTokenAddress,
        address interestRateStrategyAddress,
        uint128 accruedToTreasury,
        uint128 unbacked,
        uint128 isolationModeTotalDebt
    );
}

interface IAToken {
    function balanceOf(address account) external view returns (uint256);
    function scaledBalanceOf(address account) external view returns (uint256);
}

interface IRewardsController {
    function claimAllRewards(address[] calldata assets, address to) 
        external returns (address[] memory rewardsList, uint256[] memory claimedAmounts);
    function getUserRewards(address[] calldata assets, address user, address reward) 
        external view returns (uint256);
}

// ============================================================
// STRATEGY CONTRACT
// ============================================================

contract AaveV3Strategy is Ownable {
    using SafeERC20 for IERC20;

    // ── State Variables ─────────────────────────────────────────
    
    address public immutable vault;
    address public immutable want;
    address public immutable pool;
    address public aToken;
    address public rewardsController;
    
    uint256 public lastHarvestTimestamp;
    uint256 public totalHarvested;
    
    bool public paused;

    // ── Events ──────────────────────────────────────────────────
    
    event Deposited(uint256 amount);
    event Withdrawn(uint256 amount);
    event Harvested(uint256 profit);
    event EmergencyWithdrawn(uint256 amount);
    event RewardsControllerUpdated(address indexed newController);

    // ── Errors ──────────────────────────────────────────────────
    
    error OnlyVault();
    error IsPaused();
    error ZeroAddress();
    error ZeroAmount();

    // ── Modifiers ───────────────────────────────────────────────
    
    modifier onlyVault() {
        if (msg.sender != vault) revert OnlyVault();
        _;
    }
    
    modifier whenNotPaused() {
        if (paused) revert IsPaused();
        _;
    }

    // ── Constructor ─────────────────────────────────────────────
    
    constructor(
        address _vault,
        address _want,
        address _pool,
        address _rewardsController
    ) Ownable(msg.sender) {
        if (_vault == address(0)) revert ZeroAddress();
        if (_want == address(0)) revert ZeroAddress();
        if (_pool == address(0)) revert ZeroAddress();
        
        vault = _vault;
        want = _want;
        pool = _pool;
        rewardsController = _rewardsController;
        
        // Get aToken address from pool
        (,,,,,,,,address _aToken,,,,,,) = IPool(_pool).getReserveData(_want);
        aToken = _aToken;
        
        // Approve pool to spend want tokens
        IERC20(_want).approve(_pool, type(uint256).max);
        
        lastHarvestTimestamp = block.timestamp;
    }

    // ── Core Strategy Functions ─────────────────────────────────
    
    /**
     * @notice Deposit want tokens into Aave V3
     * @param amount Amount to deposit
     */
    function deposit(uint256 amount) external onlyVault whenNotPaused {
        if (amount == 0) revert ZeroAmount();
        
        // Transfer want from vault
        IERC20(want).safeTransferFrom(vault, address(this), amount);
        
        // Supply to Aave V3
        IPool(pool).supply(want, amount, address(this), 0);
        
        emit Deposited(amount);
    }
    
    /**
     * @notice Withdraw want tokens from Aave V3
     * @param amount Amount to withdraw
     * @return withdrawn Actual amount withdrawn
     */
    function withdraw(uint256 amount) external onlyVault returns (uint256 withdrawn) {
        if (amount == 0) revert ZeroAmount();
        
        uint256 balanceBefore = IERC20(want).balanceOf(address(this));
        
        // Withdraw from Aave V3
        IPool(pool).withdraw(want, amount, address(this));
        
        withdrawn = IERC20(want).balanceOf(address(this)) - balanceBefore;
        
        // Transfer to vault
        IERC20(want).safeTransfer(vault, withdrawn);
        
        emit Withdrawn(withdrawn);
    }
    
    /**
     * @notice Harvest yield and claim rewards
     * @return profit The profit generated since last harvest
     */
    function harvest() external onlyVault returns (uint256 profit) {
        uint256 balanceBefore = balanceOfPool();
        
        // Claim any AAVE/reward tokens if rewards controller is set
        if (rewardsController != address(0)) {
            address[] memory assets = new address[](1);
            assets[0] = aToken;
            
            try IRewardsController(rewardsController).claimAllRewards(assets, address(this)) {
                // Rewards claimed successfully - could swap to want here
            } catch {
                // No rewards or claim failed, continue
            }
        }
        
        // Calculate profit from interest accrued
        // aToken balance grows automatically with interest
        uint256 currentBalance = balanceOfPool();
        
        if (currentBalance > balanceBefore) {
            profit = currentBalance - balanceBefore;
            totalHarvested += profit;
        }
        
        lastHarvestTimestamp = block.timestamp;
        
        emit Harvested(profit);
    }
    
    /**
     * @notice Emergency withdraw all funds
     */
    function emergencyWithdraw() external onlyVault {
        uint256 aTokenBalance = IAToken(aToken).balanceOf(address(this));
        
        if (aTokenBalance > 0) {
            IPool(pool).withdraw(want, type(uint256).max, vault);
        }
        
        // Transfer any remaining want tokens
        uint256 wantBalance = IERC20(want).balanceOf(address(this));
        if (wantBalance > 0) {
            IERC20(want).safeTransfer(vault, wantBalance);
        }
        
        emit EmergencyWithdrawn(aTokenBalance);
    }
    
    /**
     * @notice Migrate assets to a new strategy
     * @param newStrategy Address of the new strategy
     */
    function migrate(address newStrategy) external onlyVault {
        if (newStrategy == address(0)) revert ZeroAddress();
        
        // Withdraw all from Aave
        uint256 aTokenBalance = IAToken(aToken).balanceOf(address(this));
        if (aTokenBalance > 0) {
            IPool(pool).withdraw(want, type(uint256).max, address(this));
        }
        
        // Transfer all want to new strategy
        uint256 wantBalance = IERC20(want).balanceOf(address(this));
        if (wantBalance > 0) {
            IERC20(want).safeTransfer(newStrategy, wantBalance);
        }
    }

    // ── View Functions ──────────────────────────────────────────
    
    /**
     * @notice Get total assets in strategy (aToken balance)
     */
    function balanceOf() external view returns (uint256) {
        return balanceOfWant() + balanceOfPool();
    }
    
    /**
     * @notice Get want tokens held in strategy
     */
    function balanceOfWant() public view returns (uint256) {
        return IERC20(want).balanceOf(address(this));
    }
    
    /**
     * @notice Get want value of aTokens (includes accrued interest)
     */
    function balanceOfPool() public view returns (uint256) {
        return IAToken(aToken).balanceOf(address(this));
    }
    
    /**
     * @notice Get current APY from Aave
     * @return apy APY in basis points (1% = 100)
     */
    function currentAPY() external view returns (uint256 apy) {
        (,, uint128 liquidityRate,,,,,,,,,,,,,) = IPool(pool).getReserveData(want);
        // liquidityRate is in RAY (27 decimals), convert to bps
        // APY ≈ rate / 1e23 (simplified, actual calculation uses compounding)
        apy = uint256(liquidityRate) / 1e23;
    }
    
    /**
     * @notice Check if strategy can accept deposits
     */
    function canDeposit() external view returns (bool) {
        return !paused;
    }

    // ── Admin Functions ─────────────────────────────────────────
    
    function setRewardsController(address _rewardsController) external onlyOwner {
        rewardsController = _rewardsController;
        emit RewardsControllerUpdated(_rewardsController);
    }
    
    function setPaused(bool _paused) external onlyOwner {
        paused = _paused;
    }
    
    /**
     * @notice Rescue stuck tokens (not want or aToken)
     */
    function rescueTokens(address token, uint256 amount) external onlyOwner {
        require(token != want && token != aToken, "Cannot rescue strategy tokens");
        IERC20(token).safeTransfer(owner(), amount);
    }
}
