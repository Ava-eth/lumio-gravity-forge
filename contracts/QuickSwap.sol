// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

/**
 * @title QuickSwap
 * @notice Admin-curated AMM that replaces DegenSwap.
 *  - Admin lists trading pairs by depositing TOKEN + STABLECOIN (USDT or USDC) liquidity.
 *  - Token can be either an external ERC20 or a launchpad-deployed token.
 *  - Constant-product (x*y=k) pricing with a configurable swap fee (default 0.3%).
 *  - Per-pair admin tracking: who deposited which side and how much.
 *  - LP shares are tracked per-depositor so multiple admins can co-fund a pair.
 *
 * Stablecoins must be pre-whitelisted by the owner (USDT / USDC addresses
 * vary per chain). The contract supports any 6/18-decimal stable.
 */
contract QuickSwap is Ownable, ReentrancyGuard, Pausable {
    using SafeERC20 for IERC20;

    // ============================================================
    // CONSTANTS
    // ============================================================
    uint256 public constant FEE_DENOMINATOR = 10_000;
    uint256 public constant MIN_LIQUIDITY = 1_000;

    // ============================================================
    // STATE
    // ============================================================
    /// @notice swap fee in basis points (default 30 = 0.3%)
    uint256 public swapFeeBps = 30;
    /// @notice protocol fee share of swapFee (default 1666 ≈ 1/6 → 0.05% to treasury)
    uint256 public protocolFeeShareBps = 1666;
    address public treasury;

    /// @notice authorized listing admins (multi-admin support beyond owner)
    mapping(address => bool) public listingAdmin;
    /// @notice whitelisted stablecoins (USDT, USDC, ...)
    mapping(address => bool) public allowedStable;

    struct Pair {
        address token;
        address stable;
        uint256 reserveToken;
        uint256 reserveStable;
        uint256 totalShares;
        bool active;
        address creator;        // first admin to seed the pair
        uint256 createdAt;
    }

    /// @notice pairId = keccak256(token, stable)
    mapping(bytes32 => Pair) public pairs;
    bytes32[] public pairIds;
    mapping(bytes32 => mapping(address => uint256)) public shares; // depositor → shares
    mapping(bytes32 => mapping(address => uint256)) public depositedToken;  // tracking
    mapping(bytes32 => mapping(address => uint256)) public depositedStable; // tracking

    // ============================================================
    // EVENTS
    // ============================================================
    event PairCreated(bytes32 indexed pairId, address indexed token, address indexed stable, address creator);
    event LiquidityAdded(bytes32 indexed pairId, address indexed depositor, uint256 tokenAmount, uint256 stableAmount, uint256 sharesMinted);
    event LiquidityRemoved(bytes32 indexed pairId, address indexed depositor, uint256 tokenAmount, uint256 stableAmount, uint256 sharesBurned);
    event Swapped(bytes32 indexed pairId, address indexed user, address tokenIn, uint256 amountIn, uint256 amountOut, uint256 fee);
    event StableWhitelisted(address indexed stable, bool allowed);
    event ListingAdminSet(address indexed admin, bool allowed);
    event SwapFeeUpdated(uint256 swapFeeBps, uint256 protocolFeeShareBps);
    event TreasuryUpdated(address indexed treasury);
    event PairDeactivated(bytes32 indexed pairId);

    // ============================================================
    // ERRORS
    // ============================================================
    error NotAdmin();
    error InvalidStable();
    error InvalidToken();
    error InvalidAmount();
    error PairExists();
    error PairNotFound();
    error PairInactive();
    error InsufficientLiquidity();
    error InsufficientShares();
    error InsufficientOutput();
    error TokensIdentical();
    error InvalidFee();
    error ZeroAddress();
    error TransferAmountMismatch();

    // ============================================================
    // MODIFIERS
    // ============================================================
    modifier onlyListingAdmin() {
        if (msg.sender != owner() && !listingAdmin[msg.sender]) revert NotAdmin();
        _;
    }

    constructor(address _treasury) Ownable(msg.sender) {
        if (_treasury == address(0)) revert ZeroAddress();
        treasury = _treasury;
        listingAdmin[msg.sender] = true;
    }

    // ============================================================
    // ADMIN: STABLES & ADMINS
    // ============================================================
    function setAllowedStable(address stable, bool allowed) external onlyOwner {
        if (stable == address(0)) revert ZeroAddress();
        allowedStable[stable] = allowed;
        emit StableWhitelisted(stable, allowed);
    }

    function setListingAdmin(address admin, bool allowed) external onlyOwner {
        listingAdmin[admin] = allowed;
        emit ListingAdminSet(admin, allowed);
    }

    function setSwapFee(uint256 _swapFeeBps, uint256 _protocolShareBps) external onlyOwner {
        if (_swapFeeBps > 1000) revert InvalidFee(); // max 10%
        if (_protocolShareBps > FEE_DENOMINATOR) revert InvalidFee();
        swapFeeBps = _swapFeeBps;
        protocolFeeShareBps = _protocolShareBps;
        emit SwapFeeUpdated(_swapFeeBps, _protocolShareBps);
    }

    function setTreasury(address _treasury) external onlyOwner {
        if (_treasury == address(0)) revert ZeroAddress();
        treasury = _treasury;
        emit TreasuryUpdated(_treasury);
    }

    function pause() external onlyOwner { _pause(); }
    function unpause() external onlyOwner { _unpause(); }

    function deactivatePair(bytes32 pairId) external onlyOwner {
        Pair storage p = pairs[pairId];
        if (p.token == address(0)) revert PairNotFound();
        p.active = false;
        emit PairDeactivated(pairId);
    }

    // ============================================================
    // PAIR MANAGEMENT
    // ============================================================
    function pairIdOf(address token, address stable) public pure returns (bytes32) {
        return keccak256(abi.encodePacked(token, stable));
    }

    function pairCount() external view returns (uint256) { return pairIds.length; }

    /**
     * @notice Admin creates a pair and seeds the initial liquidity.
     * @dev Admin must approve this contract for both token and stable amounts.
     */
    function createPair(address token, address stable, uint256 tokenAmount, uint256 stableAmount)
        external nonReentrant whenNotPaused onlyListingAdmin
        returns (bytes32 pairId)
    {
        if (token == address(0) || stable == address(0)) revert ZeroAddress();
        if (token == stable) revert TokensIdentical();
        if (!allowedStable[stable]) revert InvalidStable();
        if (tokenAmount == 0 || stableAmount == 0) revert InvalidAmount();

        pairId = pairIdOf(token, stable);
        Pair storage p = pairs[pairId];
        if (p.token != address(0)) revert PairExists();

        // Pull funds with balance-delta check (rejects fee-on-transfer tokens).
        uint256 t0 = IERC20(token).balanceOf(address(this));
        IERC20(token).safeTransferFrom(msg.sender, address(this), tokenAmount);
        if (IERC20(token).balanceOf(address(this)) - t0 != tokenAmount) revert TransferAmountMismatch();

        uint256 s0 = IERC20(stable).balanceOf(address(this));
        IERC20(stable).safeTransferFrom(msg.sender, address(this), stableAmount);
        if (IERC20(stable).balanceOf(address(this)) - s0 != stableAmount) revert TransferAmountMismatch();

        // Initial shares = sqrt(token * stable) − MIN_LIQUIDITY (UniV2-style)
        uint256 sharesMinted = _sqrt(tokenAmount * stableAmount);
        if (sharesMinted <= MIN_LIQUIDITY) revert InsufficientLiquidity();
        sharesMinted -= MIN_LIQUIDITY;

        pairs[pairId] = Pair({
            token: token,
            stable: stable,
            reserveToken: tokenAmount,
            reserveStable: stableAmount,
            totalShares: sharesMinted + MIN_LIQUIDITY,
            active: true,
            creator: msg.sender,
            createdAt: block.timestamp
        });
        shares[pairId][msg.sender] = sharesMinted;
        depositedToken[pairId][msg.sender] += tokenAmount;
        depositedStable[pairId][msg.sender] += stableAmount;
        pairIds.push(pairId);

        emit PairCreated(pairId, token, stable, msg.sender);
        emit LiquidityAdded(pairId, msg.sender, tokenAmount, stableAmount, sharesMinted);
    }

    /**
     * @notice Add liquidity to an existing pair. Must match the current ratio.
     */
    function addLiquidity(bytes32 pairId, uint256 tokenAmount, uint256 maxStableAmount)
        external nonReentrant whenNotPaused onlyListingAdmin
        returns (uint256 stableUsed, uint256 sharesMinted)
    {
        Pair storage p = pairs[pairId];
        if (p.token == address(0)) revert PairNotFound();
        if (!p.active) revert PairInactive();
        if (tokenAmount == 0) revert InvalidAmount();

        // proportional stable amount = tokenAmount * reserveStable / reserveToken
        stableUsed = (tokenAmount * p.reserveStable) / p.reserveToken;
        if (stableUsed == 0 || stableUsed > maxStableAmount) revert InvalidAmount();

        IERC20(p.token).safeTransferFrom(msg.sender, address(this), tokenAmount);
        IERC20(p.stable).safeTransferFrom(msg.sender, address(this), stableUsed);

        sharesMinted = (tokenAmount * p.totalShares) / p.reserveToken;
        if (sharesMinted == 0) revert InsufficientLiquidity();

        p.reserveToken += tokenAmount;
        p.reserveStable += stableUsed;
        p.totalShares += sharesMinted;
        shares[pairId][msg.sender] += sharesMinted;
        depositedToken[pairId][msg.sender] += tokenAmount;
        depositedStable[pairId][msg.sender] += stableUsed;

        emit LiquidityAdded(pairId, msg.sender, tokenAmount, stableUsed, sharesMinted);
    }

    /**
     * @notice Remove liquidity by burning shares.
     */
    function removeLiquidity(bytes32 pairId, uint256 shareAmount)
        external nonReentrant
        returns (uint256 tokenOut, uint256 stableOut)
    {
        Pair storage p = pairs[pairId];
        if (p.token == address(0)) revert PairNotFound();
        if (shares[pairId][msg.sender] < shareAmount) revert InsufficientShares();

        tokenOut = (shareAmount * p.reserveToken) / p.totalShares;
        stableOut = (shareAmount * p.reserveStable) / p.totalShares;
        if (tokenOut == 0 || stableOut == 0) revert InsufficientLiquidity();

        shares[pairId][msg.sender] -= shareAmount;
        p.totalShares -= shareAmount;
        p.reserveToken -= tokenOut;
        p.reserveStable -= stableOut;

        IERC20(p.token).safeTransfer(msg.sender, tokenOut);
        IERC20(p.stable).safeTransfer(msg.sender, stableOut);

        emit LiquidityRemoved(pairId, msg.sender, tokenOut, stableOut, shareAmount);
    }

    // ============================================================
    // SWAP
    // ============================================================
    /**
     * @notice Quote the output of a swap (no fees on top — minOut is enforced).
     */
    function getAmountOut(bytes32 pairId, address tokenIn, uint256 amountIn)
        public view returns (uint256 amountOut)
    {
        Pair storage p = pairs[pairId];
        if (p.token == address(0)) return 0;
        (uint256 rIn, uint256 rOut) = tokenIn == p.token
            ? (p.reserveToken, p.reserveStable)
            : (p.reserveStable, p.reserveToken);
        uint256 amountInAfterFee = amountIn * (FEE_DENOMINATOR - swapFeeBps);
        amountOut = (amountInAfterFee * rOut) / (rIn * FEE_DENOMINATOR + amountInAfterFee);
    }

    /**
     * @notice Swap exact `amountIn` of `tokenIn` for the other side of the pair.
     */
    function swap(bytes32 pairId, address tokenIn, uint256 amountIn, uint256 minAmountOut, address to)
        external nonReentrant whenNotPaused
        returns (uint256 amountOut)
    {
        Pair storage p = pairs[pairId];
        if (p.token == address(0)) revert PairNotFound();
        if (!p.active) revert PairInactive();
        if (amountIn == 0) revert InvalidAmount();
        if (tokenIn != p.token && tokenIn != p.stable) revert InvalidToken();
        if (to == address(0)) to = msg.sender;

        bool tokenInIsBase = tokenIn == p.token;
        address tokenOut = tokenInIsBase ? p.stable : p.token;
        (uint256 rIn, uint256 rOut) = tokenInIsBase
            ? (p.reserveToken, p.reserveStable)
            : (p.reserveStable, p.reserveToken);

        // total fee (in tokenIn units)
        uint256 totalFee = (amountIn * swapFeeBps) / FEE_DENOMINATOR;
        uint256 protocolFee = (totalFee * protocolFeeShareBps) / FEE_DENOMINATOR;
        uint256 amountInAfterFee = amountIn - totalFee;

        amountOut = (amountInAfterFee * rOut) / (rIn + amountInAfterFee);
        if (amountOut < minAmountOut) revert InsufficientOutput();

        // Pull amountIn (with delta check for safety)
        uint256 b0 = IERC20(tokenIn).balanceOf(address(this));
        IERC20(tokenIn).safeTransferFrom(msg.sender, address(this), amountIn);
        if (IERC20(tokenIn).balanceOf(address(this)) - b0 != amountIn) revert TransferAmountMismatch();

        // Pay protocol fee to treasury
        if (protocolFee > 0) IERC20(tokenIn).safeTransfer(treasury, protocolFee);

        // Update reserves: remaining (totalFee - protocolFee) stays in pool as LP yield
        if (tokenInIsBase) {
            p.reserveToken += amountIn - protocolFee;
            p.reserveStable -= amountOut;
        } else {
            p.reserveStable += amountIn - protocolFee;
            p.reserveToken -= amountOut;
        }

        IERC20(tokenOut).safeTransfer(to, amountOut);
        emit Swapped(pairId, msg.sender, tokenIn, amountIn, amountOut, totalFee);
    }

    // ============================================================
    // VIEWS
    // ============================================================
    function getPair(bytes32 pairId) external view returns (Pair memory) { return pairs[pairId]; }

    function getPairsPaginated(uint256 offset, uint256 limit)
        external view returns (Pair[] memory result, bytes32[] memory ids)
    {
        uint256 end = offset + limit > pairIds.length ? pairIds.length : offset + limit;
        uint256 size = end > offset ? end - offset : 0;
        result = new Pair[](size);
        ids = new bytes32[](size);
        for (uint256 i = 0; i < size; i++) {
            ids[i] = pairIds[offset + i];
            result[i] = pairs[ids[i]];
        }
    }

    function getDepositorInfo(bytes32 pairId, address depositor)
        external view returns (uint256 sharesOwned, uint256 tokenDeposited, uint256 stableDeposited, uint256 sharePctBps)
    {
        Pair storage p = pairs[pairId];
        sharesOwned = shares[pairId][depositor];
        tokenDeposited = depositedToken[pairId][depositor];
        stableDeposited = depositedStable[pairId][depositor];
        sharePctBps = p.totalShares > 0 ? (sharesOwned * FEE_DENOMINATOR) / p.totalShares : 0;
    }

    // ============================================================
    // UTILS
    // ============================================================
    function _sqrt(uint256 y) internal pure returns (uint256 z) {
        if (y > 3) {
            z = y;
            uint256 x = y / 2 + 1;
            while (x < z) { z = x; x = (y / x + x) / 2; }
        } else if (y != 0) {
            z = 1;
        }
    }
}
