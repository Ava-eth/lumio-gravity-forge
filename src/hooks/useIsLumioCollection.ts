import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/**
 * Hook to check if an NFT collection is from the Lumio Factory (V1 or V2)
 * Returns true if the collection was created via our factory, false if it's an external/public collection
 * 
 * ✅ Now uses database instead of blockchain RPC calls for instant results
 * 
 * Usage:
 * - true  -> Use Main Marketplace (2.5% fee, no listing fee)
 * - false -> Use Open Marketplace (5% fee, 2G listing fee)
 */
export function useIsLumioCollection(collectionAddress: string | undefined) {
  const { data, isLoading } = useQuery({
    queryKey: ['is-lumio-collection', collectionAddress?.toLowerCase()],
    queryFn: async () => {
      if (!collectionAddress) return { isLumio: false, exists: false };
      
      // Check marketplace_collections table for collection_type
      const { data: collection, error } = await supabase
        .from('marketplace_collections')
        .select('collection_type')
        .eq('collection_address', collectionAddress.toLowerCase())
        .single();
      
      if (error || !collection) {
        // Collection not in database - treat as external
        return { isLumio: false, exists: false };
      }
      
      return { 
        isLumio: collection.collection_type === 'lumio_factory',
        exists: true
      };
    },
    enabled: !!collectionAddress,
    staleTime: 5 * 60 * 1000, // 5 minutes - collection type rarely changes
    gcTime: 10 * 60 * 1000,
  });

  return {
    isLumioCollection: data?.isLumio ?? false,
    isLoading,
    // For backwards compatibility - not used much but kept for any edge cases
    deployedCollections: undefined,
  };
}
