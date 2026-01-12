import { useMemo } from 'react';
import { useCollectionNFTs, CollectionNFT } from './useCollectionNFTs';
import { useExternalCollectionMarketplaceItems } from './useExternalMarketplaceItems';
import { useLumioCollectionMarketplaceItems } from './useLumioMarketplaceItems';

// Debug mode - set to false in production for performance
const DEBUG = import.meta.env.DEV && false;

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
    hasMore,
    loadMore,
    refetch: refetchNFTs,
  } = useCollectionNFTs(collectionAddress, isLumioCollection);

  // Get external marketplace listings for this collection
  const {
    data: externalMarketplaceItems = [],
    isLoading: externalMarketplaceLoading,
  } = useExternalCollectionMarketplaceItems(collectionAddress);

  // Get Lumio marketplace_items for this collection (uses dedicated hook with proper sorting/filtering)
  const {
    data: lumioMarketplaceItems = [],
    isLoading: lumioMarketplaceLoading,
  } = useLumioCollectionMarketplaceItems(collectionAddress || '');

  // Combine both marketplace sources
  const marketplaceItems = externalMarketplaceItems;
  const marketplaceLoading = externalMarketplaceLoading || lumioMarketplaceLoading;

  // Merge the data - use useMemo instead of useQuery to avoid cascading re-fetches
  // The query key was previously ['collection-nfts-with-marketplace', collectionAddress, nfts.length, ...]
  // which caused re-queries every time nfts updated progressively
  const enrichedNFTs = useMemo((): EnrichedCollectionNFT[] => {
    if (!collectionAddress || nfts.length === 0) return [];
    
      // Create lookup maps for marketplace items
      const nftTokenIds = nfts.map(n => n.token_id);
      const marketplaceTokenIds = marketplaceItems.map(m => m.token_id);
      const lumioTokenIds = lumioMarketplaceItems.map(m => String(m.token_id));

      // Create a lookup map for external marketplace items
      const externalMarketplaceMap = new Map<string, typeof marketplaceItems[0]>();
      marketplaceItems.forEach(item => {
        const key = `${item.collection_address.toLowerCase()}_${item.token_id}`;
        if (item.is_active) {
          externalMarketplaceMap.set(key, item);
        }
      });

      // Create a lookup map for Lumio marketplace items
      const lumioMarketplaceMap = new Map<string, typeof lumioMarketplaceItems[0]>();
      lumioMarketplaceItems.forEach(item => {
        const key = `${item.contract_address?.toLowerCase()}_${item.token_id}`;
        if (item.is_active) {
          lumioMarketplaceMap.set(key, item);
        }
      });

      DEBUG && console.log(`🗺️ External marketplace map size: ${externalMarketplaceMap.size}, Lumio map size: ${lumioMarketplaceMap.size}`);

      // Enrich each NFT
      const enrichedNFTs: EnrichedCollectionNFT[] = nfts.map(nft => {
        const key = `${nft.collection_address.toLowerCase()}_${nft.token_id}`;
        const externalListing = externalMarketplaceMap.get(key);
        const lumioListing = lumioMarketplaceMap.get(key);

        // Debug logs for individual listings are too verbose - removed for performance
        // These would fire for every NFT in the collection

        // Determine if NFT has any active listing (Lumio marketplace_items, external, or from nft object)
        const hasLumioListingFromNft = nft.isListed || nft.isAuction;
        const hasLumioMarketplaceListing = !!lumioListing;
        const hasExternalListing = !!externalListing;
        const hasActiveListing = hasLumioListingFromNft || hasLumioMarketplaceListing || hasExternalListing;

        // Get the listing price (prioritize Lumio marketplace_items, then external, then nft object)
        // Skip Lumio listing if price is 0 or invalid - fallback to external
        let listingPrice: string | undefined;
        const lumioPrice = lumioListing ? Number(lumioListing.price) : 0;
        const externalPrice = externalListing ? Number(externalListing.price) : 0;
        
        if (lumioListing && lumioPrice > 0) {
          // Lumio marketplace_items stores price in G (native units)
          listingPrice = String(lumioListing.price);
        } else if (externalListing && externalPrice > 0) {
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
          // Include external listing info if available
          externalListing: externalListing ? {
            price: externalListing.price,
            listing_type: externalListing.listing_type,
            listing_status: externalListing.listing_status,
            seller_address: externalListing.seller_address,
            is_active: externalListing.is_active,
            transaction_hash: externalListing.transaction_hash,
            list_id: externalListing.list_id,
          } : undefined,
          // Override with Lumio marketplace listing if available
          isListed: hasLumioMarketplaceListing || nft.isListed,
          hasActiveListing,
          listingPrice,
        };
      });

      // Add placeholder NFTs for external marketplace items that weren't in the main NFT array
      const nftTokenIdSet = new Set(nfts.map(n => n.token_id));
      const missingExternalListedNFTs = marketplaceItems.filter(item => 
        item.is_active && !nftTokenIdSet.has(parseInt(item.token_id))
      );

      if (missingExternalListedNFTs.length > 0) {
        DEBUG && console.log(`⚠️ Found ${missingExternalListedNFTs.length} external listed NFTs not in main array, adding placeholders...`);
        
        missingExternalListedNFTs.forEach(item => {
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

      // Add placeholder NFTs for Lumio marketplace items that weren't in the main NFT array
      const missingLumioListedNFTs = lumioMarketplaceItems.filter(item => 
        item.is_active && !nftTokenIdSet.has(Number(item.token_id))
      );

      if (missingLumioListedNFTs.length > 0) {
        DEBUG && console.log(`⚠️ Found ${missingLumioListedNFTs.length} Lumio listed NFTs not in main array, adding placeholders...`);
        
        missingLumioListedNFTs.forEach(item => {
          // Check if already added from external
          const alreadyAdded = enrichedNFTs.some(n => 
            n.collection_address.toLowerCase() === item.contract_address?.toLowerCase() && 
            n.token_id === Number(item.token_id)
          );
          if (alreadyAdded) return;

          const placeholderNFT: EnrichedCollectionNFT = {
            collection_address: item.contract_address || collectionAddress || '',
            token_id: Number(item.token_id),
            name: `#${item.token_id}`,
            description: null,
            image_url: null,
            owner_address: item.seller_wallet_address,
            attributes: null,
            isListed: true,
            isAuction: item.listing_type === 'auction',
            hasActiveListing: true,
            listingPrice: (Number(item.price) / 1e18).toString(),
          };
          enrichedNFTs.push(placeholderNFT);
        });
      }

      // Sort to prioritize listed NFTs first so they appear immediately
      // This ensures users see buyable NFTs without needing to scroll
      enrichedNFTs.sort((a, b) => {
        // Listed items come first
        if (a.hasActiveListing && !b.hasActiveListing) return -1;
        if (!a.hasActiveListing && b.hasActiveListing) return 1;
        // Then by token_id
        return a.token_id - b.token_id;
      });

      DEBUG && console.log(`✅ Enriched NFTs: ${enrichedNFTs.filter(n => n.hasActiveListing).length} with active listings`);
      return enrichedNFTs;
  }, [collectionAddress, nfts, marketplaceItems, lumioMarketplaceItems]);

  return {
    data: enrichedNFTs,
    isLoading: nftsLoading || marketplaceLoading,
    isLoadingMore,
    hasMore,
    loadMore,
    refetch: refetchNFTs,
    // Expose raw marketplace items for floor price calculation
    externalMarketplaceItems,
    lumioMarketplaceItems,
  };
};

/**
 * Hook to get only NFTs with active listings (for "Buy Now" sections)
 */
export const useCollectionListedNFTs = (collectionAddress: string | undefined) => {
  const { data, isLoading, isLoadingMore, hasMore, loadMore, refetch } = useCollectionNFTsWithMarketplace(collectionAddress);

  return {
    data: data.filter(nft => nft.hasActiveListing),
    isLoading,
    isLoadingMore,
    hasMore,
    loadMore,
    refetch,
  };
};

/**
 * Hook to get only NFTs without active listings
 */
export const useCollectionUnlistedNFTs = (collectionAddress: string | undefined) => {
  const { data, isLoading, isLoadingMore, hasMore, loadMore, refetch } = useCollectionNFTsWithMarketplace(collectionAddress);

  return {
    data: data.filter(nft => !nft.hasActiveListing),
    isLoading,
    isLoadingMore,
    hasMore,
    loadMore,
    refetch,
  };
};
