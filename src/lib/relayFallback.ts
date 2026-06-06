/**
 * Relay (relay.link) fallback bridge helper.
 *
 * Used when LI.FI cannot route a given pair (e.g. Gravity↔Somnia, ZetaChain↔Somnia).
 * Relay supports a much wider set of chains including Somnia, ZetaChain, Berachain, etc.
 *
 * Deep-link format:  https://relay.link/bridge/{toSlug}?fromChainId={x}&toChainId={y}
 */

// Chain id → relay slug for known chains. If a chain isn't here we still link
// to the generic bridge UI with from/to chainId query params.
const RELAY_SLUGS: Record<number, string> = {
  1: 'ethereum',
  10: 'optimism',
  56: 'bsc',
  100: 'gnosis',
  130: 'unichain',
  137: 'polygon',
  143: 'monad',
  146: 'sonic',
  324: 'zksync',
  480: 'world-chain',
  1625: 'gravity',
  2741: 'abstract',
  5000: 'mantle',
  5031: 'somnia',
  7000: 'zetachain',
  8453: 'base',
  34443: 'mode',
  42161: 'arbitrum',
  43114: 'avalanche',
  59144: 'linea',
  60808: 'bob',
  80094: 'berachain',
  81457: 'blast',
  534352: 'scroll',
};

export function getRelayBridgeUrl(fromChainId: number, toChainId: number): string {
  const toSlug = RELAY_SLUGS[toChainId];
  const base = toSlug ? `https://relay.link/bridge/${toSlug}` : 'https://relay.link/bridge';
  const params = new URLSearchParams({
    fromChainId: String(fromChainId),
    toChainId: String(toChainId),
  });
  return `${base}?${params.toString()}`;
}

/**
 * Heuristic: detect a "no route" / unroutable error message from LI.FI.
 */
export function isNoRouteError(err?: string | null): boolean {
  if (!err) return false;
  const m = err.toLowerCase();
  return (
    m.includes('no available quotes') ||
    m.includes('no routes found') ||
    m.includes('no quote') ||
    m.includes('1002') ||
    m.includes('not supported') ||
    m.includes('no route')
  );
}
