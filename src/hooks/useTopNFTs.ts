import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface TopNFT {
  nft_id: string;
  nft_name: string;
  nft_description: string;
  nft_image_url: string;
  nft_attributes: any;
  creator_wallet: string;
  creator_display_name: string;
  creator_avatar_url: string;
  metric_value: number;
  price: number;
  is_listed: boolean;
}

export function useTopNFTs(metricType: 'most_liked' | 'most_viewed' | 'most_bought' | 'recent' = 'recent', limit = 20) {
  return useQuery({
    queryKey: ['top-nfts', metricType, limit],
    queryFn: async (): Promise<TopNFT[]> => {
      const { data, error } = await supabase
        .rpc('get_top_nfts_by_metric', {
          metric_type: metricType,
          limit_count: limit
        });

      if (error) throw error;
      return data || [];
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });
}