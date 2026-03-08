import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface YieldPool {
  id: string;
  pair: string;
  tokens: string[];
  chain: string;
  protocol: string;
  apy: number;
  apyBase: number;
  apyReward: number;
  tvl: number;
  stablecoin: boolean;
  ilRisk: string;
  rewardTokens: string[];
  poolMeta: string | null;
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

  const { data, error } = await supabase.functions.invoke('yield-aggregator', {
    body: null,
    headers: {},
    method: 'GET',
  });

  // supabase.functions.invoke doesn't support query params well, so we use fetch directly
  const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID || 'qgpfqigfgnlexepgkncd';
  const anonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E';

  const url = `https://${projectId}.supabase.co/functions/v1/yield-aggregator?${searchParams.toString()}`;
  const res = await fetch(url, {
    headers: {
      'apikey': anonKey,
      'Authorization': `Bearer ${anonKey}`,
    },
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch yield data: ${res.status}`);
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
    refetchInterval: 5 * 60 * 1000, // 5 min
    staleTime: 2 * 60 * 1000,
    retry: 2,
  });
}
