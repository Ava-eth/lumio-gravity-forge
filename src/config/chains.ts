/**
 * Multi-chain configuration for the LUMIO ecosystem.
 * Centralizes chain definitions, token addresses, and RPC endpoints.
 */

import type { Chain } from 'viem';

// ============================================================
// CHAIN DEFINITIONS
// ============================================================

export const gravityChain = {
  id: 1625,
  name: 'Gravity Alpha Mainnet',
  nativeCurrency: {
    decimals: 18,
    name: 'Gravity',
    symbol: 'G.',
  },
  rpcUrls: {
    default: {
      http: ['https://rpc.gravity.xyz'],
    },
  },
  blockExplorers: {
    default: { name: 'Explorer', url: 'https://explorer.gravity.xyz/' },
  },
} as const satisfies Chain;

export const baseChain = {
  id: 8453,
  name: 'Base',
  nativeCurrency: {
    decimals: 18,
    name: 'Ether',
    symbol: 'ETH',
  },
  rpcUrls: {
    default: {
      http: ['https://mainnet.base.org'],
    },
    public: {
      http: [
        'https://mainnet.base.org',
        'https://base.blockpi.network/v1/rpc/public',
        'https://rpc.ankr.com/base',
      ],
    },
  },
  blockExplorers: {
    default: { name: 'BaseScan', url: 'https://basescan.org' },
  },
} as const satisfies Chain;

export const monadChain = {
  id: 143,
  name: 'Monad',
  nativeCurrency: {
    decimals: 18,
    name: 'Monad',
    symbol: 'MON',
  },
  rpcUrls: {
    default: {
      http: ['https://rpc.ankr.com/monad_mainnet/ab7f0177d213b9ffd6ef2613887d334bdd13c1fe64136feeac65857ae3a8cee9'],
    },
    public: {
      http: [
        'https://rpc.ankr.com/monad_mainnet/ab7f0177d213b9ffd6ef2613887d334bdd13c1fe64136feeac65857ae3a8cee9',
        'https://rpc.monad.xyz',
      ],
    },
  },
  blockExplorers: {
    default: { name: 'Monad Explorer', url: 'https://explorer.monad.xyz' },
  },
} as const satisfies Chain;

// All supported chains
export const SUPPORTED_CHAINS = [gravityChain, baseChain, monadChain] as const;
export type SupportedChainId = typeof gravityChain.id | typeof baseChain.id | typeof monadChain.id;

// ============================================================
// TOKEN ADDRESSES PER CHAIN
// ============================================================

export const TOKEN_ADDRESSES = {
  [gravityChain.id]: {
    /** Native G token (used as native currency on Gravity) */
    G_TOKEN: null as `0x${string}` | null, // Native currency, no contract
    USDC: null as `0x${string}` | null,    // Not yet deployed on Gravity
  },
  [baseChain.id]: {
    /** G token on Base (ERC-20) */
    G_TOKEN: '0x9C7BEBa8F6eF6643aBd725e45a4E8387eF260649' as `0x${string}`,
    /** USDC on Base */
    USDC: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913' as `0x${string}`,
  },
  [143]: { // monadChain.id
    /** MON token (native currency on Monad) */
    G_TOKEN: null as `0x${string}` | null,
    USDC: null as `0x${string}` | null,
  },
} as const;

// ============================================================
// HELPERS
// ============================================================

/** Check if a chain ID is supported */
export function isSupportedChain(chainId: number | undefined): chainId is SupportedChainId {
  return chainId === gravityChain.id || chainId === baseChain.id || chainId === monadChain.id;
}

/** Get chain config by ID */
export function getChainById(chainId: number) {
  return SUPPORTED_CHAINS.find((c) => c.id === chainId);
}

/** Get the block explorer URL for an address */
export function getExplorerUrl(chainId: number, addressOrTx: string, type: 'address' | 'tx' = 'address') {
  const chain = getChainById(chainId);
  if (!chain) return '';
  return `${chain.blockExplorers.default.url}/${type}/${addressOrTx}`;
}

/** Get token addresses for a chain */
export function getTokenAddresses(chainId: number) {
  if (chainId in TOKEN_ADDRESSES) {
    return TOKEN_ADDRESSES[chainId as SupportedChainId];
  }
  return null;
}
