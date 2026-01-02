import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useEffect } from 'react';

export interface UserStats {
  totalSales: number;
  totalNFTs: number;
  followers: number;
  totalVolume: number;
}

// Cache TTL: 5 minutes
const STATS_CACHE_TTL = 5 * 60 * 1000;

interface CachedUserStats extends UserStats {
  cachedAt: number;
}

/**
 * Get cached user stats from localStorage
 */
function getCachedUserStats(walletAddress: string): UserStats | null {
  try {
    const key = `user-stats-${walletAddress.toLowerCase()}`;
    const cached = localStorage.getItem(key);
    if (!cached) return null;
    
    const data: CachedUserStats = JSON.parse(cached);
    const now = Date.now();
    
    // Check if cache is still valid
    if (now - data.cachedAt > STATS_CACHE_TTL) {
      localStorage.removeItem(key);
      return null;
    }
    
    return {
      totalSales: data.totalSales,
      totalNFTs: data.totalNFTs,
      followers: data.followers,
      totalVolume: data.totalVolume,
    };
  } catch {
    return null;
  }
}

/**
 * Set cached user stats in localStorage
 */
function setCachedUserStats(walletAddress: string, stats: UserStats): void {
  try {
    const key = `user-stats-${walletAddress.toLowerCase()}`;
    const data: CachedUserStats = {
      ...stats,
      cachedAt: Date.now(),
    };
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // localStorage might be full or disabled
  }
}

export function useUserStats(walletAddress: string) {
  // Get cached followers count from users table (instant)
  const { data: cachedDbData, isFetched: isCachedFetched } = useQuery({
    queryKey: ['user-cached-followers', walletAddress?.toLowerCase()],
    queryFn: async () => {
      if (!walletAddress) return null;
      
      const { data, error } = await supabase
        .from('users')
        .select('cached_followers_count, stats_last_updated_at')
        .ilike('wallet_address', walletAddress)
        .maybeSingle();
      
      if (error || !data) return null;
      
      return {
        followers: Number(data.cached_followers_count) || 0,
        cachedAt: data.stats_last_updated_at,
      };
    },
    enabled: !!walletAddress,
    staleTime: 60000,
  });

  const query = useQuery({
    queryKey: ['user-stats', walletAddress],
    queryFn: async (): Promise<UserStats> => {
      if (!walletAddress) {
        return { totalSales: 0, totalNFTs: 0, followers: 0, totalVolume: 0 };
      }

      // Get user profile first
      const { data: user } = await supabase
        .from('users')
        .select('id')
        .eq('wallet_address', walletAddress.toLowerCase())
        .single();

      if (!user) {
        return { totalSales: 0, totalNFTs: 0, followers: 0, totalVolume: 0 };
      }

      // Get NFT count from metadata
      const { count: nftCount } = await supabase
        .from('nft_metadata')
        .select('id', { count: 'exact' })
        .eq('owner_address', walletAddress.toLowerCase());

      // Get total volume from all activities (sum of all G values)
      const { data: volumeData } = await supabase
        .from('activities')
        .select('price')
        .or(`seller_address.ilike.${walletAddress},buyer_address.ilike.${walletAddress}`);

      const totalVolume = volumeData?.reduce((sum, activity) => sum + (Number(activity.price) || 0), 0) || 0;

      // Get sales count
      const { count: salesCount } = await supabase
        .from('activities')
        .select('id', { count: 'exact' })
        .eq('activity_type', 'sale')
        .ilike('seller_address', walletAddress);

      // Get real followers count
      const { count: followersCount } = await supabase
        .from('user_follows')
        .select('*', { count: 'exact', head: true })
        .eq('following_id', user.id);

      const stats = {
        totalSales: salesCount || 0,
        totalNFTs: nftCount || 0,
        followers: followersCount || 0,
        totalVolume: totalVolume
      };
      
      // Cache the result
      setCachedUserStats(walletAddress, stats);
      
      return stats;
    },
    enabled: !!walletAddress,
    staleTime: STATS_CACHE_TTL, // 5 minutes - matches cache TTL
    gcTime: 10 * 60 * 1000, // 10 minutes
  });

  // Get cached value for instant display
  const cachedStats = walletAddress ? getCachedUserStats(walletAddress) : null;
  
  // Get DB cached value (updated on-demand when profile viewed)
  const dbCachedFollowers = cachedDbData?.followers ?? 0;
  
  // Use fresh data if available, otherwise use DB cache, then localStorage cache
  const freshData = query.isFetched && query.data;
  const finalData = freshData 
    ? query.data 
    : (dbCachedFollowers > 0 
        ? { ...cachedStats, followers: dbCachedFollowers } 
        : cachedStats) 
      ?? { totalSales: 0, totalNFTs: 0, followers: 0, totalVolume: 0 };
  
  // Override query.data to return cached value while loading
  const queryWithCache = {
    ...query,
    data: finalData,
    isLoading: query.isFetching && !cachedStats && !cachedDbData,
  };

  // Set up real-time subscription for followers and activities updates
  useEffect(() => {
    if (!walletAddress) return;

    const channel = supabase
      .channel('user-stats-realtime')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_follows'
        },
        () => {
          query.refetch();
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'activities'
        },
        (payload) => {
          // Refetch when user makes a sale or receives money
          const activity = payload.new as any;
          if (
            activity.activity_type === 'sale' && 
            activity.seller_address?.toLowerCase() === walletAddress.toLowerCase()
          ) {
            query.refetch();
          } else if (
            activity.activity_type === 'purchase' &&
            activity.buyer_address?.toLowerCase() === walletAddress.toLowerCase()
          ) {
            query.refetch();
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [walletAddress, query]);

  return queryWithCache;
}