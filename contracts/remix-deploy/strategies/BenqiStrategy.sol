// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

/**
 * @title BenqiStrategy
 * @notice Yield strategy for Benqi lending on Avalanche
 * @dev Deposits want tokens into Benqi qiTokens to earn lending yield + QI rewards
 * 
 * Avalanche Mainnet Addresses:
 *   - Comptroller: 0x486Af39519B4Dc9a7fCcd318217352830E8AD9b4
 *   - qiAVAX: 0x5C0401e81Bc07Ca70fAD469b451682c0d747Ef1c
 *   - qiUSDC: 0xBEb5d47A3f720Ec0a390d04b4d41ED7d9688bC7F
 *   - qiUSDT: 0xc9e5999b8e75C3fEB117F6f73E664b9f3C8ff7c3
 *   - QI Token: 0x8729438EB15e2C8B576fCc6AeCdA6A148776C0F5
 */

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

// ============================================================
// BENQI INTERFACES
// ============================================================

interface IQiToken {
    function mint(uint256 mintAmount) external returns (uint256);
    function redeem(uint256 redeemTokens) external returns (uint256);
    function redeemUnderlying(uint256 redeemAmount) external returns (uint256);
    function balanceOf(address owner) external view returns (uint256);
    function balanceOfUnderlying(address owner) external returns (uint256);
    function exchangeRateCurrent() external returns (uint256);
    function exchangeRateStored() external view returns (uint256);
    function supplyRatePerTimestamp() external view returns (uint256);
    function underlying() external view returns (address);
}

interface IQiAVAX {
    function mint() external payable;
    function redeem(uint256 redeemTokens) external returns (uint256);
    function redeemUnderlying(uint256 redeemAmount) external returns (uint256);
    function balanceOf(address owner) external view returns (uint256);
    function balanceOfUnderlying(address owner) external returns (uint256);
    function exchangeRateStored() external view returns (uint256);
}

interface IComptroller {
    function claimReward(uint8 rewardType, address holder) external;
    function claimReward(uint8 rewardType, address holder, address[] memory qiTokens) external;
    function rewardAccrued(uint8 rewardType, address holder) external view returns (uint256);
    function enterMarkets(address[] memory qiTokens) external returns (uint256[] memory);
}

// ============================================================
// STRATEGY CONTRACT
// ============================================================

contract BenqiStrategy is Ownable {
    using SafeERC20 for IERC20;

    // ── Constants ───────────────────────────────────────────────
    
    uint8 public constant REWARD_TYPE_QI = 0;
    uint8 public constant REWARD_TYPE_AVAX = 1;
    
    // ── State Variables ─────────────────────────────────────────
    
    address public immutable vault;
    address public immutable want;
    address public immutable qiToken;
    address public immutable comptroller;
    address public immutable qiRewardToken; // QI token
    
    bool public isNative; // true if want is WAVAX/native
    
    uint256 public lastHarvestTimestamp;
    uint256 public totalHarvested;
    
    bool public paused;

    // ── Events ──────────────────────────────────────────────────
    
    event Deposited(uint256 amount);
    event Withdrawn(uint256 amount);
    event Harvested(uint256 profit, uint256 qiRewards, uint256 avaxRewards);
    event EmergencyWithdrawn(uint256 amount);

    // ── Errors ──────────────────────────────────────────────────
    
    error OnlyVault();
    error IsPaused();
    error ZeroAddress();
    error ZeroAmount();
    error MintFailed();
    error RedeemFailed();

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
        address _qiToken,
        address _comptroller,
        address _qiRewardToken,
        bool _isNative
    ) Ownable(msg.sender) {
        if (_vault == address(0)) revert ZeroAddress();
        if (_want == address(0)) revert ZeroAddress();
        if (_qiToken == address(0)) revert ZeroAddress();
        if (_comptroller == address(0)) revert ZeroAddress();
        
        vault = _vault;
        want = _want;
        qiToken = _qiToken;
        comptroller = _comptroller;
        qiRewardToken = _qiRewardToken;
        isNative = _isNative;
        
        // Approve qiToken to spend want (if not native)
        if (!_isNative) {
            IERC20(_want).approve(_qiToken, type(uint256).max);
        }
        
        // Enter market
        address[] memory markets = new address[](1);
        markets[0] = _qiToken;
        IComptroller(_comptroller).enterMarkets(markets);
        
        lastHarvestTimestamp = block.timestamp;
    }

    // ── Core Strategy Functions ─────────────────────────────────
    
    /**
     * @notice Deposit want tokens into Benqi
     * @param amount Amount to deposit
     */
    function deposit(uint256 amount) external onlyVault whenNotPaused {
        if (amount == 0) revert ZeroAmount();
        
        // Transfer want from vault
        IERC20(want).safeTransferFrom(vault, address(this), amount);
        
        // Mint qiTokens
        if (isNative) {
            // Unwrap WAVAX and mint qiAVAX
            // Note: Requires WAVAX unwrap logic
            IQiAVAX(qiToken).mint{value: amount}();
        } else {
            uint256 result = IQiToken(qiToken).mint(amount);
            if (result != 0) revert MintFailed();
        }
        
        emit Deposited(amount);
    }
    
    /**
     * @notice Withdraw want tokens from Benqi
     * @param amount Amount to withdraw
     * @return withdrawn Actual amount withdrawn
     */
    function withdraw(uint256 amount) external onlyVault returns (uint256 withdrawn) {
        if (amount == 0) revert ZeroAmount();
        
        uint256 balanceBefore = IERC20(want).balanceOf(address(this));
        
        // Redeem underlying from Benqi
        uint256 result;
        if (isNative) {
            result = IQiAVAX(qiToken).redeemUnderlying(amount);
            // Wrap AVAX to WAVAX
            // Note: Requires WAVAX wrap logic
        } else {
            result = IQiToken(qiToken).redeemUnderlying(amount);
        }
        if (result != 0) revert RedeemFailed();
        
        withdrawn = IERC20(want).balanceOf(address(this)) - balanceBefore;
        
        // Transfer to vault
        IERC20(want).safeTransfer(vault, withdrawn);
        
        emit Withdrawn(withdrawn);
    }
    
    /**
     * @notice Harvest yield and claim QI + AVAX rewards
     * @return profit The profit generated since last harvest
     */
    function harvest() external onlyVault returns (uint256 profit) {
        // Get balance before (need to call balanceOfUnderlying to update)
        uint256 balanceBefore = _getUnderlyingBalance();
        
        // Claim QI rewards
        uint256 qiRewards = 0;
        if (qiRewardToken != address(0)) {
            uint256 qiBefore = IERC20(qiRewardToken).balanceOf(address(this));
            
            address[] memory markets = new address[](1);
            markets[0] = qiToken;
            
            try IComptroller(comptroller).claimReward(REWARD_TYPE_QI, address(this), markets) {
                qiRewards = IERC20(qiRewardToken).balanceOf(address(this)) - qiBefore;
            } catch {}
        }
        
        // Claim AVAX rewards
        uint256 avaxRewards = 0;
        uint256 avaxBefore = address(this).balance;
        try IComptroller(comptroller).claimReward(REWARD_TYPE_AVAX, address(this)) {
            avaxRewards = address(this).balance - avaxBefore;
        } catch {}
        
        // Calculate interest profit
        uint256 currentBalance = _getUnderlyingBalance();
        if (currentBalance > balanceBefore) {
            profit = currentBalance - balanceBefore;
            totalHarvested += profit;
        }
        
        lastHarvestTimestamp = block.timestamp;
        
        emit Harvested(profit, qiRewards, avaxRewards);
    }
    
    /**
     * @notice Emergency withdraw all funds
     */
    function emergencyWithdraw() external onlyVault {
        uint256 qiBalance = IQiToken(qiToken).balanceOf(address(this));
        
        if (qiBalance > 0) {
            if (isNative) {
                IQiAVAX(qiToken).redeem(qiBalance);
            } else {
                IQiToken(qiToken).redeem(qiBalance);
            }
        }
        
        // Transfer all want to vault
        uint256 wantBalance = IERC20(want).balanceOf(address(this));
        if (wantBalance > 0) {
            IERC20(want).safeTransfer(vault, wantBalance);
        }
        
        emit EmergencyWithdrawn(qiBalance);
    }
    
    /**
     * @notice Migrate assets to a new strategy
     */
    function migrate(address newStrategy) external onlyVault {
        if (newStrategy == address(0)) revert ZeroAddress();
        
        // Redeem all qiTokens
        uint256 qiBalance = IQiToken(qiToken).balanceOf(address(this));
        if (qiBalance > 0) {
            if (isNative) {
                IQiAVAX(qiToken).redeem(qiBalance);
            } else {
                IQiToken(qiToken).redeem(qiBalance);
            }
        }
        
        // Transfer all want to new strategy
        uint256 wantBalance = IERC20(want).balanceOf(address(this));
        if (wantBalance > 0) {
            IERC20(want).safeTransfer(newStrategy, wantBalance);
        }
        
        // Transfer QI rewards
        if (qiRewardToken != address(0)) {
            uint256 qiRewards = IERC20(qiRewardToken).balanceOf(address(this));
            if (qiRewards > 0) {
                IERC20(qiRewardToken).safeTransfer(newStrategy, qiRewards);
            }
        }
    }

    // ── View Functions ──────────────────────────────────────────
    
    /**
     * @notice Get total assets in strategy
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
     * @notice Get want value of qiTokens
     */
    function balanceOfPool() public view returns (uint256) {
        uint256 qiBalance = IQiToken(qiToken).balanceOf(address(this));
        if (qiBalance == 0) return 0;
        
        // exchangeRateStored is scaled by 1e18
        uint256 exchangeRate = IQiToken(qiToken).exchangeRateStored();
        return (qiBalance * exchangeRate) / 1e18;
    }
    
    /**
     * @notice Get current APY from Benqi
     * @return apy APY in basis points
     */
    function currentAPY() external view returns (uint256 apy) {
        // supplyRatePerTimestamp is the interest rate per second scaled by 1e18
        uint256 ratePerSecond = IQiToken(qiToken).supplyRatePerTimestamp();
        // APY = (1 + ratePerSecond)^secondsPerYear - 1
        // Simplified: APY ≈ ratePerSecond * secondsPerYear
        uint256 secondsPerYear = 365 * 24 * 60 * 60;
        apy = (ratePerSecond * secondsPerYear) / 1e14; // Convert to bps
    }
    
    /**
     * @notice Get pending QI rewards
     */
    function pendingQiRewards() external view returns (uint256) {
        return IComptroller(comptroller).rewardAccrued(REWARD_TYPE_QI, address(this));
    }
    
    /**
     * @notice Get pending AVAX rewards
     */
    function pendingAvaxRewards() external view returns (uint256) {
        return IComptroller(comptroller).rewardAccrued(REWARD_TYPE_AVAX, address(this));
    }
    
    function canDeposit() external view returns (bool) {
        return !paused;
    }

    // ── Internal Functions ──────────────────────────────────────
    
    function _getUnderlyingBalance() internal returns (uint256) {
        return IQiToken(qiToken).balanceOfUnderlying(address(this));
    }

    // ── Admin Functions ─────────────────────────────────────────
    
    function setPaused(bool _paused) external onlyOwner {
        paused = _paused;
    }
    
    function rescueTokens(address token, uint256 amount) external onlyOwner {
        require(token != want && token != qiToken, "Cannot rescue strategy tokens");
        IERC20(token).safeTransfer(owner(), amount);
    }
    
    receive() external payable {}
}
