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
      
      return [];

      /* Original query that used nfts table:
      const { data, error } = await supabase
        .from('nfts')
        .select(`
          id,
          name,
          description,
          image_url,
          attributes,
          created_at,
          price,
          is_listed,
          users!creator_id (
            wallet_address,
            display_name,
            avatar_url
          )
        `)
        .in('creator_id', followingIds)
        .order('created_at', { ascending: false });

      if (error) throw error;
      */

      return data?.map(nft => ({
        nft_id: nft.id,
        nft_name: nft.name,
        nft_description: nft.description || '',
        nft_image_url: nft.image_url,
        nft_attributes: nft.attributes,
        creator_wallet: (nft.users as any)?.wallet_address || '',
        creator_display_name: (nft.users as any)?.display_name || '',
        creator_avatar_url: (nft.users as any)?.avatar_url || '',
        created_at: nft.created_at,
        price: nft.price || 0,
        is_listed: nft.is_listed || false
      })) || [];
    },
    enabled: following.length > 0
  });
}