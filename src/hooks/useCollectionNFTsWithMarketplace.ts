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
    list_id?: number | null;
  };
  // Combined listing status (from both Lumio marketplace and external)
  hasActiveListing: boolean;
  listingPrice?: string; // Formatted price string
}

/**
 * Enhanced version of useCollectionNFTs that merges external marketplace data
 * This allows us to display "Buy Now" buttons for external collection NFTs
 */
export const useCollectionNFTsWithMarketplace = (collectionAddress: string | undefined, isLumioCollection?: boolean) => {
  // Get base NFT data from indexer
  const {
    data: nfts = [],
    isLoading: nftsLoading,
    isLoadingMore,
    refetch: refetchNFTs,
  } = useCollectionNFTs(collectionAddress, isLumioCollection);

  // Get external marketplace listings for this collection
  const {
    data: marketplaceItems = [],
    isLoading: marketplaceLoading,
  } = useExternalCollectionMarketplaceItems(collectionAddress);

  console.log('🔍 useCollectionNFTsWithMarketplace status:', {
    collectionAddress,
    nftsCount: nfts.length,
    nftsLoading,
    marketplaceItemsCount: marketplaceItems.length,
    marketplaceLoading,
    willEnrich: !!collectionAddress && (nfts.length > 0 || marketplaceItems.length > 0)
  });

  // Merge the data
  const query = useQuery({
    queryKey: ['collection-nfts-with-marketplace', collectionAddress, nfts.length, marketplaceItems.length],
    queryFn: async (): Promise<EnrichedCollectionNFT[]> => {
      console.log(`🔗 Enriching ${nfts.length} NFTs with marketplace data (${marketplaceItems.length} listings)`);
      console.log('📊 NFTs sample:', nfts.slice(0, 3).map(n => ({ addr: n.collection_address, token_id: n.token_id })));
      console.log('📊 Marketplace items sample:', marketplaceItems.slice(0, 3).map(m => ({ addr: m.collection_address, token_id: m.token_id, is_active: m.is_active })));
      
      // Log all NFT token IDs to check if listed NFT is present
      const nftTokenIds = nfts.map(n => n.token_id);
      const marketplaceTokenIds = marketplaceItems.map(m => m.token_id);
      console.log(`🎯 All NFT token IDs (first 20):`, nftTokenIds.slice(0, 20));
      console.log(`🎯 All marketplace token IDs:`, marketplaceTokenIds);
      console.log(`🔍 Checking if marketplace tokens exist in NFT array:`, 
        marketplaceTokenIds.map(mtid => ({
          token_id: mtid,
          exists: nftTokenIds.includes(parseInt(mtid))
        }))
      );

      // Create a lookup map for marketplace items
      const marketplaceMap = new Map<string, typeof marketplaceItems[0]>();
      marketplaceItems.forEach(item => {
        const key = `${item.collection_address.toLowerCase()}_${item.token_id}`;
        console.log(`  🔑 Adding to map: ${key} (is_active: ${item.is_active})`);
        // Only add if active
        if (item.is_active) {
          marketplaceMap.set(key, item);
        }
      });

      console.log(`🗺️ Marketplace map size: ${marketplaceMap.size}`);

      // Enrich each NFT
      const enrichedNFTs: EnrichedCollectionNFT[] = nfts.map(nft => {
        const key = `${nft.collection_address.toLowerCase()}_${nft.token_id}`;
        const externalListing = marketplaceMap.get(key);

        if (externalListing) {
          console.log(`  ✅ Found listing for ${key}: price=${externalListing.price}`);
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
        } else if (nft.isAuction && nft.startingPrice) {
          // V2 uses startingPrice instead of minBid
          listingPrice = (Number(nft.startingPrice) / 1e18).toString();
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
            list_id: externalListing.list_id,
          } : undefined,
          hasActiveListing,
          listingPrice,
        };
      });

      // Add placeholder NFTs for marketplace items that weren't in the main NFT array
      // This ensures listed NFTs show up even if they weren't fetched from indexer yet
      const nftTokenIdSet = new Set(nfts.map(n => n.token_id));
      const missingListedNFTs = marketplaceItems.filter(item => 
        item.is_active && !nftTokenIdSet.has(parseInt(item.token_id))
      );

      if (missingListedNFTs.length > 0) {
        console.log(`⚠️ Found ${missingListedNFTs.length} listed NFTs not in main array, adding placeholders...`);
        
        missingListedNFTs.forEach(item => {
          const placeholderNFT: EnrichedCollectionNFT = {
            collection_address: item.collection_address,
            token_id: parseInt(item.token_id),
            name: `#${item.token_id}`,
            description: null,
            image_url: null,
            owner_address: item.seller_address,
            attributes: null,
            isListed: false,
            isAuction: false,
            externalListing: {
              price: item.price,
              listing_type: item.listing_type,
              listing_status: item.listing_status,
              seller_address: item.seller_address,
              is_active: item.is_active,
              transaction_hash: item.transaction_hash || '',
              list_id: item.list_id,
            },
            hasActiveListing: true,
            listingPrice: String(item.price),
          };
          enrichedNFTs.push(placeholderNFT);
        });
      }

      console.log(`✅ Enriched NFTs: ${enrichedNFTs.filter(n => n.hasActiveListing).length} with active listings`);
      return enrichedNFTs;
    },
    // Enable when we have collection address AND either NFTs or marketplace items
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
