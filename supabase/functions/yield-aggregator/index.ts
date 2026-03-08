import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const DEFILLAMA_POOLS_URL = "https://yields.llama.fi/pools";

// Chains we support
const SUPPORTED_CHAINS = ["Base", "Avalanche", "Arbitrum"];

// Top stablecoin + blue-chip symbols we care about
const PRIORITY_SYMBOLS = [
  "USDC", "USDT", "DAI", "USDC.E", "USDT.E",
  "WETH", "ETH", "WBTC", "WAVAX", "ARB",
];

interface DefiLlamaPool {
  pool: string;
  chain: string;
  project: string;
  symbol: string;
  tvlUsd: number;
  apy: number | null;
  apyBase: number | null;
  apyReward: number | null;
  rewardTokens: string[] | null;
  underlyingTokens: string[] | null;
  stablecoin: boolean;
  ilRisk: string;
  exposure: string;
  poolMeta: string | null;
}

// Simple in-memory cache (edge functions are short-lived, but helps with bursts)
let cachedData: { pools: any[]; fetchedAt: number } | null = null;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const chainFilter = url.searchParams.get("chain"); // optional: "Base", "Avalanche", "Arbitrum"
    const category = url.searchParams.get("category"); // "stablecoin", "bluechip", "all"
    const sortBy = url.searchParams.get("sort") || "tvl"; // "tvl", "apy"
    const limit = parseInt(url.searchParams.get("limit") || "30");

    // Fetch from DeFiLlama (with cache)
    let allPools: DefiLlamaPool[];

    if (cachedData && Date.now() - cachedData.fetchedAt < CACHE_TTL) {
      allPools = cachedData.pools;
    } else {
      const response = await fetch(DEFILLAMA_POOLS_URL);
      if (!response.ok) {
        throw new Error(`DeFiLlama API error: ${response.status}`);
      }
      const data = await response.json();
      allPools = data.data || [];
      cachedData = { pools: allPools, fetchedAt: Date.now() };
    }

    // Filter to supported chains
    let pools = allPools.filter((p) => {
      if (!SUPPORTED_CHAINS.includes(p.chain)) return false;
      if (chainFilter && p.chain !== chainFilter) return false;
      if (p.tvlUsd < 50_000) return false; // Skip tiny pools
      if (p.apy === null || p.apy === undefined || p.apy <= 0) return false;
      if (p.apy > 1000) return false; // Filter obvious scams
      return true;
    });

    // Category filter
    if (category === "stablecoin") {
      pools = pools.filter((p) => p.stablecoin);
    } else if (category === "bluechip") {
      pools = pools.filter((p) => {
        const symbols = p.symbol.toUpperCase().split("-");
        return symbols.some((s) => PRIORITY_SYMBOLS.includes(s));
      });
    }

    // Sort
    if (sortBy === "apy") {
      pools.sort((a, b) => (b.apy || 0) - (a.apy || 0));
    } else {
      pools.sort((a, b) => (b.tvlUsd || 0) - (a.tvlUsd || 0));
    }

    // Limit
    pools = pools.slice(0, limit);

    // Format response
    const formatted = pools.map((p) => {
      const symbols = p.symbol.split("-");
      return {
        id: p.pool,
        pair: p.symbol,
        tokens: symbols,
        chain: p.chain,
        protocol: p.project,
        apy: Math.round((p.apy || 0) * 100) / 100,
        apyBase: Math.round((p.apyBase || 0) * 100) / 100,
        apyReward: Math.round((p.apyReward || 0) * 100) / 100,
        tvl: Math.round(p.tvlUsd || 0),
        stablecoin: p.stablecoin,
        ilRisk: p.ilRisk,
        rewardTokens: p.rewardTokens || [],
        poolMeta: p.poolMeta,
      };
    });

    // Aggregate stats
    const totalTvl = pools.reduce((sum, p) => sum + (p.tvlUsd || 0), 0);
    const avgApy =
      pools.length > 0
        ? pools.reduce((sum, p) => sum + (p.apy || 0), 0) / pools.length
        : 0;

    // Pools with rewards (has apyReward > 0)
    const rewardedPools = [...allPools]
      .filter(
        (p) =>
          SUPPORTED_CHAINS.includes(p.chain) &&
          (p.apyReward || 0) > 0 &&
          p.tvlUsd > 100_000 &&
          (p.apy || 0) < 500
      )
      .sort((a, b) => (b.apyReward || 0) - (a.apyReward || 0))
      .slice(0, 6)
      .map((p) => ({
        id: p.pool,
        pair: p.symbol,
        tokens: p.symbol.split("-"),
        chain: p.chain,
        protocol: p.project,
        apy: Math.round((p.apy || 0) * 100) / 100,
        apyReward: Math.round((p.apyReward || 0) * 100) / 100,
        tvl: Math.round(p.tvlUsd || 0),
        poolMeta: p.poolMeta,
      }));

    // Top by TVL (across all supported chains)
    const topTvlPools = [...allPools]
      .filter(
        (p) =>
          SUPPORTED_CHAINS.includes(p.chain) &&
          p.tvlUsd > 1_000_000 &&
          (p.apy || 0) > 0 &&
          (p.apy || 0) < 500
      )
      .sort((a, b) => (b.tvlUsd || 0) - (a.tvlUsd || 0))
      .slice(0, 6)
      .map((p) => ({
        id: p.pool,
        pair: p.symbol,
        tokens: p.symbol.split("-"),
        chain: p.chain,
        protocol: p.project,
        apy: Math.round((p.apy || 0) * 100) / 100,
        tvl: Math.round(p.tvlUsd || 0),
        poolMeta: p.poolMeta,
      }));

    return new Response(
      JSON.stringify({
        pools: formatted,
        rewardedPools,
        topTvlPools,
        stats: {
          totalTvl: Math.round(totalTvl),
          avgApy: Math.round(avgApy * 100) / 100,
          poolCount: formatted.length,
          chains: SUPPORTED_CHAINS,
        },
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Yield aggregator error:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
