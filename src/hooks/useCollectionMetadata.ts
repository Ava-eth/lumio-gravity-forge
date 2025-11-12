import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { convertImgurUrl } from '@/lib/imgurUtils';

export interface CollectionMetadata {
  contract_address: string;
  display_image: string | null;
  is_verified: boolean;
}

/**
 * Fetch collection metadata (display_image, is_verified) from database
 * This complements the on-chain data from useAllCollectionStats
 */
export function useCollectionMetadata() {
  return useQuery({
    queryKey: ['collection-metadata'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('user_contracts')
        .select('contract_address, display_image, is_verified');
      
      if (error) {
        console.error('Error fetching collection metadata:', error);
        throw error;
      }
      
      // Convert array to Map for fast lookups by collection address
      const metadataMap = new Map<string, CollectionMetadata>();
      (data || []).forEach((item) => {
        metadataMap.set(item.contract_address.toLowerCase(), {
          contract_address: item.contract_address,
          display_image: convertImgurUrl(item.display_image), // Convert Imgur URLs
          is_verified: item.is_verified || false,
        });
      });
      
      return metadataMap;
    },
    refetchInterval: 120000, // Refetch every 2 minutes (metadata doesn't change often)
    staleTime: 60000, // Consider data fresh for 1 minute
  });
}
