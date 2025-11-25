import { useQuery } from '@tanstack/react-query';

const INDEXER_BASE_URL = 'https://lumio-nft-api.possibleorieke.workers.dev/v1';

// Helper to convert IPFS URLs to HTTP gateway URLs
const convertIpfsUrl = (url: string | null | undefined): string | null => {
  if (!url) return null;
  if (url.startsWith('ipfs://')) {
    return url.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/');
  }
  return url;
};

/**
 * Fetch the first NFT's image from a collection to use as fallback collection image
 */
async function fetchFirstNFTImage(collectionAddress: string): Promise<string> {
  try {
    const response = await fetch(
      `${INDEXER_BASE_URL}/collection/${collectionAddress}/index?page=1&limit=1`
    );
    
    if (!response.ok) return '';
    
    const result = await response.json();
    const responseData = result.success ? result.data : result;
    const nftsArray = responseData.nfts || [];
    
    if (nftsArray.length > 0) {
      const firstNFT = nftsArray[0];
      const imageUrl = firstNFT.image_url || firstNFT.image;
      return convertIpfsUrl(imageUrl) || '';
    }
    
    return '';
  } catch (error) {
    console.error('Error fetching first NFT image:', error);
    return '';
  }
}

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
  is_verified?: boolean;
  image_url?: string | null;
  stats?: {
    nft_count: number;
    unique_holders: number;
    listed_count: number;
  };
  first_seen_block?: string;
  created_at?: string;
}

type IndexerCollectionsResponse = IndexerCollection[];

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
      
      const collections: IndexerCollectionsResponse = await response.json();

      // Filter out Invalid/Spam collections if verifiedOnly is true
      const filteredCollections = verifiedOnly 
        ? collections.filter(col => col.name !== 'Invalid/Spam')
        : collections;

      // Transform indexer format to marketplace stats format
      // For collections without images, fetch the first NFT's image as fallback
      const transformedCollections: ExternalCollectionStats[] = await Promise.all(
        filteredCollections.map(async (col) => {
          let collectionImage = convertIpfsUrl(col.image_url) || '';
          
          // If no collection image, use first NFT's image as fallback
          if (!collectionImage) {
            collectionImage = await fetchFirstNFTImage(col.contract_address);
          }
          
          return {
            collection_address: col.contract_address,
            collection_name: col.name,
            collection_image: collectionImage,
            floor_price: 0,
            total_volume: 0,
            volume_24h: 0,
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
        })
      );

      return {
        collections: transformedCollections,
        pagination: {
          page,
          limit,
          total: transformedCollections.length,
          total_pages: 1,
          has_more: false,
        },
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
        `${INDEXER_BASE_URL}/collection/${collectionAddress}`
      );

      if (!response.ok) {
        if (response.status === 404) return null;
        throw new Error('Failed to fetch collection details');
      }

      const col: IndexerCollection = await response.json();

      // Get collection image with fallback to first NFT's image
      let collectionImage = convertIpfsUrl(col.image_url) || '';
      if (!collectionImage) {
        collectionImage = await fetchFirstNFTImage(col.contract_address);
      }

      // Transform to marketplace stats format
      const stats: ExternalCollectionStats = {
        collection_address: col.contract_address,
        collection_name: col.name,
        collection_image: collectionImage,
        floor_price: 0,
        total_volume: 0,
        volume_24h: 0,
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
