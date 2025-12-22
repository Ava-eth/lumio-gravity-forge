import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useSecureFollowData } from './useSecureUserData';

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
  const { following } = useSecureFollowData();

  return useQuery({
    queryKey: ['followed-content', following],
    queryFn: async (): Promise<FollowedContent[]> => {
      if (!following?.length) return [];

      // Note: nft_metadata doesn't have creator_id (blockchain-synced table)
      // This feature may need to be redesigned to use user_contracts instead
      // For now, return empty array as nft_metadata doesn't track creators
      
      // TODO: Redesign to fetch from user_contracts and join with nft_metadata
      // const followingIds = following.map(f => f.following_id);
      
      // TODO: Redesign to fetch from user_contracts and join with nft_metadata
      return [];
    },
    enabled: following.length > 0,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });
}