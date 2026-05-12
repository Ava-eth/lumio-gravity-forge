/**
 * Token price tracker.
 *
 * Strategy:
 *   1. Try the Lumio price endpoint (lumio-nft-api worker, /v1/price).
 *   2. Fall back to LI.FI's `/token` price.
 *   3. Cache results in memory for 30s to avoid hammering APIs.
 */

import { getTokenPrice as lifiTokenPrice } from './bridgeApi';

const LUMIO_PRICE_BASE = 'https://lumio-nft-api.possibleorieke.workers.dev/v1/price';
const TTL = 30_000;

interface CacheEntry {
  priceUSD: number;
  fetchedAt: number;
}

const cache = new Map<string, CacheEntry>();

function key(chainId: number, address: string) {
  return `${chainId}:${address.toLowerCase()}`;
}

export async function getLumioTokenPrice(
  chainId: number,
  tokenAddress: string,
): Promise<{ priceUSD: number; source: 'lumio' | 'lifi' | 'cache' | 'none' }> {
  const k = key(chainId, tokenAddress);
  const cached = cache.get(k);
  if (cached && Date.now() - cached.fetchedAt < TTL) {
    return { priceUSD: cached.priceUSD, source: 'cache' };
  }

  // 1) Lumio
  try {
    const res = await fetch(`${LUMIO_PRICE_BASE}/${chainId}/${tokenAddress}`);
    if (res.ok) {
      const data = await res.json();
      const p = Number(data?.priceUSD ?? data?.price ?? 0);
      if (p > 0) {
        cache.set(k, { priceUSD: p, fetchedAt: Date.now() });
        return { priceUSD: p, source: 'lumio' };
      }
    }
  } catch {
    /* fall through */
  }

  // 2) LI.FI fallback
  try {
    const { priceUSD } = await lifiTokenPrice(chainId, tokenAddress);
    const p = Number(priceUSD || 0);
    if (p > 0) {
      cache.set(k, { priceUSD: p, fetchedAt: Date.now() });
      return { priceUSD: p, source: 'lifi' };
    }
  } catch {
    /* ignore */
  }

  return { priceUSD: 0, source: 'none' };
}

export async function getMultipleTokenPrices(
  chainId: number,
  addresses: string[],
): Promise<Record<string, number>> {
  const results = await Promise.all(addresses.map((a) => getLumioTokenPrice(chainId, a)));
  const out: Record<string, number> = {};
  addresses.forEach((a, i) => {
    out[a.toLowerCase()] = results[i].priceUSD;
  });
  return out;
}
