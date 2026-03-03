/**
 * DegenSwapRouter - Constant-product AMM for Launchpad tokens
 * Token <-> G (native) pairs only.
 *
 * Deploy via: PRIVATE_KEY="0x..." npx hardhat run scripts/deploy-degen-swap.ts --network gravity
 * Then update DEGEN_SWAP_ADDRESS below with the deployed address.
 */

// TODO: Replace with actual deployed address after deployment
export const DEGEN_SWAP_ADDRESS =
  "0x0000000000000000000000000000000000000000" as `0x${string}`;

export const DEGEN_SWAP_ABI = [
  // ── Pool Creation ──────────────────────────────────────────────
  {
    inputs: [
      { name: "token", type: "address" },
      { name: "tokenAmount", type: "uint256" },
    ],
    name: "createPool",
    outputs: [],
    stateMutability: "payable",
    type: "function",
  },

  // ── Trading ────────────────────────────────────────────────────
  {
    inputs: [
      { name: "token", type: "address" },
      { name: "minTokensOut", type: "uint256" },
    ],
    name: "buyTokens",
    outputs: [],
    stateMutability: "payable",
    type: "function",
  },
  {
    inputs: [
      { name: "token", type: "address" },
      { name: "tokenAmount", type: "uint256" },
      { name: "minGOut", type: "uint256" },
    ],
    name: "sellTokens",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },

  // ── Liquidity ──────────────────────────────────────────────────
  {
    inputs: [
      { name: "token", type: "address" },
      { name: "tokenAmount", type: "uint256" },
    ],
    name: "addLiquidity",
    outputs: [],
    stateMutability: "payable",
    type: "function",
  },
  {
    inputs: [
      { name: "token", type: "address" },
      { name: "sharesToBurn", type: "uint256" },
    ],
    name: "removeLiquidity",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },

  // ── View: Pool Info ────────────────────────────────────────────
  {
    inputs: [{ name: "token", type: "address" }],
    name: "getPool",
    outputs: [
      { name: "reserveToken", type: "uint256" },
      { name: "reserveG", type: "uint256" },
      { name: "creator", type: "address" },
      { name: "poolVolume", type: "uint256" },
      { name: "tradeCount", type: "uint256" },
      { name: "createdAt", type: "uint256" },
      { name: "active", type: "bool" },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "", type: "address" }],
    name: "pools",
    outputs: [
      { name: "token", type: "address" },
      { name: "reserveToken", type: "uint256" },
      { name: "reserveG", type: "uint256" },
      { name: "creator", type: "address" },
      { name: "totalVolume", type: "uint256" },
      { name: "tradeCount", type: "uint256" },
      { name: "createdAt", type: "uint256" },
      { name: "active", type: "bool" },
    ],
    stateMutability: "view",
    type: "function",
  },

  // ── View: Pricing ──────────────────────────────────────────────
  {
    inputs: [{ name: "token", type: "address" }],
    name: "getPrice",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { name: "token", type: "address" },
      { name: "buyingTokens", type: "bool" },
      { name: "amountIn", type: "uint256" },
    ],
    name: "getAmountOut",
    outputs: [{ name: "amountOut", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { name: "token", type: "address" },
      { name: "buyingTokens", type: "bool" },
      { name: "amountIn", type: "uint256" },
    ],
    name: "getPriceImpact",
    outputs: [{ name: "impactBps", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },

  // ── View: LP ───────────────────────────────────────────────────
  {
    inputs: [
      { name: "token", type: "address" },
      { name: "provider", type: "address" },
    ],
    name: "getLPPosition",
    outputs: [
      { name: "shares", type: "uint256" },
      { name: "tokenDeposited", type: "uint256" },
      { name: "gDeposited", type: "uint256" },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { name: "token", type: "address" },
      { name: "provider", type: "address" },
    ],
    name: "getLPValue",
    outputs: [
      { name: "tokenValue", type: "uint256" },
      { name: "gValue", type: "uint256" },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "", type: "address" }],
    name: "totalShares",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },

  // ── View: Global ───────────────────────────────────────────────
  {
    inputs: [],
    name: "getPoolCount",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "totalVolume",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "swapFeeBps",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "treasury",
    outputs: [{ name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "", type: "uint256" }],
    name: "allPoolTokens",
    outputs: [{ name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },

  // ── Limit Orders ────────────────────────────────────────────────
  {
    inputs: [
      { name: "token", type: "address" },
      { name: "triggerPrice", type: "uint256" },
      { name: "minAmountOut", type: "uint256" },
    ],
    name: "placeBuyOrder",
    outputs: [],
    stateMutability: "payable",
    type: "function",
  },
  {
    inputs: [
      { name: "token", type: "address" },
      { name: "tokenAmount", type: "uint256" },
      { name: "triggerPrice", type: "uint256" },
      { name: "minGOut", type: "uint256" },
    ],
    name: "placeSellOrder",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ name: "orderId", type: "uint256" }],
    name: "executeLimitOrder",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ name: "orderId", type: "uint256" }],
    name: "cancelLimitOrder",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ name: "user", type: "address" }],
    name: "getUserOrders",
    outputs: [{ name: "", type: "uint256[]" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "token", type: "address" }],
    name: "getTokenOrders",
    outputs: [{ name: "", type: "uint256[]" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "", type: "uint256" }],
    name: "limitOrders",
    outputs: [
      { name: "id", type: "uint256" },
      { name: "token", type: "address" },
      { name: "maker", type: "address" },
      { name: "isBuyOrder", type: "bool" },
      { name: "amountIn", type: "uint256" },
      { name: "triggerPrice", type: "uint256" },
      { name: "minAmountOut", type: "uint256" },
      { name: "createdAt", type: "uint256" },
      { name: "executed", type: "bool" },
      { name: "cancelled", type: "bool" },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "nextOrderId",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },

  // ── Events ─────────────────────────────────────────────────────
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: "token", type: "address" },
      { indexed: true, name: "creator", type: "address" },
      { indexed: false, name: "tokenAmount", type: "uint256" },
      { indexed: false, name: "gAmount", type: "uint256" },
      { indexed: false, name: "initialPrice", type: "uint256" },
    ],
    name: "PoolCreated",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: "buyer", type: "address" },
      { indexed: true, name: "token", type: "address" },
      { indexed: false, name: "gIn", type: "uint256" },
      { indexed: false, name: "tokensOut", type: "uint256" },
      { indexed: false, name: "newPrice", type: "uint256" },
    ],
    name: "TokensBought",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: "seller", type: "address" },
      { indexed: true, name: "token", type: "address" },
      { indexed: false, name: "tokensIn", type: "uint256" },
      { indexed: false, name: "gOut", type: "uint256" },
      { indexed: false, name: "newPrice", type: "uint256" },
    ],
    name: "TokensSold",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: "token", type: "address" },
      { indexed: true, name: "provider", type: "address" },
      { indexed: false, name: "tokenAmount", type: "uint256" },
      { indexed: false, name: "gAmount", type: "uint256" },
      { indexed: false, name: "shares", type: "uint256" },
    ],
    name: "LiquidityAdded",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: false, name: "token", type: "address" },
      { indexed: true, name: "provider", type: "address" },
      { indexed: false, name: "tokenAmount", type: "uint256" },
      { indexed: false, name: "gAmount", type: "uint256" },
      { indexed: false, name: "shares", type: "uint256" },
    ],
    name: "LiquidityRemoved",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: "orderId", type: "uint256" },
      { indexed: true, name: "maker", type: "address" },
      { indexed: true, name: "token", type: "address" },
      { indexed: false, name: "isBuyOrder", type: "bool" },
      { indexed: false, name: "amountIn", type: "uint256" },
      { indexed: false, name: "triggerPrice", type: "uint256" },
    ],
    name: "LimitOrderPlaced",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: "orderId", type: "uint256" },
      { indexed: true, name: "executor", type: "address" },
      { indexed: false, name: "amountOut", type: "uint256" },
    ],
    name: "LimitOrderExecuted",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: "orderId", type: "uint256" },
    ],
    name: "LimitOrderCancelled",
    type: "event",
  },
] as const;

/**
 * Helper: Check if the DegenSwapRouter has been deployed
 */
export const isDegenSwapDeployed = () =>
  DEGEN_SWAP_ADDRESS !== "0x0000000000000000000000000000000000000000";
