import { useQuery } from '@tanstack/react-query';
import { createPublicClient, http } from 'viem';
import { gravityChain } from '@/config/wagmi';
import { useState, useEffect } from 'react';

const INDEXER_BASE_URL = 'https://lumio-nft-api.possibleorieke.workers.dev/v1';

// Create public client for RPC calls
const publicClient = createPublicClient({
  chain: gravityChain,
  transport: http('https://rpc.gravity.xyz'),
});

// ERC721 minimal ABI for tokenURI
const ERC721_ABI = [
  {
    inputs: [{ internalType: 'uint256', name: 'tokenId', type: 'uint256' }],
    name: 'tokenURI',
    outputs: [{ internalType: 'string', name: '', type: 'string' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'totalSupply',
    outputs: [{ internalType: 'uint256', name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const;

// Helper to convert IPFS URLs to HTTP gateway URLs
const convertIpfsUrl = (url: string | null | undefined): string | null => {
  if (!url) return null;
  if (url.startsWith('ipfs://')) {
    return url.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/');
  }
  return url;
};

/**
 * Fetch NFT metadata from tokenURI via RPC call
 */
async function fetchNFTMetadataViaRPC(
  collectionAddress: string,
  tokenId: number
): Promise<string> {
  try {
    // Get tokenURI from contract
    const tokenURI = await publicClient.readContract({
      address: collectionAddress as `0x${string}`,
      abi: ERC721_ABI,
      functionName: 'tokenURI',
      args: [BigInt(tokenId)],
    } as any) as string;

    if (!tokenURI) return '';

    // Convert IPFS URL if needed
    const metadataUrl = convertIpfsUrl(tokenURI) || tokenURI;

    // Fetch metadata JSON
    const metadataResponse = await fetch(metadataUrl);
    if (!metadataResponse.ok) return '';

    const metadata = await metadataResponse.json();
    return convertIpfsUrl(metadata.image) || '';
  } catch (error) {
    console.error(`Error fetching NFT metadata via RPC for token ${tokenId}:`, error);
    return '';
  }
}

/**
 * Fetch the first NFT's image from a collection to use as fallback collection image
 * First tries indexer, then falls back to RPC if needed
 */
async function fetchFirstNFTImage(collectionAddress: string): Promise<string> {
  try {
    // Try indexer first
    const response = await fetch(
      `${INDEXER_BASE_URL}/collection/${collectionAddress}/index?page=1&limit=1`
    );
    
    if (response.ok) {
      const result = await response.json();
      const responseData = result.success ? result.data : result;
      const nftsArray = responseData.nfts || [];
      
      if (nftsArray.length > 0) {
        const firstNFT = nftsArray[0];
        const imageUrl = firstNFT.image_url || firstNFT.image;
        const convertedUrl = convertIpfsUrl(imageUrl);
        
        // If we have a valid image URL from indexer, use it
        if (convertedUrl) {
          return convertedUrl;
        }
      }
    }

    // Fallback to RPC: Try to fetch tokenURI for token ID 0 or 1
    console.log(`Falling back to RPC for collection: ${collectionAddress}`);
    
    // Try token ID 1 first (most common starting point)
    let imageUrl = await fetchNFTMetadataViaRPC(collectionAddress, 1);
    
    // If token 1 fails, try token 0
    if (!imageUrl) {
      imageUrl = await fetchNFTMetadataViaRPC(collectionAddress, 0);
    }
    
    return imageUrl;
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
  const [enrichedCollections, setEnrichedCollections] = useState<ExternalCollectionStats[]>([]);

  const query = useQuery({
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
      // Return immediately with indexer images, don't block on RPC
      const transformedCollections: ExternalCollectionStats[] = filteredCollections.map(col => {
        const collectionImage = convertIpfsUrl(col.image_url) || '';
        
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
      });

      // Initialize enriched collections
      setEnrichedCollections(transformedCollections);

      // Enrich missing images in background (non-blocking)
      setTimeout(() => {
        enrichCollectionImages(transformedCollections);
      }, 0);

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
    staleTime: 5 * 60 * 1000, // 5 minutes - longer cache since RPC calls are expensive
    gcTime: 10 * 60 * 1000, // Keep in cache for 10 minutes
    refetchOnWindowFocus: false, // Don't refetch on window focus
  });

  // Background enrichment function
  const enrichCollectionImages = async (collections: ExternalCollectionStats[]) => {
    const collectionsNeedingImages = collections.filter(col => !col.collection_image);
    
    if (collectionsNeedingImages.length === 0) return;

    console.log(`🖼️ Enriching ${collectionsNeedingImages.length} collections with missing images...`);

    // Process in batches to avoid overwhelming RPC
    const BATCH_SIZE = 3;
    
    for (let i = 0; i < collectionsNeedingImages.length; i += BATCH_SIZE) {
      const batch = collectionsNeedingImages.slice(i, i + BATCH_SIZE);
      
      const batchResults = await Promise.all(
        batch.map(async (col) => {
          try {
            const image = await fetchFirstNFTImage(col.collection_address);
            return { address: col.collection_address, image };
          } catch (error) {
            return { address: col.collection_address, image: '' };
          }
        })
      );

      // Update enriched collections state
      setEnrichedCollections(prev => {
        const updated = [...prev];
        batchResults.forEach(result => {
          if (result.image) {
            const index = updated.findIndex(c => c.collection_address === result.address);
            if (index !== -1) {
              updated[index] = {
                ...updated[index],
                collection_image: result.image,
              };
            }
          }
        });
        return updated;
      });

      // Small delay between batches
      if (i + BATCH_SIZE < collectionsNeedingImages.length) {
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }

    console.log(`✅ Enriched collections with blockchain images`);
  };

  return {
    ...query,
    data: enrichedCollections.length > 0 
      ? { collections: enrichedCollections, pagination: query.data?.pagination || { page, limit, total: 0, total_pages: 1, has_more: false } }
      : query.data,
  };
}

/**
 * Optional hook to lazy-load collection image via RPC fallback
 * Only use this for individual collections that need image fallback
 * Don't use this in lists to avoid performance issues
 */
export function useCollectionImageFallback(
  collectionAddress: string | undefined,
  currentImage: string | undefined
) {
  return useQuery({
    queryKey: ['collection-image-fallback', collectionAddress?.toLowerCase()],
    queryFn: async () => {
      if (!collectionAddress) return null;
      
      // Only fetch if we don't already have an image
      if (currentImage) return currentImage;
      
      return await fetchFirstNFTImage(collectionAddress);
    },
    enabled: !!collectionAddress && !currentImage,
    staleTime: Infinity, // Cache forever once we have it
    retry: 1, // Only retry once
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

      // Return indexer image immediately - use lazy hook for RPC fallback if needed
      const collectionImage = convertIpfsUrl(col.image_url) || '';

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
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes in cache
    refetchOnWindowFocus: false,
  });
}
