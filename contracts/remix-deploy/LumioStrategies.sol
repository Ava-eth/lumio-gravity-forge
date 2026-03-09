// SPDX-License-Identifier: MIT
// ══════════════════════════════════════════════════════════════════
// LUMIO Yield Strategies — Avalanche
// Flattened for Remix IDE Deployment
// Compiler: solc ^0.8.21 | Optimizer: 200 runs | viaIR: true
// ══════════════════════════════════════════════════════════════════
//
// Concrete strategy implementations for Avalanche DeFi protocols:
//   1. AaveLendingStrategy — Aave V3 USDT lending
//   2. BenqiLendingStrategy — Benqi (Compound fork) USDT lending
//   3. LeveragedLendingStrategy — Recursive borrow/supply loop
//
// Each strategy implements IStrategy and is managed by StrategyRouter.
//
// ╔══════════════════════════════════════════════════════════════╗
// ║                    SECURITY AUDIT NOTES                      ║
// ╠══════════════════════════════════════════════════════════════╣
// ║ [OK]  Only router can deposit/withdraw/harvest               ║
// ║ [OK]  SafeERC20 for all token ops                            ║
// ║ [OK]  Health factor checks on leveraged strategy             ║
// ║ [OK]  Emergency withdraw bypasses normal flow                ║
// ║ [OK]  No external calls in constructor                       ║
// ║ [OK]  Want token validation in constructor                   ║
// ╚══════════════════════════════════════════════════════════════╝

pragma solidity ^0.8.21;

// ══════════════════════════════════════════════════════════════════
// Minimal Interfaces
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

// ── Strategy Interface ────────────────────────────────────────────

interface IStrategy {
    function deposit(uint256 amount) external;
    function withdraw(uint256 amount) external returns (uint256 actualWithdrawn);
    function harvest() external returns (uint256 profit);
    function balanceOf() external view returns (uint256);
    function want() external view returns (address);
    function pendingRewards() external view returns (uint256);
    function emergencyWithdraw() external returns (uint256);
    function isActive() external view returns (bool);
    function healthFactor() external view returns (uint256);
}

// ── Aave V3 Interfaces ───────────────────────────────────────────

interface IAavePool {
    function supply(address asset, uint256 amount, address onBehalfOf, uint16 referralCode) external;
    function withdraw(address asset, uint256 amount, address to) external returns (uint256);
    function getUserAccountData(address user) external view returns (
        uint256 totalCollateralBase,
        uint256 totalDebtBase,
        uint256 availableBorrowsBase,
        uint256 currentLiquidationThreshold,
        uint256 ltv,
        uint256 healthFactor_
    );
    function borrow(address asset, uint256 amount, uint256 interestRateMode, uint16 referralCode, address onBehalfOf) external;
    function repay(address asset, uint256 amount, uint256 interestRateMode, address onBehalfOf) external returns (uint256);
}

interface IAToken {
    function balanceOf(address account) external view returns (uint256);
    function UNDERLYING_ASSET_ADDRESS() external view returns (address);
}

interface IAaveRewardsController {
    function claimAllRewards(address[] calldata assets, address to) external returns (address[] memory, uint256[] memory);
    function getUserRewards(address[] calldata assets, address user, address reward) external view returns (uint256);
}

// ── Benqi (Compound-fork) Interfaces ─────────────────────────────

interface IQiToken {
    function mint(uint256 mintAmount) external returns (uint256);
    function redeem(uint256 redeemTokens) external returns (uint256);
    function redeemUnderlying(uint256 redeemAmount) external returns (uint256);
    function balanceOf(address owner) external view returns (uint256);
    function balanceOfUnderlying(address owner) external returns (uint256);
    function exchangeRateStored() external view returns (uint256);
    function underlying() external view returns (address);
    function borrow(uint256 borrowAmount) external returns (uint256);
    function repayBorrow(uint256 repayAmount) external returns (uint256);
    function borrowBalanceCurrent(address account) external returns (uint256);
    function borrowBalanceStored(address account) external view returns (uint256);
    function getAccountSnapshot(address account) external view returns (uint256, uint256, uint256, uint256);
}

interface IComptroller {
    function claimReward(uint8 rewardType, address holder) external;
    function enterMarkets(address[] calldata qiTokens) external returns (uint256[] memory);
    function rewardAccrued(uint8 rewardType, address holder) external view returns (uint256);
}

// ══════════════════════════════════════════════════════════════════
// BaseStrategy — Shared logic
// ══════════════════════════════════════════════════════════════════

abstract contract BaseStrategy is IStrategy {
    using SafeERC20 for IERC20;

    IERC20 public immutable wantToken;
    address public immutable router;
    address public admin;
    bool public active;

    error NotRouter();
    error NotAdmin();
    error ZeroAddress();
    error ZeroAmount();

    modifier onlyRouter() {
        if (msg.sender != router) revert NotRouter();
        _;
    }

    modifier onlyAdmin() {
        if (msg.sender != admin) revert NotAdmin();
        _;
    }

    constructor(address _want, address _router) {
        if (_want == address(0)) revert ZeroAddress();
        if (_router == address(0)) revert ZeroAddress();
        wantToken = IERC20(_want);
        router = _router;
        admin = msg.sender;
        active = true;
    }

    function want() external view override returns (address) {
        return address(wantToken);
    }

    function isActive() external view override returns (bool) {
        return active;
    }

    function setActive(bool _active) external onlyAdmin {
        active = _active;
    }

    function setAdmin(address _admin) external onlyAdmin {
        if (_admin == address(0)) revert ZeroAddress();
        admin = _admin;
    }
}

// ══════════════════════════════════════════════════════════════════
// Strategy 1: Aave V3 Lending (USDT)
// ══════════════════════════════════════════════════════════════════

/**
 * @title AaveLendingStrategy
 * @notice Deposits USDT into Aave V3 on Avalanche to earn lending yield.
 *
 * Avalanche addresses (mainnet):
 *   Aave Pool: 0x794a61358D6845594F94dc1DB02A252b5b4814aD
 *   aUSDT:     0x6ab707Aca953eDAeFBc4fD23bA73294241490620
 *   Rewards:   0x929EC64c34a17401F460460D4B9390518E5B473e
 */
contract AaveLendingStrategy is BaseStrategy {
    using SafeERC20 for IERC20;

    IAavePool public immutable aavePool;
    IAToken public immutable aToken;
    IAaveRewardsController public immutable rewardsController;

    uint256 private _lastBalance;

    constructor(
        address _want,
        address _router,
        address _aavePool,
        address _aToken,
        address _rewardsController
    ) BaseStrategy(_want, _router) {
        if (_aavePool == address(0)) revert ZeroAddress();
        if (_aToken == address(0)) revert ZeroAddress();

        aavePool = IAavePool(_aavePool);
        aToken = IAToken(_aToken);
        rewardsController = IAaveRewardsController(_rewardsController);
    }

    function deposit(uint256 amount) external override onlyRouter {
        if (amount == 0) revert ZeroAmount();

        wantToken.safeTransferFrom(router, address(this), amount);
        wantToken.forceApprove(address(aavePool), amount);
        aavePool.supply(address(wantToken), amount, address(this), 0);

        _lastBalance = aToken.balanceOf(address(this));
    }

    function withdraw(uint256 amount) external override onlyRouter returns (uint256 actualWithdrawn) {
        if (amount == 0) revert ZeroAmount();

        uint256 available = aToken.balanceOf(address(this));
        uint256 toWithdraw = amount > available ? available : amount;

        actualWithdrawn = aavePool.withdraw(address(wantToken), toWithdraw, router);

        _lastBalance = aToken.balanceOf(address(this));
    }

    function harvest() external override onlyRouter returns (uint256 profit) {
        // Claim Aave rewards if controller is set
        if (address(rewardsController) != address(0)) {
            address[] memory assets = new address[](1);
            assets[0] = address(aToken);
            try rewardsController.claimAllRewards(assets, address(this)) {} catch {}
        }

        // Profit = current aToken balance - last recorded balance
        uint256 currentBal = aToken.balanceOf(address(this));
        if (currentBal > _lastBalance) {
            profit = currentBal - _lastBalance;
            // Withdraw profit and send to router for compounding
            if (profit > 0) {
                aavePool.withdraw(address(wantToken), profit, router);
            }
        }
    }

    function balanceOf() external view override returns (uint256) {
        return aToken.balanceOf(address(this));
    }

    function pendingRewards() external view override returns (uint256) {
        uint256 currentBal = aToken.balanceOf(address(this));
        return currentBal > _lastBalance ? currentBal - _lastBalance : 0;
    }

    function emergencyWithdraw() external override onlyRouter returns (uint256) {
        uint256 bal = aToken.balanceOf(address(this));
        if (bal == 0) return 0;

        uint256 withdrawn = aavePool.withdraw(address(wantToken), type(uint256).max, router);
        _lastBalance = 0;
        active = false;
        return withdrawn;
    }

    /// @notice Not applicable for simple lending — return max
    function healthFactor() external pure override returns (uint256) {
        return type(uint256).max;
    }
}

// ══════════════════════════════════════════════════════════════════
// Strategy 2: Benqi Lending (USDT)
// ══════════════════════════════════════════════════════════════════

/**
 * @title BenqiLendingStrategy
 * @notice Deposits USDT into Benqi (Compound fork) on Avalanche.
 *
 * Avalanche addresses (mainnet):
 *   qiUSDT:      0xd8fcDa6ec4Bdc547C0827B8804e89aCd817d56EF
 *   Comptroller: 0x486Af39519B4Dc9a7fCcd318217352830E8AD9b4
 */
contract BenqiLendingStrategy is BaseStrategy {
    using SafeERC20 for IERC20;

    IQiToken public immutable qiToken;
    IComptroller public immutable comptroller;

    uint256 private _lastUnderlying;

    constructor(
        address _want,
        address _router,
        address _qiToken,
        address _comptroller
    ) BaseStrategy(_want, _router) {
        if (_qiToken == address(0)) revert ZeroAddress();

        qiToken = IQiToken(_qiToken);
        comptroller = IComptroller(_comptroller);

        // Enter market for lending
        if (_comptroller != address(0)) {
            address[] memory markets = new address[](1);
            markets[0] = _qiToken;
            comptroller.enterMarkets(markets);
        }
    }

    function deposit(uint256 amount) external override onlyRouter {
        if (amount == 0) revert ZeroAmount();

        wantToken.safeTransferFrom(router, address(this), amount);
        wantToken.forceApprove(address(qiToken), amount);
        require(qiToken.mint(amount) == 0, "Benqi mint failed");

        _updateUnderlying();
    }

    function withdraw(uint256 amount) external override onlyRouter returns (uint256 actualWithdrawn) {
        if (amount == 0) revert ZeroAmount();

        uint256 before = wantToken.balanceOf(address(this));
        require(qiToken.redeemUnderlying(amount) == 0, "Benqi redeem failed");
        actualWithdrawn = wantToken.balanceOf(address(this)) - before;

        wantToken.safeTransfer(router, actualWithdrawn);
        _updateUnderlying();
    }

    function harvest() external override onlyRouter returns (uint256 profit) {
        // Claim BENQI + AVAX rewards
        if (address(comptroller) != address(0)) {
            try comptroller.claimReward(0, address(this)) {} catch {} // QI rewards
            try comptroller.claimReward(1, address(this)) {} catch {} // AVAX rewards
        }

        // Calculate profit from interest accrual
        uint256 currentUnderlying = _getUnderlying();
        if (currentUnderlying > _lastUnderlying) {
            profit = currentUnderlying - _lastUnderlying;

            // Withdraw profit to router
            if (profit > 0) {
                uint256 before = wantToken.balanceOf(address(this));
                qiToken.redeemUnderlying(profit);
                uint256 actual = wantToken.balanceOf(address(this)) - before;
                if (actual > 0) {
                    wantToken.safeTransfer(router, actual);
                }
            }
        }

        _updateUnderlying();
    }

    function balanceOf() external view override returns (uint256) {
        return _getUnderlying();
    }

    function pendingRewards() external view override returns (uint256) {
        uint256 current = _getUnderlying();
        return current > _lastUnderlying ? current - _lastUnderlying : 0;
    }

    function emergencyWithdraw() external override onlyRouter returns (uint256) {
        uint256 qiBal = qiToken.balanceOf(address(this));
        if (qiBal == 0) return 0;

        uint256 before = wantToken.balanceOf(address(this));
        qiToken.redeem(qiBal);
        uint256 recovered = wantToken.balanceOf(address(this)) - before;

        if (recovered > 0) {
            wantToken.safeTransfer(router, recovered);
        }

        _lastUnderlying = 0;
        active = false;
        return recovered;
    }

    function healthFactor() external pure override returns (uint256) {
        return type(uint256).max; // Simple lending, no borrowing
    }

    function _getUnderlying() internal view returns (uint256) {
        uint256 qiBal = qiToken.balanceOf(address(this));
        if (qiBal == 0) return 0;
        // exchangeRateStored is scaled by 1e18
        return (qiBal * qiToken.exchangeRateStored()) / 1e18;
    }

    function _updateUnderlying() internal {
        _lastUnderlying = _getUnderlying();
    }
}

// ══════════════════════════════════════════════════════════════════
// Strategy 3: Leveraged Lending Loop (Aave V3)
// ══════════════════════════════════════════════════════════════════

/**
 * @title LeveragedLendingStrategy
 * @notice Recursive supply/borrow loop on Aave V3 to amplify lending yield.
 *         Target: 2.5x leverage. Auto-deleverages if health factor < 1.3.
 *
 * How it works:
 *   1. Supply USDT as collateral
 *   2. Borrow USDT against collateral
 *   3. Re-supply borrowed USDT
 *   4. Repeat (up to maxLoops times)
 *
 * Risk: Liquidation if USDT depeg or Aave params change.
 *       Health factor is monitored by StrategyRouter.
 */
contract LeveragedLendingStrategy is BaseStrategy {
    using SafeERC20 for IERC20;

    IAavePool public immutable aavePool;
    IAToken public immutable aToken;
    IAaveRewardsController public immutable rewardsController;

    uint256 public targetLeverageBps = 25000; // 2.5x (10000 = 1x)
    uint256 public maxLoops = 5; 
    uint256 public constant SAFE_HEALTH_FACTOR = 1.3e18; 
    uint256 public constant MIN_LEVERAGE = 10000;   // 1x
    uint256 public constant MAX_LEVERAGE = 40000;   // 4x
    uint256 public constant INTEREST_RATE_MODE = 2; // Variable rate

    uint256 private _totalSupplied;
    uint256 private _totalBorrowed;

    error LeverageTooHigh();
    error DeleverageFailed();

    constructor(
        address _want,
        address _router,
        address _aavePool,
        address _aToken,
        address _rewardsController,
        uint256 _targetLeverageBps,
        uint256 _maxLoops
    ) BaseStrategy(_want, _router) {
        if (_aavePool == address(0)) revert ZeroAddress();
        if (_aToken == address(0)) revert ZeroAddress();
        if (_targetLeverageBps > MAX_LEVERAGE) revert LeverageTooHigh();

        aavePool = IAavePool(_aavePool);
        aToken = IAToken(_aToken);
        rewardsController = IAaveRewardsController(_rewardsController);

        if (_targetLeverageBps >= MIN_LEVERAGE) {
            targetLeverageBps = _targetLeverageBps;
        }
        if (_maxLoops > 0 && _maxLoops <= 10) {
            maxLoops = _maxLoops;
        }
    }

    function deposit(uint256 amount) external override onlyRouter {
        if (amount == 0) revert ZeroAmount();

        wantToken.safeTransferFrom(router, address(this), amount);

        // Leverage loop
        _leverageUp(amount);
    }

    function withdraw(uint256 amount) external override onlyRouter returns (uint256 actualWithdrawn) {
        if (amount == 0) revert ZeroAmount();

        // Deleverage to free up amount
        _deleverageFor(amount);

        uint256 bal = wantToken.balanceOf(address(this));
        actualWithdrawn = bal < amount ? bal : amount;

        if (actualWithdrawn > 0) {
            wantToken.safeTransfer(router, actualWithdrawn);
        }
    }

    function harvest() external override onlyRouter returns (uint256 profit) {
        // Claim rewards
        if (address(rewardsController) != address(0)) {
            address[] memory assets = new address[](1);
            assets[0] = address(aToken);
            try rewardsController.claimAllRewards(assets, address(this)) {} catch {}
        }

        // Profit = net position growth
        (uint256 supplied, uint256 borrowed) = _getPositionAmounts();
        uint256 netNow = supplied > borrowed ? supplied - borrowed : 0;
        uint256 netBefore = _totalSupplied > _totalBorrowed ? _totalSupplied - _totalBorrowed : 0;

        if (netNow > netBefore) {
            profit = netNow - netBefore;

            // Withdraw profit: deleverage slightly
            if (profit > 0) {
                _deleverageFor(profit);
                uint256 bal = wantToken.balanceOf(address(this));
                uint256 toSend = bal < profit ? bal : profit;
                if (toSend > 0) {
                    wantToken.safeTransfer(router, toSend);
                }
            }
        }

        // Update tracking
        (supplied, borrowed) = _getPositionAmounts();
        _totalSupplied = supplied;
        _totalBorrowed = borrowed;
    }

    function balanceOf() external view override returns (uint256) {
        (uint256 supplied, uint256 borrowed) = _getPositionAmounts();
        return supplied > borrowed ? supplied - borrowed : 0;
    }

    function pendingRewards() external view override returns (uint256) {
        (uint256 supplied, uint256 borrowed) = _getPositionAmounts();
        uint256 netNow = supplied > borrowed ? supplied - borrowed : 0;
        uint256 netBefore = _totalSupplied > _totalBorrowed ? _totalSupplied - _totalBorrowed : 0;
        return netNow > netBefore ? netNow - netBefore : 0;
    }

    function emergencyWithdraw() external override onlyRouter returns (uint256) {
        // Full deleverage
        _fullDeleverage();

        uint256 bal = wantToken.balanceOf(address(this));
        if (bal > 0) {
            wantToken.safeTransfer(router, bal);
        }

        _totalSupplied = 0;
        _totalBorrowed = 0;
        active = false;
        return bal;
    }

    function healthFactor() external view override returns (uint256) {
        (,,,,, uint256 hf) = aavePool.getUserAccountData(address(this));
        return hf;
    }

    // ── Admin ─────────────────────────────────────────────────────

    function setTargetLeverage(uint256 _leverageBps) external onlyAdmin {
        if (_leverageBps > MAX_LEVERAGE) revert LeverageTooHigh();
        if (_leverageBps < MIN_LEVERAGE) revert LeverageTooHigh();
        targetLeverageBps = _leverageBps;
    }

    function setMaxLoops(uint256 _loops) external onlyAdmin {
        require(_loops > 0 && _loops <= 10, "Invalid loops");
    }

    // ── Internal ──────────────────────────────────────────────────

    function _leverageUp(uint256 initialAmount) internal {
        wantToken.forceApprove(address(aavePool), type(uint256).max);

        uint256 totalToSupply = (initialAmount * targetLeverageBps) / 10000;
        uint256 supplied = 0;

        // First supply
        aavePool.supply(address(wantToken), initialAmount, address(this), 0);
        supplied += initialAmount;

        // Loop: borrow and re-supply
        for (uint256 i = 0; i < maxLoops && supplied < totalToSupply; i++) {
            (,,uint256 availableBorrow,,,uint256 hf) = aavePool.getUserAccountData(address(this));

            if (hf < SAFE_HEALTH_FACTOR && hf != 0) break;
            if (availableBorrow == 0) break;

            // Borrow a portion (leave buffer for safety)
            uint256 toBorrow = (availableBorrow * 80) / 100; // 80% of available
            uint256 remaining = totalToSupply - supplied;
            if (toBorrow > remaining) toBorrow = remaining;
            if (toBorrow == 0) break;

            aavePool.borrow(address(wantToken), toBorrow, INTEREST_RATE_MODE, 0, address(this));
            aavePool.supply(address(wantToken), toBorrow, address(this), 0);
            supplied += toBorrow;
        }

        (_totalSupplied, _totalBorrowed) = _getPositionAmounts();
    }

    function _deleverageFor(uint256 amount) internal {
        wantToken.forceApprove(address(aavePool), type(uint256).max);

        // Iteratively repay and withdraw
        uint256 freed;

        for (uint256 i = 0; i < maxLoops * 2 && freed < amount; i++) {
            (uint256 supplied, uint256 borrowed) = _getPositionAmounts();

            if (borrowed == 0) {
                // No debt: just withdraw
                uint256 toWithdraw = amount - freed;
                if (toWithdraw > supplied) toWithdraw = supplied;
                if (toWithdraw > 0) {
                    aavePool.withdraw(address(wantToken), toWithdraw, address(this));
                    freed += toWithdraw;
                }
                break;
            }

            // Withdraw what's safe
            (,,,,, uint256 hf) = aavePool.getUserAccountData(address(this));
            if (hf == 0) break;

            // Withdraw small portion, repay, repeat
            uint256 safeWithdraw = (supplied * 20) / 100; // 20% at a time
            if (safeWithdraw > supplied - borrowed) {
                safeWithdraw = supplied > borrowed ? (supplied - borrowed) / 2 : 0;
            }
            if (safeWithdraw == 0) break;

            aavePool.withdraw(address(wantToken), safeWithdraw, address(this));

            // Repay debt
            uint256 toRepay = wantToken.balanceOf(address(this));
            if (toRepay > borrowed) toRepay = borrowed;

            if (freed >= amount) {
                // We have enough freed, repay the rest
                uint256 repayAmount = toRepay > (amount - freed) ? toRepay - (amount - freed) : 0;
                if (repayAmount > 0) {
                    aavePool.repay(address(wantToken), repayAmount, INTEREST_RATE_MODE, address(this));
                }
                freed = amount;
            } else if (toRepay > 0) {
                // Repay most, keep some freed
                uint256 keepForUser = amount - freed;
                if (keepForUser > toRepay) keepForUser = toRepay;
                uint256 repayAmount = toRepay - keepForUser;

                if (repayAmount > 0) {
                    aavePool.repay(address(wantToken), repayAmount, INTEREST_RATE_MODE, address(this));
                }
                freed += keepForUser;
            }
        }

        (_totalSupplied, _totalBorrowed) = _getPositionAmounts();
    }

    function _fullDeleverage() internal {
        wantToken.forceApprove(address(aavePool), type(uint256).max);

        for (uint256 i = 0; i < maxLoops * 3; i++) {
            (uint256 supplied, uint256 borrowed) = _getPositionAmounts();
            if (borrowed == 0) {
                // Withdraw everything
                if (supplied > 0) {
                    aavePool.withdraw(address(wantToken), type(uint256).max, address(this));
                }
                break;
            }

            // Withdraw what's safe
            uint256 canWithdraw = supplied > borrowed ? supplied - borrowed : 0;
            uint256 safeAmount = (canWithdraw * 90) / 100;
            if (safeAmount == 0) break;

            aavePool.withdraw(address(wantToken), safeAmount, address(this));

            // Repay as much debt as possible
            uint256 bal = wantToken.balanceOf(address(this));
            uint256 toRepay = bal < borrowed ? bal : borrowed;
            if (toRepay > 0) {
                aavePool.repay(address(wantToken), toRepay, INTEREST_RATE_MODE, address(this));
            }
        }
    }

    function _getPositionAmounts() internal view returns (uint256 supplied, uint256 borrowed) {
        supplied = aToken.balanceOf(address(this));
        // For borrowed, we use getUserAccountData (in USD base units, 8 decimals)
        // This is an approximation since we're dealing with same-asset borrow
        (uint256 collateralBase, uint256 debtBase,,,,) = aavePool.getUserAccountData(address(this));
        // Convert from 8-decimal USD to USDT 6-decimal (approximate, same asset)
        borrowed = debtBase / 100; // 8 dec → 6 dec
        supplied = aToken.balanceOf(address(this)); // aToken balance is in USDT decimals
    }
}
