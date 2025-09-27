import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWallet } from './useWallet';

export interface FollowedContent {
  nft_id: string;
  nft_name: string;
  nft_description: string;
  nft_image_url: string;
  nft_attributes: any;
  creator_wallet: string;
  creator_display_name: string;
  creator_avatar_url: string;
  created_at: string;
  price: number;
  is_listed: boolean;
}

export function useFollowedContent() {
  const { address } = useWallet();

  return useQuery({
    queryKey: ['followed-content', address],
    queryFn: async (): Promise<FollowedContent[]> => {
      if (!address) return [];

      const { data, error } = await supabase
        .rpc('get_followed_creators_content', {
          user_wallet: address
        });

      if (error) throw error;
      return data || [];
    },
    enabled: !!address
  });
}