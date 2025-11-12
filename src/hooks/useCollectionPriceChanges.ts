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
      // Return empty map as temporary fix - function not implemented yet
      console.warn('get_collection_price_changes function not implemented in database');
      return new Map<string, CollectionPriceChange>();
    },
    refetchInterval: 60000, // Refetch every 60 seconds
    staleTime: 45000, // Consider data fresh for 45 seconds
  });
}
