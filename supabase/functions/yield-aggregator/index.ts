import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const DEFILLAMA_POOLS_URL = "https://yields.llama.fi/pools";

// Chains we support (Gravity = "Gravity" on DeFiLlama if listed)
const SUPPORTED_CHAINS = ["Base", "Avalanche", "Arbitrum", "Gravity"];

const PRIORITY_SYMBOLS = [
  "USDC", "USDT", "DAI", "USDC.E", "USDT.E",
  "WETH", "ETH", "WBTC", "WAVAX", "ARB", "G",
];

// Protocol → base URL for deposit redirect
const PROTOCOL_URLS: Record<string, string> = {
  "aave-v3": "https://app.aave.com",
  "morpho-v1": "https://app.morpho.org",
  "aerodrome-v1": "https://aerodrome.finance/liquidity",
  "aerodrome-v2": "https://aerodrome.finance/liquidity",
  "aerodrome-slipstream": "https://aerodrome.finance/liquidity",
  "moonwell": "https://moonwell.fi/discover",
  "compound-v3": "https://app.compound.finance",
  "benqi-lending": "https://app.benqi.fi/markets",
  "benqi-staked-avax": "https://app.benqi.fi/stake",
  "trader-joe-v2.1": "https://traderjoexyz.com/avalanche/pool",
  "trader-joe-dex": "https://traderjoexyz.com/avalanche/pool",
  "yield-yak": "https://yieldyak.com/farms",
  "gmx-v2": "https://app.gmx.io/#/earn",
  "pendle": "https://app.pendle.finance/trade/pools",
  "stargate": "https://stargate.finance/pool",
  "uniswap-v3": "https://app.uniswap.org/pools",
  "curve-dex": "https://curve.fi/#/pools",
  "balancer-v2": "https://app.balancer.fi/#/pools",
  "extra-finance": "https://app.extrafi.io/farm",
  "sky-lending": "https://app.sky.money",
  "lido": "https://stake.lido.fi",
  "rocket-pool": "https://stake.rocketpool.net",
  "seamless-protocol": "https://app.seamlessprotocol.com",
  "fluid-lending": "https://fluid.instadapp.io",
  "silo-v2": "https://app.silo.finance",
};

interface DefiLlamaPool {
  pool: string;
  chain: string;
  project: string;
  symbol: string;
  tvlUsd: number;
  apy: number | null;
  apyBase: number | null;
  apyReward: number | null;
  apyBase7d: number | null;
  rewardTokens: string[] | null;
  underlyingTokens: string[] | null;
  stablecoin: boolean;
  ilRisk: string;
  exposure: string;
  poolMeta: string | null;
  apyMean30d: number | null;
  volumeUsd1d: number | null;
  volumeUsd7d: number | null;
}

let cachedData: { pools: any[]; fetchedAt: number } | null = null;
const CACHE_TTL = 5 * 60 * 1000;

function getProtocolUrl(project: string): string | null {
  return PROTOCOL_URLS[project] || null;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const chainFilter = url.searchParams.get("chain");
    const category = url.searchParams.get("category");
    const sortBy = url.searchParams.get("sort") || "tvl";
    const limit = parseInt(url.searchParams.get("limit") || "30");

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
      if (p.tvlUsd < 50_000) return false;
      if (p.apy === null || p.apy === undefined || p.apy <= 0) return false;
      if (p.apy > 1000) return false;
      return true;
    });

    if (category === "stablecoin") {
      pools = pools.filter((p) => p.stablecoin);
    } else if (category === "bluechip") {
      pools = pools.filter((p) => {
        const symbols = p.symbol.toUpperCase().split("-");
        return symbols.some((s) => PRIORITY_SYMBOLS.includes(s));
      });
    }

    if (sortBy === "apy") {
      pools.sort((a, b) => (b.apy || 0) - (a.apy || 0));
    } else {
      pools.sort((a, b) => (b.tvlUsd || 0) - (a.tvlUsd || 0));
    }

    pools = pools.slice(0, limit);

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
        apyBase7d: p.apyBase7d ? Math.round(p.apyBase7d * 100) / 100 : null,
        apyMean30d: p.apyMean30d ? Math.round(p.apyMean30d * 100) / 100 : null,
        tvl: Math.round(p.tvlUsd || 0),
        stablecoin: p.stablecoin,
        ilRisk: p.ilRisk,
        exposure: p.exposure || "single",
        rewardTokens: p.rewardTokens || [],
        poolMeta: p.poolMeta,
        volumeUsd1d: p.volumeUsd1d ? Math.round(p.volumeUsd1d) : null,
        volumeUsd7d: p.volumeUsd7d ? Math.round(p.volumeUsd7d) : null,
        protocolUrl: getProtocolUrl(p.project),
      };
    });

    const totalTvl = pools.reduce((sum, p) => sum + (p.tvlUsd || 0), 0);
    const avgApy =
      pools.length > 0
        ? pools.reduce((sum, p) => sum + (p.apy || 0), 0) / pools.length
        : 0;

    const rewardedPools = [...allPools]
      .filter(
        (p) =>
          SUPPORTED_CHAINS.includes(p.chain) &&
          (!chainFilter || p.chain === chainFilter) &&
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
        protocolUrl: getProtocolUrl(p.project),
      }));

    const topTvlPools = [...allPools]
      .filter(
        (p) =>
          SUPPORTED_CHAINS.includes(p.chain) &&
          (!chainFilter || p.chain === chainFilter) &&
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
        protocolUrl: getProtocolUrl(p.project),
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
