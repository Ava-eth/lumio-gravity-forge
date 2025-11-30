import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface CollectionPriceChange {
  collection_address: string;
  price_change_1h: number;
  price_change_24h: number;
  price_change_7d: number;
}

/**
 * Hook to fetch price changes for collections from the database
 * Returns a Map for fast lookups by collection address
 */
export function useCollectionPriceChanges() {
  return useQuery({
    queryKey: ['collection-price-changes'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_collection_price_changes');
      
      if (error) {
        console.error('Error fetching collection price changes:', error);
        // Return empty map on error instead of throwing
        return new Map<string, CollectionPriceChange>();
      }
      
      // Create a Map for O(1) lookups
      const priceChangesMap = new Map<string, CollectionPriceChange>();
      
      if (data && Array.isArray(data)) {
        data.forEach((item: CollectionPriceChange) => {
          priceChangesMap.set(item.collection_address.toLowerCase(), item);
        });
      }
      
      return priceChangesMap;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchInterval: 5 * 60 * 1000, // Refetch every 5 minutes
  });
}
