/**
 * Bridge API Service — LI.FI Cross-Chain Bridging
 *
 * Provides cross-chain swap/bridge functionality between:
 *   - Gravity (1625) ↔ Base (8453)
 *   - And any other LI.FI supported chain
 *
 * LI.FI API: https://li.quest/v1
 * No API key required for basic usage (rate-limited).
 */

const LIFI_BASE_URL = 'https://li.quest/v1';
const NATIVE_TOKEN = '0x0000000000000000000000000000000000000000';

// ── Types ─────────────────────────────────────────────────────────

export interface BridgeToken {
  address: string;
  symbol: string;
  name: string;
  decimals: number;
  chainId: number;
  logoURI?: string;
  priceUSD?: string;
}

export interface BridgeChain {
  key: string;
  name: string;
  id: number;
  coin: string;
  logoURI?: string;
  nativeToken: BridgeToken;
}

export interface BridgeRoute {
  id: string;
  fromChainId: number;
  fromToken: BridgeToken;
  fromAmount: string;
  fromAmountUSD?: string;
  toChainId: number;
  toToken: BridgeToken;
  toAmount: string;
  toAmountMin: string;
  toAmountUSD?: string;
  gasCostUSD?: string;
  steps: BridgeStep[];
  tags?: string[];
}

export interface BridgeStep {
  id: string;
  type: 'swap' | 'cross' | 'lifi';
  toolDetails: {
    key: string;
    name: string;
    logoURI?: string;
  };
  action: {
    fromChainId: number;
    toChainId: number;
    fromToken: BridgeToken;
    toToken: BridgeToken;
    fromAmount: string;
  };
  estimate: {
    fromAmount: string;
    toAmount: string;
    toAmountMin: string;
    approvalAddress?: string;
    executionDuration: number;
    gasCosts?: Array<{
      type: string;
      amount: string;
      amountUSD: string;
      token: BridgeToken;
    }>;
    feeCosts?: Array<{
      name: string;
      amount: string;
      amountUSD: string;
      token: BridgeToken;
    }>;
  };
  transactionRequest?: {
    to: string;
    from: string;
    data: string;
    value: string;
    gasLimit: string;
    chainId: number;
  };
}

export interface BridgeQuoteResponse {
  id: string;
  type: string;
  tool: string;
  toolDetails: {
    key: string;
    name: string;
    logoURI?: string;
  };
  action: {
    fromChainId: number;
    fromAmount: string;
    fromToken: BridgeToken;
    fromAddress?: string;
    toChainId: number;
    toToken: BridgeToken;
    toAddress?: string;
    slippage: number;
  };
  estimate: {
    fromAmount: string;
    fromAmountUSD?: string;
    toAmount: string;
    toAmountMin: string;
    toAmountUSD?: string;
    approvalAddress?: string;
    executionDuration: number;
    gasCosts?: Array<{
      type: string;
      amount: string;
      amountUSD: string;
      token: BridgeToken;
    }>;
    feeCosts?: Array<{
      name: string;
      amount: string;
      amountUSD: string;
      token: BridgeToken;
    }>;
  };
  includedSteps: BridgeStep[];
  transactionRequest?: {
    to: string;
    from: string;
    data: string;
    value: string;
    gasLimit: string;
    chainId: number;
  };
}

export interface BridgeRoutesRequest {
  fromChainId: number;
  fromTokenAddress: string;
  fromAmount: string;
  toChainId: number;
  toTokenAddress: string;
  fromAddress?: string;
  toAddress?: string;
  slippage?: number;
  order?: 'RECOMMENDED' | 'FASTEST' | 'CHEAPEST' | 'SAFEST';
}

export interface BridgeStatusResponse {
  transactionId: string;
  sending: {
    txHash: string;
    txLink: string;
    amount: string;
    token: BridgeToken;
    chainId: number;
    gasPrice?: string;
    gasUsed?: string;
    gasToken?: BridgeToken;
    gasAmount?: string;
    gasAmountUSD?: string;
    amountUSD?: string;
    value?: string;
    timestamp?: number;
  };
  receiving?: {
    txHash: string;
    txLink: string;
    amount: string;
    token: BridgeToken;
    chainId: number;
    gasPrice?: string;
    gasUsed?: string;
    gasToken?: BridgeToken;
    gasAmount?: string;
    gasAmountUSD?: string;
    amountUSD?: string;
    value?: string;
    timestamp?: number;
  };
  lifiExplorerLink?: string;
  fromAddress?: string;
  toAddress?: string;
  tool?: string;
  status: 'NOT_FOUND' | 'INVALID' | 'PENDING' | 'DONE' | 'FAILED';
  substatus?: string;
  substatusMessage?: string;
}

// ── Supported Bridge Chains ───────────────────────────────────────

/**
 * Static fallback chains — used while LI.FI /chains API is loading.
 * Gravity is pinned first so it always appears at the top.
 */
export const BRIDGE_CHAINS_FALLBACK: BridgeChainInfo[] = [
  { id: 1625, name: 'Gravity', coin: 'G', key: 'gra', logoURI: 'https://raw.githubusercontent.com/lifinance/types/main/src/assets/icons/chains/gravity.svg' },
  { id: 8453, name: 'Base', coin: 'ETH', key: 'bas', logoURI: 'https://raw.githubusercontent.com/lifinance/types/main/src/assets/icons/chains/base.svg' },
  { id: 1, name: 'Ethereum', coin: 'ETH', key: 'eth', logoURI: 'https://raw.githubusercontent.com/lifinance/types/main/src/assets/icons/chains/ethereum.svg' },
  { id: 42161, name: 'Arbitrum', coin: 'ETH', key: 'arb', logoURI: 'https://raw.githubusercontent.com/lifinance/types/main/src/assets/icons/chains/arbitrum.svg' },
  { id: 10, name: 'OP Mainnet', coin: 'ETH', key: 'opt', logoURI: 'https://raw.githubusercontent.com/lifinance/types/main/src/assets/icons/chains/optimism.svg' },
  { id: 56, name: 'BSC', coin: 'BNB', key: 'bsc', logoURI: 'https://raw.githubusercontent.com/lifinance/types/main/src/assets/icons/chains/bsc.svg' },
  { id: 137, name: 'Polygon', coin: 'POL', key: 'pol', logoURI: 'https://raw.githubusercontent.com/lifinance/types/main/src/assets/icons/chains/polygon.svg' },
  { id: 43114, name: 'Avalanche', coin: 'AVAX', key: 'ava', logoURI: 'https://raw.githubusercontent.com/lifinance/types/main/src/assets/icons/chains/avalanche.svg' },
];

/** @deprecated Use BRIDGE_CHAINS_FALLBACK or useBridgeChains() hook instead */
export const BRIDGE_CHAINS = BRIDGE_CHAINS_FALLBACK;

export interface BridgeChainInfo {
  id: number;
  name: string;
  coin: string;
  key: string;
  logoURI: string;
}

// ── Cache for dynamic chains ──────────────────────────────────────
let _cachedChains: BridgeChainInfo[] | null = null;
let _chainsFetchPromise: Promise<BridgeChainInfo[]> | null = null;

/**
 * Fetch all supported chains from LI.FI API.
 * Results are cached for the session lifetime.
 * Gravity is always pinned to the top of the list.
 */
export async function fetchBridgeChains(): Promise<BridgeChainInfo[]> {
  if (_cachedChains) return _cachedChains;
  if (_chainsFetchPromise) return _chainsFetchPromise;

  _chainsFetchPromise = (async () => {
    try {
      const data = await lifiGet<{ chains: Array<{
        id: number;
        name: string;
        key: string;
        coin: string;
        logoURI?: string;
        chainType?: string;
        nativeToken?: { symbol: string };
      }> }>('/chains', { chainTypes: 'EVM' });

      const chains: BridgeChainInfo[] = data.chains
        .filter((c) => c.chainType === 'EVM' || !c.chainType) // EVM only
        .map((c) => ({
          id: c.id,
          name: c.name,
          coin: c.nativeToken?.symbol || c.coin,
          key: c.key,
          logoURI: c.logoURI || '',
        }));

      // Pin Gravity to the top
      const gravityIdx = chains.findIndex((c) => c.id === 1625);
      if (gravityIdx > 0) {
        const [gravity] = chains.splice(gravityIdx, 1);
        chains.unshift(gravity);
      } else if (gravityIdx === -1) {
        // Gravity not in LI.FI response — add manually
        chains.unshift(BRIDGE_CHAINS_FALLBACK[0]);
      }

      // Pin Base second
      const baseIdx = chains.findIndex((c) => c.id === 8453);
      if (baseIdx > 1) {
        const [base] = chains.splice(baseIdx, 1);
        chains.splice(1, 0, base);
      }

      _cachedChains = chains;
      return chains;
    } catch (err) {
      console.warn('Failed to fetch LI.FI chains, using fallback:', err);
      _cachedChains = BRIDGE_CHAINS_FALLBACK;
      return BRIDGE_CHAINS_FALLBACK;
    } finally {
      _chainsFetchPromise = null;
    }
  })();

  return _chainsFetchPromise;
}

// ── API Helpers ───────────────────────────────────────────────────

async function lifiGet<T>(path: string, params?: Record<string, string>): Promise<T> {
  const url = new URL(`${LIFI_BASE_URL}${path}`);
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v) url.searchParams.set(k, v);
    });
  }

  const res = await fetch(url.toString(), {
    headers: { Accept: 'application/json' },
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`LI.FI API error ${res.status}: ${body}`);
  }

  return res.json();
}

// ── Public API ────────────────────────────────────────────────────

/**
 * Get a quote for a cross-chain bridge/swap.
 * This returns a ready-to-sign transaction in the response.
 */
export async function getBridgeQuote(params: {
  fromChainId: number;
  toChainId: number;
  fromToken: string;
  toToken: string;
  fromAmount: string;
  fromAddress: string;
  toAddress?: string;
  slippage?: number;
}): Promise<BridgeQuoteResponse> {
  return lifiGet<BridgeQuoteResponse>('/quote', {
    fromChain: params.fromChainId.toString(),
    toChain: params.toChainId.toString(),
    fromToken: params.fromToken || NATIVE_TOKEN,
    toToken: params.toToken || NATIVE_TOKEN,
    fromAmount: params.fromAmount,
    fromAddress: params.fromAddress,
    toAddress: params.toAddress || params.fromAddress,
    slippage: (params.slippage ?? 0.03).toString(),
    order: 'RECOMMENDED',
    allowExchanges: 'all',
    allowBridges: 'all',
    integrator: 'lumio',
  });
}

/**
 * Get available routes for a bridge/swap (multiple options).
 */
export async function getBridgeRoutes(params: BridgeRoutesRequest): Promise<{ routes: BridgeRoute[] }> {
  const body = {
    fromChainId: params.fromChainId,
    fromTokenAddress: params.fromTokenAddress || NATIVE_TOKEN,
    fromAmount: params.fromAmount,
    toChainId: params.toChainId,
    toTokenAddress: params.toTokenAddress || NATIVE_TOKEN,
    fromAddress: params.fromAddress,
    toAddress: params.toAddress || params.fromAddress,
    integrator: 'lumio',
    options: {
      slippage: params.slippage ?? 0.03,
      order: params.order ?? 'RECOMMENDED',
      allowExchanges: { allow: [] as string[] }, // all
      allowBridges: { allow: [] as string[] },  // all
    },
  };

  const res = await fetch(`${LIFI_BASE_URL}/advanced/routes`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(`LI.FI routes error ${res.status}: ${errBody}`);
  }

  return res.json();
}

/**
 * Get tokens available for bridging on a specific chain.
 */
export async function getBridgeTokens(chainId: number): Promise<{ tokens: Record<string, BridgeToken[]> }> {
  return lifiGet<{ tokens: Record<string, BridgeToken[]> }>('/tokens', {
    chains: chainId.toString(),
  });
}

/**
 * Get the status of a bridge transaction.
 */
export async function getBridgeStatus(params: {
  txHash: string;
  bridge?: string;
  fromChain: number;
  toChain: number;
}): Promise<BridgeStatusResponse> {
  return lifiGet<BridgeStatusResponse>('/status', {
    txHash: params.txHash,
    bridge: params.bridge || '',
    fromChain: params.fromChain.toString(),
    toChain: params.toChain.toString(),
  });
}

/**
 * Get token price from LI.FI.
 */
export async function getTokenPrice(chainId: number, tokenAddress: string): Promise<{ priceUSD: string }> {
  return lifiGet<{ priceUSD: string }>(`/token`, {
    chain: chainId.toString(),
    token: tokenAddress || NATIVE_TOKEN,
  });
}

/**
 * Check if a bridge is possible between two chains.
 * Uses cached chains if available, otherwise falls back to the static list.
 */
export function isBridgeSupported(fromChainId: number, toChainId: number): boolean {
  const chains = _cachedChains || BRIDGE_CHAINS_FALLBACK;
  const supportedIds = chains.map((c) => c.id);
  return supportedIds.includes(fromChainId) && supportedIds.includes(toChainId);
}

/**
 * Get the chain info from our supported list.
 */
export function getBridgeChain(chainId: number): BridgeChainInfo | undefined {
  const chains = _cachedChains || BRIDGE_CHAINS_FALLBACK;
  return chains.find((c) => c.id === chainId);
}

/**
 * Format bridge execution duration to human readable string.
 */
export function formatDuration(seconds: number): string {
  if (seconds < 60) return `~${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins < 60) return secs > 0 ? `~${mins}m ${secs}s` : `~${mins}m`;
  const hours = Math.floor(mins / 60);
  const remainMins = mins % 60;
  return remainMins > 0 ? `~${hours}h ${remainMins}m` : `~${hours}h`;
}
