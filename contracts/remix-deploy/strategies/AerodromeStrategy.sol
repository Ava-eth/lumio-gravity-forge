// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

/**
 * @title AerodromeStrategy
 * @notice Yield strategy for Aerodrome AMM on Base
 * @dev Deposits LP tokens into Aerodrome gauges to earn AERO rewards
 * 
 * Base Mainnet Addresses:
 *   - AERO Token: 0x940181a94A35A4569E4529A3CDfB74e38FD98631
 *   - Voter: 0x16613524e02ad97eDfeF371bC883F2F5d6C480A5
 *   - Router: 0xcF77a3Ba9A5CA399B7c97c74d54e5b1Beb874E43
 */

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

// ============================================================
// AERODROME INTERFACES
// ============================================================

interface IGauge {
    function deposit(uint256 amount) external;
    function withdraw(uint256 amount) external;
    function getReward(address account) external;
    function balanceOf(address account) external view returns (uint256);
    function earned(address account) external view returns (uint256);
    function rewardRate() external view returns (uint256);
    function totalSupply() external view returns (uint256);
}

interface IVoter {
    function gauges(address pool) external view returns (address);
    function isGauge(address gauge) external view returns (bool);
}

interface IRouter {
    struct Route {
        address from;
        address to;
        bool stable;
        address factory;
    }
    
    function swapExactTokensForTokens(
        uint256 amountIn,
        uint256 amountOutMin,
        Route[] calldata routes,
        address to,
        uint256 deadline
    ) external returns (uint256[] memory amounts);
    
    function getAmountsOut(
        uint256 amountIn,
        Route[] calldata routes
    ) external view returns (uint256[] memory amounts);
}

interface IPool {
    function token0() external view returns (address);
    function token1() external view returns (address);
    function stable() external view returns (bool);
    function factory() external view returns (address);
    function getReserves() external view returns (uint256 reserve0, uint256 reserve1, uint256 blockTimestampLast);
}

// ============================================================
// STRATEGY CONTRACT
// ============================================================

contract AerodromeStrategy is Ownable {
    using SafeERC20 for IERC20;

    // ── State Variables ─────────────────────────────────────────
    
    address public immutable vault;
    address public immutable want;       // LP token
    address public immutable gauge;
    address public immutable aeroToken;
    address public immutable router;
    address public immutable voter;
    
    // Pool tokens for compounding
    address public token0;
    address public token1;
    bool public isStable;
    address public factory;
    
    // Compound settings
    bool public autoCompound;
    uint256 public minAeroToCompound;
    
    uint256 public lastHarvestTimestamp;
    uint256 public totalHarvested;
    uint256 public totalAeroEarned;
    
    bool public paused;

    // ── Events ──────────────────────────────────────────────────
    
    event Deposited(uint256 amount);
    event Withdrawn(uint256 amount);
    event Harvested(uint256 aeroRewards, uint256 compounded);
    event EmergencyWithdrawn(uint256 amount);
    event CompoundSettingsUpdated(bool autoCompound, uint256 minAmount);

    // ── Errors ──────────────────────────────────────────────────
    
    error OnlyVault();
    error IsPaused();
    error ZeroAddress();
    error ZeroAmount();
    error InvalidGauge();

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
        address _want,      // LP token address
        address _voter,
        address _aeroToken,
        address _router
    ) Ownable(msg.sender) {
        if (_vault == address(0)) revert ZeroAddress();
        if (_want == address(0)) revert ZeroAddress();
        if (_voter == address(0)) revert ZeroAddress();
        if (_aeroToken == address(0)) revert ZeroAddress();
        if (_router == address(0)) revert ZeroAddress();
        
        vault = _vault;
        want = _want;
        voter = _voter;
        aeroToken = _aeroToken;
        router = _router;
        
        // Get gauge from voter
        address _gauge = IVoter(_voter).gauges(_want);
        if (_gauge == address(0)) revert InvalidGauge();
        gauge = _gauge;
        
        // Get pool info
        token0 = IPool(_want).token0();
        token1 = IPool(_want).token1();
        isStable = IPool(_want).stable();
        factory = IPool(_want).factory();
        
        // Approvals
        IERC20(_want).approve(_gauge, type(uint256).max);
        IERC20(_aeroToken).approve(_router, type(uint256).max);
        
        autoCompound = true;
        minAeroToCompound = 1e18; // 1 AERO minimum
        lastHarvestTimestamp = block.timestamp;
    }

    // ── Core Strategy Functions ─────────────────────────────────
    
    /**
     * @notice Deposit LP tokens into gauge
     * @param amount Amount to deposit
     */
    function deposit(uint256 amount) external onlyVault whenNotPaused {
        if (amount == 0) revert ZeroAmount();
        
        // Transfer LP from vault
        IERC20(want).safeTransferFrom(vault, address(this), amount);
        
        // Stake in gauge
        IGauge(gauge).deposit(amount);
        
        emit Deposited(amount);
    }
    
    /**
     * @notice Withdraw LP tokens from gauge
     * @param amount Amount to withdraw
     * @return withdrawn Actual amount withdrawn
     */
    function withdraw(uint256 amount) external onlyVault returns (uint256 withdrawn) {
        if (amount == 0) revert ZeroAmount();
        
        uint256 balanceBefore = IERC20(want).balanceOf(address(this));
        
        // Withdraw from gauge
        IGauge(gauge).withdraw(amount);
        
        withdrawn = IERC20(want).balanceOf(address(this)) - balanceBefore;
        
        // Transfer to vault
        IERC20(want).safeTransfer(vault, withdrawn);
        
        emit Withdrawn(withdrawn);
    }
    
    /**
     * @notice Harvest AERO rewards and optionally compound
     * @return profit The profit generated (in want terms if compounded)
     */
    function harvest() external onlyVault returns (uint256 profit) {
        uint256 aeroBefore = IERC20(aeroToken).balanceOf(address(this));
        
        // Claim AERO rewards
        IGauge(gauge).getReward(address(this));
        
        uint256 aeroEarned = IERC20(aeroToken).balanceOf(address(this)) - aeroBefore;
        totalAeroEarned += aeroEarned;
        
        uint256 compounded = 0;
        
        // Auto-compound if enabled and enough AERO
        if (autoCompound && aeroEarned >= minAeroToCompound) {
            compounded = _compound(aeroEarned);
            profit = compounded;
            totalHarvested += compounded;
        } else {
            // Transfer AERO to vault for manual handling
            if (aeroEarned > 0) {
                IERC20(aeroToken).safeTransfer(vault, aeroEarned);
            }
        }
        
        lastHarvestTimestamp = block.timestamp;
        
        emit Harvested(aeroEarned, compounded);
    }
    
    /**
     * @notice Emergency withdraw all funds
     */
    function emergencyWithdraw() external onlyVault {
        uint256 gaugeBalance = IGauge(gauge).balanceOf(address(this));
        
        if (gaugeBalance > 0) {
            IGauge(gauge).withdraw(gaugeBalance);
        }
        
        // Transfer all LP to vault
        uint256 wantBalance = IERC20(want).balanceOf(address(this));
        if (wantBalance > 0) {
            IERC20(want).safeTransfer(vault, wantBalance);
        }
        
        // Transfer any AERO rewards
        uint256 aeroBalance = IERC20(aeroToken).balanceOf(address(this));
        if (aeroBalance > 0) {
            IERC20(aeroToken).safeTransfer(vault, aeroBalance);
        }
        
        emit EmergencyWithdrawn(gaugeBalance);
    }
    
    /**
     * @notice Migrate assets to a new strategy
     */
    function migrate(address newStrategy) external onlyVault {
        if (newStrategy == address(0)) revert ZeroAddress();
        
        // Withdraw all from gauge
        uint256 gaugeBalance = IGauge(gauge).balanceOf(address(this));
        if (gaugeBalance > 0) {
            IGauge(gauge).withdraw(gaugeBalance);
        }
        
        // Claim pending rewards
        IGauge(gauge).getReward(address(this));
        
        // Transfer all LP to new strategy
        uint256 wantBalance = IERC20(want).balanceOf(address(this));
        if (wantBalance > 0) {
            IERC20(want).safeTransfer(newStrategy, wantBalance);
        }
        
        // Transfer AERO
        uint256 aeroBalance = IERC20(aeroToken).balanceOf(address(this));
        if (aeroBalance > 0) {
            IERC20(aeroToken).safeTransfer(newStrategy, aeroBalance);
        }
    }

    // ── Internal Functions ──────────────────────────────────────
    
    /**
     * @notice Compound AERO rewards into more LP
     * @param aeroAmount Amount of AERO to compound
     * @return lpGained Amount of LP tokens gained
     */
    function _compound(uint256 aeroAmount) internal returns (uint256 lpGained) {
        // Split AERO to swap for both tokens
        uint256 halfAero = aeroAmount / 2;
        
        // Swap AERO -> token0
        uint256 token0Gained = _swapAeroFor(token0, halfAero);
        
        // Swap AERO -> token1
        uint256 token1Gained = _swapAeroFor(token1, aeroAmount - halfAero);
        
        // Add liquidity (simplified - would use router.addLiquidity)
        // For now, just return 0 as this needs proper router integration
        lpGained = 0;
        
        // Stake any LP gained
        if (lpGained > 0) {
            IGauge(gauge).deposit(lpGained);
        }
    }
    
    /**
     * @notice Swap AERO for another token
     */
    function _swapAeroFor(address tokenOut, uint256 aeroIn) internal returns (uint256) {
        if (tokenOut == aeroToken) return aeroIn;
        if (aeroIn == 0) return 0;
        
        IRouter.Route[] memory routes = new IRouter.Route[](1);
        routes[0] = IRouter.Route({
            from: aeroToken,
            to: tokenOut,
            stable: false,
            factory: factory
        });
        
        uint256[] memory amounts = IRouter(router).swapExactTokensForTokens(
            aeroIn,
            0, // Accept any amount (should add slippage protection)
            routes,
            address(this),
            block.timestamp
        );
        
        return amounts[amounts.length - 1];
    }

    // ── View Functions ──────────────────────────────────────────
    
    /**
     * @notice Get total assets in strategy
     */
    function balanceOf() external view returns (uint256) {
        return balanceOfWant() + balanceOfPool();
    }
    
    /**
     * @notice Get LP tokens held in strategy
     */
    function balanceOfWant() public view returns (uint256) {
        return IERC20(want).balanceOf(address(this));
    }
    
    /**
     * @notice Get LP tokens staked in gauge
     */
    function balanceOfPool() public view returns (uint256) {
        return IGauge(gauge).balanceOf(address(this));
    }
    
    /**
     * @notice Get pending AERO rewards
     */
    function pendingRewards() external view returns (uint256) {
        return IGauge(gauge).earned(address(this));
    }
    
    /**
     * @notice Get current APR from gauge emissions
     * @return apr APR in basis points
     */
    function currentAPR() external view returns (uint256 apr) {
        uint256 rewardRate = IGauge(gauge).rewardRate();
        uint256 totalStaked = IGauge(gauge).totalSupply();
        
        if (totalStaked == 0) return 0;
        
        // rewardRate is AERO per second
        // APR = (rewardRate * secondsPerYear * aeroPrice) / (totalStaked * lpPrice) * 10000
        // Simplified without price oracle:
        uint256 yearlyRewards = rewardRate * 365 * 24 * 60 * 60;
        apr = (yearlyRewards * 10000) / totalStaked;
    }
    
    function canDeposit() external view returns (bool) {
        return !paused;
    }

    // ── Admin Functions ─────────────────────────────────────────
    
    function setCompoundSettings(bool _autoCompound, uint256 _minAmount) external onlyOwner {
        autoCompound = _autoCompound;
        minAeroToCompound = _minAmount;
        emit CompoundSettingsUpdated(_autoCompound, _minAmount);
    }
    
    function setPaused(bool _paused) external onlyOwner {
        paused = _paused;
    }
    
    function rescueTokens(address token, uint256 amount) external onlyOwner {
        require(token != want && token != aeroToken, "Cannot rescue strategy tokens");
        IERC20(token).safeTransfer(owner(), amount);
    }
}
