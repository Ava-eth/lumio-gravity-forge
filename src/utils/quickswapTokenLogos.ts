/**
 * Token logo resolver for QuickSwap UI.
 * - USDT / USDC: hard-coded Uniswap GitHub mainnet asset.
 * - Anything else: Uniswap GitHub asset on the matching chain dir, with a
 *   wsrv.nl proxy wrapper so CORS-restricted images still render.
 */

const UNISWAP_BASE = 'https://raw.githubusercontent.com/Uniswap/assets/master/blockchains';

const ETH_USDT = '0xdAC17F958D2ee523a2206206994597C13D831ec7';
const ETH_USDC = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48';

const STABLE_LOGOS: Record<string, string> = {
  // canonical Ethereum mainnet logo references (work great for any chain)
  usdt: `${UNISWAP_BASE}/ethereum/assets/${ETH_USDT}/logo.png`,
  usdc: `${UNISWAP_BASE}/ethereum/assets/${ETH_USDC}/logo.png`,
};

function chainDir(chainId: number): string {
  switch (chainId) {
    case 1:
      return 'ethereum';
    case 8453:
      return 'base';
    case 1625:
      return 'gravity';
    case 143:
      return 'monad';
    default:
      return 'ethereum';
  }
}

export function getStableLogo(symbol?: string): string | undefined {
  if (!symbol) return undefined;
  const k = symbol.toLowerCase();
  return STABLE_LOGOS[k];
}

export function getQuickSwapTokenLogo(
  chainId: number,
  address: string,
  symbol?: string,
): string {
  const stable = getStableLogo(symbol);
  if (stable) return stable;
  const url = `${UNISWAP_BASE}/${chainDir(chainId)}/assets/${address}/logo.png`;
  // proxy via wsrv.nl for CORS / fallback
  return `https://wsrv.nl/?url=${encodeURIComponent(url)}&w=64&h=64&output=webp`;
}
