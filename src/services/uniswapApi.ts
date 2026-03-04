/**
 * Uniswap Trading API Service
 *
 * Uses the Uniswap Trading API for smart order routing across V2/V3/V4 pools
 * and UniswapX intent-based fills on Base chain.
 *
 * API Docs: https://docs.uniswap.org/api/trading-api
 * Endpoint: https://trade-api.gateway.uniswap.org/v1
 *
 * The API key is an integrator identifier (not secret) — safe for frontend use.
 */

const UNISWAP_API_BASE = 'https://trade-api.gateway.uniswap.org/v1';
const API_KEY = import.meta.env.VITE_UNISWAP_API_KEY || '';

// ── Types ─────────────────────────────────────────────────────────

export interface UniswapQuoteRequest {
  type: 'EXACT_INPUT' | 'EXACT_OUTPUT';
  amount: string;
  tokenInChainId: number;
  tokenOutChainId: number;
  tokenIn: string;
  tokenOut: string;
  swapper: string;
  /** Slippage tolerance in basis points (e.g., 100 = 1%) */
  slippageTolerance?: number;
  routingPreference?: 'BEST_PRICE' | 'BEST_PRICE_V2' | 'FASTEST';
  urgency?: 'normal' | 'fast' | 'urgent';
}

export interface UniswapQuoteResponse {
  routing: 'CLASSIC' | 'DUTCH_LIMIT' | 'DUTCH_V2' | 'BRIDGE';
  quote: {
    methodParameters?: {
      calldata: string;
      value: string;
      to: string;
    };
    input: {
      token: string;
      amount: string;
    };
    output: {
      token: string;
      amount: string;
    };
    swapper: string;
    chainId: number;
    /** Output amount as string */
    quote: string;
    quoteGasAdjusted: string;
    gasUseEstimate: string;
    gasUseEstimateUSD: string;
    gasPriceWei: string;
    route: UniswapRoute[][];
    routeString: string;
    quoteId: string;
    blockNumber: string;
  };
  permitData?: {
    domain: Record<string, unknown>;
    types: Record<string, unknown>;
    values: Record<string, unknown>;
  };
  requestId: string;
}

export interface UniswapRoute {
  type: 'v2-pool' | 'v3-pool' | 'v4-pool';
  address: string;
  tokenIn: { address: string; chainId: number; decimals: number; symbol?: string };
  tokenOut: { address: string; chainId: number; decimals: number; symbol?: string };
  fee?: string;
  amountIn?: string;
  amountOut?: string;
  liquidity?: string;
  sqrtRatioX96?: string;
  tickCurrent?: string;
}

export interface UniswapApprovalRequest {
  walletAddress: string;
  token: string;
  amount: string;
  chainId: number;
}

export interface UniswapApprovalResponse {
  approval: {
    to: string;
    value: string;
    data: string;
    chainId: number;
  } | null;
  permit?: {
    domain: Record<string, unknown>;
    types: Record<string, unknown>;
    values: Record<string, unknown>;
  };
  gasFee: string;
}

// ── Native address mapping ────────────────────────────────────────

/** Uniswap API uses 0x0...0 for native ETH */
const NATIVE_ADDRESS = '0x0000000000000000000000000000000000000000';

// ── Known Router Addresses (for reference) ────────────────────────

export const UNISWAP_ROUTERS = {
  /** Universal Router v2 on Base */
  BASE_UNIVERSAL_ROUTER: '0x6ff5693b99212da76AD316178A184AB56D299b43' as `0x${string}`,
  /** SwapRouter02 on Base */
  BASE_SWAP_ROUTER_02: '0x2626664c2603336E57B271c5C0b26F421741e481' as `0x${string}`,
} as const;

// ── Core API Functions ────────────────────────────────────────────

/**
 * Get a swap quote from the Uniswap Trading API.
 * Returns optimal routing across V2/V3/V4 + UniswapX.
 *
 * @param request Quote parameters
 * @returns Quote with route info, gas estimates, and execution calldata
 */
export async function getUniswapQuote(
  request: UniswapQuoteRequest
): Promise<UniswapQuoteResponse> {
  if (!API_KEY) {
    throw new Error('Uniswap API key not configured (VITE_UNISWAP_API_KEY)');
  }

  const body: Record<string, unknown> = {
    type: request.type,
    amount: request.amount,
    tokenInChainId: String(request.tokenInChainId),
    tokenOutChainId: String(request.tokenOutChainId),
    tokenIn: request.tokenIn || NATIVE_ADDRESS,
    tokenOut: request.tokenOut || NATIVE_ADDRESS,
    swapper: request.swapper,
    autoSlippage: 'DEFAULT',
    routingPreference: request.routingPreference || 'BEST_PRICE',
    spreadOptimization: 'EXECUTION',
    urgency: request.urgency || 'normal',
  };

  if (request.slippageTolerance) {
    body.slippageTolerance = request.slippageTolerance / 10000; // Convert bps to decimal
  }

  const response = await fetch(`${UNISWAP_API_BASE}/quote`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': API_KEY,
      'x-universal-router-version': '2.0',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => 'Unknown error');
    throw new Error(`Uniswap API error (${response.status}): ${errorText}`);
  }

  return response.json();
}

/**
 * Check if token approval is needed and get approval calldata.
 */
export async function checkUniswapApproval(
  request: UniswapApprovalRequest
): Promise<UniswapApprovalResponse> {
  if (!API_KEY) {
    throw new Error('Uniswap API key not configured');
  }

  const response = await fetch(`${UNISWAP_API_BASE}/check_approval`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': API_KEY,
    },
    body: JSON.stringify({
      walletAddress: request.walletAddress,
      token: request.token,
      amount: request.amount,
      chainId: request.chainId,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => 'Unknown error');
    throw new Error(`Uniswap Approval API error (${response.status}): ${errorText}`);
  }

  return response.json();
}

// ── Helper Functions ──────────────────────────────────────────────

/**
 * Get a quote formatted for our LumioSwapAggregator's swapViaRouter function.
 *
 * 1. Calculates the Lumio platform fee
 * 2. Requests a Uniswap quote for the post-fee amount
 * 3. Returns everything needed to call swapViaRouter()
 *
 * @param tokenIn       Token to sell (null/undefined = native ETH)
 * @param tokenOut      Token to buy (null/undefined = native ETH)
 * @param amountIn      Total input amount as bigint (before Lumio fee)
 * @param chainId       Chain ID (8453 for Base)
 * @param userFeeBps    User's fee tier (50 = 0.5%, 30 = 0.3%)
 * @param aggregatorAddress  Our contract address (to set as recipient)
 * @param slippageBps   Slippage tolerance in bps
 */
export async function getSwapQuoteForAggregator(params: {
  tokenIn: string | null;
  tokenOut: string | null;
  amountIn: bigint;
  chainId: number;
  userFeeBps: number;
  aggregatorAddress: string;
  slippageBps?: number;
}): Promise<{
  quote: UniswapQuoteResponse;
  feeAmount: bigint;
  swapAmount: bigint;
  expectedOutput: bigint;
  routerAddress: string;
  routerCalldata: string;
  routerValue: string;
  route: string;
} | null> {
  const {
    tokenIn,
    tokenOut,
    amountIn,
    chainId,
    userFeeBps,
    aggregatorAddress,
    slippageBps = 100,
  } = params;

  // Calculate fee
  const feeAmount = (amountIn * BigInt(userFeeBps)) / BigInt(10000);
  const swapAmount = amountIn - feeAmount;

  if (swapAmount <= BigInt(0)) return null;

  try {
    const quote = await getUniswapQuote({
      type: 'EXACT_INPUT',
      amount: swapAmount.toString(),
      tokenInChainId: chainId,
      tokenOutChainId: chainId,
      tokenIn: tokenIn || NATIVE_ADDRESS,
      tokenOut: tokenOut || NATIVE_ADDRESS,
      swapper: aggregatorAddress,
      slippageTolerance: slippageBps,
      routingPreference: 'BEST_PRICE',
      urgency: 'normal',
    });

    const methodParams = quote.quote.methodParameters;
    if (!methodParams) {
      console.warn('Uniswap quote returned no methodParameters (may need approval)');
      return null;
    }

    // Build route description
    const routeDesc = quote.quote.route?.flat().map((r) => {
      const poolType = r.type.replace('-pool', '').toUpperCase();
      const fee = r.fee ? ` (${Number(r.fee) / 10000}%)` : '';
      return `${r.tokenIn.symbol || '?'} → ${r.tokenOut.symbol || '?'} via ${poolType}${fee}`;
    }).join(' → ') || 'Direct';

    return {
      quote,
      feeAmount,
      swapAmount,
      expectedOutput: BigInt(quote.quote.quote),
      routerAddress: methodParams.to,
      routerCalldata: methodParams.calldata,
      routerValue: methodParams.value,
      route: routeDesc,
    };
  } catch (error) {
    console.error('Uniswap quote failed:', error);
    return null;
  }
}

/**
 * Check if the Uniswap API is configured and available.
 */
export function isUniswapApiAvailable(): boolean {
  return !!API_KEY;
}

/**
 * Get the API key status (for display in settings).
 */
export function getUniswapApiStatus(): { configured: boolean; keyPrefix: string } {
  return {
    configured: !!API_KEY,
    keyPrefix: API_KEY ? `${API_KEY.slice(0, 6)}...` : '',
  };
}
