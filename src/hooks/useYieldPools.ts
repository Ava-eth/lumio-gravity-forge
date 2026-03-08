import { useQuery } from '@tanstack/react-query';

export interface YieldPool {
  id: string;
  pair: string;
  tokens: string[];
  chain: string;
  protocol: string;
  apy: number;
  apyBase: number;
  apyReward: number;
  apyBase7d: number | null;
  apyMean30d: number | null;
  tvl: number;
  stablecoin: boolean;
  ilRisk: string;
  exposure: string;
  rewardTokens: string[];
  poolMeta: string | null;
  volumeUsd1d: number | null;
  volumeUsd7d: number | null;
  protocolUrl: string | null;
}

export interface YieldSidebarPool {
  id: string;
  pair: string;
  tokens: string[];
  chain: string;
  protocol: string;
  apy: number;
  apyReward?: number;
  tvl: number;
  poolMeta: string | null;
  protocolUrl: string | null;
}

export interface YieldStats {
  totalTvl: number;
  avgApy: number;
  poolCount: number;
  chains: string[];
}

interface YieldResponse {
  pools: YieldPool[];
  rewardedPools: YieldSidebarPool[];
  topTvlPools: YieldSidebarPool[];
  stats: YieldStats;
}

const PROJECT_ID = import.meta.env.VITE_SUPABASE_PROJECT_ID || 'qgpfqigfgnlexepgkncd';
const ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E';
const BASE_URL = `https://${PROJECT_ID}.supabase.co/functions/v1/yield-aggregator`;

async function fetchYieldData(params: {
  chain?: string;
  category?: string;
  sort?: string;
  limit?: number;
}): Promise<YieldResponse> {
  const searchParams = new URLSearchParams();
  if (params.chain) searchParams.set('chain', params.chain);
  if (params.category) searchParams.set('category', params.category);
  if (params.sort) searchParams.set('sort', params.sort);
  if (params.limit) searchParams.set('limit', params.limit.toString());

  const qs = searchParams.toString();
  const url = qs ? `${BASE_URL}?${qs}` : BASE_URL;

  const res = await fetch(url, {
    headers: {
      'apikey': ANON_KEY,
      'Authorization': `Bearer ${ANON_KEY}`,
    },
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Yield API error ${res.status}: ${text}`);
  }

  return res.json();
}

export function useYieldPools(params: {
  chain?: string;
  category?: string;
  sort?: string;
  limit?: number;
} = {}) {
  return useQuery({
    queryKey: ['yield-pools', params],
    queryFn: () => fetchYieldData(params),
    refetchInterval: 5 * 60 * 1000,
    staleTime: 2 * 60 * 1000,
    retry: 2,
  });
}
