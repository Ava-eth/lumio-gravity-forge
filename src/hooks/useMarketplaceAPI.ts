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
    staleTime: 3500000,
    refetchInterval: 3600000, // 1 hour
  });
}

const DISCORD_GUILD_ID = '1419996272906993787';

export function useMarketplaceLeaderboard(metric: LeaderboardMetric = 'sales', limit: number = 20) {
  return useQuery({
    queryKey: ['marketplace-leaderboard', metric, limit, DISCORD_GUILD_ID],
    queryFn: async (): Promise<LeaderboardResponse> => {
      // For "overall" metric, use the dedicated lp-users endpoint
      if (metric === 'overall') {
        const url = `${API_BASE}/api/marketplace/lp-users?guild_id=${DISCORD_GUILD_ID}&limit=${limit}`;
        console.log('[Leaderboard] Fetching LP users from:', url);
        
        let response: Response;
        try {
          response = await fetch(url, {
            headers: {
              'Accept': 'application/json',
            },
          });
        } catch (networkError) {
          console.error('[Leaderboard] Network error:', networkError);
          throw new Error('Network error fetching leaderboard');
        }
        
        if (!response.ok) {
          console.error('[Leaderboard] API error:', response.status, response.statusText);
          throw new Error(`Failed to fetch LP users: ${response.status}`);
        }
        
        let data: any;
        try {
          data = await response.json();
        } catch (parseError) {
          console.error('[Leaderboard] JSON parse error:', parseError);
          throw new Error('Invalid response from leaderboard API');
        }
        
        console.log('[Leaderboard] API response:', { 
          hasUsers: !!data?.users, 
          userCount: data?.users?.length || 0,
          firstUser: data?.users?.[0]?.wallet_address?.slice(0, 10) 
        });
        
        // Handle case where users array doesn't exist
        if (!data?.users || !Array.isArray(data.users)) {
          console.warn('[Leaderboard] No users array in response:', data);
          return {
            metric: 'overall',
            limit: limit,
            leaderboard: []
          };
        }
        
        // Get wallet addresses for avatar enrichment
        const walletAddressesLower = data.users.map((user: any) => user.wallet_address.toLowerCase());
        
        // Fetch avatar URLs from local database
        // Try both original case and lowercase since storage may vary
        let localUsers: any[] = [];
        try {
          // First try with original addresses from API
          const originalAddresses = data.users.map((user: any) => user.wallet_address);
          const { data: users1 } = await supabase
            .from('users')
            .select('wallet_address, avatar_url, display_name')
            .in('wallet_address', originalAddresses);
          
          // Also try lowercase if Supabase stores them lowercase
          const { data: users2 } = await supabase
            .from('users')
            .select('wallet_address, avatar_url, display_name')
            .in('wallet_address', walletAddressesLower);
          
          // Merge results, deduplicating by lowercase address
          const seen = new Set<string>();
          localUsers = [...(users1 || []), ...(users2 || [])].filter(u => {
            const key = u.wallet_address.toLowerCase();
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          });
          
          console.log('[Leaderboard] Supabase enrichment found:', localUsers.length, 'users');
        } catch (e) {
          console.warn('[Leaderboard] Supabase enrichment error:', e);
        }
        
        const userMap = new Map<string, { avatar_url: string | null; display_name: string | null }>();
        localUsers.forEach(user => {
          if (user.wallet_address) {
            userMap.set(user.wallet_address.toLowerCase(), {
              avatar_url: user.avatar_url,
              display_name: user.display_name
            });
          }
        });
        console.log('[Leaderboard] Enrichment map size:', userMap.size);
        
        // Transform lp-users response to LeaderboardUser format
        const leaderboard: LeaderboardUser[] = data.users.map((user: any) => {
          const localUser = userMap.get(user.wallet_address.toLowerCase());
          return {
            rank: user.rank,
            user_id: user.discord_id || '',
            wallet_address: user.wallet_address,
            display_name: localUser?.display_name || user.display_name || null,
            avatar_url: localUser?.avatar_url || null,
            discord_id: user.discord_id || null,
            metric_value: user.total_lp,
            total_mints: user.total_mints || 0,
            total_purchases: user.total_purchases || 0,
            total_sales: user.total_sales || 0,
            total_spent: user.total_spent || 0,
            total_earned: user.total_earned || 0,
            lp_data: {
              total_lp: user.total_lp,
              level: user.level || 0,
              rank: user.rank
            }
          };
        });
        
        console.log('[Leaderboard] Transformed leaderboard:', { 
          count: leaderboard.length,
          sample: leaderboard.slice(0, 3).map(u => ({ rank: u.rank, wallet: u.wallet_address.slice(0, 10), lp: u.metric_value }))
        });
        
        return {
          metric: 'overall',
          limit: limit,
          leaderboard
        };
      }
      
      // For other metrics, use the standard leaderboard endpoint
      const response = await fetch(`${API_BASE}/api/marketplace/leaderboard?metric=${metric}&limit=${limit}&guild_id=${DISCORD_GUILD_ID}`);
      if (!response.ok) throw new Error('Failed to fetch leaderboard');
      const data: LeaderboardResponse = await response.json();
      
      if (!data.leaderboard?.length) return data;
      
      // Get wallet addresses from leaderboard
      const walletAddressesLower = data.leaderboard.map(user => user.wallet_address.toLowerCase());
      const originalAddresses = data.leaderboard.map(user => user.wallet_address);
      
      // Fetch avatar URLs from local database (try both cases)
      let localUsers: any[] = [];
      try {
        const { data: users1 } = await supabase
          .from('users')
          .select('wallet_address, avatar_url, display_name')
          .in('wallet_address', originalAddresses);
        
        const { data: users2 } = await supabase
          .from('users')
          .select('wallet_address, avatar_url, display_name')
          .in('wallet_address', walletAddressesLower);
        
        // Merge and deduplicate
        const seen = new Set<string>();
        localUsers = [...(users1 || []), ...(users2 || [])].filter(u => {
          const key = u.wallet_address.toLowerCase();
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
      } catch (e) {
        console.warn('[Leaderboard] Supabase enrichment error:', e);
      }
      
      // Create a map for quick lookup
      const userMap = new Map<string, { avatar_url: string | null; display_name: string | null }>();
      localUsers.forEach(user => {
        if (user.wallet_address) {
          userMap.set(user.wallet_address.toLowerCase(), {
            avatar_url: user.avatar_url,
            display_name: user.display_name
          });
        }
      });
      
      // Enrich leaderboard data with avatar URLs
      const enrichedLeaderboard = data.leaderboard.map(user => {
        const localUser = userMap.get(user.wallet_address.toLowerCase());
        return {
          ...user,
          avatar_url: localUser?.avatar_url || user.avatar_url || null,
          display_name: localUser?.display_name || user.display_name || null
        };
      });
      
      return {
        ...data,
        metric: metric,
        leaderboard: enrichedLeaderboard
      };
    },
    staleTime: 60000, // 1 minute instead of 58+ minutes - data should refresh more often
    refetchInterval: 300000, // 5 minutes instead of 1 hour
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 10000),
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
