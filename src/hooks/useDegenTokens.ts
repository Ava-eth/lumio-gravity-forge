/**
 * useDegenTokens — Fetches all tokens listed on Lumio DEX (DegenSwap).
 *
 * Data sources (priority):
 *   1. Supabase `degen_pools` table (fast, enriched with 24h stats)
 *   2. On-chain contract reads as fallback (reserves, trade count)
 *
 * Also exposes USD pricing via CoinGecko G-token price + USDT on Gravity.
 */

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useGTokenPrice } from "@/hooks/useGTokenPrice";
import { formatEther, type Address } from "viem";
import { useReadContract } from "wagmi";
import { DEGEN_SWAP_ADDRESS, DEGEN_SWAP_ABI, isDegenSwapDeployed } from "@/config/degen-swap";

// Tables not yet in generated Supabase types — use untyped accessor
const db = (table: string) => (supabase as any).from(table);

// USDT on Gravity Chain
export const GRAVITY_USDT_ADDRESS = "0x816E810f9F787d669FB71932DeabF6c83781Cd48";

export interface DegenToken {
  address: string;
  name: string;
  symbol: string;
  logo: string | null;
  creator: string | null;
  priceG: number;
  priceUsd: number;
  priceUsdt: number;
  change1h: number;
  change24h: number;
  volume24hG: number;
  volume24hUsd: number;
  volumeTotalG: number;
  liquidityG: number;
  liquidityUsd: number;
  marketCapUsd: number;
  totalSupply: number;
  tradeCount: number;
  tradeCount24h: number;
  reserveToken: number;
  reserveG: number;
  createdAt: string;
  isActive: boolean;
}

export type TokenSortField =
  | "volume24h"
  | "change24h"
  | "change1h"
  | "liquidity"
  | "marketCap"
  | "newest"
  | "trades24h"
  | "price";

export type TokenCategory = "all" | "gainers" | "losers" | "hot" | "new" | "memes";

// ── Main Hook ────────────────────────────────────────────────────

export function useDegenTokens(opts: {
  category?: TokenCategory;
  sortBy?: TokenSortField;
  search?: string;
  limit?: number;
  enabled?: boolean;
} = {}) {
  const { category = "all", sortBy = "volume24h", search, limit = 100, enabled = true } = opts;
  const { usdPrice: gPriceUsd } = useGTokenPrice();

  const { data: rawPools, isLoading, error, refetch } = useQuery({
    queryKey: ["degen-tokens", category, limit],
    queryFn: async () => {
      const { data, error } = await db("degen_pools")
        .select("*")
        .eq("is_active", true)
        .order("volume_24h_g", { ascending: false })
        .limit(limit);

      if (error) throw error;
      return data || [];
    },
    enabled,
    staleTime: 15_000, // 15s
    refetchInterval: 20_000,
  });

  const tokens: DegenToken[] = useMemo(() => {
    if (!rawPools) return [];
    const gPrice = gPriceUsd || 0;

    return rawPools.map((p: Record<string, unknown>) => ({
      address: String(p.token_address || ""),
      name: String(p.token_name || "Unknown"),
      symbol: String(p.token_symbol || "???"),
      logo: p.token_logo_url ? String(p.token_logo_url) : null,
      creator: p.creator_address ? String(p.creator_address) : null,
      priceG: Number(p.price_g || 0),
      priceUsd: Number(p.price_g || 0) * gPrice,
      priceUsdt: Number(p.price_g || 0) * gPrice, // 1 USDT ≈ 1 USD
      change1h: Number(p.price_change_1h || 0),
      change24h: Number(p.price_change_24h || 0),
      volume24hG: Number(p.volume_24h_g || 0),
      volume24hUsd: Number(p.volume_24h_g || 0) * gPrice,
      volumeTotalG: Number(p.total_volume_g || 0),
      liquidityG: Number(p.reserve_g || 0) * 2,
      liquidityUsd: Number(p.reserve_g || 0) * 2 * gPrice,
      marketCapUsd: Number(p.total_supply || 0) * Number(p.price_g || 0) * gPrice,
      totalSupply: Number(p.total_supply || 0),
      tradeCount: Number(p.trade_count || 0),
      tradeCount24h: Number(p.trade_count_24h || 0),
      reserveToken: Number(p.reserve_token || 0),
      reserveG: Number(p.reserve_g || 0),
      createdAt: String(p.created_at || ""),
      isActive: Boolean(p.is_active),
    }));
  }, [rawPools, gPriceUsd]);

  // Filter + sort
  const filteredTokens = useMemo(() => {
    let result = [...tokens];

    // Search filter
    if (search && search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.symbol.toLowerCase().includes(q) ||
          t.address.toLowerCase().includes(q)
      );
    }

    // Category filter
    switch (category) {
      case "gainers":
        result = result.filter((t) => t.change24h > 0);
        break;
      case "losers":
        result = result.filter((t) => t.change24h < 0);
        break;
      case "hot":
        result = result.filter((t) => t.volume24hG > 0);
        break;
      case "new":
        // Sort handled below
        break;
      case "memes":
        // Filter tokens with meme-like names or very high volume/low mcap ratio
        result = result.filter(
          (t) =>
            t.tradeCount24h >= 5 ||
            /pepe|doge|shib|meme|moon|pump|rug|chad|wojak|fren|bonk/i.test(t.name + t.symbol)
        );
        break;
    }

    // Sort
    switch (sortBy) {
      case "volume24h":
        result.sort((a, b) => b.volume24hG - a.volume24hG);
        break;
      case "change24h":
        result.sort((a, b) => b.change24h - a.change24h);
        break;
      case "change1h":
        result.sort((a, b) => b.change1h - a.change1h);
        break;
      case "liquidity":
        result.sort((a, b) => b.liquidityUsd - a.liquidityUsd);
        break;
      case "marketCap":
        result.sort((a, b) => b.marketCapUsd - a.marketCapUsd);
        break;
      case "newest":
        result.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        break;
      case "trades24h":
        result.sort((a, b) => b.tradeCount24h - a.tradeCount24h);
        break;
      case "price":
        result.sort((a, b) => b.priceUsd - a.priceUsd);
        break;
    }

    // Category sort overrides
    if (category === "gainers") result.sort((a, b) => b.change24h - a.change24h);
    if (category === "losers") result.sort((a, b) => a.change24h - b.change24h);
    if (category === "hot") result.sort((a, b) => b.volume24hG - a.volume24hG);
    if (category === "new") result.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return result;
  }, [tokens, search, category, sortBy]);

  return {
    tokens: filteredTokens,
    allTokens: tokens,
    isLoading,
    error,
    refetch,
    gPriceUsd,
    usdtAddress: GRAVITY_USDT_ADDRESS,
  };
}

// ── Price chart data hook ────────────────────────────────────────

export interface PricePoint {
  time: string;
  priceG: number;
  priceUsd: number;
  volumeG: number;
}

export function useDegenPriceHistory(
  tokenAddress: string | undefined,
  interval: "1m" | "5m" | "15m" | "1h" | "4h" | "1d" = "1h",
  limit = 100
) {
  const { usdPrice: gPriceUsd } = useGTokenPrice();

  const { data, isLoading, error } = useQuery({
    queryKey: ["degen-price-history", tokenAddress, interval, limit],
    queryFn: async () => {
      const { data, error } = await db("degen_price_snapshots")
        .select("*")
        .eq("token_address", tokenAddress!.toLowerCase())
        .eq("interval_type", interval)
        .order("bucket_time", { ascending: true })
        .limit(limit);

      if (error) throw error;
      return data || [];
    },
    enabled: !!tokenAddress,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  const points: PricePoint[] = useMemo(() => {
    if (!data) return [];
    const gPrice = gPriceUsd || 0;
    return data.map((s: Record<string, unknown>) => ({
      time: String(s.bucket_time),
      priceG: Number(s.price_g || 0),
      priceUsd: Number(s.price_g || 0) * gPrice,
      volumeG: Number(s.volume_g || 0),
    }));
  }, [data, gPriceUsd]);

  return { points, isLoading, error };
}

// ── Recent trades for a token ────────────────────────────────────

export interface DegenTrade {
  id: string;
  type: "buy" | "sell";
  trader: string;
  amountIn: number;
  amountOut: number;
  priceG: number;
  priceUsd: number;
  volumeG: number;
  txHash: string | null;
  timestamp: string;
}

export function useDegenTrades(tokenAddress: string | undefined, limit = 30) {
  const { usdPrice: gPriceUsd } = useGTokenPrice();

  const { data, isLoading, error } = useQuery({
    queryKey: ["degen-trades", tokenAddress, limit],
    queryFn: async () => {
      let query = db("degen_trades")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit);

      if (tokenAddress) {
        query = query.eq("token_address", tokenAddress.toLowerCase());
      }

      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    enabled: true,
    staleTime: 10_000,
    refetchInterval: 15_000,
  });

  const trades: DegenTrade[] = useMemo(() => {
    if (!data) return [];
    const gPrice = gPriceUsd || 0;
    return data.map((t: Record<string, unknown>) => ({
      id: String(t.id),
      type: String(t.trade_type) as "buy" | "sell",
      trader: String(t.trader_address),
      amountIn: Number(t.amount_in),
      amountOut: Number(t.amount_out),
      priceG: Number(t.price_g),
      priceUsd: Number(t.price_g) * gPrice,
      volumeG: Number(t.volume_g),
      txHash: t.tx_hash ? String(t.tx_hash) : null,
      timestamp: String(t.created_at),
    }));
  }, [data, gPriceUsd]);

  return { trades, isLoading, error };
}

// ── Global DEX stats ─────────────────────────────────────────────

export interface DexStats {
  totalPools: number;
  tvlG: number;
  tvlUsd: number;
  volume24hG: number;
  volume24hUsd: number;
  volumeTotalG: number;
  volumeTotalUsd: number;
  trades24h: number;
  tradesTotal: number;
}

export function useDegenDexStats() {
  const { usdPrice: gPriceUsd } = useGTokenPrice();

  const { data, isLoading } = useQuery({
    queryKey: ["degen-dex-stats"],
    queryFn: async () => {
      const { data, error, count } = await db("degen_pools")
        .select("reserve_g, total_volume_g, volume_24h_g, trade_count, trade_count_24h", { count: "exact" })
        .eq("is_active", true);

      if (error) throw error;
      return { pools: data || [], count: count || 0 };
    },
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  const stats: DexStats = useMemo(() => {
    const gPrice = gPriceUsd || 0;
    const pools = data?.pools || [];
    const totals = pools.reduce(
      (acc, p: Record<string, unknown>) => ({
        tvl: acc.tvl + Number(p.reserve_g || 0) * 2,
        vol24h: acc.vol24h + Number(p.volume_24h_g || 0),
        volTotal: acc.volTotal + Number(p.total_volume_g || 0),
        trades24h: acc.trades24h + Number(p.trade_count_24h || 0),
        tradesTotal: acc.tradesTotal + Number(p.trade_count || 0),
      }),
      { tvl: 0, vol24h: 0, volTotal: 0, trades24h: 0, tradesTotal: 0 }
    );

    return {
      totalPools: data?.count || 0,
      tvlG: totals.tvl,
      tvlUsd: totals.tvl * gPrice,
      volume24hG: totals.vol24h,
      volume24hUsd: totals.vol24h * gPrice,
      volumeTotalG: totals.volTotal,
      volumeTotalUsd: totals.volTotal * gPrice,
      trades24h: totals.trades24h,
      tradesTotal: totals.tradesTotal,
    };
  }, [data, gPriceUsd]);

  return { stats, isLoading };
}

// ── On-chain pool count (fallback if DB empty) ───────────────────

export function useOnChainPoolCount() {
  const { data } = useReadContract({
    address: DEGEN_SWAP_ADDRESS,
    abi: DEGEN_SWAP_ABI,
    functionName: "getPoolCount",
    query: { enabled: isDegenSwapDeployed(), refetchInterval: 60_000 },
  });
  return Number(data || 0n);
}
