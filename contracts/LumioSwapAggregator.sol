// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

// ============================================================
//  DEX INTERFACES
// ============================================================

/// @notice Uniswap V2 Router interface (also works for SushiSwap, PancakeSwap, Aerodrome V1)
interface IUniswapV2Router {
    function swapExactTokensForTokens(
        uint256 amountIn,
        uint256 amountOutMin,
        address[] calldata path,
        address to,
        uint256 deadline
    ) external returns (uint256[] memory amounts);

    function swapExactETHForTokens(
        uint256 amountOutMin,
        address[] calldata path,
        address to,
        uint256 deadline
    ) external payable returns (uint256[] memory amounts);

    function swapExactTokensForETH(
        uint256 amountIn,
        uint256 amountOutMin,
        address[] calldata path,
        address to,
        uint256 deadline
    ) external returns (uint256[] memory amounts);

    function getAmountsOut(
        uint256 amountIn,
        address[] calldata path
    ) external view returns (uint256[] memory amounts);

    function WETH() external view returns (address);
}

/// @notice Uniswap V3 SwapRouter interface
interface ISwapRouterV3 {
    struct ExactInputSingleParams {
        address tokenIn;
        address tokenOut;
        uint24 fee;
        address recipient;
        uint256 deadline;
        uint256 amountIn;
        uint256 amountOutMinimum;
        uint160 sqrtPriceLimitX96;
    }

    struct ExactInputParams {
        bytes path;
        address recipient;
        uint256 deadline;
        uint256 amountIn;
        uint256 amountOutMinimum;
    }

    function exactInputSingle(ExactInputSingleParams calldata params)
        external payable returns (uint256 amountOut);

    function exactInput(ExactInputParams calldata params)
        external payable returns (uint256 amountOut);
}

/// @notice Uniswap V3 Quoter interface (for view-only quotes)
interface IQuoterV2 {
    struct QuoteExactInputSingleParams {
        address tokenIn;
        address tokenOut;
        uint256 amountIn;
        uint24 fee;
        uint160 sqrtPriceLimitX96;
    }

    function quoteExactInputSingle(QuoteExactInputSingleParams memory params)
        external returns (uint256 amountOut, uint160 sqrtPriceX96After, uint32 initializedTicksCrossed, uint256 gasEstimate);
}

/// @notice DegenSwap interface (Gravity Chain native AMM)
interface IDegenSwapRouter {
    function buyTokens(address token, uint256 minTokensOut) external payable;
    function sellTokens(address token, uint256 tokenAmount, uint256 minGOut) external;
    function getAmountOut(address token, uint256 amountIn, bool isBuy) external view returns (uint256);
    function pools(address token) external view returns (
        address tokenAddr,
        uint256 reserveToken,
        uint256 reserveG,
        address creator,
        uint256 totalVolume,
        uint256 tradeCount,
        uint256 createdAt,
        bool active
    );
}

/// @notice WETH interface
interface IWETH {
    function deposit() external payable;
    function withdraw(uint256) external;
    function balanceOf(address) external view returns (uint256);
}

/**
 * @title LumioSwapAggregator
 * @notice Chain-agnostic DEX aggregator that routes swaps through external liquidity
 *         (Uniswap V2/V3, Aerodrome, SushiSwap, DegenSwap) and charges a platform fee.
 *
 *         Lumio does NOT own the liquidity — it borrows infrastructure from existing
 *         DEX protocols and provides users a unified swap interface.
 *
 * @dev    Deployment targets:
 *         - Base (chainId: 8453)    → routes through Uniswap V3, Aerodrome, SushiSwap
 *         - Gravity (chainId: 1625) → routes through DegenSwap + future DEXes
 *
 *         Fee Structure (tiered):
 *         - Default:     50 bps (0.5%)
 *         - NFT Holder:  30 bps (0.3%) — holds any token in discountNFT collection
 *
 *         Flow:  User → LumioSwapAggregator (takes fee) → External DEX → tokens to user
 *                              ↓
 *                        Fee → Treasury
 *
 * @custom:security-contact security@lumio.markets
 */
contract LumioSwapAggregator is Ownable, ReentrancyGuard, Pausable {
    using SafeERC20 for IERC20;

    // ============================================================
    //  CONSTANTS
    // ============================================================

    uint256 public constant MAX_BPS = 10000;
    uint256 public constant MAX_FEE_BPS = 200;   // Max 2% fee cap
    uint256 public constant DEADLINE_BUFFER = 300; // 5 min default deadline

    // ============================================================
    //  ENUMS
    // ============================================================

    /// @notice Supported DEX protocol types
    enum DEXType {
        UNISWAP_V2,    // Uniswap V2, SushiSwap, PancakeSwap, Aerodrome V1
        UNISWAP_V3,    // Uniswap V3 (single pool fee tier)
        DEGEN_SWAP      // Gravity Chain native AMM (Token <-> G pairs)
    }

    // ============================================================
    //  STRUCTS
    // ============================================================

    /// @notice Registered DEX configuration
    struct DEXConfig {
        string name;        // Human-readable name ("Uniswap V3", "Aerodrome", etc.)
        address router;     // Router contract address
        DEXType dexType;    // Protocol type for routing logic
        bool active;        // Whether this DEX is available for routing
    }

    /// @notice Swap parameters (user-facing)
    struct SwapParams {
        address tokenIn;     // Input token (address(0) = native ETH/G)
        address tokenOut;    // Output token (address(0) = native ETH/G)
        uint256 amountIn;    // Amount of input tokens
        uint256 minAmountOut; // Minimum output (slippage protection)
        uint256 dexId;       // Which registered DEX to route through
        uint24 v3PoolFee;    // Uniswap V3 pool fee tier (500, 3000, 10000) — ignored for V2/DegenSwap
    }

    /// @notice Multi-hop swap parameters
    struct MultiHopParams {
        address[] path;       // Token path [tokenA, tokenB, tokenC, ...]
        uint256[] dexIds;     // DEX to use for each hop (length = path.length - 1)
        uint24[] v3PoolFees;  // V3 fee tiers per hop (length = path.length - 1)
        uint256 amountIn;     // Input amount
        uint256 minAmountOut; // Minimum final output
    }

    // ============================================================
    //  STATE VARIABLES
    // ============================================================

    /// @notice Platform treasury
    address public treasury;

    /// @notice Wrapped native token (WETH on Base, WG on Gravity)
    address public immutable wrappedNative;

    /// @notice Default fee for regular users (basis points)
    uint256 public defaultFeeBps = 50; // 0.5%

    /// @notice Discounted fee for NFT holders (basis points)
    uint256 public discountFeeBps = 30; // 0.3%

    /// @notice NFT collection that grants fee discount (address(0) = no discount available)
    address public discountNFT;

    /// @notice Registered DEXes (dexId => config)
    mapping(uint256 => DEXConfig) public dexes;

    /// @notice All registered DEX IDs
    uint256[] public dexIds;

    /// @notice Next DEX ID
    uint256 public nextDexId = 1;

    /// @notice Referral fee share in bps (out of the platform fee)
    uint256 public referralShareBps = 1000; // 10% of platform fee goes to referrer

    /// @notice Total volume routed through aggregator (in native token value)
    uint256 public totalVolume;

    /// @notice Total fees collected
    uint256 public totalFeesCollected;

    /// @notice Per-user volume tracking
    mapping(address => uint256) public userVolume;

    /// @notice Per-DEX volume tracking
    mapping(uint256 => uint256) public dexVolume;

    /// @notice Approved external routers for calldata forwarding (Uniswap Universal Router, etc.)
    mapping(address => bool) public approvedRouters;

    // ============================================================
    //  EVENTS
    // ============================================================

    event SwapExecuted(
        address indexed user,
        address indexed tokenIn,
        address indexed tokenOut,
        uint256 amountIn,
        uint256 amountOut,
        uint256 fee,
        uint256 dexId,
        address referrer
    );

    event MultiHopSwapExecuted(
        address indexed user,
        address tokenIn,
        address tokenOut,
        uint256 amountIn,
        uint256 amountOut,
        uint256 fee,
        uint256 hops
    );

    event DEXRegistered(
        uint256 indexed dexId,
        string name,
        address router,
        DEXType dexType
    );

    event DEXStatusChanged(uint256 indexed dexId, bool active);
    event FeesUpdated(uint256 defaultFeeBps, uint256 discountFeeBps);
    event DiscountNFTUpdated(address indexed oldNFT, address indexed newNFT);
    event TreasuryUpdated(address indexed oldTreasury, address indexed newTreasury);
    event ReferralShareUpdated(uint256 oldShare, uint256 newShare);
    event FeeCollected(address indexed token, uint256 amount, address indexed referrer, uint256 referralAmount);
    event EmergencyTokenRecovered(address indexed token, address indexed to, uint256 amount);
    event RouterApprovalChanged(address indexed router, bool approved);
    event RouterSwapExecuted(
        address indexed user,
        address indexed tokenIn,
        address indexed tokenOut,
        uint256 amountIn,
        uint256 amountOut,
        uint256 fee,
        address router,
        address referrer
    );

    // ============================================================
    //  CUSTOM ERRORS
    // ============================================================

    error ZeroAddress();
    error ZeroAmount();
    error InvalidDEX(uint256 dexId);
    error DEXNotActive(uint256 dexId);
    error FeeTooHigh(uint256 fee);
    error InsufficientOutput(uint256 received, uint256 minimum);
    error InvalidPath();
    error PathDexMismatch();
    error TransferFailed();
    error NativeTransferFailed();
    error InsufficientNativePayment(uint256 required, uint256 sent);
    error RouterNotApproved(address router);
    error RouterCallFailed();

    // ============================================================
    //  CONSTRUCTOR
    // ============================================================

    /**
     * @param _treasury       Platform treasury address
     * @param _wrappedNative  WETH/WG address for the chain
     * @param _discountNFT    NFT collection for fee discounts (address(0) to disable)
     */
    constructor(
        address _treasury,
        address _wrappedNative,
        address _discountNFT
    ) Ownable(msg.sender) {
        if (_treasury == address(0)) revert ZeroAddress();
        if (_wrappedNative == address(0)) revert ZeroAddress();

        treasury = _treasury;
        wrappedNative = _wrappedNative;
        discountNFT = _discountNFT;
    }

    // ============================================================
    //  RECEIVE (for WETH unwrap and native swaps)
    // ============================================================

    receive() external payable {}

    // ============================================================
    //  ADMIN: DEX MANAGEMENT
    // ============================================================

    /// @notice Register a new DEX backend
    /// @param _name Human-readable name
    /// @param _router Router contract address
    /// @param _dexType Protocol type
    /// @return dexId The assigned DEX ID
    function registerDEX(
        string calldata _name,
        address _router,
        DEXType _dexType
    ) external onlyOwner returns (uint256 dexId) {
        if (_router == address(0)) revert ZeroAddress();

        dexId = nextDexId++;
        dexes[dexId] = DEXConfig({
            name: _name,
            router: _router,
            dexType: _dexType,
            active: true
        });
        dexIds.push(dexId);

        emit DEXRegistered(dexId, _name, _router, _dexType);
    }

    /// @notice Enable/disable a registered DEX
    function setDEXActive(uint256 _dexId, bool _active) external onlyOwner {
        if (dexes[_dexId].router == address(0)) revert InvalidDEX(_dexId);
        dexes[_dexId].active = _active;
        emit DEXStatusChanged(_dexId, _active);
    }

    // ============================================================
    //  ADMIN: FEE CONFIGURATION
    // ============================================================

    /// @notice Update fee tiers
    function setFees(uint256 _defaultFeeBps, uint256 _discountFeeBps) external onlyOwner {
        if (_defaultFeeBps > MAX_FEE_BPS) revert FeeTooHigh(_defaultFeeBps);
        if (_discountFeeBps > _defaultFeeBps) revert FeeTooHigh(_discountFeeBps);

        defaultFeeBps = _defaultFeeBps;
        discountFeeBps = _discountFeeBps;
        emit FeesUpdated(_defaultFeeBps, _discountFeeBps);
    }

    /// @notice Update discount NFT collection
    function setDiscountNFT(address _nft) external onlyOwner {
        address old = discountNFT;
        discountNFT = _nft;
        emit DiscountNFTUpdated(old, _nft);
    }

    /// @notice Update treasury
    function setTreasury(address _treasury) external onlyOwner {
        if (_treasury == address(0)) revert ZeroAddress();
        address old = treasury;
        treasury = _treasury;
        emit TreasuryUpdated(old, _treasury);
    }

    /// @notice Update referral share
    function setReferralShare(uint256 _shareBps) external onlyOwner {
        if (_shareBps > 5000) revert FeeTooHigh(_shareBps); // Max 50% of fee to referrer
        uint256 old = referralShareBps;
        referralShareBps = _shareBps;
        emit ReferralShareUpdated(old, _shareBps);
    }

    /// @notice Pause/unpause
    function pause() external onlyOwner { _pause(); }
    function unpause() external onlyOwner { _unpause(); }

    // ============================================================
    //  ADMIN: ROUTER WHITELIST
    // ============================================================

    /// @notice Approve/revoke an external router for calldata forwarding
    ///         (e.g. Uniswap Universal Router, SwapRouter02, Aerodrome Router)
    function setRouterApproval(address _router, bool _approved) external onlyOwner {
        if (_router == address(0)) revert ZeroAddress();
        approvedRouters[_router] = _approved;
        emit RouterApprovalChanged(_router, _approved);
    }

    // ============================================================
    //  CORE: SINGLE-HOP SWAP
    // ============================================================

    /**
     * @notice Swap tokens through a registered DEX, paying a platform fee.
     *         Supports native ETH/G as tokenIn (send via msg.value) or tokenOut.
     *
     * @param params  Swap parameters
     * @param referrer Optional referrer address (gets share of fee). address(0) = no referrer.
     * @return amountOut Actual output amount received by user
     */
    function swap(
        SwapParams calldata params,
        address referrer
    ) external payable nonReentrant whenNotPaused returns (uint256 amountOut) {
        // Validate
        if (params.amountIn == 0) revert ZeroAmount();
        DEXConfig storage dex = dexes[params.dexId];
        if (dex.router == address(0)) revert InvalidDEX(params.dexId);
        if (!dex.active) revert DEXNotActive(params.dexId);

        bool nativeIn = params.tokenIn == address(0);
        bool nativeOut = params.tokenOut == address(0);

        // Collect input
        uint256 inputAmount = params.amountIn;
        if (nativeIn) {
            if (msg.value < inputAmount) revert InsufficientNativePayment(inputAmount, msg.value);
        } else {
            IERC20(params.tokenIn).safeTransferFrom(msg.sender, address(this), inputAmount);
        }

        // Calculate and deduct fee
        uint256 feeBps = _getUserFeeBps(msg.sender);
        uint256 feeAmount = (inputAmount * feeBps) / MAX_BPS;
        uint256 swapAmount = inputAmount - feeAmount;

        // Collect fee (native or ERC20)
        _collectFee(nativeIn ? address(0) : params.tokenIn, feeAmount, referrer);

        // Record balance before swap (to measure actual output)
        uint256 balanceBefore = nativeOut
            ? address(this).balance
            : IERC20(params.tokenOut).balanceOf(address(this));

        // Route through DEX
        _executeSwap(
            dex,
            nativeIn ? wrappedNative : params.tokenIn,
            nativeOut ? wrappedNative : params.tokenOut,
            swapAmount,
            params.minAmountOut,
            params.v3PoolFee,
            nativeIn,
            nativeOut
        );

        // Measure output
        uint256 balanceAfter = nativeOut
            ? address(this).balance
            : IERC20(params.tokenOut).balanceOf(address(this));
        amountOut = balanceAfter - balanceBefore;

        if (amountOut < params.minAmountOut) revert InsufficientOutput(amountOut, params.minAmountOut);

        // Send output to user
        if (nativeOut) {
            (bool success, ) = payable(msg.sender).call{value: amountOut}("");
            if (!success) revert NativeTransferFailed();
        } else {
            IERC20(params.tokenOut).safeTransfer(msg.sender, amountOut);
        }

        // Refund excess native
        if (nativeIn && msg.value > inputAmount) {
            (bool refundOk, ) = payable(msg.sender).call{value: msg.value - inputAmount}("");
            if (!refundOk) revert NativeTransferFailed();
        }

        // Analytics
        totalVolume += inputAmount;
        totalFeesCollected += feeAmount;
        userVolume[msg.sender] += inputAmount;
        dexVolume[params.dexId] += inputAmount;

        emit SwapExecuted(
            msg.sender,
            params.tokenIn,
            params.tokenOut,
            inputAmount,
            amountOut,
            feeAmount,
            params.dexId,
            referrer
        );
    }

    // ============================================================
    //  CORE: MULTI-HOP SWAP
    // ============================================================

    /**
     * @notice Multi-hop swap through multiple DEXes.
     *         Example: USDC → WETH (via Uniswap V3) → TOKEN (via DegenSwap)
     *
     * @param params Multi-hop parameters
     * @param referrer Optional referrer
     * @return amountOut Final output amount
     */
    function multiHopSwap(
        MultiHopParams calldata params,
        address referrer
    ) external payable nonReentrant whenNotPaused returns (uint256 amountOut) {
        if (params.path.length < 2) revert InvalidPath();
        if (params.dexIds.length != params.path.length - 1) revert PathDexMismatch();
        if (params.amountIn == 0) revert ZeroAmount();

        bool nativeIn = params.path[0] == address(0);
        bool nativeOut = params.path[params.path.length - 1] == address(0);

        // Collect input
        uint256 inputAmount = params.amountIn;
        if (nativeIn) {
            if (msg.value < inputAmount) revert InsufficientNativePayment(inputAmount, msg.value);
        } else {
            IERC20(params.path[0]).safeTransferFrom(msg.sender, address(this), inputAmount);
        }

        // Deduct fee from input
        uint256 feeBps = _getUserFeeBps(msg.sender);
        uint256 feeAmount = (inputAmount * feeBps) / MAX_BPS;
        uint256 currentAmount = inputAmount - feeAmount;

        _collectFee(nativeIn ? address(0) : params.path[0], feeAmount, referrer);

        // Execute each hop
        for (uint256 i = 0; i < params.dexIds.length; i++) {
            DEXConfig storage dex = dexes[params.dexIds[i]];
            if (dex.router == address(0)) revert InvalidDEX(params.dexIds[i]);
            if (!dex.active) revert DEXNotActive(params.dexIds[i]);

            address hopIn = params.path[i];
            address hopOut = params.path[i + 1];
            bool hopNativeIn = (hopIn == address(0));
            bool hopNativeOut = (hopOut == address(0));

            uint256 hopBalanceBefore = hopNativeOut
                ? address(this).balance
                : IERC20(hopOut == address(0) ? wrappedNative : hopOut).balanceOf(address(this));

            _executeSwap(
                dex,
                hopNativeIn ? wrappedNative : hopIn,
                hopNativeOut ? wrappedNative : hopOut,
                currentAmount,
                0, // No min per hop (only final check)
                (i < params.v3PoolFees.length) ? params.v3PoolFees[i] : 3000,
                hopNativeIn,
                hopNativeOut
            );

            uint256 hopBalanceAfter = hopNativeOut
                ? address(this).balance
                : IERC20(hopOut == address(0) ? wrappedNative : hopOut).balanceOf(address(this));

            currentAmount = hopBalanceAfter - hopBalanceBefore;
        }

        amountOut = currentAmount;
        if (amountOut < params.minAmountOut) revert InsufficientOutput(amountOut, params.minAmountOut);

        // Send final output to user
        if (nativeOut) {
            (bool success, ) = payable(msg.sender).call{value: amountOut}("");
            if (!success) revert NativeTransferFailed();
        } else {
            address finalToken = params.path[params.path.length - 1];
            IERC20(finalToken).safeTransfer(msg.sender, amountOut);
        }

        // Refund excess native
        if (nativeIn && msg.value > inputAmount) {
            (bool refundOk, ) = payable(msg.sender).call{value: msg.value - inputAmount}("");
            if (!refundOk) revert NativeTransferFailed();
        }

        // Analytics
        totalVolume += inputAmount;
        totalFeesCollected += feeAmount;
        userVolume[msg.sender] += inputAmount;

        emit MultiHopSwapExecuted(
            msg.sender,
            params.path[0],
            params.path[params.path.length - 1],
            inputAmount,
            amountOut,
            feeAmount,
            params.dexIds.length
        );
    }

    // ============================================================
    //  CORE: ROUTER-FORWARDED SWAP (Uniswap API / Universal Router)
    // ============================================================

    /**
     * @notice Execute a swap by forwarding pre-built calldata to an approved external router.
     *         This enables integration with the Uniswap Trading API, which provides optimal
     *         routing across V2/V3/V4 pools, UniswapX, and split routes.
     *
     *         Flow:
     *         1. User sends tokens/ETH to this contract
     *         2. Platform fee is deducted from input
     *         3. Remaining input is approved to the external router
     *         4. Router calldata is forwarded (executes the optimized swap)
     *         5. Output tokens are sent to user
     *
     *         The `routerCalldata` should be obtained from the Uniswap Trading API with:
     *         - `amount` = amountIn minus fee (the net swap amount)
     *         - `swapper` = this contract address
     *         - recipient = this contract address
     *
     * @param tokenIn          Input token (address(0) = native ETH/G)
     * @param amountIn         Total input amount (fee will be deducted from this)
     * @param tokenOut         Output token (address(0) = native ETH/G)
     * @param minAmountOut     Minimum output amount (slippage protection)
     * @param router           Approved external router address
     * @param routerCalldata   Pre-built calldata from Uniswap API or similar
     * @param routerValue      ETH value to forward to router (for native-in swaps)
     * @param referrer         Optional referrer for fee sharing
     * @return amountOut       Actual output received by user
     */
    function swapViaRouter(
        address tokenIn,
        uint256 amountIn,
        address tokenOut,
        uint256 minAmountOut,
        address router,
        bytes calldata routerCalldata,
        uint256 routerValue,
        address referrer
    ) external payable nonReentrant whenNotPaused returns (uint256 amountOut) {
        if (amountIn == 0) revert ZeroAmount();
        if (!approvedRouters[router]) revert RouterNotApproved(router);

        bool nativeIn = tokenIn == address(0);
        bool nativeOut = tokenOut == address(0);

        // ── Collect input ────────────────────────────────────────
        if (nativeIn) {
            if (msg.value < amountIn) revert InsufficientNativePayment(amountIn, msg.value);
        } else {
            IERC20(tokenIn).safeTransferFrom(msg.sender, address(this), amountIn);
        }

        // ── Deduct platform fee ──────────────────────────────────
        uint256 feeBps = _getUserFeeBps(msg.sender);
        uint256 feeAmount = (amountIn * feeBps) / MAX_BPS;
        uint256 swapAmount = amountIn - feeAmount;

        _collectFee(nativeIn ? address(0) : tokenIn, feeAmount, referrer);

        // ── Approve tokens to router (ERC20 only) ────────────────
        if (!nativeIn) {
            IERC20(tokenIn).forceApprove(router, swapAmount);
        }

        // ── Record output balance before swap ────────────────────
        uint256 balanceBefore = nativeOut
            ? address(this).balance
            : IERC20(tokenOut).balanceOf(address(this));

        // ── Forward calldata to approved router ──────────────────
        (bool success, ) = router.call{value: routerValue}(routerCalldata);
        if (!success) revert RouterCallFailed();

        // ── Measure output ───────────────────────────────────────
        uint256 balanceAfter = nativeOut
            ? address(this).balance
            : IERC20(tokenOut).balanceOf(address(this));
        amountOut = balanceAfter - balanceBefore;

        if (amountOut < minAmountOut) revert InsufficientOutput(amountOut, minAmountOut);

        // ── Send output to user ──────────────────────────────────
        if (nativeOut) {
            (bool s, ) = payable(msg.sender).call{value: amountOut}("");
            if (!s) revert NativeTransferFailed();
        } else {
            IERC20(tokenOut).safeTransfer(msg.sender, amountOut);
        }

        // ── Refund excess native ─────────────────────────────────
        if (nativeIn && msg.value > amountIn) {
            (bool refundOk, ) = payable(msg.sender).call{value: msg.value - amountIn}("");
            if (!refundOk) revert NativeTransferFailed();
        }

        // ── Analytics ────────────────────────────────────────────
        totalVolume += amountIn;
        totalFeesCollected += feeAmount;
        userVolume[msg.sender] += amountIn;

        emit RouterSwapExecuted(
            msg.sender,
            tokenIn,
            tokenOut,
            amountIn,
            amountOut,
            feeAmount,
            router,
            referrer
        );
    }

    // ============================================================
    //  VIEW: QUOTES
    // ============================================================

    /// @notice Get expected output for a single-hop swap (before fee)
    /// @param tokenIn Input token address
    /// @param tokenOut Output token address
    /// @param amountIn Input amount
    /// @param dexId DEX to route through
    /// @return amountOut Expected output (before Lumio fee)
    /// @return feeAmount Lumio platform fee that would be deducted
    /// @return netAmountOut Output after fee deduction from input
    function getQuote(
        address tokenIn,
        address tokenOut,
        uint256 amountIn,
        uint256 dexId,
        uint24 /* v3PoolFee */,
        address user
    ) external view returns (
        uint256 amountOut,
        uint256 feeAmount,
        uint256 netAmountOut
    ) {
        DEXConfig storage dex = dexes[dexId];
        if (dex.router == address(0)) revert InvalidDEX(dexId);

        uint256 feeBps = _getUserFeeBps(user);
        feeAmount = (amountIn * feeBps) / MAX_BPS;
        uint256 swapAmount = amountIn - feeAmount;

        // Resolve native to wrapped for quote
        address resolvedIn = tokenIn == address(0) ? wrappedNative : tokenIn;
        address resolvedOut = tokenOut == address(0) ? wrappedNative : tokenOut;

        if (dex.dexType == DEXType.UNISWAP_V2) {
            address[] memory path = new address[](2);
            path[0] = resolvedIn;
            path[1] = resolvedOut;
            try IUniswapV2Router(dex.router).getAmountsOut(swapAmount, path) returns (uint256[] memory amounts) {
                netAmountOut = amounts[amounts.length - 1];
            } catch {
                netAmountOut = 0;
            }
        } else if (dex.dexType == DEXType.DEGEN_SWAP) {
            // DegenSwap: determine buy/sell direction
            bool isBuy = resolvedIn == wrappedNative || tokenIn == address(0);
            try IDegenSwapRouter(dex.router).getAmountOut(
                isBuy ? resolvedOut : resolvedIn,
                swapAmount,
                isBuy
            ) returns (uint256 out) {
                netAmountOut = out;
            } catch {
                netAmountOut = 0;
            }
        }
        // For V3, quoting requires a non-view call (Quoter contract), so we return 0
        // Frontend should use Uniswap's Quoter2 directly for V3 quotes

        amountOut = netAmountOut; // The amount user receives (fee was deducted from input)
    }

    /// @notice Get all registered DEXes
    function getAllDEXes() external view returns (DEXConfig[] memory configs, uint256[] memory ids) {
        configs = new DEXConfig[](dexIds.length);
        ids = new uint256[](dexIds.length);
        for (uint256 i = 0; i < dexIds.length; i++) {
            ids[i] = dexIds[i];
            configs[i] = dexes[dexIds[i]];
        }
    }

    /// @notice Check if a user gets the discounted fee
    function isDiscountEligible(address user) external view returns (bool) {
        return _hasDiscountNFT(user);
    }

    /// @notice Get the fee that would apply to a user
    function getUserFee(address user) external view returns (uint256 feeBps) {
        return _getUserFeeBps(user);
    }

    /// @notice Get aggregator stats
    function getStats() external view returns (
        uint256 _totalVolume,
        uint256 _totalFees,
        uint256 _registeredDexes,
        uint256 _defaultFee,
        uint256 _discountFee
    ) {
        return (totalVolume, totalFeesCollected, dexIds.length, defaultFeeBps, discountFeeBps);
    }

    // ============================================================
    //  EMERGENCY
    // ============================================================

    /// @notice Recover stuck tokens (emergency only)
    function recoverToken(address token, address to, uint256 amount) external onlyOwner {
        if (to == address(0)) revert ZeroAddress();

        if (token == address(0)) {
            (bool success, ) = payable(to).call{value: amount}("");
            if (!success) revert NativeTransferFailed();
        } else {
            IERC20(token).safeTransfer(to, amount);
        }

        emit EmergencyTokenRecovered(token, to, amount);
    }

    // ============================================================
    //  INTERNAL: SWAP ROUTING
    // ============================================================

    /// @notice Route a swap through the appropriate DEX
    function _executeSwap(
        DEXConfig storage dex,
        address tokenIn,
        address tokenOut,
        uint256 amountIn,
        uint256 minAmountOut,
        uint24 v3PoolFee,
        bool nativeIn,
        bool nativeOut
    ) internal {
        if (dex.dexType == DEXType.UNISWAP_V2) {
            _swapViaV2(dex.router, tokenIn, tokenOut, amountIn, minAmountOut, nativeIn, nativeOut);
        } else if (dex.dexType == DEXType.UNISWAP_V3) {
            _swapViaV3(dex.router, tokenIn, tokenOut, amountIn, minAmountOut, v3PoolFee, nativeIn, nativeOut);
        } else if (dex.dexType == DEXType.DEGEN_SWAP) {
            _swapViaDegenSwap(dex.router, tokenIn, tokenOut, amountIn, minAmountOut, nativeIn);
        }
    }

    /// @notice Swap through Uniswap V2 compatible router
    function _swapViaV2(
        address router,
        address tokenIn,
        address tokenOut,
        uint256 amountIn,
        uint256 minAmountOut,
        bool nativeIn,
        bool nativeOut
    ) internal {
        uint256 deadline = block.timestamp + DEADLINE_BUFFER;

        if (nativeIn) {
            // ETH → Token
            address[] memory path = new address[](2);
            path[0] = wrappedNative;
            path[1] = tokenOut;
            IUniswapV2Router(router).swapExactETHForTokens{value: amountIn}(
                minAmountOut,
                path,
                address(this),
                deadline
            );
        } else if (nativeOut) {
            // Token → ETH
            IERC20(tokenIn).forceApprove(router, amountIn);
            address[] memory path = new address[](2);
            path[0] = tokenIn;
            path[1] = wrappedNative;
            IUniswapV2Router(router).swapExactTokensForETH(
                amountIn,
                minAmountOut,
                path,
                address(this),
                deadline
            );
        } else {
            // Token → Token
            IERC20(tokenIn).forceApprove(router, amountIn);
            address[] memory path = new address[](2);
            path[0] = tokenIn;
            path[1] = tokenOut;
            IUniswapV2Router(router).swapExactTokensForTokens(
                amountIn,
                minAmountOut,
                path,
                address(this),
                deadline
            );
        }
    }

    /// @notice Swap through Uniswap V3 router
    function _swapViaV3(
        address router,
        address tokenIn,
        address tokenOut,
        uint256 amountIn,
        uint256 minAmountOut,
        uint24 poolFee,
        bool nativeIn,
        bool nativeOut
    ) internal {
        if (poolFee == 0) poolFee = 3000; // Default 0.3% pool

        if (nativeIn) {
            // Wrap ETH → WETH first, then swap
            IWETH(wrappedNative).deposit{value: amountIn}();
            IERC20(wrappedNative).forceApprove(router, amountIn);
            tokenIn = wrappedNative;
        } else {
            IERC20(tokenIn).forceApprove(router, amountIn);
        }

        ISwapRouterV3.ExactInputSingleParams memory params = ISwapRouterV3.ExactInputSingleParams({
            tokenIn: tokenIn,
            tokenOut: nativeOut ? wrappedNative : tokenOut,
            fee: poolFee,
            recipient: address(this),
            deadline: block.timestamp + DEADLINE_BUFFER,
            amountIn: amountIn,
            amountOutMinimum: minAmountOut,
            sqrtPriceLimitX96: 0
        });

        uint256 amountOut = ISwapRouterV3(router).exactInputSingle(params);

        // Unwrap WETH if native output
        if (nativeOut && amountOut > 0) {
            IWETH(wrappedNative).withdraw(amountOut);
        }
    }

    /// @notice Swap through DegenSwap (Gravity Chain native AMM)
    function _swapViaDegenSwap(
        address router,
        address tokenIn,
        address tokenOut,
        uint256 amountIn,
        uint256 minAmountOut,
        bool nativeIn
    ) internal {
        if (nativeIn) {
            // Buy tokens with native G
            IDegenSwapRouter(router).buyTokens{value: amountIn}(tokenOut, minAmountOut);
        } else {
            // Sell tokens for native G
            IERC20(tokenIn).forceApprove(router, amountIn);
            IDegenSwapRouter(router).sellTokens(tokenIn, amountIn, minAmountOut);
        }
    }

    // ============================================================
    //  INTERNAL: FEE LOGIC
    // ============================================================

    /// @notice Get the fee tier for a user
    function _getUserFeeBps(address user) internal view returns (uint256) {
        if (_hasDiscountNFT(user)) {
            return discountFeeBps;
        }
        return defaultFeeBps;
    }

    /// @notice Check if user holds the discount NFT
    function _hasDiscountNFT(address user) internal view returns (bool) {
        if (discountNFT == address(0)) return false;

        try IERC721(discountNFT).balanceOf(user) returns (uint256 balance) {
            return balance > 0;
        } catch {
            return false;
        }
    }

    /// @notice Collect fee and distribute to treasury + referrer
    function _collectFee(
        address token,
        uint256 feeAmount,
        address referrer
    ) internal {
        if (feeAmount == 0) return;

        uint256 referralAmount = 0;

        // Calculate referral share
        if (referrer != address(0) && referrer != msg.sender && referralShareBps > 0) {
            referralAmount = (feeAmount * referralShareBps) / MAX_BPS;
        }

        uint256 treasuryAmount = feeAmount - referralAmount;

        if (token == address(0)) {
            // Native token fees
            if (treasuryAmount > 0) {
                (bool s1, ) = payable(treasury).call{value: treasuryAmount}("");
                if (!s1) revert NativeTransferFailed();
            }
            if (referralAmount > 0) {
                (bool s2, ) = payable(referrer).call{value: referralAmount}("");
                if (!s2) revert NativeTransferFailed();
            }
        } else {
            // ERC20 fees
            if (treasuryAmount > 0) {
                IERC20(token).safeTransfer(treasury, treasuryAmount);
            }
            if (referralAmount > 0) {
                IERC20(token).safeTransfer(referrer, referralAmount);
            }
        }

        emit FeeCollected(token, feeAmount, referrer, referralAmount);
    }
}
