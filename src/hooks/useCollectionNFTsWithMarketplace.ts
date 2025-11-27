import { useQuery } from '@tanstack/react-query';
import { usePublicClient } from 'wagmi';
import { useCollectionNFTs, CollectionNFT } from './useCollectionNFTs';
import { useExternalCollectionMarketplaceItems } from './useExternalMarketplaceItems';

// ERC721 minimal ABI for tokenURI
const ERC721_ABI = [
  {
    inputs: [{ internalType: 'uint256', name: 'tokenId', type: 'uint256' }],
    name: 'tokenURI',
    outputs: [{ internalType: 'string', name: '', type: 'string' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const;

// Helper to convert IPFS URLs
const convertIpfsUrl = (url: string | null | undefined): string | null => {
  if (!url) return null;
  if (url.startsWith('ipfs://')) {
    return url.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/');
  }
  return url;
};

export interface EnrichedCollectionNFT extends CollectionNFT {
  // External marketplace data
  externalListing?: {
    price: string | number;
    listing_type: 'fixed' | 'auction';
    listing_status: 'active' | 'sold' | 'cancelled';
    seller_address: string;
    is_active: boolean;
    transaction_hash: string;
  };
  // Combined listing status (from both Lumio marketplace and external)
  hasActiveListing: boolean;
  listingPrice?: string; // Formatted price string
}

/**
 * Enhanced version of useCollectionNFTs that merges external marketplace data
 * This allows us to display "Buy Now" buttons for external collection NFTs
 */
export const useCollectionNFTsWithMarketplace = (collectionAddress: string | undefined) => {
  const publicClient = usePublicClient();
  
  // Get base NFT data from indexer
  const {
    data: nfts = [],
    isLoading: nftsLoading,
    isLoadingMore,
    refetch: refetchNFTs,
  } = useCollectionNFTs(collectionAddress);

  // Get external marketplace listings for this collection
  const {
    data: marketplaceItems = [],
    isLoading: marketplaceLoading,
  } = useExternalCollectionMarketplaceItems(collectionAddress);
  
  // Helper function to fetch metadata for a single NFT
  const fetchNFTMetadata = async (tokenId: number): Promise<{ name?: string; image_url?: string } | null> => {
    if (!publicClient || !collectionAddress) return null;
    
    try {
      const tokenURI = await publicClient.readContract({
        address: collectionAddress as `0x${string}`,
        abi: ERC721_ABI,
        functionName: 'tokenURI',
        args: [BigInt(tokenId)],
      } as any) as string;
      
      if (!tokenURI) return null;
      
      const httpUrl = convertIpfsUrl(tokenURI);
      if (!httpUrl) return null;
      
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      
      const response = await fetch(httpUrl, { signal: controller.signal });
      clearTimeout(timeout);
      
      if (!response.ok) return null;
      
      const metadata = await response.json();
      return {
        name: metadata.name,
        image_url: convertIpfsUrl(metadata.image),
      };
    } catch (error) {
      console.error(`Error fetching metadata for token ${tokenId}:`, error);
      return null;
    }
  };

  // Merge the data
  const query = useQuery({
    queryKey: ['collection-nfts-with-marketplace', collectionAddress, nfts.length, marketplaceItems.length],
    queryFn: async (): Promise<EnrichedCollectionNFT[]> => {
      console.log(`🔗 Enriching ${nfts.length} NFTs with marketplace data (${marketplaceItems.length} listings)`);

      // Create a lookup map for marketplace items
      const marketplaceMap = new Map<string, typeof marketplaceItems[0]>();
      marketplaceItems.forEach(item => {
        const key = `${item.collection_address.toLowerCase()}_${item.token_id}`;
        // Only add if active
        if (item.is_active) {
          marketplaceMap.set(key, item);
        }
      });

      // Track which marketplace items have been matched to NFTs
      const matchedMarketplaceKeys = new Set<string>();

      // Enrich each NFT from indexer
      const enrichedNFTs: EnrichedCollectionNFT[] = nfts.map(nft => {
        const key = `${nft.collection_address.toLowerCase()}_${nft.token_id}`;
        const externalListing = marketplaceMap.get(key);
        
        if (externalListing) {
          matchedMarketplaceKeys.add(key);
        }

        // Determine if NFT has any active listing (Lumio or external)
        const hasLumioListing = nft.isListed || nft.isAuction;
        const hasExternalListing = !!externalListing;
        const hasActiveListing = hasLumioListing || hasExternalListing;

        // Get the listing price (prioritize external if available)
        let listingPrice: string | undefined;
        if (externalListing) {
          listingPrice = String(externalListing.price);
        } else if (nft.isListed && nft.price) {
          // Convert bigint to string for Lumio listings
          listingPrice = (Number(nft.price) / 1e18).toString();
        } else if (nft.isAuction && nft.minBid) {
          listingPrice = (Number(nft.minBid) / 1e18).toString();
        }

        return {
          ...nft,
          externalListing: externalListing ? {
            price: externalListing.price,
            listing_type: externalListing.listing_type,
            listing_status: externalListing.listing_status,
            seller_address: externalListing.seller_address,
            is_active: externalListing.is_active,
            transaction_hash: externalListing.transaction_hash,
          } : undefined,
          hasActiveListing,
          listingPrice,
        };
      });

      // Add marketplace-only NFTs (listed but not in indexer data) with metadata fetching
      const marketplaceOnlyNFTs: EnrichedCollectionNFT[] = await Promise.all(
        marketplaceItems
          .filter(item => {
            const key = `${item.collection_address.toLowerCase()}_${item.token_id}`;
            return item.is_active && !matchedMarketplaceKeys.has(key);
          })
          .map(async item => {
            console.log(`➕ Adding marketplace-only NFT: token ${item.token_id}`);
            
            // Try to fetch metadata from blockchain
            const metadata = await fetchNFTMetadata(parseInt(item.token_id));
            
            return {
              collection_address: item.collection_address.toLowerCase(),
              token_id: parseInt(item.token_id),
              name: metadata?.name || `NFT #${item.token_id}`,
              description: null,
              image_url: metadata?.image_url || null,
              owner_address: item.seller_address,
              attributes: [],
              isListed: false,
              isAuction: false,
              externalListing: {
                price: item.price,
                listing_type: item.listing_type,
                listing_status: item.listing_status,
                seller_address: item.seller_address,
                is_active: item.is_active,
                transaction_hash: item.transaction_hash,
              },
              hasActiveListing: true,
              listingPrice: String(item.price),
            } as EnrichedCollectionNFT;
          })
      );

      const allNFTs = [...enrichedNFTs, ...marketplaceOnlyNFTs];
      console.log(`✅ Total NFTs: ${allNFTs.length} (${enrichedNFTs.length} from indexer + ${marketplaceOnlyNFTs.length} marketplace-only), ${allNFTs.filter(n => n.hasActiveListing).length} with active listings`);
      return allNFTs;
    },
    enabled: !!collectionAddress && (nfts.length > 0 || marketplaceItems.length > 0),
    staleTime: 2 * 60 * 1000, // 2 minutes
    refetchInterval: 2 * 60 * 1000, // Auto-refresh every 2 minutes
  });

  return {
    data: query.data || [],
    isLoading: nftsLoading || marketplaceLoading || query.isLoading,
    isLoadingMore,
    refetch: async () => {
      await refetchNFTs();
      await query.refetch();
    },
  };
};

/**
 * Hook to get only NFTs with active listings (for "Buy Now" sections)
 */
export const useCollectionListedNFTs = (collectionAddress: string | undefined) => {
  const { data, isLoading, isLoadingMore, refetch } = useCollectionNFTsWithMarketplace(collectionAddress);

  return {
    data: data.filter(nft => nft.hasActiveListing),
    isLoading,
    isLoadingMore,
    refetch,
  };
};

/**
 * Hook to get only NFTs without active listings
 */
export const useCollectionUnlistedNFTs = (collectionAddress: string | undefined) => {
  const { data, isLoading, isLoadingMore, refetch } = useCollectionNFTsWithMarketplace(collectionAddress);

  return {
    data: data.filter(nft => !nft.hasActiveListing),
    isLoading,
    isLoadingMore,
    refetch,
  };
};
