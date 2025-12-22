import { useQuery } from '@tanstack/react-query';
import { useCollectionNFTs, CollectionNFT } from './useCollectionNFTs';
import { useExternalCollectionMarketplaceItems } from './useExternalMarketplaceItems';
import { supabase } from '@/integrations/supabase/client';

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

  // Get Lumio marketplace_items for this collection (for external collections listed on Lumio)
  const {
    data: lumioMarketplaceItems = [],
    isLoading: lumioMarketplaceLoading,
  } = useQuery({
    queryKey: ['lumio-marketplace-items', collectionAddress?.toLowerCase()],
    queryFn: async () => {
      if (!collectionAddress) return [];
      const { data, error } = await supabase
        .from('marketplace_items')
        .select('id, contract_address, token_id, price, listing_type, seller_wallet_address, is_active')
        .eq('is_active', true)
        .ilike('contract_address', collectionAddress);
      if (error) {
        console.error('Error fetching Lumio marketplace items:', error);
        return [];
      }
      return data || [];
    },
    enabled: !!collectionAddress,
    staleTime: 30000,
  });

  // Combine both marketplace sources
  const marketplaceItems = externalMarketplaceItems;
  const marketplaceLoading = externalMarketplaceLoading || lumioMarketplaceLoading;

  console.log('🔍 useCollectionNFTsWithMarketplace status:', {
    collectionAddress,
    nftsCount: nfts.length,
    nftsLoading,
    marketplaceItemsCount: marketplaceItems.length,
    lumioMarketplaceCount: lumioMarketplaceItems.length,
    marketplaceLoading,
    willEnrich: !!collectionAddress && (nfts.length > 0 || marketplaceItems.length > 0 || lumioMarketplaceItems.length > 0)
  });

  // Merge the data
  const query = useQuery({
    queryKey: ['collection-nfts-with-marketplace', collectionAddress, nfts.length, marketplaceItems.length, lumioMarketplaceItems.length],
    queryFn: async (): Promise<EnrichedCollectionNFT[]> => {
      console.log(`🔗 Enriching ${nfts.length} NFTs with marketplace data (${marketplaceItems.length} external + ${lumioMarketplaceItems.length} Lumio listings)`);
      console.log('📊 NFTs sample:', nfts.slice(0, 3).map(n => ({ addr: n.collection_address, token_id: n.token_id })));
      console.log('📊 External marketplace items sample:', marketplaceItems.slice(0, 3).map(m => ({ addr: m.collection_address, token_id: m.token_id, is_active: m.is_active })));
      console.log('📊 Lumio marketplace items sample:', lumioMarketplaceItems.slice(0, 3).map(m => ({ addr: m.contract_address, token_id: m.token_id, is_active: m.is_active })));
      
      // Log all NFT token IDs to check if listed NFT is present
      const nftTokenIds = nfts.map(n => n.token_id);
      const marketplaceTokenIds = marketplaceItems.map(m => m.token_id);
      const lumioTokenIds = lumioMarketplaceItems.map(m => String(m.token_id));
      console.log(`🎯 All NFT token IDs (first 20):`, nftTokenIds.slice(0, 20));
      console.log(`🎯 External marketplace token IDs:`, marketplaceTokenIds);
      console.log(`🎯 Lumio marketplace token IDs:`, lumioTokenIds);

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

      console.log(`🗺️ External marketplace map size: ${externalMarketplaceMap.size}, Lumio map size: ${lumioMarketplaceMap.size}`);

      // Enrich each NFT
      const enrichedNFTs: EnrichedCollectionNFT[] = nfts.map(nft => {
        const key = `${nft.collection_address.toLowerCase()}_${nft.token_id}`;
        const externalListing = externalMarketplaceMap.get(key);
        const lumioListing = lumioMarketplaceMap.get(key);

        if (externalListing) {
          console.log(`  ✅ Found external listing for ${key}: price=${externalListing.price}`);
        }
        if (lumioListing) {
          console.log(`  ✅ Found Lumio listing for ${key}: price=${lumioListing.price}`);
        }

        // Determine if NFT has any active listing (Lumio marketplace_items, external, or from nft object)
        const hasLumioListingFromNft = nft.isListed || nft.isAuction;
        const hasLumioMarketplaceListing = !!lumioListing;
        const hasExternalListing = !!externalListing;
        const hasActiveListing = hasLumioListingFromNft || hasLumioMarketplaceListing || hasExternalListing;

        // Get the listing price
        // For external collections: prioritize external listing (from external_marketplace_items) 
        // which has authoritative pricing from TheOpenMarket contract.
        // The marketplace_items table may have stale/incorrect data for external collections.
        let listingPrice: string | undefined;
        const externalPrice = externalListing ? Number(externalListing.price) : 0;
        const lumioPrice = lumioListing ? Number(lumioListing.price) : 0;
        
        if (externalListing && externalPrice > 0) {
          // Prioritize external listing price when valid (authoritative for external collections)
          listingPrice = String(externalListing.price);
        } else if (lumioListing && lumioPrice > 0) {
          // Lumio marketplace_items stores price in G (native units)
          listingPrice = String(lumioListing.price);
        } else if (nft.isListed && nft.price) {
          // Convert bigint to string for Lumio listings from blockchain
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
        console.log(`⚠️ Found ${missingExternalListedNFTs.length} external listed NFTs not in main array, adding placeholders...`);
        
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
        console.log(`⚠️ Found ${missingLumioListedNFTs.length} Lumio listed NFTs not in main array, adding placeholders...`);
        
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

      console.log(`✅ Enriched NFTs: ${enrichedNFTs.filter(n => n.hasActiveListing).length} with active listings`);
      return enrichedNFTs;
    },
    enabled: !!collectionAddress && (nfts.length > 0 || marketplaceItems.length > 0 || lumioMarketplaceItems.length > 0),
    staleTime: 3500000,
    refetchInterval: 3600000, // 1 hour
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
