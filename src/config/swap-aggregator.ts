/**
 * LumioSwapAggregator — Chain-agnostic DEX aggregator config
 *
 * Deployed on:
 *   - Gravity (chainId: 1625) → 0x4e545f3f71E55FedA0C1F4dAFD97BeB6Ff656142
 *   - Base    (chainId: 8453) → 0x3ce111684E1d168cedd1C2EF4259591b7c357FD7
 */

import { gravityChain, baseChain } from '@/config/chains';

// ── Deployed Addresses (update after deploy) ──────────────────────

export const SWAP_AGGREGATOR_ADDRESSES: Record<number, `0x${string}` | null> = {
  [gravityChain.id]: '0x4e545f3f71E55FedA0C1F4dAFD97BeB6Ff656142',
  [baseChain.id]: '0x3ce111684E1d168cedd1C2EF4259591b7c357FD7',
};

// ── Known Wrapped Native Tokens ───────────────────────────────────

export const WRAPPED_NATIVE: Record<number, `0x${string}` | null> = {
  [gravityChain.id]: '0xBB859E225ac8Fb6BE1C7e38D87b767e95Fef0EbD', // WG (Wrapped G) on Gravity
  [baseChain.id]: '0x4200000000000000000000000000000000000006', // WETH on Base
};

// ── Known Token Lists (per chain) ─────────────────────────────────

export interface SwapToken {
  address: `0x${string}` | null; // null = native currency
  symbol: string;
  name: string;
  decimals: number;
  logoURI?: string;
  isNative?: boolean;
}

export const SWAP_TOKENS: Record<number, SwapToken[]> = {
  [gravityChain.id]: [
    {
      address: null,
      symbol: 'G',
      name: 'Gravity',
      decimals: 18,
      logoURI: '/assets/gravity-logo.png',
      isNative: true,
    },
    // DegenSwap tokens get resolved at runtime from pool list
  ],
  [baseChain.id]: [
    {
      address: null,
      symbol: 'ETH',
      name: 'Ether',
      decimals: 18,
      logoURI: '/assets/eth-logo.png',
      isNative: true,
    },
    {
      address: '0x4200000000000000000000000000000000000006',
      symbol: 'WETH',
      name: 'Wrapped Ether',
      decimals: 18,
      logoURI: '/assets/eth-logo.png',
    },
    {
      address: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
      symbol: 'USDC',
      name: 'USD Coin',
      decimals: 6,
      logoURI: '/assets/usdc-logo.png',
    },
    {
      address: '0x50c5725949A6F0c72E6C4a641F24049A917DB0Cb',
      symbol: 'DAI',
      name: 'Dai Stablecoin',
      decimals: 18,
    },
    {
      address: '0xd9aAEc86B65D86f6A7B5B1b0c42FFA531710b6CA',
      symbol: 'USDbC',
      name: 'USD Base Coin',
      decimals: 6,
    },
    {
      address: '0x9C7BEBa8F6eF6643aBd725e45a4E8387eF260649',
      symbol: 'G',
      name: 'Gravity Token',
      decimals: 18,
      logoURI: '/assets/gravity-logo.png',
    },
    {
      address: '0x532f27101965dd16442E59d40670FaF5eBB142E4',
      symbol: 'BRETT',
      name: 'Brett',
      decimals: 18,
    },
    {
      address: '0x0b3e328455c4059EEb9e3f84b5543F74E24e7E1b',
      symbol: 'cbBTC',
      name: 'Coinbase BTC',
      decimals: 8,
    },
  ],
};

// ── DEX Type Enum (mirrors Solidity) ──────────────────────────────

export enum DEXType {
  UNISWAP_V2 = 0,
  UNISWAP_V3 = 1,
  DEGEN_SWAP = 2,
}

// ── Known V3 Fee Tiers ────────────────────────────────────────────

export const V3_FEE_TIERS = [
  { fee: 100, label: '0.01%' },
  { fee: 500, label: '0.05%' },
  { fee: 3000, label: '0.3%' },
  { fee: 10000, label: '1%' },
] as const;

// ── ABI ───────────────────────────────────────────────────────────

export const SWAP_AGGREGATOR_ABI = [
  // ── Core: Swap ──────────────────────────────────────────────
  {
    inputs: [
      {
        components: [
          { name: "tokenIn", type: "address" },
          { name: "tokenOut", type: "address" },
          { name: "amountIn", type: "uint256" },
          { name: "minAmountOut", type: "uint256" },
          { name: "dexId", type: "uint256" },
          { name: "v3PoolFee", type: "uint24" },
        ],
        name: "params",
        type: "tuple",
      },
      { name: "referrer", type: "address" },
    ],
    name: "swap",
    outputs: [{ name: "amountOut", type: "uint256" }],
    stateMutability: "payable",
    type: "function",
  },

  // ── Core: Multi-Hop Swap ────────────────────────────────────
  {
    inputs: [
      {
        components: [
          { name: "path", type: "address[]" },
          { name: "dexIds", type: "uint256[]" },
          { name: "v3PoolFees", type: "uint24[]" },
          { name: "amountIn", type: "uint256" },
          { name: "minAmountOut", type: "uint256" },
        ],
        name: "params",
        type: "tuple",
      },
      { name: "referrer", type: "address" },
    ],
    name: "multiHopSwap",
    outputs: [{ name: "amountOut", type: "uint256" }],
    stateMutability: "payable",
    type: "function",
  },

  // ── View: Quote ─────────────────────────────────────────────
  {
    inputs: [
      { name: "tokenIn", type: "address" },
      { name: "tokenOut", type: "address" },
      { name: "amountIn", type: "uint256" },
      { name: "dexId", type: "uint256" },
      { name: "v3PoolFee", type: "uint24" },
      { name: "user", type: "address" },
    ],
    name: "getQuote",
    outputs: [
      { name: "amountOut", type: "uint256" },
      { name: "feeAmount", type: "uint256" },
      { name: "netAmountOut", type: "uint256" },
    ],
    stateMutability: "view",
    type: "function",
  },

  // ── View: All DEXes ─────────────────────────────────────────
  {
    inputs: [],
    name: "getAllDEXes",
    outputs: [
      {
        components: [
          { name: "name", type: "string" },
          { name: "router", type: "address" },
          { name: "dexType", type: "uint8" },
          { name: "active", type: "bool" },
        ],
        name: "configs",
        type: "tuple[]",
      },
      { name: "ids", type: "uint256[]" },
    ],
    stateMutability: "view",
    type: "function",
  },

  // ── View: User Fee ──────────────────────────────────────────
  {
    inputs: [{ name: "user", type: "address" }],
    name: "getUserFee",
    outputs: [{ name: "feeBps", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },

  // ── View: Discount Check ────────────────────────────────────
  {
    inputs: [{ name: "user", type: "address" }],
    name: "isDiscountEligible",
    outputs: [{ name: "", type: "bool" }],
    stateMutability: "view",
    type: "function",
  },

  // ── View: Stats ─────────────────────────────────────────────
  {
    inputs: [],
    name: "getStats",
    outputs: [
      { name: "_totalVolume", type: "uint256" },
      { name: "_totalFees", type: "uint256" },
      { name: "_registeredDexes", type: "uint256" },
      { name: "_defaultFee", type: "uint256" },
      { name: "_discountFee", type: "uint256" },
    ],
    stateMutability: "view",
    type: "function",
  },

  // ── View: State Variables ───────────────────────────────────
  {
    inputs: [],
    name: "treasury",
    outputs: [{ name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "wrappedNative",
    outputs: [{ name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "defaultFeeBps",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "discountFeeBps",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "discountNFT",
    outputs: [{ name: "", type: "address" }],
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
    name: "totalFeesCollected",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "", type: "address" }],
    name: "userVolume",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },

  // ── Core: Swap via Router (Uniswap API) ─────────────────────
  {
    inputs: [
      { name: "tokenIn", type: "address" },
      { name: "amountIn", type: "uint256" },
      { name: "tokenOut", type: "address" },
      { name: "minAmountOut", type: "uint256" },
      { name: "router", type: "address" },
      { name: "routerCalldata", type: "bytes" },
      { name: "routerValue", type: "uint256" },
      { name: "referrer", type: "address" },
    ],
    name: "swapViaRouter",
    outputs: [{ name: "amountOut", type: "uint256" }],
    stateMutability: "payable",
    type: "function",
  },

  // ── View: Router Approval ───────────────────────────────────
  {
    inputs: [{ name: "", type: "address" }],
    name: "approvedRouters",
    outputs: [{ name: "", type: "bool" }],
    stateMutability: "view",
    type: "function",
  },

  // ── Admin ───────────────────────────────────────────────────
  {
    inputs: [
      { name: "router", type: "address" },
      { name: "approved", type: "bool" },
    ],
    name: "setRouterApproval",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { name: "_name", type: "string" },
      { name: "_router", type: "address" },
      { name: "_dexType", type: "uint8" },
    ],
    name: "registerDEX",
    outputs: [{ name: "dexId", type: "uint256" }],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { name: "_dexId", type: "uint256" },
      { name: "_active", type: "bool" },
    ],
    name: "setDEXActive",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { name: "_defaultFeeBps", type: "uint256" },
      { name: "_discountFeeBps", type: "uint256" },
    ],
    name: "setFees",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ name: "_nft", type: "address" }],
    name: "setDiscountNFT",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ name: "_treasury", type: "address" }],
    name: "setTreasury",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ name: "_shareBps", type: "uint256" }],
    name: "setReferralShare",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [],
    name: "pause",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [],
    name: "unpause",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { name: "token", type: "address" },
      { name: "to", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    name: "recoverToken",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },

  // ── Ownable ─────────────────────────────────────────────────
  {
    inputs: [],
    name: "owner",
    outputs: [{ name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "newOwner", type: "address" }],
    name: "transferOwnership",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },

  // ── Events ──────────────────────────────────────────────────
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: "user", type: "address" },
      { indexed: true, name: "tokenIn", type: "address" },
      { indexed: true, name: "tokenOut", type: "address" },
      { indexed: false, name: "amountIn", type: "uint256" },
      { indexed: false, name: "amountOut", type: "uint256" },
      { indexed: false, name: "fee", type: "uint256" },
      { indexed: false, name: "dexId", type: "uint256" },
      { indexed: false, name: "referrer", type: "address" },
    ],
    name: "SwapExecuted",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: "user", type: "address" },
      { indexed: false, name: "tokenIn", type: "address" },
      { indexed: false, name: "tokenOut", type: "address" },
      { indexed: false, name: "amountIn", type: "uint256" },
      { indexed: false, name: "amountOut", type: "uint256" },
      { indexed: false, name: "fee", type: "uint256" },
      { indexed: false, name: "hops", type: "uint256" },
    ],
    name: "MultiHopSwapExecuted",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: "dexId", type: "uint256" },
      { indexed: false, name: "name", type: "string" },
      { indexed: false, name: "router", type: "address" },
      { indexed: false, name: "dexType", type: "uint8" },
    ],
    name: "DEXRegistered",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: "dexId", type: "uint256" },
      { indexed: false, name: "active", type: "bool" },
    ],
    name: "DEXStatusChanged",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: false, name: "defaultFeeBps", type: "uint256" },
      { indexed: false, name: "discountFeeBps", type: "uint256" },
    ],
    name: "FeesUpdated",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: "token", type: "address" },
      { indexed: false, name: "amount", type: "uint256" },
      { indexed: true, name: "referrer", type: "address" },
      { indexed: false, name: "referralAmount", type: "uint256" },
    ],
    name: "FeeCollected",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: "router", type: "address" },
      { indexed: false, name: "approved", type: "bool" },
    ],
    name: "RouterApprovalChanged",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: "user", type: "address" },
      { indexed: true, name: "router", type: "address" },
      { indexed: false, name: "tokenIn", type: "address" },
      { indexed: false, name: "tokenOut", type: "address" },
      { indexed: false, name: "amountIn", type: "uint256" },
      { indexed: false, name: "amountOut", type: "uint256" },
      { indexed: false, name: "fee", type: "uint256" },
    ],
    name: "RouterSwapExecuted",
    type: "event",
  },
] as const;

// ── Helper ────────────────────────────────────────────────────────

/** Get the swap aggregator address for the current chain */
export function getSwapAggregatorAddress(chainId: number): `0x${string}` | null {
  return SWAP_AGGREGATOR_ADDRESSES[chainId] ?? null;
}

/** Check if swap aggregator is deployed on a chain */
export function isSwapAggregatorDeployed(chainId: number): boolean {
  return !!SWAP_AGGREGATOR_ADDRESSES[chainId];
}

/** Get available tokens for swap on a chain */
export function getSwapTokens(chainId: number): SwapToken[] {
  return SWAP_TOKENS[chainId] ?? [];
}

/** Get native token for a chain */
export function getNativeToken(chainId: number): SwapToken | undefined {
  return SWAP_TOKENS[chainId]?.find(t => t.isNative);
}
