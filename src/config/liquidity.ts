/**
 * Liquidity Config — ABIs and addresses for adding/removing liquidity
 *
 * Supports:
 *   Base:    Uniswap V3 (full-range positions) + Aerodrome V2
 *   Gravity: DegenSwap V2
 *
 * Uses minimal ABIs — only the functions our UI needs.
 */

import { gravityChain, baseChain } from '@/config/chains';

// ── V3 Addresses (Base) ──────────────────────────────────────────

export const UNISWAP_V3_ADDRESSES = {
  factory: '0x33128a8fC17869897dcE68Ed026d694621f6FDfD' as `0x${string}`,
  positionManager: '0x03a520b32C04BF3bEEf7BEb72E919cf822Ed34f1' as `0x${string}`,
  swapRouter: '0x2626664c2603336E57B271c5C0b26F421741e481' as `0x${string}`,
  quoterV2: '0x3d4e44Eb1374240CE5F1B871ab261CD16335B76a' as `0x${string}`,
} as const;

// ── V2 Addresses ─────────────────────────────────────────────────

export const V2_ROUTER_ADDRESSES: Record<number, { name: string; router: `0x${string}`; factory: `0x${string}` }[]> = {
  [baseChain.id]: [
    {
      name: 'Aerodrome',
      router: '0xcF77a3Ba9A5CA399B7c97c74d54e5b1Beb874E43' as `0x${string}`,
      factory: '0x420DD381b31aEf6683db6B902084cB0FFECe40Da' as `0x${string}`,
    },
  ],
  // Gravity: DegenSwap is a bonding-curve AMM — it does NOT support standard addLiquidity.
  // Liquidity is managed internally by the bonding curve. V2-style LP provisioning coming soon.
  [gravityChain.id]: [],
};

// ── Liquidity Router Options ─────────────────────────────────────

export interface LiquidityRouter {
  id: string;
  name: string;
  type: 'v2' | 'v3';
  chainId: number;
  router: `0x${string}`;
  factory: `0x${string}`;
  icon?: string;
}

export function getLiquidityRouters(chainId: number): LiquidityRouter[] {
  const routers: LiquidityRouter[] = [];

  if (chainId === baseChain.id) {
    routers.push({
      id: 'uniswap-v3',
      name: 'Uniswap V3',
      type: 'v3',
      chainId,
      router: UNISWAP_V3_ADDRESSES.positionManager,
      factory: UNISWAP_V3_ADDRESSES.factory,
    });
  }

  const v2Routers = V2_ROUTER_ADDRESSES[chainId] ?? [];
  for (const r of v2Routers) {
    routers.push({
      id: r.name.toLowerCase().replace(/\s+/g, '-'),
      name: r.name,
      type: 'v2',
      chainId,
      router: r.router,
      factory: r.factory,
    });
  }

  return routers;
}

// ── Fee Tiers (V3) ───────────────────────────────────────────────

export const V3_FEE_TIERS = [
  { fee: 100, label: '0.01%', description: 'Best for very stable pairs' },
  { fee: 500, label: '0.05%', description: 'Best for stable pairs' },
  { fee: 3000, label: '0.3%', description: 'Best for most pairs' },
  { fee: 10000, label: '1%', description: 'Best for exotic pairs' },
] as const;

// ── Tick Math Constants ──────────────────────────────────────────

export const MIN_TICK = -887272;
export const MAX_TICK = 887272;

// Full-range ticks per fee tier
export function getFullRangeTicks(feeTier: number) {
  const tickSpacing = feeTier === 100 ? 1 : feeTier === 500 ? 10 : feeTier === 3000 ? 60 : 200;
  const minTick = Math.ceil(MIN_TICK / tickSpacing) * tickSpacing;
  const maxTick = Math.floor(MAX_TICK / tickSpacing) * tickSpacing;
  return { minTick, maxTick, tickSpacing };
}

// ── NonfungiblePositionManager ABI (minimal) ─────────────────────

export const POSITION_MANAGER_ABI = [
  // balanceOf
  {
    inputs: [{ name: 'owner', type: 'address' }],
    name: 'balanceOf',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  // tokenOfOwnerByIndex
  {
    inputs: [
      { name: 'owner', type: 'address' },
      { name: 'index', type: 'uint256' },
    ],
    name: 'tokenOfOwnerByIndex',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  // positions
  {
    inputs: [{ name: 'tokenId', type: 'uint256' }],
    name: 'positions',
    outputs: [
      { name: 'nonce', type: 'uint96' },
      { name: 'operator', type: 'address' },
      { name: 'token0', type: 'address' },
      { name: 'token1', type: 'address' },
      { name: 'fee', type: 'uint24' },
      { name: 'tickLower', type: 'int24' },
      { name: 'tickUpper', type: 'int24' },
      { name: 'liquidity', type: 'uint128' },
      { name: 'feeGrowthInside0LastX128', type: 'uint256' },
      { name: 'feeGrowthInside1LastX128', type: 'uint256' },
      { name: 'tokensOwed0', type: 'uint128' },
      { name: 'tokensOwed1', type: 'uint128' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  // mint
  {
    inputs: [
      {
        components: [
          { name: 'token0', type: 'address' },
          { name: 'token1', type: 'address' },
          { name: 'fee', type: 'uint24' },
          { name: 'tickLower', type: 'int24' },
          { name: 'tickUpper', type: 'int24' },
          { name: 'amount0Desired', type: 'uint256' },
          { name: 'amount1Desired', type: 'uint256' },
          { name: 'amount0Min', type: 'uint256' },
          { name: 'amount1Min', type: 'uint256' },
          { name: 'recipient', type: 'address' },
          { name: 'deadline', type: 'uint256' },
        ],
        name: 'params',
        type: 'tuple',
      },
    ],
    name: 'mint',
    outputs: [
      { name: 'tokenId', type: 'uint256' },
      { name: 'liquidity', type: 'uint128' },
      { name: 'amount0', type: 'uint256' },
      { name: 'amount1', type: 'uint256' },
    ],
    stateMutability: 'payable',
    type: 'function',
  },
  // increaseLiquidity
  {
    inputs: [
      {
        components: [
          { name: 'tokenId', type: 'uint256' },
          { name: 'amount0Desired', type: 'uint256' },
          { name: 'amount1Desired', type: 'uint256' },
          { name: 'amount0Min', type: 'uint256' },
          { name: 'amount1Min', type: 'uint256' },
          { name: 'deadline', type: 'uint256' },
        ],
        name: 'params',
        type: 'tuple',
      },
    ],
    name: 'increaseLiquidity',
    outputs: [
      { name: 'liquidity', type: 'uint128' },
      { name: 'amount0', type: 'uint256' },
      { name: 'amount1', type: 'uint256' },
    ],
    stateMutability: 'payable',
    type: 'function',
  },
  // decreaseLiquidity
  {
    inputs: [
      {
        components: [
          { name: 'tokenId', type: 'uint256' },
          { name: 'liquidity', type: 'uint128' },
          { name: 'amount0Min', type: 'uint256' },
          { name: 'amount1Min', type: 'uint256' },
          { name: 'deadline', type: 'uint256' },
        ],
        name: 'params',
        type: 'tuple',
      },
    ],
    name: 'decreaseLiquidity',
    outputs: [
      { name: 'amount0', type: 'uint256' },
      { name: 'amount1', type: 'uint256' },
    ],
    stateMutability: 'payable',
    type: 'function',
  },
  // collect
  {
    inputs: [
      {
        components: [
          { name: 'tokenId', type: 'uint256' },
          { name: 'recipient', type: 'address' },
          { name: 'amount0Max', type: 'uint128' },
          { name: 'amount1Max', type: 'uint128' },
        ],
        name: 'params',
        type: 'tuple',
      },
    ],
    name: 'collect',
    outputs: [
      { name: 'amount0', type: 'uint256' },
      { name: 'amount1', type: 'uint256' },
    ],
    stateMutability: 'payable',
    type: 'function',
  },
] as const;

// ── V2 Router ABI (minimal — Uniswap V2 / Aerodrome / DegenSwap) ─

export const V2_ROUTER_ABI = [
  // addLiquidity
  {
    inputs: [
      { name: 'tokenA', type: 'address' },
      { name: 'tokenB', type: 'address' },
      { name: 'amountADesired', type: 'uint256' },
      { name: 'amountBDesired', type: 'uint256' },
      { name: 'amountAMin', type: 'uint256' },
      { name: 'amountBMin', type: 'uint256' },
      { name: 'to', type: 'address' },
      { name: 'deadline', type: 'uint256' },
    ],
    name: 'addLiquidity',
    outputs: [
      { name: 'amountA', type: 'uint256' },
      { name: 'amountB', type: 'uint256' },
      { name: 'liquidity', type: 'uint256' },
    ],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  // addLiquidityETH
  {
    inputs: [
      { name: 'token', type: 'address' },
      { name: 'amountTokenDesired', type: 'uint256' },
      { name: 'amountTokenMin', type: 'uint256' },
      { name: 'amountETHMin', type: 'uint256' },
      { name: 'to', type: 'address' },
      { name: 'deadline', type: 'uint256' },
    ],
    name: 'addLiquidityETH',
    outputs: [
      { name: 'amountToken', type: 'uint256' },
      { name: 'amountETH', type: 'uint256' },
      { name: 'liquidity', type: 'uint256' },
    ],
    stateMutability: 'payable',
    type: 'function',
  },
  // removeLiquidity
  {
    inputs: [
      { name: 'tokenA', type: 'address' },
      { name: 'tokenB', type: 'address' },
      { name: 'liquidity', type: 'uint256' },
      { name: 'amountAMin', type: 'uint256' },
      { name: 'amountBMin', type: 'uint256' },
      { name: 'to', type: 'address' },
      { name: 'deadline', type: 'uint256' },
    ],
    name: 'removeLiquidity',
    outputs: [
      { name: 'amountA', type: 'uint256' },
      { name: 'amountB', type: 'uint256' },
    ],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  // removeLiquidityETH
  {
    inputs: [
      { name: 'token', type: 'address' },
      { name: 'liquidity', type: 'uint256' },
      { name: 'amountTokenMin', type: 'uint256' },
      { name: 'amountETHMin', type: 'uint256' },
      { name: 'to', type: 'address' },
      { name: 'deadline', type: 'uint256' },
    ],
    name: 'removeLiquidityETH',
    outputs: [
      { name: 'amountToken', type: 'uint256' },
      { name: 'amountETH', type: 'uint256' },
    ],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  // getAmountsOut (for quotes)
  {
    inputs: [
      { name: 'amountIn', type: 'uint256' },
      { name: 'path', type: 'address[]' },
    ],
    name: 'getAmountsOut',
    outputs: [{ name: 'amounts', type: 'uint256[]' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const;

// ── V2 Factory ABI (minimal) ─────────────────────────────────────

export const V2_FACTORY_ABI = [
  {
    inputs: [
      { name: 'tokenA', type: 'address' },
      { name: 'tokenB', type: 'address' },
    ],
    name: 'getPair',
    outputs: [{ name: 'pair', type: 'address' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const;

// ── V3 Factory ABI (minimal) ─────────────────────────────────────

export const V3_FACTORY_ABI = [
  {
    inputs: [
      { name: 'tokenA', type: 'address' },
      { name: 'tokenB', type: 'address' },
      { name: 'fee', type: 'uint24' },
    ],
    name: 'getPool',
    outputs: [{ name: 'pool', type: 'address' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const;

// ── ERC20 ABI (for approvals) ────────────────────────────────────

export const ERC20_ABI = [
  {
    inputs: [
      { name: 'spender', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    name: 'approve',
    outputs: [{ name: '', type: 'bool' }],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [
      { name: 'owner', type: 'address' },
      { name: 'spender', type: 'address' },
    ],
    name: 'allowance',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const;
