import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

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

export interface LPData {
  total_lp: number;
  level: number;
  rank: number;
}

export interface LeaderboardUser {
  rank: number;
  user_id: string;
  wallet_address: string;
  display_name: string | null;
  avatar_url: string | null;
  discord_id: string | null;
  metric_value: number;
  total_mints: number;
  total_purchases: number;
  total_sales: number;
  total_spent: number;
  total_earned: number;
  lp_data: LPData | null;
}

export interface LeaderboardResponse {
  metric: string;
  limit: number;
  leaderboard: LeaderboardUser[];
}

export type LeaderboardMetric = 'overall' | 'mints' | 'purchases' | 'sales' | 'spent' | 'earned' | 'collections';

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

const DISCORD_GUILD_ID = '1419996272906993787';

export function useMarketplaceLeaderboard(metric: LeaderboardMetric = 'sales', limit: number = 20) {
  return useQuery({
    queryKey: ['marketplace-leaderboard', metric, limit, DISCORD_GUILD_ID],
    queryFn: async (): Promise<LeaderboardResponse> => {
      // For "overall" metric, fetch sales data and sort by LP
      const apiMetric = metric === 'overall' ? 'sales' : metric;
      
      // Fetch leaderboard from external API with guild_id for LP data
      const response = await fetch(`${API_BASE}/api/marketplace/leaderboard?metric=${apiMetric}&limit=${limit}&guild_id=${DISCORD_GUILD_ID}`);
      if (!response.ok) throw new Error('Failed to fetch leaderboard');
      const data: LeaderboardResponse = await response.json();
      
      // Get wallet addresses from leaderboard
      const walletAddresses = data.leaderboard.map(user => user.wallet_address.toLowerCase());
      
      if (walletAddresses.length === 0) return data;
      
      // Fetch avatar URLs from local database
      const { data: users } = await supabase
        .from('users')
        .select('wallet_address, avatar_url, display_name')
        .in('wallet_address', walletAddresses);
      
      // Create a map for quick lookup
      const userMap = new Map<string, { avatar_url: string | null; display_name: string | null }>();
      users?.forEach(user => {
        userMap.set(user.wallet_address.toLowerCase(), {
          avatar_url: user.avatar_url,
          display_name: user.display_name
        });
      });
      
      // Enrich leaderboard data with avatar URLs
      let enrichedLeaderboard = data.leaderboard.map(user => {
        const localUser = userMap.get(user.wallet_address.toLowerCase());
        return {
          ...user,
          avatar_url: localUser?.avatar_url || user.avatar_url || null,
          display_name: localUser?.display_name || user.display_name || null
        };
      });
      
      // For "overall" metric, sort by LP level and total_lp
      if (metric === 'overall') {
        // Filter to only users with LP data (Discord verified)
        enrichedLeaderboard = enrichedLeaderboard
          .filter(user => user.lp_data && user.lp_data.total_lp > 0)
          .sort((a, b) => {
            const aLP = a.lp_data?.total_lp || 0;
            const bLP = b.lp_data?.total_lp || 0;
            const aLevel = a.lp_data?.level || 0;
            const bLevel = b.lp_data?.level || 0;
            // Sort by level first, then by total LP
            if (bLevel !== aLevel) return bLevel - aLevel;
            return bLP - aLP;
          })
          .map((user, index) => ({
            ...user,
            rank: index + 1,
            metric_value: user.lp_data?.total_lp || 0
          }));
      }
      
      return {
        ...data,
        metric: metric,
        leaderboard: enrichedLeaderboard
      };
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
