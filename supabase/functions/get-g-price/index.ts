// Supabase Edge Function: Get G Token Price
// Caches G token USD price from CoinGecko, refreshes every 5 minutes
// Falls back to last known price if API fails

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const COINGECKO_API = 'https://api.coingecko.com/api/v3';
const G_TOKEN_ID = 'g-token';
const CACHE_DURATION_MS = 5 * 60 * 1000; // 5 minutes
const FALLBACK_PRICE = 0.85; // Hardcoded fallback if everything fails

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Initialize Supabase client
const supabaseClient = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
);

interface PriceCache {
  usd_price: number;
  change_24h: number | null;
  updated_at: string;
}

// Fetch price from CoinGecko
async function fetchFromCoinGecko(): Promise<{ price: number; change24h: number | null } | null> {
  try {
    const response = await fetch(
      `${COINGECKO_API}/simple/price?ids=${G_TOKEN_ID}&vs_currencies=usd&include_24hr_change=true`,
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
    
    if (data[G_TOKEN_ID]) {
      return {
        price: data[G_TOKEN_ID].usd || 0,
        change24h: data[G_TOKEN_ID].usd_24h_change || null,
      };
    }

    return null;
  } catch (err) {
    console.error('CoinGecko fetch failed:', err);
    return null;
  }
}

// Get cached price from database
async function getCachedPrice(): Promise<PriceCache | null> {
  const { data, error } = await supabaseClient
    .from('app_settings')
    .select('value')
    .eq('key', 'g_token_price')
    .single();

  if (error || !data) {
    return null;
  }

  try {
    return JSON.parse(data.value) as PriceCache;
  } catch {
    return null;
  }
}

// Save price to database cache
async function savePriceToCache(price: number, change24h: number | null): Promise<void> {
  const cacheData: PriceCache = {
    usd_price: price,
    change_24h: change24h,
    updated_at: new Date().toISOString(),
  };

  await supabaseClient
    .from('app_settings')
    .upsert({
      key: 'g_token_price',
      value: JSON.stringify(cacheData),
      updated_at: new Date().toISOString(),
    }, {
      onConflict: 'key',
    });
}

// Check if cache is still valid (within 5 minutes)
function isCacheValid(cache: PriceCache): boolean {
  const cacheTime = new Date(cache.updated_at).getTime();
  const now = Date.now();
  return (now - cacheTime) < CACHE_DURATION_MS;
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Check database cache first
    const cachedPrice = await getCachedPrice();

    if (cachedPrice && isCacheValid(cachedPrice)) {
      // Return cached price
      return new Response(
        JSON.stringify({
          success: true,
          price: cachedPrice.usd_price,
          change24h: cachedPrice.change_24h,
          updatedAt: cachedPrice.updated_at,
          source: 'cache',
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Cache expired or doesn't exist - fetch fresh price
    const freshPrice = await fetchFromCoinGecko();

    if (freshPrice && freshPrice.price > 0) {
      // Save to cache
      await savePriceToCache(freshPrice.price, freshPrice.change24h);

      return new Response(
        JSON.stringify({
          success: true,
          price: freshPrice.price,
          change24h: freshPrice.change24h,
          updatedAt: new Date().toISOString(),
          source: 'api',
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // API failed - use cached price if available (even if expired)
    if (cachedPrice) {
      return new Response(
        JSON.stringify({
          success: true,
          price: cachedPrice.usd_price,
          change24h: cachedPrice.change_24h,
          updatedAt: cachedPrice.updated_at,
          source: 'stale-cache',
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // No cache, API failed - use hardcoded fallback
    return new Response(
      JSON.stringify({
        success: true,
        price: FALLBACK_PRICE,
        change24h: null,
        updatedAt: new Date().toISOString(),
        source: 'fallback',
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (err: any) {
    console.error('Price fetch error:', err);

    // Even on error, return fallback price so UI doesn't break
    return new Response(
      JSON.stringify({
        success: true,
        price: FALLBACK_PRICE,
        change24h: null,
        updatedAt: new Date().toISOString(),
        source: 'error-fallback',
        error: err.message,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
