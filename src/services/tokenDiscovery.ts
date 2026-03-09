/**
 * Token Discovery Service
 *
 * Automatically discovers tokens on supported chains (Base, Gravity)
 * with search, caching, and custom import capabilities.
 *
 * Sources:
 *   Base:    Uniswap default token list → filtered to chainId 8453
 *   Gravity: Gravity Explorer API (Blockscout v2)
 *   Both:    Manual address import via on-chain metadata lookup
 */

import { gravityChain, baseChain } from '@/config/chains';

// ── Types ─────────────────────────────────────────────────────────

export interface DiscoveredToken {
  address: string;        // Checksummed. "0x0000...0000" for native
  symbol: string;
  name: string;
  decimals: number;
  logoURI?: string;
  chainId: number;
  isNative?: boolean;
  /** Whether token is in curated/verified list */
  verified?: boolean;
  /** User-imported */
  imported?: boolean;
}

// ── Constants ─────────────────────────────────────────────────────

const NATIVE_ADDRESS = '0x0000000000000000000000000000000000000000';
const UNISWAP_TOKEN_LIST_URL = 'https://tokens.uniswap.org';
const GRAVITY_EXPLORER_API = 'https://explorer.gravity.xyz/api/v2';

/**
 * Build a Uniswap asset CDN URL for a token on a given chain.
 * Format: https://raw.githubusercontent.com/Uniswap/assets/master/blockchains/{chain}/assets/{address}/logo.png
 */
function uniswapLogoURI(chain: string, address: string): string {
  return `https://raw.githubusercontent.com/Uniswap/assets/master/blockchains/${chain}/assets/${address}/logo.png`;
}

/** Ethereum mainnet logo helper (many Base tokens share Ethereum addresses in Uniswap assets) */
const ethLogo = (addr: string) => uniswapLogoURI('ethereum', addr);
const baseLogo = (addr: string) => uniswapLogoURI('base', addr);

/** Cache TTL (5 minutes) */
const CACHE_TTL = 5 * 60 * 1000;

// ── In-Memory Cache ───────────────────────────────────────────────

interface TokenCache {
  tokens: DiscoveredToken[];
  fetchedAt: number;
}

const cache: Record<number, TokenCache> = {};

// ── Curated Default Tokens ────────────────────────────────────────

/** High-quality defaults that load instantly while API fetches in background */
const CURATED_TOKENS: Record<number, DiscoveredToken[]> = {
  [gravityChain.id]: [
    { address: NATIVE_ADDRESS, symbol: 'G', name: 'Gravity', decimals: 18, chainId: gravityChain.id, isNative: true, verified: true, logoURI: 'https://cdn.galxe.com/galaxy/avatar/5a15d7cc-3e35-41a4-9147-2ddc83c4818e.jpeg' },
    { address: '0xBB859E225ac8Fb6BE1C7e38D87b767e95Fef0EbD', symbol: 'WG', name: 'Wrapped G', decimals: 18, chainId: gravityChain.id, verified: true, logoURI: 'https://cdn.galxe.com/galaxy/avatar/5a15d7cc-3e35-41a4-9147-2ddc83c4818e.jpeg' },
    { address: '0xe2913E5d24E42303E74B2a5BF3f9D2Ccd399424', symbol: 'WETH', name: 'Wrapped Ether', decimals: 18, chainId: gravityChain.id, verified: true, logoURI: ethLogo('0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2') },
  ],
  [baseChain.id]: [
    { address: NATIVE_ADDRESS, symbol: 'ETH', name: 'Ether', decimals: 18, chainId: baseChain.id, isNative: true, verified: true, logoURI: ethLogo('0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2') },
    { address: '0x4200000000000000000000000000000000000006', symbol: 'WETH', name: 'Wrapped Ether', decimals: 18, chainId: baseChain.id, verified: true, logoURI: ethLogo('0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2') },
    { address: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', symbol: 'USDC', name: 'USD Coin', decimals: 6, chainId: baseChain.id, verified: true, logoURI: ethLogo('0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48') },
    { address: '0x50c5725949A6F0c72E6C4a641F24049A917DB0Cb', symbol: 'DAI', name: 'Dai Stablecoin', decimals: 18, chainId: baseChain.id, verified: true, logoURI: ethLogo('0x6B175474E89094C44Da98b954EedeAC495271d0F') },
    { address: '0xd9aAEc86B65D86f6A7B5B1b0c42FFA531710b6CA', symbol: 'USDbC', name: 'USD Base Coin', decimals: 6, chainId: baseChain.id, verified: true, logoURI: ethLogo('0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48') },
    { address: '0x532f27101965dd16442E59d40670FaF5eBB142E4', symbol: 'BRETT', name: 'Brett', decimals: 18, chainId: baseChain.id, verified: true, logoURI: baseLogo('0x532f27101965dd16442E59d40670FaF5eBB142E4') },
    { address: '0x0b3e328455c4059EEb9e3f84b5543F74E24e7E1b', symbol: 'cbBTC', name: 'Coinbase BTC', decimals: 8, chainId: baseChain.id, verified: true, logoURI: baseLogo('0x0b3e328455c4059EEb9e3f84b5543F74E24e7E1b') },
    { address: '0x9C7BEBa8F6eF6643aBd725e45a4E8387eF260649', symbol: 'G', name: 'Gravity Token', decimals: 18, chainId: baseChain.id, verified: true, logoURI: 'https://cdn.galxe.com/galaxy/avatar/5a15d7cc-3e35-41a4-9147-2ddc83c4818e.jpeg' },
    { address: '0x940181a94A35A4569E4529A3CDfB74e38FD98631', symbol: 'AERO', name: 'Aerodrome', decimals: 18, chainId: baseChain.id, verified: true, logoURI: baseLogo('0x940181a94A35A4569E4529A3CDfB74e38FD98631') },
    { address: '0x2Ae3F1Ec7F1F5012CFEab0185bfc7aa3cf0DEc22', symbol: 'cbETH', name: 'Coinbase Staked ETH', decimals: 18, chainId: baseChain.id, verified: true, logoURI: ethLogo('0xBe9895146f7AF43049ca1c1AE358B0541Ea49704') },
    { address: '0xc1CBa3fCea344f92D9239c08C0568f6F2F0ee452', symbol: 'wstETH', name: 'Wrapped stETH', decimals: 18, chainId: baseChain.id, verified: true, logoURI: ethLogo('0x7f39C581F595B53c5cb19bD0b3f8dA6c935E2Ca0') },
    { address: '0xB6fe221Fe9EeF5aBa221c348bA20A1Bf5e73624c', symbol: 'rETH', name: 'Rocket Pool ETH', decimals: 18, chainId: baseChain.id, verified: true, logoURI: ethLogo('0xae78736Cd615f374D3085123A210448E74Fc6393') },
    { address: '0x4ed4E862860beD51a9570b96d89aF5E1B0Efefed', symbol: 'DEGEN', name: 'Degen', decimals: 18, chainId: baseChain.id, verified: true, logoURI: baseLogo('0x4ed4E862860beD51a9570b96d89aF5E1B0Efefed') },
    { address: '0xfA980cEd6895AC314E7dE34Ef1bFAE90a5AdD21b', symbol: 'PRIME', name: 'Echelon Prime', decimals: 18, chainId: baseChain.id, verified: true, logoURI: ethLogo('0xb23d80f5FefcDDaa212212F028021B41DEd428CF') },
    { address: '0xAC1Bd2486aAf3B5C0fc3Fd868558b082a531B2B4', symbol: 'TOSHI', name: 'Toshi', decimals: 18, chainId: baseChain.id, verified: true, logoURI: baseLogo('0xAC1Bd2486aAf3B5C0fc3Fd868558b082a531B2B4') },
    { address: '0x60a3E35Cc302bFA44Cb288Bc5a4F316Fdb1adb42', symbol: 'EURC', name: 'Euro Coin', decimals: 6, chainId: baseChain.id, verified: true, logoURI: ethLogo('0x1aBaEA1f7C830bD89Acc67eC4af516284b1bC33c') },
  ],
};

/** Quick-access popular tokens (shown as chips in token selector) */
export const POPULAR_TOKENS: Record<number, string[]> = {
  [gravityChain.id]: ['G', 'WG', 'WETH'],
  [baseChain.id]: ['ETH', 'USDC', 'WETH', 'DAI', 'BRETT', 'DEGEN', 'AERO'],
};

// ── Token List Fetching ───────────────────────────────────────────

/**
 * Fetch the Uniswap default token list and filter to Base (8453).
 */
async function fetchUniswapTokenList(): Promise<DiscoveredToken[]> {
  try {
    const res = await fetch(UNISWAP_TOKEN_LIST_URL, {
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const data = await res.json();

    const baseTokens: DiscoveredToken[] = (data.tokens || [])
      .filter((t: any) => t.chainId === baseChain.id)
      .map((t: any) => ({
        address: t.address,
        symbol: t.symbol,
        name: t.name,
        decimals: t.decimals,
        logoURI: t.logoURI,
        chainId: baseChain.id,
        verified: true,
      }));

    return baseTokens;
  } catch (err) {
    console.warn('Failed to fetch Uniswap token list:', err);
    return [];
  }
}

/**
 * Fetch ERC-20 tokens from Gravity Explorer (Blockscout v2).
 */
async function fetchGravityTokens(): Promise<DiscoveredToken[]> {
  try {
    const res = await fetch(`${GRAVITY_EXPLORER_API}/tokens?type=ERC-20&limit=100`, {
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const data = await res.json();

    return (data.items || []).map((t: any) => ({
      address: t.address,
      symbol: t.symbol || 'UNKNOWN',
      name: t.name || 'Unknown Token',
      decimals: Number(t.decimals ?? 18),
      logoURI: t.icon_url || undefined,
      chainId: gravityChain.id,
      verified: t.is_verified_via_admin_panel || false,
    }));
  } catch (err) {
    console.warn('Failed to fetch Gravity tokens:', err);
    return [];
  }
}

/**
 * Look up a single token by address via Blockscout explorer API.
 */
async function fetchTokenByAddress(
  chainId: number,
  address: string
): Promise<DiscoveredToken | null> {
  const explorerBase = chainId === baseChain.id
    ? 'https://base.blockscout.com/api/v2'
    : GRAVITY_EXPLORER_API;

  try {
    const res = await fetch(`${explorerBase}/tokens/${address}`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const t = await res.json();

    return {
      address: t.address ?? address,
      symbol: t.symbol || 'UNKNOWN',
      name: t.name || 'Unknown Token',
      decimals: Number(t.decimals ?? 18),
      logoURI: t.icon_url || undefined,
      chainId,
      verified: false,
      imported: true,
    };
  } catch {
    return null;
  }
}

// ── Imported Tokens (localStorage) ────────────────────────────────

const IMPORT_KEY = 'lumio_imported_tokens';

function getImportedTokens(): DiscoveredToken[] {
  try {
    const raw = localStorage.getItem(IMPORT_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveImportedToken(token: DiscoveredToken) {
  const existing = getImportedTokens();
  const key = `${token.chainId}:${token.address.toLowerCase()}`;
  if (existing.some(t => `${t.chainId}:${t.address.toLowerCase()}` === key)) return;
  existing.push({ ...token, imported: true });
  localStorage.setItem(IMPORT_KEY, JSON.stringify(existing));
}

// ── Public API ────────────────────────────────────────────────────

/**
 * Get all known tokens for a chain.
 * Returns curated defaults immediately, then enriches from API if stale.
 */
export async function getTokensForChain(chainId: number): Promise<DiscoveredToken[]> {
  const curated = CURATED_TOKENS[chainId] ?? [];
  const imported = getImportedTokens().filter(t => t.chainId === chainId);

  // Check cache
  const cached = cache[chainId];
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL) {
    return deduplicateTokens([...curated, ...cached.tokens, ...imported]);
  }

  // Fetch from API
  let apiTokens: DiscoveredToken[] = [];

  if (chainId === baseChain.id) {
    apiTokens = await fetchUniswapTokenList();
  } else if (chainId === gravityChain.id) {
    apiTokens = await fetchGravityTokens();
  }

  // Update cache
  if (apiTokens.length > 0) {
    cache[chainId] = { tokens: apiTokens, fetchedAt: Date.now() };
  }

  return deduplicateTokens([...curated, ...apiTokens, ...imported]);
}

/**
 * Search tokens by name, symbol, or address.
 */
export function searchTokens(
  tokens: DiscoveredToken[],
  query: string
): DiscoveredToken[] {
  if (!query.trim()) return tokens;

  const q = query.toLowerCase().trim();
  const isAddress = q.startsWith('0x') && q.length >= 10;

  return tokens.filter((t) => {
    if (isAddress) {
      return t.address.toLowerCase().includes(q);
    }
    return (
      t.symbol.toLowerCase().includes(q) ||
      t.name.toLowerCase().includes(q)
    );
  });
}

/**
 * Import a custom token by address. Fetches metadata from explorer.
 */
export async function importTokenByAddress(
  chainId: number,
  address: string
): Promise<DiscoveredToken | null> {
  const token = await fetchTokenByAddress(chainId, address);
  if (token) {
    saveImportedToken(token);
  }
  return token;
}

/**
 * Get popular token symbols for quick-select chips.
 */
export function getPopularTokenSymbols(chainId: number): string[] {
  return POPULAR_TOKENS[chainId] ?? [];
}

// ── Helpers ───────────────────────────────────────────────────────

function deduplicateTokens(tokens: DiscoveredToken[]): DiscoveredToken[] {
  const seen = new Map<string, DiscoveredToken>();

  for (const token of tokens) {
    const key = `${token.chainId}:${token.address.toLowerCase()}`;
    const existing = seen.get(key);

    if (!existing) {
      seen.set(key, token);
    } else {
      // Merge: keep verified entry but fill in missing logoURI from API
      const merged = { ...existing };
      if (!merged.logoURI && token.logoURI) {
        merged.logoURI = token.logoURI;
      }
      if (token.verified && !existing.verified) {
        Object.assign(merged, token);
      }
      seen.set(key, merged);
    }
  }

  return Array.from(seen.values());
}
