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

      return {
        totalSales: salesCount || 0,
        totalNFTs: nftCount || 0,
        followers: followersCount || 0,
        totalVolume: totalVolume
      };
    },
    enabled: !!walletAddress,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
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

  return query;
}