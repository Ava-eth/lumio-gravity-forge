/**
 * Lumio DEX Public API — Token prices, charts, and trade data.
 *
 * Third-party apps can use this as a single source of truth for all tokens
 * traded on the Lumio DegenSwap AMM (Gravity Chain).
 *
 * Endpoints (via ?action= query param):
 *
 *   GET  ?action=tokens                        → All active pools with prices + stats
 *   GET  ?action=token&address=0x...           → Single token details
 *   GET  ?action=chart&address=0x...&interval=1h&limit=100  → Price chart data
 *   GET  ?action=trades&address=0x...&limit=50 → Recent trades for a token
 *   GET  ?action=trades&limit=50               → Recent trades across all tokens
 *   GET  ?action=stats                         → Global DEX statistics
 *   GET  ?action=gainers&limit=10              → Top gainers (24h)
 *   GET  ?action=losers&limit=10               → Top losers (24h)
 *   GET  ?action=hot&limit=10                  → Hot tokens (by 24h volume)
 *   GET  ?action=new&limit=10                  → Newest pools
 *   GET  ?action=search&q=PEPE                 → Search tokens by name/symbol
 *   GET  ?action=price&symbol=G                → G token USD price (via CoinGecko)
 *   GET  ?action=price&symbol=USDT             → USDT price (pegged, but verifiable)
 *
 * All endpoints are public (no auth required).
 * Response format: { success: bool, data: ..., timestamp: string }
 *
 * Rate limit: 60 req/min per IP (enforced at Supabase edge level)
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Content-Type': 'application/json',
};

const supabase = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
);

const COINGECKO_API = 'https://api.coingecko.com/api/v3';
const G_TOKEN_COINGECKO_ID = 'g-token';
const USDT_ADDRESS = '0x816E810f9F787d669FB71932DeabF6c83781Cd48';

// ── Helpers ──────────────────────────────────────────────────────

function ok(data: unknown) {
  return new Response(
    JSON.stringify({ success: true, data, timestamp: new Date().toISOString() }),
    { headers: corsHeaders }
  );
}

function err(message: string, status = 400) {
  return new Response(
    JSON.stringify({ success: false, error: message, timestamp: new Date().toISOString() }),
    { headers: corsHeaders, status }
  );
}

async function getGPrice(): Promise<number> {
  // Try cache first
  const { data } = await supabase
    .from('app_settings')
    .select('value')
    .eq('key', 'g_token_price')
    .single();

  if (data?.value) {
    try {
      const parsed = JSON.parse(data.value);
      const age = Date.now() - new Date(parsed.updated_at).getTime();
      if (age < 5 * 60 * 1000 && parsed.usd_price > 0) {
        return parsed.usd_price;
      }
    } catch { /* fall through */ }
  }

  // Fetch fresh from CoinGecko
  try {
    const res = await fetch(
      `${COINGECKO_API}/simple/price?ids=${G_TOKEN_COINGECKO_ID}&vs_currencies=usd&include_24hr_change=true`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (res.ok) {
      const json = await res.json();
      const price = json[G_TOKEN_COINGECKO_ID]?.usd ?? 0;
      const change = json[G_TOKEN_COINGECKO_ID]?.usd_24h_change ?? null;
      // Cache it
      await supabase.from('app_settings').upsert({
        key: 'g_token_price',
        value: JSON.stringify({
          usd_price: price,
          change_24h: change,
          updated_at: new Date().toISOString(),
        }),
        updated_at: new Date().toISOString(),
      }, { onConflict: 'key' });
      return price;
    }
  } catch { /* fall through */ }

  return 0;
}

async function getUsdtPrice(): Promise<number> {
  // USDT is pegged to $1, but verify via CoinGecko for accuracy
  try {
    const res = await fetch(
      `${COINGECKO_API}/simple/price?ids=tether&vs_currencies=usd`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (res.ok) {
      const json = await res.json();
      return json.tether?.usd ?? 1.0;
    }
  } catch { /* fall through */ }
  return 1.0; // Default peg
}

// ── Handlers ─────────────────────────────────────────────────────

async function handleTokens(limit: number) {
  const { data, error } = await supabase
    .from('degen_pools')
    .select('*')
    .eq('is_active', true)
    .order('volume_24h_g', { ascending: false })
    .limit(limit);

  if (error) return err(error.message, 500);

  const gPrice = await getGPrice();

  const tokens = (data || []).map((p: Record<string, unknown>) => ({
    address: p.token_address,
    name: p.token_name,
    symbol: p.token_symbol,
    logo: p.token_logo_url,
    creator: p.creator_address,
    price: {
      g: Number(p.price_g),
      usd: Number(p.price_g) * gPrice,
      usdt: Number(p.price_g) * gPrice, // equivalent
    },
    change: {
      '1h': Number(p.price_change_1h),
      '24h': Number(p.price_change_24h),
    },
    volume: {
      '24h_g': Number(p.volume_24h_g),
      '24h_usd': Number(p.volume_24h_g) * gPrice,
      total_g: Number(p.total_volume_g),
      total_usd: Number(p.total_volume_g) * gPrice,
    },
    liquidity: {
      token: Number(p.reserve_token),
      g: Number(p.reserve_g),
      usd: Number(p.reserve_g) * 2 * gPrice,
    },
    trades: {
      total: p.trade_count,
      '24h': p.trade_count_24h,
    },
    marketCap: {
      usd: Number(p.market_cap_usd) || (Number(p.total_supply) * Number(p.price_g) * gPrice),
    },
    createdAt: p.created_at,
  }));

  return ok({ tokens, gPrice, usdtAddress: USDT_ADDRESS, count: tokens.length });
}

async function handleToken(address: string) {
  const { data, error } = await supabase
    .from('degen_pools')
    .select('*')
    .eq('token_address', address.toLowerCase())
    .single();

  if (error || !data) return err('Token not found', 404);

  const gPrice = await getGPrice();

  // Recent trades
  const { data: trades } = await supabase
    .from('degen_trades')
    .select('*')
    .eq('token_address', address.toLowerCase())
    .order('created_at', { ascending: false })
    .limit(20);

  const pool = data as Record<string, unknown>;
  return ok({
    address: pool.token_address,
    name: pool.token_name,
    symbol: pool.token_symbol,
    logo: pool.token_logo_url,
    creator: pool.creator_address,
    price: {
      g: Number(pool.price_g),
      usd: Number(pool.price_g) * gPrice,
    },
    change: {
      '1h': Number(pool.price_change_1h),
      '24h': Number(pool.price_change_24h),
    },
    reserves: {
      token: Number(pool.reserve_token),
      g: Number(pool.reserve_g),
    },
    volume: {
      '24h_g': Number(pool.volume_24h_g),
      '24h_usd': Number(pool.volume_24h_g) * gPrice,
      total_g: Number(pool.total_volume_g),
    },
    liquidity: {
      usd: Number(pool.reserve_g) * 2 * gPrice,
    },
    trades: {
      total: pool.trade_count,
      '24h': pool.trade_count_24h,
    },
    totalSupply: Number(pool.total_supply),
    marketCap: Number(pool.total_supply) * Number(pool.price_g) * gPrice,
    recentTrades: (trades || []).map((t: Record<string, unknown>) => ({
      type: t.trade_type,
      trader: t.trader_address,
      amountIn: Number(t.amount_in),
      amountOut: Number(t.amount_out),
      priceG: Number(t.price_g),
      priceUsd: Number(t.price_g) * gPrice,
      volumeG: Number(t.volume_g),
      txHash: t.tx_hash,
      timestamp: t.created_at,
    })),
    gPrice,
    createdAt: pool.created_at,
  });
}

async function handleChart(address: string, interval: string, limit: number) {
  const validIntervals = ['1m', '5m', '15m', '1h', '4h', '1d'];
  if (!validIntervals.includes(interval)) {
    return err(`Invalid interval. Use: ${validIntervals.join(', ')}`);
  }

  const { data, error } = await supabase
    .from('degen_price_snapshots')
    .select('*')
    .eq('token_address', address.toLowerCase())
    .eq('interval_type', interval)
    .order('bucket_time', { ascending: true })
    .limit(limit);

  if (error) return err(error.message, 500);

  const gPrice = await getGPrice();

  const candles = (data || []).map((s: Record<string, unknown>) => ({
    time: s.bucket_time,
    priceG: Number(s.price_g),
    priceUsd: Number(s.price_g) * gPrice,
    volumeG: Number(s.volume_g),
    reserveToken: Number(s.reserve_token),
    reserveG: Number(s.reserve_g),
  }));

  return ok({ address, interval, candles, gPrice, count: candles.length });
}

async function handleTrades(address: string | null, limit: number) {
  let query = supabase
    .from('degen_trades')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (address) {
    query = query.eq('token_address', address.toLowerCase());
  }

  const { data, error } = await query;
  if (error) return err(error.message, 500);

  const gPrice = await getGPrice();

  const trades = (data || []).map((t: Record<string, unknown>) => ({
    token: t.token_address,
    type: t.trade_type,
    trader: t.trader_address,
    amountIn: Number(t.amount_in),
    amountOut: Number(t.amount_out),
    priceG: Number(t.price_g),
    priceUsd: Number(t.price_g) * gPrice,
    volumeG: Number(t.volume_g),
    volumeUsd: Number(t.volume_g) * gPrice,
    txHash: t.tx_hash,
    block: t.block_number,
    timestamp: t.created_at,
  }));

  return ok({ trades, gPrice, count: trades.length });
}

async function handleStats() {
  const gPrice = await getGPrice();
  const usdtPrice = await getUsdtPrice();

  // Aggregate stats
  const { data: pools } = await supabase
    .from('degen_pools')
    .select('reserve_g, total_volume_g, volume_24h_g, trade_count, trade_count_24h')
    .eq('is_active', true);

  const { count: poolCount } = await supabase
    .from('degen_pools')
    .select('*', { count: 'exact', head: true })
    .eq('is_active', true);

  const { count: traderCount } = await supabase
    .from('degen_trades')
    .select('trader_address', { count: 'exact', head: true });

  const totals = (pools || []).reduce(
    (acc: { tvl: number; vol24h: number; volTotal: number; trades24h: number; tradesTotal: number }, p: Record<string, unknown>) => ({
      tvl: acc.tvl + Number(p.reserve_g) * 2,
      vol24h: acc.vol24h + Number(p.volume_24h_g),
      volTotal: acc.volTotal + Number(p.total_volume_g),
      trades24h: acc.trades24h + (Number(p.trade_count_24h) || 0),
      tradesTotal: acc.tradesTotal + (Number(p.trade_count) || 0),
    }),
    { tvl: 0, vol24h: 0, volTotal: 0, trades24h: 0, tradesTotal: 0 }
  );

  return ok({
    pools: poolCount || 0,
    uniqueTraders: traderCount || 0,
    tvl: { g: totals.tvl, usd: totals.tvl * gPrice },
    volume: {
      '24h_g': totals.vol24h,
      '24h_usd': totals.vol24h * gPrice,
      total_g: totals.volTotal,
      total_usd: totals.volTotal * gPrice,
    },
    trades: { '24h': totals.trades24h, total: totals.tradesTotal },
    prices: {
      g: { usd: gPrice, source: 'coingecko' },
      usdt: { usd: usdtPrice, address: USDT_ADDRESS, chain: 'gravity' },
    },
    chain: { id: 1625, name: 'Gravity', rpc: 'https://rpc.gravity.xyz' },
    timestamp: new Date().toISOString(),
  });
}

async function handleRanked(sortBy: string, sortDir: 'asc' | 'desc', limit: number) {
  const { data, error } = await supabase
    .from('degen_pools')
    .select('*')
    .eq('is_active', true)
    .order(sortBy, { ascending: sortDir === 'asc' })
    .limit(limit);

  if (error) return err(error.message, 500);

  const gPrice = await getGPrice();

  const tokens = (data || []).map((p: Record<string, unknown>) => ({
    address: p.token_address,
    name: p.token_name,
    symbol: p.token_symbol,
    logo: p.token_logo_url,
    priceG: Number(p.price_g),
    priceUsd: Number(p.price_g) * gPrice,
    change1h: Number(p.price_change_1h),
    change24h: Number(p.price_change_24h),
    volume24hG: Number(p.volume_24h_g),
    volume24hUsd: Number(p.volume_24h_g) * gPrice,
    liquidityUsd: Number(p.reserve_g) * 2 * gPrice,
    trades24h: p.trade_count_24h,
    createdAt: p.created_at,
  }));

  return ok({ tokens, gPrice, count: tokens.length });
}

async function handleSearch(query: string) {
  const q = `%${query}%`;
  const { data, error } = await supabase
    .from('degen_pools')
    .select('*')
    .eq('is_active', true)
    .or(`token_name.ilike.${q},token_symbol.ilike.${q},token_address.ilike.${q}`)
    .limit(20);

  if (error) return err(error.message, 500);

  const gPrice = await getGPrice();

  const results = (data || []).map((p: Record<string, unknown>) => ({
    address: p.token_address,
    name: p.token_name,
    symbol: p.token_symbol,
    logo: p.token_logo_url,
    priceG: Number(p.price_g),
    priceUsd: Number(p.price_g) * gPrice,
    change24h: Number(p.price_change_24h),
    volume24hUsd: Number(p.volume_24h_g) * gPrice,
  }));

  return ok({ results, query, count: results.length });
}

async function handlePrice(symbol: string) {
  if (symbol.toUpperCase() === 'G') {
    const price = await getGPrice();
    return ok({ symbol: 'G', usd: price, source: 'coingecko', chain: 'gravity' });
  }
  if (symbol.toUpperCase() === 'USDT') {
    const price = await getUsdtPrice();
    return ok({
      symbol: 'USDT',
      usd: price,
      address: USDT_ADDRESS,
      source: 'coingecko',
      chain: 'gravity',
    });
  }
  return err(`Unknown base symbol: ${symbol}. Use G or USDT.`);
}

// ── Record trade (internal — called by indexer) ──────────────────

async function handleRecordTrade(req: Request) {
  // Validate service key
  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.replace('Bearer ', '');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  
  if (token !== serviceKey) {
    return err('Unauthorized', 401);
  }

  const body = await req.json();
  const { token_address, trader_address, trade_type, amount_in, amount_out, price_g, volume_g, tx_hash, block_number } = body;

  if (!token_address || !trader_address || !trade_type) {
    return err('Missing required fields: token_address, trader_address, trade_type');
  }

  const gPrice = await getGPrice();

  // Insert trade
  const { error: tradeError } = await supabase.from('degen_trades').insert({
    token_address: token_address.toLowerCase(),
    trader_address: trader_address.toLowerCase(),
    trade_type,
    amount_in,
    amount_out,
    price_g,
    price_usd: Number(price_g) * gPrice,
    volume_g,
    volume_usd: Number(volume_g) * gPrice,
    tx_hash,
    block_number,
  });

  if (tradeError) return err(tradeError.message, 500);

  // Update pool price
  await supabase
    .from('degen_pools')
    .update({
      price_g,
      price_usd: Number(price_g) * gPrice,
      updated_at: new Date().toISOString(),
    })
    .eq('token_address', token_address.toLowerCase());

  // Refresh pool stats
  await supabase.rpc('update_degen_pool_stats', { p_token_address: token_address.toLowerCase() });

  return ok({ recorded: true });
}

// ── Main Router ──────────────────────────────────────────────────

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const action = url.searchParams.get('action') || '';
    const address = url.searchParams.get('address') || '';
    const limit = Math.min(Number(url.searchParams.get('limit') || '50'), 200);
    const interval = url.searchParams.get('interval') || '1h';

    // POST: record trade (internal)
    if (req.method === 'POST' && action === 'record-trade') {
      return handleRecordTrade(req);
    }

    switch (action) {
      case 'tokens':
        return handleTokens(limit);

      case 'token':
        if (!address) return err('address parameter required');
        return handleToken(address);

      case 'chart':
        if (!address) return err('address parameter required');
        return handleChart(address, interval, limit);

      case 'trades':
        return handleTrades(address || null, limit);

      case 'stats':
        return handleStats();

      case 'gainers':
        return handleRanked('price_change_24h', 'desc', limit);

      case 'losers':
        return handleRanked('price_change_24h', 'asc', limit);

      case 'hot':
        return handleRanked('volume_24h_g', 'desc', limit);

      case 'new':
        return handleRanked('created_at', 'desc', limit);

      case 'search': {
        const q = url.searchParams.get('q') || '';
        if (!q) return err('q parameter required');
        return handleSearch(q);
      }

      case 'price': {
        const symbol = url.searchParams.get('symbol') || '';
        if (!symbol) return err('symbol parameter required');
        return handlePrice(symbol);
      }

      default:
        return ok({
          api: 'Lumio DEX API',
          version: '1.0.0',
          chain: { id: 1625, name: 'Gravity' },
          endpoints: {
            tokens: '?action=tokens&limit=50',
            token: '?action=token&address=0x...',
            chart: '?action=chart&address=0x...&interval=1h&limit=100',
            trades: '?action=trades&address=0x...&limit=50',
            stats: '?action=stats',
            gainers: '?action=gainers&limit=10',
            losers: '?action=losers&limit=10',
            hot: '?action=hot&limit=10',
            new: '?action=new&limit=10',
            search: '?action=search&q=TOKEN_NAME',
            price: '?action=price&symbol=G',
          },
          supportedPairs: 'Token/G (native)',
          priceDenominations: ['G (native)', 'USD (via CoinGecko)', `USDT (${USDT_ADDRESS})`],
          docs: 'https://lumio.markets/about/api',
        });
    }
  } catch (e) {
    console.error('DEX API error:', e);
    return err('Internal server error', 500);
  }
});
