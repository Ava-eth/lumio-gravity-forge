// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

/**
 * @title YieldYakStrategy
 * @notice Yield strategy for Yield Yak auto-compounding vaults on Avalanche
 * @dev Deposits into YY vaults which auto-compound underlying yields
 * 
 * Avalanche Mainnet Popular Vaults:
 *   - YY USDC (Aave): 0x7b8aD8E96A9D8eAa6582d8d1B1d4D3C0BF1F5cE8
 *   - YY WAVAX (Benqi): 0x957CA4a4aA7CDc866CF430bb140753F04e273bC0
 */

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

// ============================================================
// YIELD YAK INTERFACES
// ============================================================

interface IYakVault {
    function deposit(uint256 amount) external;
    function withdraw(uint256 amount) external;
    function depositFor(address account, uint256 amount) external;
    
    function balanceOf(address account) external view returns (uint256);
    function totalSupply() external view returns (uint256);
    function totalDeposits() external view returns (uint256);
    
    function getDepositTokensForShares(uint256 amount) external view returns (uint256);
    function getSharesForDepositTokens(uint256 amount) external view returns (uint256);
    
    function depositToken() external view returns (address);
}

interface IYakRouter {
    struct Trade {
        uint256 amountIn;
        uint256 amountOut;
        address[] path;
        address[] adapters;
    }
    
    function swapNoSplit(
        Trade calldata trade,
        address to,
        uint256 fee
    ) external;
}

// ============================================================
// STRATEGY CONTRACT
// ============================================================

contract YieldYakStrategy is Ownable {
    using SafeERC20 for IERC20;

    // ── State Variables ─────────────────────────────────────────
    
    address public immutable vault;          // Our LumioVault
    address public immutable want;           // Underlying token (USDC, WAVAX, etc.)
    address public immutable yakVault;       // Yield Yak vault
    address public yakRouter;                // YY aggregator router
    
    uint256 public lastHarvestTimestamp;
    uint256 public totalHarvested;
    uint256 public lastSharePrice;
    
    bool public paused;

    // ── Events ──────────────────────────────────────────────────
    
    event Deposited(uint256 amount, uint256 shares);
    event Withdrawn(uint256 amount, uint256 shares);
    event Harvested(uint256 profit);
    event EmergencyWithdrawn(uint256 amount);
    event RouterUpdated(address indexed newRouter);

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
        address _yakVault,
        address _yakRouter
    ) Ownable(msg.sender) {
        if (_vault == address(0)) revert ZeroAddress();
        if (_yakVault == address(0)) revert ZeroAddress();
        
        vault = _vault;
        yakVault = _yakVault;
        yakRouter = _yakRouter;
        
        // Get want token from YY vault
        want = IYakVault(_yakVault).depositToken();
        
        // Approve YY vault to spend want
        IERC20(want).approve(_yakVault, type(uint256).max);
        
        lastHarvestTimestamp = block.timestamp;
        lastSharePrice = _getSharePrice();
    }

    // ── Core Strategy Functions ─────────────────────────────────
    
    /**
     * @notice Deposit want tokens into Yield Yak vault
     * @param amount Amount to deposit
     */
    function deposit(uint256 amount) external onlyVault whenNotPaused {
        if (amount == 0) revert ZeroAmount();
        
        // Transfer want from our vault
        IERC20(want).safeTransferFrom(vault, address(this), amount);
        
        uint256 sharesBefore = IYakVault(yakVault).balanceOf(address(this));
        
        // Deposit into YY vault
        IYakVault(yakVault).deposit(amount);
        
        uint256 sharesGained = IYakVault(yakVault).balanceOf(address(this)) - sharesBefore;
        
        emit Deposited(amount, sharesGained);
    }
    
    /**
     * @notice Withdraw want tokens from Yield Yak vault
     * @param amount Amount of want to withdraw
     * @return withdrawn Actual amount withdrawn
     */
    function withdraw(uint256 amount) external onlyVault returns (uint256 withdrawn) {
        if (amount == 0) revert ZeroAmount();
        
        // Calculate shares needed
        uint256 sharesToWithdraw = IYakVault(yakVault).getSharesForDepositTokens(amount);
        uint256 ourShares = IYakVault(yakVault).balanceOf(address(this));
        
        // Cap at our balance
        if (sharesToWithdraw > ourShares) {
            sharesToWithdraw = ourShares;
        }
        
        uint256 wantBefore = IERC20(want).balanceOf(address(this));
        
        // Withdraw from YY vault
        IYakVault(yakVault).withdraw(sharesToWithdraw);
        
        withdrawn = IERC20(want).balanceOf(address(this)) - wantBefore;
        
        // Transfer to our vault
        IERC20(want).safeTransfer(vault, withdrawn);
        
        emit Withdrawn(withdrawn, sharesToWithdraw);
    }
    
    /**
     * @notice Harvest yield (YY auto-compounds, we just track profit)
     * @return profit The profit generated since last harvest
     */
    function harvest() external onlyVault returns (uint256 profit) {
        // YY vaults auto-compound, so we just track share price increase
        uint256 currentSharePrice = _getSharePrice();
        
        if (currentSharePrice > lastSharePrice) {
            // Calculate profit based on our shares
            uint256 ourShares = IYakVault(yakVault).balanceOf(address(this));
            uint256 currentValue = IYakVault(yakVault).getDepositTokensForShares(ourShares);
            uint256 previousValue = (ourShares * lastSharePrice) / 1e18;
            
            if (currentValue > previousValue) {
                profit = currentValue - previousValue;
                totalHarvested += profit;
            }
        }
        
        lastSharePrice = currentSharePrice;
        lastHarvestTimestamp = block.timestamp;
        
        emit Harvested(profit);
    }
    
    /**
     * @notice Emergency withdraw all funds
     */
    function emergencyWithdraw() external onlyVault {
        uint256 shares = IYakVault(yakVault).balanceOf(address(this));
        
        if (shares > 0) {
            IYakVault(yakVault).withdraw(shares);
        }
        
        // Transfer all want to our vault
        uint256 wantBalance = IERC20(want).balanceOf(address(this));
        if (wantBalance > 0) {
            IERC20(want).safeTransfer(vault, wantBalance);
        }
        
        emit EmergencyWithdrawn(shares);
    }
    
    /**
     * @notice Migrate assets to a new strategy
     */
    function migrate(address newStrategy) external onlyVault {
        if (newStrategy == address(0)) revert ZeroAddress();
        
        // Withdraw all from YY
        uint256 shares = IYakVault(yakVault).balanceOf(address(this));
        if (shares > 0) {
            IYakVault(yakVault).withdraw(shares);
        }
        
        // Transfer all want to new strategy
        uint256 wantBalance = IERC20(want).balanceOf(address(this));
        if (wantBalance > 0) {
            IERC20(want).safeTransfer(newStrategy, wantBalance);
        }
    }

    // ── View Functions ──────────────────────────────────────────
    
    /**
     * @notice Get total assets in strategy (in want terms)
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
     * @notice Get want value of YY shares
     */
    function balanceOfPool() public view returns (uint256) {
        uint256 shares = IYakVault(yakVault).balanceOf(address(this));
        if (shares == 0) return 0;
        return IYakVault(yakVault).getDepositTokensForShares(shares);
    }
    
    /**
     * @notice Get YY share balance
     */
    function shareBalance() external view returns (uint256) {
        return IYakVault(yakVault).balanceOf(address(this));
    }
    
    /**
     * @notice Get current share price from YY vault
     */
    function currentSharePrice() external view returns (uint256) {
        return _getSharePrice();
    }
    
    /**
     * @notice Estimate APY based on share price growth
     * @return apy APY in basis points
     */
    function estimatedAPY() external view returns (uint256 apy) {
        if (lastHarvestTimestamp == 0) return 0;
        
        uint256 elapsed = block.timestamp - lastHarvestTimestamp;
        if (elapsed == 0) return 0;
        
        uint256 currentPrice = _getSharePrice();
        if (currentPrice <= lastSharePrice) return 0;
        
        // APY = ((currentPrice - lastPrice) / lastPrice) * (secondsPerYear / elapsed) * 10000
        uint256 priceGrowth = currentPrice - lastSharePrice;
        uint256 secondsPerYear = 365 * 24 * 60 * 60;
        
        apy = (priceGrowth * secondsPerYear * 10000) / (lastSharePrice * elapsed);
    }
    
    function canDeposit() external view returns (bool) {
        return !paused;
    }

    // ── Internal Functions ──────────────────────────────────────
    
    function _getSharePrice() internal view returns (uint256) {
        uint256 totalShares = IYakVault(yakVault).totalSupply();
        if (totalShares == 0) return 1e18;
        
        uint256 totalDeposits = IYakVault(yakVault).totalDeposits();
        return (totalDeposits * 1e18) / totalShares;
    }

    // ── Admin Functions ─────────────────────────────────────────
    
    function setRouter(address _router) external onlyOwner {
        yakRouter = _router;
        emit RouterUpdated(_router);
    }
    
    function setPaused(bool _paused) external onlyOwner {
        paused = _paused;
    }
    
    function rescueTokens(address token, uint256 amount) external onlyOwner {
        require(token != want, "Cannot rescue want token");
        IERC20(token).safeTransfer(owner(), amount);
    }
}
