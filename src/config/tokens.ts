/**
 * Ecosystem token registry for the LUMIO platform.
 * Centralizes token metadata, logos, and addresses across chains.
 */

import { gravityChain, baseChain, TOKEN_ADDRESSES, type SupportedChainId } from './chains';
import gTokenLogo from '@/assets/gravity-logo.png';
import baseLogo from '@/assets/base-logo.png';
import usdtLogo from '@/assets/usdt-logo.png';

// ============================================================
// TOKEN DEFINITIONS
// ============================================================

export interface EcosystemToken {
  symbol: string;
  name: string;
  decimals: number;
  logo: string;
  /** Per-chain address. null = native currency, undefined = not available on that chain */
  addresses: Partial<Record<SupportedChainId, `0x${string}` | null>>;
  isNative?: boolean;
  /** Whether this token can be used for launchpad contributions */
  launchpadEnabled?: boolean;
}

export const ECOSYSTEM_TOKENS: Record<string, EcosystemToken> = {
  G: {
    symbol: 'G',
    name: 'Gravity',
    decimals: 18,
    logo: gTokenLogo,
    addresses: {
      [gravityChain.id]: null, // Native on Gravity
      [baseChain.id]: TOKEN_ADDRESSES[baseChain.id].G_TOKEN,
    },
    isNative: true,
    launchpadEnabled: true,
  },
  USDT: {
    symbol: 'USDT',
    name: 'Tether USD',
    decimals: 6,
    logo: usdtLogo,
    addresses: {
      [gravityChain.id]: TOKEN_ADDRESSES[gravityChain.id].USDT,
    },
    launchpadEnabled: true,
  },
  USDC: {
    symbol: 'USDC',
    name: 'USD Coin',
    decimals: 6,
    logo: '', // Add logo when needed
    addresses: {
      [baseChain.id]: TOKEN_ADDRESSES[baseChain.id].USDC,
    },
    launchpadEnabled: false,
  },
} as const;

// ============================================================
// HELPERS
// ============================================================

/** Get all tokens available on a specific chain */
export function getTokensForChain(chainId: SupportedChainId): EcosystemToken[] {
  return Object.values(ECOSYSTEM_TOKENS).filter(
    (token) => token.addresses[chainId] !== undefined
  );
}

/** Get launchpad-enabled tokens for a chain */
export function getLaunchpadTokens(chainId: SupportedChainId): EcosystemToken[] {
  return getTokensForChain(chainId).filter((t) => t.launchpadEnabled);
}

/** Get token address on a specific chain */
export function getTokenAddress(
  symbol: string,
  chainId: SupportedChainId
): `0x${string}` | null | undefined {
  const token = ECOSYSTEM_TOKENS[symbol];
  if (!token) return undefined;
  return token.addresses[chainId];
}

/** Get token by symbol */
export function getToken(symbol: string): EcosystemToken | undefined {
  return ECOSYSTEM_TOKENS[symbol];
}

/** Format amount with token symbol */
export function formatTokenAmount(
  amount: number | string,
  symbol: string,
  maxDecimals = 4
): string {
  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (isNaN(num)) return `0 ${symbol}`;
  return `${num.toLocaleString(undefined, { maximumFractionDigits: maxDecimals })} ${symbol}`;
}
