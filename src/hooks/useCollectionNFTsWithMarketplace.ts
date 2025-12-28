import { useQuery } from '@tanstack/react-query';
import { useCollectionNFTs, CollectionNFT } from './useCollectionNFTs';
import { useExternalCollectionMarketplaceItems } from './useExternalMarketplaceItems';
import { useLumioCollectionMarketplaceItems } from './useLumioMarketplaceItems';
import { supabase } from '@/integrations/supabase/client';
import { GravityExplorerAPI } from '@/services/gravityExplorerApi';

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

  // Merge the data
  const query = useQuery({
    queryFn: async (): Promise<EnrichedCollectionNFT[]> => {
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
        // ALL DATABASE PRICES ARE IN G (ether units) - formatEther applied in edge functions
        // - marketplace_items.price: formatEther(price) in index-marketplace-events/index.ts:267
        // - external_marketplace_items.price: formatEther(pricePerUnit) in index-marketplace-events/index.ts:100
        // Blockchain prices (nft.price, nft.startingPrice) are in wei - need conversion
        let listingPrice: string | undefined;
        const lumioPrice = lumioListing ? Number(lumioListing.price) : 0;
        const externalPrice = externalListing ? Number(externalListing.price) : 0;
        
        if (lumioListing && lumioPrice > 0) {
          // Lumio marketplace_items.price is already in G (ether units)
          listingPrice = String(lumioListing.price);
          DEBUG && console.log(`💰 Price from Lumio marketplace_items: ${listingPrice} G (tokenId: ${nft.token_id})`);
        } else if (externalListing && externalPrice > 0) {
          // External listings: external_marketplace_items.price is already in G (formatEther applied in edge function)
          listingPrice = String(externalListing.price);
          DEBUG && console.log(`💰 Price from external listing: ${listingPrice} G (tokenId: ${nft.token_id})`);
        } else if (nft.isListed && nft.price) {
          // NFT price from blockchain is in wei - convert to G
          listingPrice = (Number(nft.price) / 1e18).toString();
          DEBUG && console.log(`💰 Price from blockchain (wei→G): ${nft.price} wei → ${listingPrice} G (tokenId: ${nft.token_id})`);
        } else if (nft.isAuction && nft.startingPrice) {
          // V2 uses startingPrice instead of minBid - also in wei
          listingPrice = (Number(nft.startingPrice) / 1e18).toString();
          DEBUG && console.log(`💰 Auction starting price (wei→G): ${nft.startingPrice} wei → ${listingPrice} G (tokenId: ${nft.token_id})`);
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
      // Fetch their metadata from Gravity API v2 to avoid showing blank cards
      const nftTokenIdSet = new Set(nfts.map(n => n.token_id));
      const missingExternalListedNFTs = marketplaceItems.filter(item => 
        item.is_active && !nftTokenIdSet.has(parseInt(item.token_id))
      );

      if (missingExternalListedNFTs.length > 0) {
        DEBUG && console.log(`⚠️ Found ${missingExternalListedNFTs.length} external listed NFTs not in main array, fetching metadata from Gravity API...`);
        
        // Fetch metadata from Gravity API v2 for missing NFTs
        const metadataPromises = missingExternalListedNFTs.map(async (item) => {
          try {
            const nft = await GravityExplorerAPI.getNFTInstance(item.collection_address, item.token_id);
            if (nft) {
              const normalized = GravityExplorerAPI.normalizeGravityNFT(nft);
              return { item, metadata: normalized };
            }
          } catch (error) {
            DEBUG && console.warn(`Failed to fetch metadata for ${item.collection_address}/${item.token_id}:`, error);
          }
          return { item, metadata: null };
        });

        const metadataResults = await Promise.all(metadataPromises);

        metadataResults.forEach(({ item, metadata }) => {
          // Only add if we have valid metadata with an image
          if (metadata && metadata.image) {
            const placeholderNFT: EnrichedCollectionNFT = {
              collection_address: item.collection_address,
              token_id: parseInt(item.token_id),
              name: metadata.name || `#${item.token_id}`,
              description: metadata.description,
              image_url: metadata.image,
              owner_address: item.seller_address,
              attributes: metadata.attributes,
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
          } else {
            DEBUG && console.log(`⏭️ Skipping ${item.collection_address}/${item.token_id} - no valid metadata/image`);
          }
        });
      }

      // Add placeholder NFTs for Lumio marketplace items that weren't in the main NFT array
      // Fetch their metadata from Gravity API v2 to avoid showing blank cards
      const missingLumioListedNFTs = lumioMarketplaceItems.filter(item => 
        item.is_active && !nftTokenIdSet.has(Number(item.token_id))
      );

      if (missingLumioListedNFTs.length > 0) {
        DEBUG && console.log(`⚠️ Found ${missingLumioListedNFTs.length} Lumio listed NFTs not in main array, fetching metadata from Gravity API...`);
        
        // Fetch metadata from Gravity API v2 for missing Lumio NFTs
        const lumioMetadataPromises = missingLumioListedNFTs.map(async (item) => {
          // Check if already added from external
          const alreadyAdded = enrichedNFTs.some(n => 
            n.collection_address.toLowerCase() === item.contract_address?.toLowerCase() && 
            n.token_id === Number(item.token_id)
          );
          if (alreadyAdded) return { item, metadata: null, skip: true };

          try {
            const nft = await GravityExplorerAPI.getNFTInstance(item.contract_address || '', String(item.token_id));
            if (nft) {
              const normalized = GravityExplorerAPI.normalizeGravityNFT(nft);
              return { item, metadata: normalized, skip: false };
            }
          } catch (error) {
            DEBUG && console.warn(`Failed to fetch Lumio metadata for ${item.contract_address}/${item.token_id}:`, error);
          }
          return { item, metadata: null, skip: false };
        });

        const lumioMetadataResults = await Promise.all(lumioMetadataPromises);

        lumioMetadataResults.forEach(({ item, metadata, skip }) => {
          if (skip) return;

          // Only add if we have valid metadata with an image
          if (metadata && metadata.image) {
            const placeholderNFT: EnrichedCollectionNFT = {
              collection_address: item.contract_address || collectionAddress || '',
              token_id: Number(item.token_id),
              name: metadata.name || `#${item.token_id}`,
              description: metadata.description,
              image_url: metadata.image,
              owner_address: item.seller_wallet_address,
              attributes: metadata.attributes,
              isListed: true,
              isAuction: item.listing_type === 'auction',
              hasActiveListing: true,
              listingPrice: String(item.price), // marketplace_items.price is already in G
            };
            enrichedNFTs.push(placeholderNFT);
          } else {
            DEBUG && console.log(`⏭️ Skipping Lumio ${item.contract_address}/${item.token_id} - no valid metadata/image`);
          }
        });
      }

      DEBUG && console.log(`✅ Enriched NFTs: ${enrichedNFTs.filter(n => n.hasActiveListing).length} with active listings, ${enrichedNFTs.filter(n => n.image_url).length} with images`);
      
      // Filter out NFTs with null/undefined images, but keep empty strings as they might load later
      const nftsWithImages = enrichedNFTs.filter(nft => nft.image_url !== null && nft.image_url !== undefined);
      
      if (nftsWithImages.length < enrichedNFTs.length) {
        DEBUG && console.log(`⚠️ Filtered out ${enrichedNFTs.length - nftsWithImages.length} NFTs with null/undefined images`);
      }
      
      return nftsWithImages;
    },
    // Stable queryKey - don't include array lengths that change frequently
    // This ensures placeholderData works by keeping the same query
    queryKey: ['collection-nfts-with-marketplace', collectionAddress],
    enabled: !!collectionAddress && !nftsLoading && nfts.length > 0,
    staleTime: Infinity, // Never mark as stale - data never auto-refetches
    gcTime: Infinity, // Keep in cache forever
    // Don't refetch automatically under any circumstances
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    placeholderData: (previousData) => previousData, // Keep previous data while refetching
  });

  return {
    data: query.data || [],
    isLoading: nftsLoading || marketplaceLoading || query.isLoading,
    isLoadingMore,
    refetch: async () => {
      await refetchNFTs();
      await query.refetch();
    },
    // Expose raw marketplace items for floor price calculation
    externalMarketplaceItems,
    lumioMarketplaceItems,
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
