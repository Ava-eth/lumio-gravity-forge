/**
 * GRAVITY API + MARKETPLACE ITEMS
 * 
 * This hook replaces useUserNFTsEnrichedFast by:
 * 1. Fetching NFT metadata from Gravity Explorer API (FREE, always accurate)
 * 2. Joining with marketplace_items for listing data (Supabase)
 * 
 * ELIMINATES: nft_metadata table (82k+ rows) and nft_enriched_view
 */

import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { GravityExplorerAPI } from '@/services/gravityExplorerApi';

const DEBUG = import.meta.env.DEV && false;

export interface NFTWithListing {
  // From Gravity API
  tokenId: string;
  collectionAddress: string;
  collectionName: string;
  collectionSymbol: string;
  name: string;
  description: string;
  image: string;
  animationUrl: string;
  attributes: Array<{ trait_type: string; value: string | number }>;
  owner: string;
  // From marketplace_items
  isListed: boolean;
  listingPrice: string | null;
  listingType: 'fixed_price' | 'auction' | null;
  sellerAddress: string | null;
  listingId: string | null;
  auctionEndTime: string | null;
  highestBid: string | null;
}

interface MarketplaceItem {
  id: string;
  contract_address: string;
  token_id: number;
  price: string | number;
  listing_type: string;
  seller_wallet_address: string;
  is_active: boolean;
  auction_end_time: string | null;
  highest_bid: string | number | null;
}

/**
 * Get all NFTs owned by a wallet with listing status
 * Uses Gravity API for metadata, marketplace_items for listing data
 */
export function useGravityNFTsWithListings(walletAddress: string | undefined) {
  return useQuery({
    queryKey: ['gravity-nfts-with-listings', walletAddress?.toLowerCase()],
    queryFn: async (): Promise<NFTWithListing[]> => {
      if (!walletAddress) return [];

      DEBUG && console.log('🚀 Fetching NFTs from Gravity API for:', walletAddress);

      // 1. Get NFTs from Gravity API (metadata + ownership)
      const gravityNFTs = await GravityExplorerAPI.getWalletNFTs(walletAddress);
      const normalizedNFTs = gravityNFTs.map(GravityExplorerAPI.normalizeGravityNFT);

      DEBUG && console.log(`✅ Gravity API returned ${normalizedNFTs.length} NFTs`);

      if (normalizedNFTs.length === 0) return [];

      // 2. Get active listings for these NFTs from marketplace_items
      // Build a filter for all NFT (collection, tokenId) pairs
      const collections = [...new Set(normalizedNFTs.map(n => n.collectionAddress.toLowerCase()))];
      
      const { data: listings, error } = await supabase
        .from('marketplace_items')
        .select('id, contract_address, token_id, price, listing_type, seller_wallet_address, is_active, auction_end_time, highest_bid')
        .in('contract_address', collections)
        .eq('is_active', true);

      if (error) {
        console.error('❌ Error fetching marketplace items:', error);
      }

      DEBUG && console.log(`📦 Found ${listings?.length || 0} active listings in these collections`);

      // 3. Create a lookup map for listings by "collection:tokenId"
      const listingsMap = new Map<string, MarketplaceItem>();
      (listings || []).forEach((listing: MarketplaceItem) => {
        const key = `${listing.contract_address.toLowerCase()}:${listing.token_id}`;
        listingsMap.set(key, listing);
      });

      // 4. Merge NFT data with listing data
      const nftsWithListings: NFTWithListing[] = normalizedNFTs.map(nft => {
        const key = `${nft.collectionAddress.toLowerCase()}:${nft.tokenId}`;
        const listing = listingsMap.get(key);

        return {
          tokenId: nft.tokenId,
          collectionAddress: nft.collectionAddress,
          collectionName: nft.collectionName,
          collectionSymbol: nft.collectionSymbol,
          name: nft.name,
          description: nft.description,
          image: nft.image,
          animationUrl: nft.animationUrl,
          attributes: nft.attributes,
          owner: nft.owner,
          // Listing data
          isListed: !!listing,
          listingPrice: listing ? String(listing.price) : null,
          listingType: listing ? (listing.listing_type as 'fixed_price' | 'auction') : null,
          sellerAddress: listing?.seller_wallet_address || null,
          listingId: listing?.id || null,
          auctionEndTime: listing?.auction_end_time || null,
          highestBid: listing?.highest_bid ? String(listing.highest_bid) : null,
        };
      });

      const listedCount = nftsWithListings.filter(n => n.isListed).length;
      DEBUG && console.log(`📊 Final: ${nftsWithListings.length} NFTs, ${listedCount} listed`);

      return nftsWithListings;
    },
    enabled: !!walletAddress,
    staleTime: Infinity, // Never auto-refetch - keep data stable
    gcTime: Infinity, // Keep in cache permanently
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    placeholderData: (previousData) => previousData,
  });
}

/**
 * Get only unlisted NFTs (for listing selection)
 */
export function useGravityUnlistedNFTs(walletAddress: string | undefined) {
  const { data, ...rest } = useGravityNFTsWithListings(walletAddress);
  
  return {
    ...rest,
    data: data?.filter(nft => !nft.isListed) || [],
  };
}

/**
 * Get only listed NFTs (for listings tab)
 */
export function useGravityListedNFTs(walletAddress: string | undefined) {
  const { data, ...rest } = useGravityNFTsWithListings(walletAddress);
  
  return {
    ...rest,
    data: data?.filter(nft => nft.isListed) || [],
  };
}

/**
 * Get a single NFT with listing status
 */
export function useGravitySingleNFT(
  collectionAddress: string | undefined,
  tokenId: string | undefined
) {
  return useQuery({
    queryKey: ['gravity-single-nft', collectionAddress?.toLowerCase(), tokenId],
    queryFn: async (): Promise<NFTWithListing | null> => {
      if (!collectionAddress || !tokenId) return null;

      // 1. Get NFT from Gravity API
      const gravityNFT = await GravityExplorerAPI.getNFTInstance(collectionAddress, tokenId);
      if (!gravityNFT) return null;

      const nft = GravityExplorerAPI.normalizeGravityNFT(gravityNFT);

      // 2. Check if listed
      const { data: listing } = await supabase
        .from('marketplace_items')
        .select('id, price, listing_type, seller_wallet_address, is_active, auction_end_time, highest_bid')
        .eq('contract_address', collectionAddress.toLowerCase())
        .eq('token_id', parseInt(tokenId))
        .eq('is_active', true)
        .maybeSingle();

      return {
        tokenId: nft.tokenId,
        collectionAddress: nft.collectionAddress,
        collectionName: nft.collectionName,
        collectionSymbol: nft.collectionSymbol,
        name: nft.name,
        description: nft.description,
        image: nft.image,
        animationUrl: nft.animationUrl,
        attributes: nft.attributes,
        owner: nft.owner,
        isListed: !!listing,
        listingPrice: listing ? String(listing.price) : null,
        listingType: listing ? (listing.listing_type as 'fixed_price' | 'auction') : null,
        sellerAddress: listing?.seller_wallet_address || null,
        listingId: listing?.id || null,
        auctionEndTime: listing?.auction_end_time || null,
        highestBid: listing?.highest_bid ? String(listing.highest_bid) : null,
      };
    },
    enabled: !!collectionAddress && !!tokenId,
    staleTime: 30_000,
    gcTime: 5 * 60 * 1000,
  });
}

/**
 * Get all NFTs in a collection with listing status (for collection page)
 */
export function useGravityCollectionNFTsWithListings(
  collectionAddress: string | undefined,
  options?: { maxItems?: number }
) {
  return useQuery({
    queryKey: ['gravity-collection-nfts-listings', collectionAddress?.toLowerCase(), options?.maxItems],
    queryFn: async (): Promise<NFTWithListing[]> => {
      if (!collectionAddress) return [];

      DEBUG && console.log('🚀 Fetching collection NFTs from Gravity:', collectionAddress);

      // 1. Get all NFTs in collection from Gravity
      const gravityNFTs = await GravityExplorerAPI.getCollectionNFTs(collectionAddress, options);
      const normalizedNFTs = gravityNFTs.map(GravityExplorerAPI.normalizeGravityNFT);

      DEBUG && console.log(`✅ Gravity returned ${normalizedNFTs.length} NFTs`);

      // 2. Get all active listings for this collection
      const { data: listings, error } = await supabase
        .from('marketplace_items')
        .select('id, contract_address, token_id, price, listing_type, seller_wallet_address, is_active, auction_end_time, highest_bid')
        .eq('contract_address', collectionAddress.toLowerCase())
        .eq('is_active', true);

      if (error) {
        console.error('❌ Error fetching listings:', error);
      }

      // 3. Create lookup map
      const listingsMap = new Map<number, MarketplaceItem>();
      (listings || []).forEach((listing: MarketplaceItem) => {
        listingsMap.set(listing.token_id, listing);
      });

      // 4. Merge
      return normalizedNFTs.map(nft => {
        const listing = listingsMap.get(parseInt(nft.tokenId));

        return {
          tokenId: nft.tokenId,
          collectionAddress: nft.collectionAddress,
          collectionName: nft.collectionName,
          collectionSymbol: nft.collectionSymbol,
          name: nft.name,
          description: nft.description,
          image: nft.image,
          animationUrl: nft.animationUrl,
          attributes: nft.attributes,
          owner: nft.owner,
          isListed: !!listing,
          listingPrice: listing ? String(listing.price) : null,
          listingType: listing ? (listing.listing_type as 'fixed_price' | 'auction') : null,
          sellerAddress: listing?.seller_wallet_address || null,
          listingId: listing?.id || null,
          auctionEndTime: listing?.auction_end_time || null,
          highestBid: listing?.highest_bid ? String(listing.highest_bid) : null,
        };
      });
    },
    enabled: !!collectionAddress,
    staleTime: 60_000, // 1 minute for collection pages
    gcTime: 10 * 60 * 1000,
  });
}
