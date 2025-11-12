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
        // Return empty map on error to prevent breaking the UI
        return new Map<string, CollectionPriceChange>();
      }
      
      // Convert array to Map for fast lookups by collection address
      const priceChangesMap = new Map<string, CollectionPriceChange>();
      (data || []).forEach((item: any) => {
        priceChangesMap.set(item.collection_address.toLowerCase(), {
          collection_address: item.collection_address,
          price_change_1h: Number(item.price_change_1h || 0),
          price_change_24h: Number(item.price_change_24h || 0),
          price_change_7d: Number(item.price_change_7d || 0),
        });
      });
      
      return priceChangesMap;
    },
    refetchInterval: 60000, // Refetch every 60 seconds
    staleTime: 45000, // Consider data fresh for 45 seconds
  });
}
