// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title DegenSwapRouter
 * @notice Lightweight constant-product AMM for Launchpad tokens.
 *         Supports Token <-> G (native) pairs only.
 *         Designed for pump-and-dump style trading on Gravity Chain.
 *
 *         Pricing: x * y = k  (Uniswap V2 formula)
 *         Fee:     1% total swap fee (configurable)
 *                  - 0.7% stays in pool (increases reserves for LPs)
 *                  - 0.3% sent to treasury
 *
 * @dev    Companion to LaunchpadFactory. Tokens deployed via the factory
 *         can be traded here once a pool is created.
 */
contract DegenSwapRouter is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    // ============================================================
    //  STRUCTS
    // ============================================================

    struct Pool {
        address token;            // ERC20 token address
        uint256 reserveToken;     // Current token reserve
        uint256 reserveG;         // Current native G reserve
        address creator;          // Pool creator (first LP)
        uint256 totalVolume;      // Cumulative volume in G
        uint256 tradeCount;       // Number of trades
        uint256 createdAt;        // Block timestamp
        bool active;              // Pool is live
    }

    struct LPPosition {
        uint256 shares;           // LP shares (sqrt(tokenDeposited * gDeposited) at deposit time)
        uint256 tokenDeposited;   // Token amount deposited
        uint256 gDeposited;       // G amount deposited
    }

    /// @notice Limit order
    struct LimitOrder {
        uint256 id;               // Global order ID
        address token;            // Token to trade
        address maker;            // Order placer
        bool isBuyOrder;          // true = buy tokens with G, false = sell tokens for G
        uint256 amountIn;         // Amount deposited (G for buy, tokens for sell)
        uint256 triggerPrice;     // Price (G per token, 18 decimals) at which to execute
        uint256 minAmountOut;     // Minimum output (slippage)
        uint256 createdAt;        // Timestamp
        bool executed;
        bool cancelled;
    }

    // ============================================================
    //  STATE
    // ============================================================

    /// @notice Token address -> Pool
    mapping(address => Pool) public pools;

    /// @notice Token address -> LP address -> Position
    mapping(address => mapping(address => LPPosition)) public lpPositions;

    /// @notice Token address -> total LP shares
    mapping(address => uint256) public totalShares;

    /// @notice All pool token addresses (for enumeration)
    address[] public allPoolTokens;

    /// @notice Treasury address for fee collection
    address public treasury;

    /// @notice Swap fee in basis points (100 = 1%)
    uint256 public swapFeeBps = 100;

    /// @notice Treasury portion of fee in basis points (30 = 0.3%)
    uint256 public treasuryFeeBps = 30;

    /// @notice Global volume tracker
    uint256 public totalVolume;

    /// @notice Minimum initial liquidity (prevents dust pools)
    uint256 public constant MIN_LIQUIDITY = 1000;

    /// @notice Limit orders by ID
    mapping(uint256 => LimitOrder) public limitOrders;

    /// @notice User address -> their order IDs
    mapping(address => uint256[]) public userOrders;

    /// @notice Token -> active order IDs (for fillers to scan)
    mapping(address => uint256[]) public tokenOrders;

    /// @notice Next order ID
    uint256 public nextOrderId = 1;

    // ============================================================
    //  EVENTS
    // ============================================================

    event PoolCreated(
        address indexed token,
        address indexed creator,
        uint256 tokenAmount,
        uint256 gAmount,
        uint256 initialPrice
    );

    event TokensBought(
        address indexed buyer,
        address indexed token,
        uint256 gIn,
        uint256 tokensOut,
        uint256 newPrice
    );

    event TokensSold(
        address indexed seller,
        address indexed token,
        uint256 tokensIn,
        uint256 gOut,
        uint256 newPrice
    );

    event LiquidityAdded(
        address indexed token,
        address indexed provider,
        uint256 tokenAmount,
        uint256 gAmount,
        uint256 shares
    );

    event LiquidityRemoved(
        address indexed token,
        address indexed provider,
        uint256 tokenAmount,
        uint256 gAmount,
        uint256 shares
    );

    event FeesUpdated(uint256 swapFeeBps, uint256 treasuryFeeBps);
    event TreasuryUpdated(address indexed newTreasury);

    event LimitOrderPlaced(
        uint256 indexed orderId,
        address indexed maker,
        address indexed token,
        bool isBuyOrder,
        uint256 amountIn,
        uint256 triggerPrice
    );

    event LimitOrderExecuted(
        uint256 indexed orderId,
        address indexed filler,
        uint256 amountOut
    );

    event LimitOrderCancelled(uint256 indexed orderId);

    // ============================================================
    //  ERRORS
    // ============================================================

    error PoolExists();
    error PoolNotFound();
    error PoolInactive();
    error InsufficientAmount();
    error InsufficientLiquidity();
    error InsufficientShares();
    error SlippageExceeded();
    error InvalidToken();
    error ZeroAddress();
    error FeeTooHigh();
    error TransferFailed();
    error OrderNotFound();
    error OrderNotFillable();
    error NotOrderMaker();
    error PriceNotReached();

    // ============================================================
    //  CONSTRUCTOR
    // ============================================================

    constructor(address _treasury) Ownable(msg.sender) {
        if (_treasury == address(0)) revert ZeroAddress();
        treasury = _treasury;
    }

    // ============================================================
    //  POOL CREATION
    // ============================================================

    /**
     * @notice Create a new Token/G liquidity pool.
     *         The caller deposits tokens + G to set the initial price.
     *         Initial price = msg.value / tokenAmount  (G per token)
     *
     * @param token      ERC20 token address
     * @param tokenAmount Amount of tokens to deposit
     */
    function createPool(
        address token,
        uint256 tokenAmount
    ) external payable nonReentrant {
        if (token == address(0)) revert InvalidToken();
        if (pools[token].active) revert PoolExists();
        if (tokenAmount < MIN_LIQUIDITY) revert InsufficientAmount();
        if (msg.value < MIN_LIQUIDITY) revert InsufficientAmount();

        // Pull tokens from creator
        IERC20(token).safeTransferFrom(msg.sender, address(this), tokenAmount);

        // Initialize pool
        pools[token] = Pool({
            token: token,
            reserveToken: tokenAmount,
            reserveG: msg.value,
            creator: msg.sender,
            totalVolume: 0,
            tradeCount: 0,
            createdAt: block.timestamp,
            active: true
        });

        allPoolTokens.push(token);

        // Mint initial LP shares = sqrt(tokenAmount * gAmount)
        uint256 shares = _sqrt(tokenAmount * msg.value);
        totalShares[token] = shares;
        lpPositions[token][msg.sender] = LPPosition({
            shares: shares,
            tokenDeposited: tokenAmount,
            gDeposited: msg.value
        });

        uint256 price = (msg.value * 1e18) / tokenAmount;
        emit PoolCreated(token, msg.sender, tokenAmount, msg.value, price);
    }

    // ============================================================
    //  TRADING
    // ============================================================

    /**
     * @notice Buy tokens with G (native currency).
     *         Send G as msg.value, receive tokens.
     *
     * @param token        Token to buy
     * @param minTokensOut Minimum tokens to receive (slippage protection)
     */
    function buyTokens(
        address token,
        uint256 minTokensOut
    ) external payable nonReentrant {
        Pool storage pool = pools[token];
        if (!pool.active) revert PoolNotFound();
        if (msg.value == 0) revert InsufficientAmount();

        // Split fees
        uint256 treasuryFee = (msg.value * treasuryFeeBps) / 10000;
        uint256 poolFee = (msg.value * (swapFeeBps - treasuryFeeBps)) / 10000;
        uint256 amountInAfterFee = msg.value - treasuryFee - poolFee;

        // Constant product: tokensOut = (amountIn * reserveToken) / (reserveG + amountIn)
        uint256 tokensOut = (amountInAfterFee * pool.reserveToken) /
            (pool.reserveG + amountInAfterFee);

        if (tokensOut < minTokensOut) revert SlippageExceeded();
        if (tokensOut >= pool.reserveToken) revert InsufficientLiquidity();

        // Update reserves: G increases (input + pool fee), tokens decrease
        pool.reserveG += amountInAfterFee + poolFee;
        pool.reserveToken -= tokensOut;
        pool.totalVolume += msg.value;
        pool.tradeCount++;
        totalVolume += msg.value;

        // Send tokens to buyer
        IERC20(token).safeTransfer(msg.sender, tokensOut);

        // Send treasury fee
        if (treasuryFee > 0) {
            (bool sent, ) = payable(treasury).call{value: treasuryFee}("");
            if (!sent) revert TransferFailed();
        }

        uint256 newPrice = (pool.reserveG * 1e18) / pool.reserveToken;
        emit TokensBought(msg.sender, token, msg.value, tokensOut, newPrice);
    }

    /**
     * @notice Sell tokens for G (native currency).
     *         Caller must approve this contract to spend tokens first.
     *
     * @param token       Token to sell
     * @param tokenAmount Amount of tokens to sell
     * @param minGOut     Minimum G to receive (slippage protection)
     */
    function sellTokens(
        address token,
        uint256 tokenAmount,
        uint256 minGOut
    ) external nonReentrant {
        Pool storage pool = pools[token];
        if (!pool.active) revert PoolNotFound();
        if (tokenAmount == 0) revert InsufficientAmount();

        // Constant product: gOut = (tokenAmount * reserveG) / (reserveToken + tokenAmount)
        uint256 gOutBeforeFee = (tokenAmount * pool.reserveG) /
            (pool.reserveToken + tokenAmount);

        // Compute total fee first, then split (avoids divide-before-multiply)
        uint256 totalFee = (gOutBeforeFee * swapFeeBps) / 10000;
        uint256 treasuryFee = (gOutBeforeFee * treasuryFeeBps) / 10000;
        uint256 poolFee = totalFee - treasuryFee;
        uint256 gOut = gOutBeforeFee - totalFee;

        if (gOut < minGOut) revert SlippageExceeded();
        if (gOutBeforeFee >= pool.reserveG) revert InsufficientLiquidity();

        // Pull tokens from seller
        IERC20(token).safeTransferFrom(msg.sender, address(this), tokenAmount);

        // Update reserves: tokens increase, G decreases (minus pool fee kept)
        pool.reserveToken += tokenAmount;
        pool.reserveG -= (gOutBeforeFee - poolFee);
        pool.totalVolume += gOutBeforeFee;
        pool.tradeCount++;
        totalVolume += gOutBeforeFee;

        // Send G to seller
        (bool sent, ) = payable(msg.sender).call{value: gOut}("");
        if (!sent) revert TransferFailed();

        // Send treasury fee
        if (treasuryFee > 0) {
            (bool sentT, ) = payable(treasury).call{value: treasuryFee}("");
            if (!sentT) revert TransferFailed();
        }

        uint256 newPrice = (pool.reserveG * 1e18) / pool.reserveToken;
        emit TokensSold(msg.sender, token, tokenAmount, gOut, newPrice);
    }

    // ============================================================
    //  LIQUIDITY
    // ============================================================

    /**
     * @notice Add liquidity to an existing pool.
     *         Must deposit both token and G in ratio proportional to reserves.
     *
     * @param token       Token address
     * @param tokenAmount Amount of tokens to deposit
     */
    function addLiquidity(
        address token,
        uint256 tokenAmount
    ) external payable nonReentrant {
        Pool storage pool = pools[token];
        if (!pool.active) revert PoolNotFound();
        if (tokenAmount == 0 || msg.value == 0) revert InsufficientAmount();

        // Pull tokens
        IERC20(token).safeTransferFrom(msg.sender, address(this), tokenAmount);

        // Calculate shares proportional to deposit
        uint256 shares;
        if (totalShares[token] == 0) {
            shares = _sqrt(tokenAmount * msg.value);
        } else {
            // shares = min(tokenAmount / reserveToken, gAmount / reserveG) * totalShares
            uint256 sharesByToken = (tokenAmount * totalShares[token]) / pool.reserveToken;
            uint256 sharesByG = (msg.value * totalShares[token]) / pool.reserveG;
            shares = sharesByToken < sharesByG ? sharesByToken : sharesByG;
        }

        if (shares == 0) revert InsufficientAmount();

        // Update reserves
        pool.reserveToken += tokenAmount;
        pool.reserveG += msg.value;
        totalShares[token] += shares;

        // Update LP position
        LPPosition storage lp = lpPositions[token][msg.sender];
        lp.shares += shares;
        lp.tokenDeposited += tokenAmount;
        lp.gDeposited += msg.value;

        emit LiquidityAdded(token, msg.sender, tokenAmount, msg.value, shares);
    }

    /**
     * @notice Remove liquidity from a pool.
     *
     * @param token      Token address
     * @param sharesToBurn Number of LP shares to redeem
     */
    function removeLiquidity(
        address token,
        uint256 sharesToBurn
    ) external nonReentrant {
        Pool storage pool = pools[token];
        if (!pool.active) revert PoolNotFound();

        LPPosition storage lp = lpPositions[token][msg.sender];
        if (lp.shares < sharesToBurn) revert InsufficientShares();
        if (sharesToBurn == 0) revert InsufficientAmount();

        uint256 total = totalShares[token];

        // Calculate proportional share of reserves
        uint256 tokenOut = (sharesToBurn * pool.reserveToken) / total;
        uint256 gOut = (sharesToBurn * pool.reserveG) / total;

        // Update state
        lp.shares -= sharesToBurn;
        totalShares[token] -= sharesToBurn;
        pool.reserveToken -= tokenOut;
        pool.reserveG -= gOut;

        // Transfer assets
        if (tokenOut > 0) {
            IERC20(token).safeTransfer(msg.sender, tokenOut);
        }
        if (gOut > 0) {
            (bool sent, ) = payable(msg.sender).call{value: gOut}("");
            if (!sent) revert TransferFailed();
        }

        emit LiquidityRemoved(msg.sender, token, tokenOut, gOut, sharesToBurn);
    }

    // ============================================================
    //  VIEW FUNCTIONS
    // ============================================================

    /**
     * @notice Get expected output for a swap
     * @param token       Token to trade
     * @param buyingTokens True = buying tokens with G, False = selling tokens for G
     * @param amountIn    Input amount
     * @return amountOut  Expected output (after fees)
     */
    function getAmountOut(
        address token,
        bool buyingTokens,
        uint256 amountIn
    ) external view returns (uint256 amountOut) {
        Pool storage pool = pools[token];
        if (!pool.active || amountIn == 0) return 0;

        if (buyingTokens) {
            // G -> Token
            uint256 fee = (amountIn * swapFeeBps) / 10000;
            uint256 afterFee = amountIn - fee;
            amountOut = (afterFee * pool.reserveToken) /
                (pool.reserveG + afterFee);
        } else {
            // Token -> G
            uint256 gOutRaw = (amountIn * pool.reserveG) /
                (pool.reserveToken + amountIn);
            uint256 totalFeeView = (gOutRaw * swapFeeBps) / 10000;
            amountOut = gOutRaw - totalFeeView;
        }
    }

    /**
     * @notice Get current token price in G (18 decimals)
     */
    function getPrice(address token) external view returns (uint256) {
        Pool storage pool = pools[token];
        if (!pool.active || pool.reserveToken == 0) return 0;
        return (pool.reserveG * 1e18) / pool.reserveToken;
    }

    /**
     * @notice Get price impact for a trade (in basis points)
     */
    function getPriceImpact(
        address token,
        bool buyingTokens,
        uint256 amountIn
    ) external view returns (uint256 impactBps) {
        Pool storage pool = pools[token];
        if (!pool.active || amountIn == 0) return 0;

        uint256 priceBefore = (pool.reserveG * 1e18) / pool.reserveToken;

        uint256 newReserveG;
        uint256 newReserveToken;

        if (buyingTokens) {
            uint256 fee = (amountIn * swapFeeBps) / 10000;
            uint256 afterFee = amountIn - fee;
            uint256 tokensOut = (afterFee * pool.reserveToken) /
                (pool.reserveG + afterFee);
            newReserveG = pool.reserveG + amountIn;
            newReserveToken = pool.reserveToken - tokensOut;
        } else {
            uint256 gOut = (amountIn * pool.reserveG) /
                (pool.reserveToken + amountIn);
            newReserveToken = pool.reserveToken + amountIn;
            newReserveG = pool.reserveG - gOut;
        }

        uint256 priceAfter = (newReserveG * 1e18) / newReserveToken;

        if (priceAfter > priceBefore) {
            impactBps = ((priceAfter - priceBefore) * 10000) / priceBefore;
        } else {
            impactBps = ((priceBefore - priceAfter) * 10000) / priceBefore;
        }
    }

    /**
     * @notice Number of pools created
     */
    function getPoolCount() external view returns (uint256) {
        return allPoolTokens.length;
    }

    /**
     * @notice Get full pool info
     */
    function getPool(
        address token
    )
        external
        view
        returns (
            uint256 reserveToken,
            uint256 reserveG,
            address creator,
            uint256 poolVolume,
            uint256 tradeCount,
            uint256 createdAt,
            bool active
        )
    {
        Pool storage pool = pools[token];
        return (
            pool.reserveToken,
            pool.reserveG,
            pool.creator,
            pool.totalVolume,
            pool.tradeCount,
            pool.createdAt,
            pool.active
        );
    }

    /**
     * @notice Get LP position info
     */
    function getLPPosition(
        address token,
        address provider
    )
        external
        view
        returns (uint256 shares, uint256 tokenDeposited, uint256 gDeposited)
    {
        LPPosition storage lp = lpPositions[token][provider];
        return (lp.shares, lp.tokenDeposited, lp.gDeposited);
    }

    /**
     * @notice Get LP value in current reserves
     */
    function getLPValue(
        address token,
        address provider
    ) external view returns (uint256 tokenValue, uint256 gValue) {
        Pool storage pool = pools[token];
        LPPosition storage lp = lpPositions[token][provider];
        uint256 total = totalShares[token];
        if (total == 0 || lp.shares == 0) return (0, 0);
        tokenValue = (lp.shares * pool.reserveToken) / total;
        gValue = (lp.shares * pool.reserveG) / total;
    }

    // ============================================================
    //  LIMIT ORDERS
    // ============================================================

    /**
     * @notice Place a limit buy order (deposit G, execute when price drops to trigger)
     * @param token        Token to buy
     * @param triggerPrice Price (G per token, 18 decimals) to trigger at
     * @param minAmountOut Minimum tokens to receive
     */
    function placeBuyOrder(
        address token,
        uint256 triggerPrice,
        uint256 minAmountOut
    ) external payable nonReentrant {
        if (!pools[token].active) revert PoolNotFound();
        if (msg.value == 0) revert InsufficientAmount();
        if (triggerPrice == 0) revert InsufficientAmount();

        uint256 orderId = nextOrderId++;
        limitOrders[orderId] = LimitOrder({
            id: orderId,
            token: token,
            maker: msg.sender,
            isBuyOrder: true,
            amountIn: msg.value,
            triggerPrice: triggerPrice,
            minAmountOut: minAmountOut,
            createdAt: block.timestamp,
            executed: false,
            cancelled: false
        });

        userOrders[msg.sender].push(orderId);
        tokenOrders[token].push(orderId);

        emit LimitOrderPlaced(orderId, msg.sender, token, true, msg.value, triggerPrice);
    }

    /**
     * @notice Place a limit sell order (deposit tokens, execute when price rises to trigger)
     * @param token        Token to sell
     * @param tokenAmount  Amount of tokens to sell
     * @param triggerPrice Price (G per token, 18 decimals) to trigger at
     * @param minGOut      Minimum G to receive
     */
    function placeSellOrder(
        address token,
        uint256 tokenAmount,
        uint256 triggerPrice,
        uint256 minGOut
    ) external nonReentrant {
        if (!pools[token].active) revert PoolNotFound();
        if (tokenAmount == 0) revert InsufficientAmount();
        if (triggerPrice == 0) revert InsufficientAmount();

        // Pull tokens into escrow
        IERC20(token).safeTransferFrom(msg.sender, address(this), tokenAmount);

        uint256 orderId = nextOrderId++;
        limitOrders[orderId] = LimitOrder({
            id: orderId,
            token: token,
            maker: msg.sender,
            isBuyOrder: false,
            amountIn: tokenAmount,
            triggerPrice: triggerPrice,
            minAmountOut: minGOut,
            createdAt: block.timestamp,
            executed: false,
            cancelled: false
        });

        userOrders[msg.sender].push(orderId);
        tokenOrders[token].push(orderId);

        emit LimitOrderPlaced(orderId, msg.sender, token, false, tokenAmount, triggerPrice);
    }

    /**
     * @notice Execute a limit order if price condition is met.
     *         Anyone can call this (MEV-style or keeper bot).
     *         The filler earns nothing extra — the trade just uses pool mechanics.
     * @param orderId  The order to execute
     */
    function executeLimitOrder(uint256 orderId) external nonReentrant {
        LimitOrder storage order = limitOrders[orderId];
        if (order.id == 0) revert OrderNotFound();
        if (order.executed || order.cancelled) revert OrderNotFillable();

        Pool storage pool = pools[order.token];
        if (!pool.active) revert PoolNotFound();

        // Check current price
        uint256 currentPrice = (pool.reserveG * 1e18) / pool.reserveToken;

        if (order.isBuyOrder) {
            // Buy order: execute when price <= triggerPrice (price dropped)
            if (currentPrice > order.triggerPrice) revert PriceNotReached();

            // Execute buy using pool mechanics
            uint256 treasuryFee = (order.amountIn * treasuryFeeBps) / 10000;
            uint256 totalFee = (order.amountIn * swapFeeBps) / 10000;
            uint256 poolFee = totalFee - treasuryFee;
            uint256 amountInAfterFee = order.amountIn - totalFee;

            uint256 tokensOut = (amountInAfterFee * pool.reserveToken) /
                (pool.reserveG + amountInAfterFee);

            if (tokensOut < order.minAmountOut) revert SlippageExceeded();
            if (tokensOut >= pool.reserveToken) revert InsufficientLiquidity();

            // CEI: Mark executed BEFORE external calls
            order.executed = true;

            pool.reserveG += amountInAfterFee + poolFee;
            pool.reserveToken -= tokensOut;
            pool.totalVolume += order.amountIn;
            pool.tradeCount++;
            totalVolume += order.amountIn;

            // External calls after state updates
            IERC20(order.token).safeTransfer(order.maker, tokensOut);

            if (treasuryFee > 0) {
                (bool sent, ) = payable(treasury).call{value: treasuryFee}("");
                if (!sent) revert TransferFailed();
            }

            uint256 newPrice = (pool.reserveG * 1e18) / pool.reserveToken;
            emit LimitOrderExecuted(orderId, msg.sender, tokensOut);
            emit TokensBought(order.maker, order.token, order.amountIn, tokensOut, newPrice);

        } else {
            // Sell order: execute when price >= triggerPrice (price rose)
            if (currentPrice < order.triggerPrice) revert PriceNotReached();

            uint256 gOutBeforeFee = (order.amountIn * pool.reserveG) /
                (pool.reserveToken + order.amountIn);
            uint256 totalFee = (gOutBeforeFee * swapFeeBps) / 10000;
            uint256 treasuryFee = (gOutBeforeFee * treasuryFeeBps) / 10000;
            uint256 poolFee = totalFee - treasuryFee;
            uint256 gOut = gOutBeforeFee - totalFee;

            if (gOut < order.minAmountOut) revert SlippageExceeded();
            if (gOutBeforeFee >= pool.reserveG) revert InsufficientLiquidity();

            // CEI: Mark executed BEFORE external calls
            order.executed = true;

            pool.reserveToken += order.amountIn;
            pool.reserveG -= (gOutBeforeFee - poolFee);
            pool.totalVolume += gOutBeforeFee;
            pool.tradeCount++;
            totalVolume += gOutBeforeFee;

            // External calls after state updates
            (bool sent, ) = payable(order.maker).call{value: gOut}("");
            if (!sent) revert TransferFailed();

            if (treasuryFee > 0) {
                (bool sentT, ) = payable(treasury).call{value: treasuryFee}("");
                if (!sentT) revert TransferFailed();
            }

            uint256 newPrice = (pool.reserveG * 1e18) / pool.reserveToken;
            emit LimitOrderExecuted(orderId, msg.sender, gOut);
            emit TokensSold(order.maker, order.token, order.amountIn, gOut, newPrice);
        }
    }

    /**
     * @notice Cancel a limit order and get deposited assets back
     */
    function cancelLimitOrder(uint256 orderId) external nonReentrant {
        LimitOrder storage order = limitOrders[orderId];
        if (order.id == 0) revert OrderNotFound();
        if (order.maker != msg.sender) revert NotOrderMaker();
        if (order.executed || order.cancelled) revert OrderNotFillable();

        order.cancelled = true;

        if (order.isBuyOrder) {
            // Return G to maker
            (bool sent, ) = payable(msg.sender).call{value: order.amountIn}("");
            if (!sent) revert TransferFailed();
        } else {
            // Return tokens to maker
            IERC20(order.token).safeTransfer(msg.sender, order.amountIn);
        }

        emit LimitOrderCancelled(orderId);
    }

    /**
     * @notice Get user orders (returns order IDs)
     */
    function getUserOrders(address user) external view returns (uint256[] memory) {
        return userOrders[user];
    }

    /**
     * @notice Get active orders for a token
     */
    function getTokenOrders(address token) external view returns (uint256[] memory) {
        return tokenOrders[token];
    }

    // ============================================================
    //  ADMIN
    // ============================================================

    function setTreasury(address _treasury) external onlyOwner {
        if (_treasury == address(0)) revert ZeroAddress();
        treasury = _treasury;
        emit TreasuryUpdated(_treasury);
    }

    function setFees(
        uint256 _swapFeeBps,
        uint256 _treasuryFeeBps
    ) external onlyOwner {
        if (_swapFeeBps > 500) revert FeeTooHigh(); // Max 5%
        if (_treasuryFeeBps > _swapFeeBps) revert FeeTooHigh();
        swapFeeBps = _swapFeeBps;
        treasuryFeeBps = _treasuryFeeBps;
        emit FeesUpdated(_swapFeeBps, _treasuryFeeBps);
    }

    /**
     * @notice Emergency: deactivate a pool
     */
    function deactivatePool(address token) external onlyOwner {
        pools[token].active = false;
    }

    /**
     * @notice Reactivate a pool
     */
    function activatePool(address token) external onlyOwner {
        if (pools[token].createdAt == 0) revert PoolNotFound();
        pools[token].active = true;
    }

    // ============================================================
    //  INTERNAL
    // ============================================================

    /**
     * @notice Babylonian square root (for LP share calculation)
     */
    function _sqrt(uint256 x) internal pure returns (uint256 y) {
        if (x == 0) return 0;
        uint256 z = (x + 1) / 2;
        y = x;
        while (z < y) {
            y = z;
            z = (x / z + z) / 2;
        }
    }

    receive() external payable {}
}
