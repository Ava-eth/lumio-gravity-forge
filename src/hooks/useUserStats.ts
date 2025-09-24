import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface UserStats {
  totalSales: number;
  totalNFTs: number;
  followers: number;
  totalVolume: number;
}

export function useUserStats(walletAddress: string) {
  return useQuery({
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

      // For now, followers is a placeholder since we don't have a follow system
      const followers = Math.floor(Math.random() * 1000); // Replace with real follow count when implemented

      return {
        totalSales: marketplaceStats?.items_sold || 0,
        totalNFTs: nftCount || 0,
        followers,
        totalVolume: marketplaceStats?.total_sales_value || 0
      };
    },
    enabled: !!walletAddress
  });
}