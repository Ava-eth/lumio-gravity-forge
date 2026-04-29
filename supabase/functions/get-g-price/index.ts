// Supabase Edge Function: Get Token Price (G or MON)
// Caches token USD price from CoinGecko, refreshes every hour
// Falls back to last known price if API fails

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const COINGECKO_API = 'https://api.coingecko.com/api/v3';
const CACHE_DURATION_MS = 60 * 60 * 1000; // 1 hour

// Token registry
const TOKEN_REGISTRY: Record<string, { coingeckoId: string; cacheKey: string; fallbackPrice: number }> = {
  g: { coingeckoId: 'g-token', cacheKey: 'g_token_price', fallbackPrice: 0.85 },
  mon: { coingeckoId: 'monad', cacheKey: 'mon_token_price', fallbackPrice: 0.034 },
};

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const supabaseClient = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
);

interface PriceCache {
  usd_price: number;
  change_24h: number | null;
  updated_at: string;
}

async function fetchFromCoinGecko(coingeckoId: string): Promise<{ price: number; change24h: number | null } | null> {
  try {
    const response = await fetch(
      `${COINGECKO_API}/simple/price?ids=${coingeckoId}&vs_currencies=usd&include_24hr_change=true`,
      {
        headers: { 'Accept': 'application/json' },
        signal: AbortSignal.timeout(8000),
      }
    );

    if (!response.ok) {
      console.error(`CoinGecko API error: ${response.status}`);
      return null;
    }

    const data = await response.json();
    
    if (data[coingeckoId]) {
      return {
        price: data[coingeckoId].usd || 0,
        change24h: data[coingeckoId].usd_24h_change || null,
      };
    }

    return null;
  } catch (err) {
    console.error('CoinGecko fetch failed:', err);
    return null;
  }
}

async function getCachedPrice(cacheKey: string): Promise<PriceCache | null> {
  const { data, error } = await supabaseClient
    .from('app_settings')
    .select('value')
    .eq('key', cacheKey)
    .single();

  if (error || !data) return null;

  try {
    return JSON.parse(data.value) as PriceCache;
  } catch {
    return null;
  }
}

async function savePriceToCache(cacheKey: string, price: number, change24h: number | null): Promise<void> {
  const cacheData: PriceCache = {
    usd_price: price,
    change_24h: change24h,
    updated_at: new Date().toISOString(),
  };

  await supabaseClient
    .from('app_settings')
    .upsert({
      key: cacheKey,
      value: JSON.stringify(cacheData),
      updated_at: new Date().toISOString(),
    }, {
      onConflict: 'key',
    });
}

function isCacheValid(cache: PriceCache): boolean {
  const cacheTime = new Date(cache.updated_at).getTime();
  return (Date.now() - cacheTime) < CACHE_DURATION_MS;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Parse token param from query string or body
    const url = new URL(req.url);
    let tokenKey = url.searchParams.get('token')?.toLowerCase() || 'g';
    
    // Also check body for POST requests
    if (req.method === 'POST') {
      try {
        const body = await req.clone().json();
        if (body?.token) tokenKey = body.token.toLowerCase();
      } catch {}
    }

    const tokenConfig = TOKEN_REGISTRY[tokenKey] || TOKEN_REGISTRY['g'];

    const cachedPrice = await getCachedPrice(tokenConfig.cacheKey);

    if (cachedPrice && isCacheValid(cachedPrice)) {
      return new Response(
        JSON.stringify({
          success: true,
          price: cachedPrice.usd_price,
          change24h: cachedPrice.change_24h,
          updatedAt: cachedPrice.updated_at,
          source: 'cache',
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const freshPrice = await fetchFromCoinGecko(tokenConfig.coingeckoId);

    if (freshPrice && freshPrice.price > 0) {
      await savePriceToCache(tokenConfig.cacheKey, freshPrice.price, freshPrice.change24h);

      return new Response(
        JSON.stringify({
          success: true,
          price: freshPrice.price,
          change24h: freshPrice.change24h,
          updatedAt: new Date().toISOString(),
          source: 'api',
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (cachedPrice) {
      return new Response(
        JSON.stringify({
          success: true,
          price: cachedPrice.usd_price,
          change24h: cachedPrice.change_24h,
          updatedAt: cachedPrice.updated_at,
          source: 'stale-cache',
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({
        success: false,
        price: 0,
        change24h: null,
        updatedAt: new Date().toISOString(),
        source: 'no-data',
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err: any) {
    console.error('Price fetch error:', err);

    return new Response(
      JSON.stringify({
        success: false,
        price: 0,
        change24h: null,
        updatedAt: new Date().toISOString(),
        source: 'error',
        error: err.message,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
