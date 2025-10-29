import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface CollectionStatistics {
  collection_address: string;
  collection_name: string;
  collection_image: string;
  floor_price: number;
  floor_change_24h: number;
  floor_change_12h: number;
  floor_change_3h: number;
  total_volume: number;
  volume_24h: number;
  volume_7d: number;
  volume_change_24h: number;
  volume_change_7d: number;
  total_supply: number;
  total_holders: number;
  total_sales: number;
  listed_count: number;
  avg_price: number;
  highest_sale: number;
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
      
      return (data || []) as CollectionStatistics[];
    },
    refetchInterval: 30000, // Refetch every 30 seconds for dynamic updates
    staleTime: 20000, // Consider data fresh for 20 seconds
  });
}
