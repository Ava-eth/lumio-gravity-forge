import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useEffect } from 'react';

export interface UserStats {
  totalSales: number;
  totalNFTs: number;
  followers: number;
  totalVolume: number;
}

export function useUserStats(walletAddress: string) {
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
        .eq('wallet_address', walletAddress)
        .single();

      if (!user) {
        return { totalSales: 0, totalNFTs: 0, followers: 0, totalVolume: 0 };
      }

      // Get NFT count
      const { count: nftCount } = await supabase
        .from('nfts')
        .select('id', { count: 'exact' })
        .eq('creator_id', user.id);

      // Get marketplace stats
      const { data: marketplaceStats } = await supabase
        .rpc('get_user_marketplace_stats', { user_wallet: walletAddress })
        .single();

      // Get real followers count
      const { count: followersCount } = await supabase
        .from('user_follows')
        .select('id', { count: 'exact' })
        .eq('following_id', user.id);

      return {
        totalSales: marketplaceStats?.items_sold || 0,
        totalNFTs: nftCount || 0,
        followers: followersCount || 0,
        totalVolume: marketplaceStats?.total_sales_value || 0
      };
    },
    enabled: !!walletAddress
  });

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
        () => {
          // Refetch when new sales/purchases happen
          query.refetch();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [walletAddress, query]);

  return query;
}