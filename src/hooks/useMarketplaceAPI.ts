import { useQuery } from '@tanstack/react-query';

const API_BASE = 'https://lumio-bot-production.up.railway.app';

export interface MarketplaceStats {
  total_users: number;
  total_mints: number;
  total_purchases: number;
  total_sales: number;
  total_listings: number;
  total_collections_deployed: number;
  total_volume: number;
  total_spent: number;
  total_earned: number;
}

export interface LeaderboardUser {
  rank: number;
  user_id: string;
  wallet_address: string;
  display_name: string | null;
  avatar_url: string | null;
  metric_value: number;
  total_mints: number;
  total_purchases: number;
  total_sales: number;
  total_spent: number;
  total_earned: number;
}

export interface LeaderboardResponse {
  metric: string;
  limit: number;
  leaderboard: LeaderboardUser[];
}

export type LeaderboardMetric = 'mints' | 'purchases' | 'sales' | 'spent' | 'earned' | 'collections';

export function useMarketplaceStats() {
  return useQuery({
    queryKey: ['marketplace-stats'],
    queryFn: async (): Promise<MarketplaceStats> => {
      const response = await fetch(`${API_BASE}/api/marketplace/stats`);
      if (!response.ok) throw new Error('Failed to fetch marketplace stats');
      return response.json();
    },
    staleTime: 60000,
    refetchInterval: 60000,
  });
}

export function useMarketplaceLeaderboard(metric: LeaderboardMetric = 'sales', limit: number = 20) {
  return useQuery({
    queryKey: ['marketplace-leaderboard', metric, limit],
    queryFn: async (): Promise<LeaderboardResponse> => {
      const response = await fetch(`${API_BASE}/api/marketplace/leaderboard?metric=${metric}&limit=${limit}`);
      if (!response.ok) throw new Error('Failed to fetch leaderboard');
      return response.json();
    },
    staleTime: 30000,
    refetchInterval: 30000,
  });
}

export function useMarketplaceUser(identifier: string) {
  return useQuery({
    queryKey: ['marketplace-user', identifier],
    queryFn: async () => {
      const response = await fetch(`${API_BASE}/api/marketplace/user/${identifier}`);
      if (!response.ok) {
        if (response.status === 404) return null;
        throw new Error('Failed to fetch user data');
      }
      return response.json();
    },
    enabled: !!identifier,
    staleTime: 30000,
  });
}
