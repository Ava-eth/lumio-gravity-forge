import { useQuery } from '@tanstack/react-query';
import { useCollectionNFTs, CollectionNFT } from './useCollectionNFTs';
import { useExternalCollectionMarketplaceItems } from './useExternalMarketplaceItems';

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

      // Enrich each NFT
      const enrichedNFTs: EnrichedCollectionNFT[] = nfts.map(nft => {
        const key = `${nft.collection_address.toLowerCase()}_${nft.token_id}`;
        const externalListing = marketplaceMap.get(key);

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

      console.log(`✅ Enriched NFTs: ${enrichedNFTs.filter(n => n.hasActiveListing).length} with active listings`);
      return enrichedNFTs;
    },
    enabled: !!collectionAddress && nfts.length > 0,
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
