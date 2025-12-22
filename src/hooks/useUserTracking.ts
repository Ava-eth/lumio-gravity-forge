import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useEffect } from 'react';

const DEBUG = import.meta.env.DEV && false;

export interface UserTrackingData {
  user_id: string;
  wallet_address: string;
  display_name: string | null;
  user_joined_at: string;
  total_collections_deployed: number;
  deployed_collection_names: string[] | null;
  last_deploy_time: string | null;
  total_mints: number;
  collections_minted_from: number;
  last_mint_time: string | null;
  total_listings: number;
  collections_listed_from: number;
  last_list_time: string | null;
  total_purchases: number;
  total_spent: number;
  collections_bought_from: number;
  last_purchase_time: string | null;
  total_sales: number;
  total_earned: number;
  collections_sold_from: number;
  last_sale_time: string | null;
  total_auctions_started: number;
  collections_auctioned: number;
  last_auction_start_time: string | null;
  total_auctions_won: number;
  total_auction_spent: number;
  last_auction_won_time: string | null;
  last_activity_time: string | null;
}

interface UseUserTrackingParams {
  limit?: number;
  offset?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'ASC' | 'DESC';
  enabled?: boolean;
}

export function useUserTracking({
  limit = 100,
  offset = 0,
  search = null,
  sortBy = 'last_activity_time',
  sortOrder = 'DESC',
  enabled = true
}: UseUserTrackingParams = {}) {
  
  // Fetch user tracking data
  const {
    data: trackingData = [],
    isLoading,
    error,
    refetch
  } = useQuery({
    queryKey: ['user-tracking', limit, offset, search, sortBy, sortOrder],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_user_tracking_analytics' as any, {
        p_limit: limit,
        p_offset: offset,
        p_search: search,
        p_sort_by: sortBy,
        p_sort_order: sortOrder
      });

      if (error) {
        DEBUG && console.error('Error fetching user tracking:', error);
        throw error;
      }

      return ((data || []) as unknown) as UserTrackingData[];
    },
    enabled,
    staleTime: 3500000,
    refetchInterval: 3600000, // 1 hour
  });

  // Real-time subscription to activities table
  useEffect(() => {
    if (!enabled) return;

    DEBUG && console.log('🔴 Setting up real-time user tracking listener');

    const channel = supabase
      .channel('user-tracking-realtime')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'activities'
      }, async (payload) => {
        DEBUG && console.log('🔴 New activity detected, refreshing tracking data:', payload);
        
        // Refresh the materialized view
        await supabase.rpc('refresh_user_tracking_analytics' as any);
        
        // Refetch the data
        refetch();
      })
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'user_contracts'
      }, async (payload) => {
        DEBUG && console.log('🔴 New contract deployed, refreshing tracking data:', payload);
        
        // Refresh the materialized view
        await supabase.rpc('refresh_user_tracking_analytics' as any);
        
        // Refetch the data
        refetch();
      })
      .subscribe();

    return () => {
      DEBUG && console.log('🔴 Cleaning up user tracking listener');
      supabase.removeChannel(channel);
    };
  }, [enabled, refetch]);

  // Manual refresh function
  const refreshTracking = async () => {
    await supabase.rpc('refresh_user_tracking_analytics' as any);
    await refetch();
  };

  return {
    trackingData,
    isLoading,
    error,
    refetch: refreshTracking
  };
}

// Hook for individual tab data
export function useUserTrackingByType(
  type: 'collections' | 'mints' | 'listings' | 'purchases' | 'sales' | 'auctions_started' | 'auctions_won',
  params: UseUserTrackingParams = {}
) {
  const sortByMap = {
    collections: 'total_collections_deployed',
    mints: 'total_mints',
    listings: 'total_listings',
    purchases: 'total_purchases',
    sales: 'total_sales',
    auctions_started: 'total_auctions_started',
    auctions_won: 'total_auctions_won'
  };

  return useUserTracking({
    ...params,
    sortBy: params.sortBy || sortByMap[type],
  });
}
