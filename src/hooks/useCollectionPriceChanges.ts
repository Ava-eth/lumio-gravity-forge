import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface CollectionPriceChange {
  collection_address: string;
  price_change_1h: number;
  price_change_24h: number;
  price_change_7d: number;
}

/**
 * Fast, lightweight hook to fetch only price changes for collections
 * Much faster than useCollectionStatistics() which does full stats calculation
 */
export function useCollectionPriceChanges() {
  return useQuery({
    queryKey: ['collection-price-changes'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_collection_price_changes');
      
      if (error) {
        console.error('Error fetching price changes:', error);
        return new Map<string, CollectionPriceChange>();
      }

      // Convert array to Map for O(1) lookups
      const priceMap = new Map<string, CollectionPriceChange>();
      
      if (data) {
        data.forEach((item: CollectionPriceChange) => {
          priceMap.set(item.collection_address.toLowerCase(), item);
        });
      }
      
      return priceMap;
    },
    refetchInterval: 60000, // Refetch every 60 seconds
    staleTime: 45000, // Consider data fresh for 45 seconds
  });
}
