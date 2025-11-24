import { useQuery } from '@tanstack/react-query';

const INDEXER_BASE_URL = 'https://lumio-nft-api.possibleorieke.workers.dev/v1';

export interface ExternalCollectionStats {
  collection_address: string;
  collection_name: string;
  collection_image: string;
  floor_price: number;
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
  is_verified: boolean;
}

interface IndexerCollection {
  contract_address: string;
  name: string;
  symbol: string;
  contract_type: string;
  total_supply: number;
  is_verified: boolean;
  image_url: string | null;
  stats: {
    nft_count: number;
    unique_holders: number;
    listed_count: number;
  };
  first_seen_block: string;
  created_at: string;
}

interface IndexerResponse {
  success: boolean;
  data: {
    collections: IndexerCollection[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      total_pages: number;
      has_more: boolean;
    };
  };
  cached_at: string;
}

/**
 * Fetch external collections from Indexer API
 * These are Gravity blockchain NFT collections that can be listed on Open Marketplace
 */
export function useExternalCollections(page = 1, limit = 50, verifiedOnly = true) {
  return useQuery({
    queryKey: ['external-collections', page, limit, verifiedOnly],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        verified_only: verifiedOnly.toString(),
      });

      const response = await fetch(`${INDEXER_BASE_URL}/collections?${params}`);
      
      if (!response.ok) {
        throw new Error('Failed to fetch external collections');
      }
      
      const result: IndexerResponse = await response.json();
      
      if (!result.success) {
        throw new Error('Indexer returned error response');
      }

      // Transform indexer format to marketplace stats format
      const transformedCollections: ExternalCollectionStats[] = result.data.collections.map(col => ({
        collection_address: col.contract_address,
        collection_name: col.name,
        collection_image: col.image_url || '',
        floor_price: 0, // Will be populated when API adds Open Market integration
        total_volume: 0,
        volume_24h: 0,
        volume_7d: 0,
        volume_change_24h: 0,
        volume_change_7d: 0,
        total_supply: col.total_supply,
        total_holders: col.stats.unique_holders,
        total_sales: 0,
        listed_count: col.stats.listed_count,
        avg_price: 0,
        highest_sale: 0,
        is_verified: col.is_verified,
      }));

      return {
        collections: transformedCollections,
        pagination: result.data.pagination,
      };
    },
    staleTime: 30000, // 30 seconds
    refetchInterval: 60000, // Refetch every 60 seconds
  });
}

/**
 * Fetch a specific external collection by address
 */
export function useExternalCollection(collectionAddress: string | undefined) {
  return useQuery({
    queryKey: ['external-collection', collectionAddress?.toLowerCase()],
    queryFn: async () => {
      if (!collectionAddress) return null;

      const response = await fetch(
        `${INDEXER_BASE_URL}/collections/${collectionAddress}`
      );

      if (!response.ok) {
        if (response.status === 404) return null;
        throw new Error('Failed to fetch collection details');
      }

      const result = await response.json();

      if (!result.success) {
        throw new Error('Indexer returned error response');
      }

      const col = result.data;

      // Transform to marketplace stats format
      const stats: ExternalCollectionStats = {
        collection_address: col.contract_address,
        collection_name: col.name,
        collection_image: col.image_url || '',
        floor_price: col.stats?.floor_price || 0,
        total_volume: col.stats?.volume_24h || 0,
        volume_24h: col.stats?.volume_24h || 0,
        volume_7d: 0,
        volume_change_24h: 0,
        volume_change_7d: 0,
        total_supply: col.total_supply,
        total_holders: col.stats?.unique_holders || 0,
        total_sales: 0,
        listed_count: col.stats?.listed_count || 0,
        avg_price: 0,
        highest_sale: 0,
        is_verified: col.is_verified || false,
      };

      return stats;
    },
    enabled: !!collectionAddress,
    staleTime: 30000,
    refetchInterval: 60000,
  });
}
