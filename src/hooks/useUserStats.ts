import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useEffect } from 'react';

export interface UserStats {
  totalSales: number;
  totalPurchases: number;
  totalNFTs: number;
  followers: number;
  totalVolume: number;
  salesVolume: number;
  purchaseVolume: number;
  averageSalePrice: number;
  collectionsDeployed: number;
  isVerifiedCreator: boolean;
}

export function useUserStats(walletAddress: string) {
  const query = useQuery({
    queryKey: ['user-stats', walletAddress],
    queryFn: async (): Promise<UserStats> => {
      if (!walletAddress) {
        return { 
          totalSales: 0, 
          totalPurchases: 0,
          totalNFTs: 0, 
          followers: 0, 
          totalVolume: 0,
          salesVolume: 0,
          purchaseVolume: 0,
          averageSalePrice: 0,
          collectionsDeployed: 0,
          isVerifiedCreator: false
        };
      }

      // Get user profile first
      const { data: user } = await supabase
        .from('users')
        .select('id')
        .eq('wallet_address', walletAddress.toLowerCase())
        .single();

      if (!user) {
        return { 
          totalSales: 0, 
          totalPurchases: 0,
          totalNFTs: 0, 
          followers: 0, 
          totalVolume: 0,
          salesVolume: 0,
          purchaseVolume: 0,
          averageSalePrice: 0,
          collectionsDeployed: 0,
          isVerifiedCreator: false
        };
      }

      // Get comprehensive stats from the new function
      const { data: stats, error } = await supabase
        .rpc('get_user_stats', { user_wallet: walletAddress.toLowerCase() })
        .single();

      if (error) {
        console.error('Error fetching user stats:', error);
      }

      // Get NFT count from nft_metadata
      const { count: nftCount } = await supabase
        .from('nft_metadata')
        .select('id', { count: 'exact' })
        .eq('owner_address', walletAddress.toLowerCase());

      // Get real followers count
      const { count: followersCount } = await supabase
        .from('user_follows')
        .select('id', { count: 'exact' })
        .eq('following_id', user.id);

      return {
        totalSales: Number(stats?.total_sales_count || 0),
        totalPurchases: Number(stats?.total_purchases_count || 0),
        totalNFTs: nftCount || 0,
        followers: followersCount || 0,
        totalVolume: Number(stats?.total_volume || 0),
        salesVolume: Number(stats?.total_sales_volume || 0),
        purchaseVolume: Number(stats?.total_purchase_volume || 0),
        averageSalePrice: Number(stats?.average_sale_price || 0),
        collectionsDeployed: Number(stats?.collections_deployed || 0),
        isVerifiedCreator: stats?.is_verified_creator || false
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