import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

const DEBUG = import.meta.env.MODE === 'development' && false;

export interface MarketplaceCollection {
  collection_address: string;
  collection_name: string;
  collection_symbol: string | null;
  collection_image: string | null;
  banner_image: string | null;
  collection_type: 'lumio_factory' | 'external';
  floor_price: number;
  total_volume: number;
  volume_1h: number;
  volume_24h: number;
  volume_7d: number;
  volume_change_24h: number;
  volume_change_7d: number;
  total_supply: number;
  total_holders: number;
  unique_holders: number;
  total_sales: number;
  sales_1h: number;
  sales_24h: number;
  sales_7d: number;
  listed_count: number;
  avg_price: number;
  highest_sale: number;
  is_verified: boolean;
  is_featured: boolean;
  is_external: boolean;
  category: string | null;
  collection_page_priority: number;
  is_active: boolean;
  last_synced_at: string;
  deployer_address: string | null;
}

interface UseMarketplaceCollectionsOptions {
  sortField?: 'floor_price' | 'volume_24h' | 'volume_7d' | 'total_holders' | 'total_sales';
  sortDirection?: 'asc' | 'desc';
  filterCategory?: string | null;
  filterVerified?: boolean | null;
  limit?: number;
  offset?: number;
}

/**
 * Fetch collections from unified marketplace_collections table
 * ✅ Pre-sorted on database (3-tier: activity > priority > sort_field)
 * ✅ Pre-computed stats (no N+1 queries)
 * ✅ Single fast query with proper indexing
 * 
 * Replaces: useAllCollectionStats + client-side sorting
 */
export function useMarketplaceCollections({
  sortField = 'volume_24h',
  sortDirection = 'desc',
  filterCategory = null,
  filterVerified = null,
  limit = 100,
  offset = 0,
}: UseMarketplaceCollectionsOptions = {}) {
  return useQuery({
    queryKey: ['marketplace-collections', sortField, sortDirection, filterCategory, filterVerified, limit, offset],
    queryFn: async () => {
      DEBUG && console.log('🔍 Fetching marketplace collections with:', {
        sortField,
        sortDirection,
        filterCategory,
        filterVerified,
        limit,
        offset,
      });

      const { data, error } = await supabase.rpc('get_sorted_marketplace_collections', {
        sort_field: sortField,
        sort_direction: sortDirection,
        filter_category: filterCategory,
        filter_verified: filterVerified,
        limit_count: limit,
        offset_count: offset,
      });

      if (error) {
        console.error('❌ Error fetching marketplace collections:', error);
        throw error;
      }

      DEBUG && console.log(`✅ Fetched ${data?.length || 0} collections`);
      
      // Log collection type breakdown
      if (DEBUG && data) {
        const lumioCount = data.filter((c: MarketplaceCollection) => c.collection_type === 'lumio_factory').length;
        const externalCount = data.filter((c: MarketplaceCollection) => c.collection_type === 'external').length;
        const activeCount = data.filter((c: MarketplaceCollection) => c.is_active).length;
        console.log(`📊 Collections: ${lumioCount} Lumio, ${externalCount} External, ${activeCount} Active`);
      }

      return (data || []) as MarketplaceCollection[];
    },
    staleTime: 2 * 60 * 1000, // 2 minutes - stats are updated periodically
    gcTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: false,
  });
}

/**
 * Get a single collection by address
 */
export function useMarketplaceCollection(collectionAddress?: string) {
  return useQuery({
    queryKey: ['marketplace-collection', collectionAddress?.toLowerCase()],
    queryFn: async () => {
      if (!collectionAddress) return null;

      const { data, error } = await supabase
        .from('marketplace_collections')
        .select('*')
        .eq('collection_address', collectionAddress.toLowerCase())
        .single();

      if (error) {
        console.error('❌ Error fetching collection:', error);
        throw error;
      }

      return data as MarketplaceCollection;
    },
    enabled: !!collectionAddress,
    staleTime: 2 * 60 * 1000,
    gcTime: 5 * 60 * 1000,
  });
}
