import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface CollectionStatistics {
  collection_address: string;
  collection_name: string;
  collection_image: string;
  floor_price: number;
  price_change_1h: number;
  price_change_24h: number;
  price_change_7d: number;
  price_change_30d: number;
  total_volume: number;
  total_supply: number;
  total_holders: number;
  listed_count: number;
  is_verified?: boolean; // Optional field for verified collections
}

export function useCollectionStatistics() {
  return useQuery({
    queryKey: ['collection-statistics'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_collection_statistics');
      
      if (error) {
        console.error('Error fetching collection statistics:', error);
        throw error;
      }
      
      return ((data || []) as unknown) as CollectionStatistics[];
    },
    refetchInterval: 30000, // Refetch every 30 seconds for real-time updates
    staleTime: 20000, // Consider data fresh for 20 seconds
  });
}