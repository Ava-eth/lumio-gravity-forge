/**
 * UPDATED: Now uses marketplace_items table instead of nft_metadata.
 * NFT metadata is fetched from Gravity Explorer API with localStorage caching.
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { usePublicClient } from 'wagmi';
import { supabase } from '@/integrations/supabase/client';
import { 
  MARKETPLACE_CONTRACT_ADDRESS, 
  MARKETPLACE_ABI,
  MARKETPLACE_V1_CONTRACT_ADDRESS,
  MARKETPLACE_V1_ABI 
} from '@/config/contracts';
import { useWallet } from '@/hooks/useWallet';
import { toast } from 'sonner';
import { GravityExplorerAPI } from '@/services/gravityExplorerApi';

const DEBUG = import.meta.env.DEV && false;

// Metadata cache settings (shared with useAllMarketplaceListingsFast)
const METADATA_CACHE_KEY = 'lumio-nft-metadata-cache';
const METADATA_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

interface MetadataCacheEntry {
  data: any;
  timestamp: number;
}

interface MetadataCache {
  [key: string]: MetadataCacheEntry;
}

function getMetadataCache(): MetadataCache {
  try {
    const cached = localStorage.getItem(METADATA_CACHE_KEY);
    return cached ? JSON.parse(cached) : {};
  } catch {
    return {};
  }
}

function saveMetadataCache(cache: MetadataCache) {
  try {
    const now = Date.now();
    const cleanedCache: MetadataCache = {};
    Object.entries(cache).forEach(([key, entry]) => {
      if (now - entry.timestamp < METADATA_CACHE_TTL_MS) {
        cleanedCache[key] = entry;
      }
    });
    localStorage.setItem(METADATA_CACHE_KEY, JSON.stringify(cleanedCache));
  } catch {
    // localStorage might be full, ignore
  }
}

function getCachedMetadata(key: string): any | null {
  const cache = getMetadataCache();
  const entry = cache[key];
  if (entry && Date.now() - entry.timestamp < METADATA_CACHE_TTL_MS) {
    return entry.data;
  }
  return null;
}

function cacheMetadata(key: string, data: any) {
  const cache = getMetadataCache();
  cache[key] = { data, timestamp: Date.now() };
  saveMetadataCache(cache);
}

export interface AllMarketplaceListing {
  collection: string;
  tokenId: bigint;
  seller: string;
  price: bigint;
  isPrivate: boolean;
  allowedBuyer: string;
  marketplace: 'v1' | 'v2'; // Track which marketplace
  metadata: {
    name: string;
    description: string;
    image: string;
    attributes: any[];
  };
}

// V2 Marketplace Auction struct - simplified (no private auctions)
export interface AllMarketplaceAuction {
  collection: string;
  tokenId: bigint;
  seller: string;
  startingPrice: bigint;  // V2 renamed from minBid
  highestBid: bigint;
  highestBidder: string;
  endTime: bigint;
  metadata: {
    name: string;
    description: string;
    image: string;
    attributes: any[];
  };
}

export const useAllMarketplaceListingsOptimized = () => {
  const publicClient = usePublicClient();
  const { address: currentUserAddress } = useWallet();
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Fetch all active marketplace listings and auctions from marketplace_items + Gravity API
  const { data, isLoading, refetch, error } = useQuery({
    queryKey: ['all-marketplace-listings-optimized'], // Removed currentUserAddress - marketplace data is public
    queryFn: async () => {
      // Query active marketplace_items instead of nft_metadata
      // This is the correct approach - marketplace_items has listing data
      let v1Listings: any[] = [];
      let v2Listings: any[] = [];
      let v2Auctions: any[] = [];
      
      try {
        // Query V2 fixed price listings
        const { data: v2FixedData, error: v2FixedError } = await supabase
          .from('marketplace_items')
          .select('*')
          .eq('marketplace_contract', MARKETPLACE_CONTRACT_ADDRESS.toLowerCase())
          .eq('listing_type', 'fixed')
          .eq('is_active', true)
          .order('created_at', { ascending: false });
        
        if (v2FixedError) {
          DEBUG && console.error('Supabase V2 listings query error:', v2FixedError);
        } else {
          v2Listings = v2FixedData || [];
        }

        // Query V2 auctions
        const { data: v2AuctionData, error: v2AuctionError } = await supabase
          .from('marketplace_items')
          .select('*')
          .eq('marketplace_contract', MARKETPLACE_CONTRACT_ADDRESS.toLowerCase())
          .eq('listing_type', 'auction')
          .eq('is_active', true)
          .order('created_at', { ascending: false });
        
        if (v2AuctionError) {
          DEBUG && console.error('Supabase V2 auctions query error:', v2AuctionError);
        } else {
          v2Auctions = v2AuctionData || [];
        }

        // Query V1 listings (legacy)
        const { data: v1Data, error: v1Error } = await supabase
          .from('marketplace_items')
          .select('*')
          .eq('marketplace_contract', MARKETPLACE_V1_CONTRACT_ADDRESS.toLowerCase())
          .eq('is_active', true)
          .order('created_at', { ascending: false });
        
        if (v1Error) {
          DEBUG && console.error('Supabase V1 marketplace query error:', v1Error);
        } else {
          v1Listings = v1Data || [];
        }

        DEBUG && console.log(`📦 Marketplace items: V1=${v1Listings.length}, V2 Fixed=${v2Listings.length}, V2 Auctions=${v2Auctions.length}`);
        
      } catch (e) {
        console.error('Supabase connection error:', e);
        return { listings: [], auctions: [] };
      }

      if (!publicClient) {
        console.warn('Missing publicClient');
        return { listings: [], auctions: [] };
      }

      const activeListings: AllMarketplaceListing[] = [];
      const activeAuctions: AllMarketplaceAuction[] = [];
      let successCount = 0;
      let errorCount = 0;
      let cacheHits = 0;

      // Helper function to fetch metadata from Gravity Explorer API with caching
      const fetchMetadataFromGravity = async (collectionAddress: string, tokenId: string) => {
        const cacheKey = `${collectionAddress.toLowerCase()}-${tokenId}`;
        
        // Check cache first
        const cached = getCachedMetadata(cacheKey);
        if (cached) {
          cacheHits++;
          return {
            name: cached.name || `NFT #${tokenId}`,
            description: cached.description || '',
            image: cached.image_url || cached.image || '',
            attributes: cached.attributes || [],
          };
        }
        
        try {
          const nft = await GravityExplorerAPI.getNFTInstance(collectionAddress, tokenId);
          if (!nft) return null;
          const normalized = GravityExplorerAPI.normalizeGravityNFT(nft);
          const result = {
            name: normalized.name || `NFT #${tokenId}`,
            description: normalized.description || '',
            image: normalized.image || '',
            attributes: normalized.attributes || [],
          };
          
          // Cache for future use
          cacheMetadata(cacheKey, {
            name: result.name,
            description: result.description,
            image_url: result.image,
            attributes: result.attributes,
          });
          
          return result;
        } catch (e) {
          DEBUG && console.warn(`Failed to fetch metadata from Gravity for ${collectionAddress}/${tokenId}`);
          return null;
        }
      };

      // Process V2 fixed price listings from marketplace_items
      for (const listing of v2Listings) {
        try {
          // Fetch metadata from Gravity API
          const metadata = await fetchMetadataFromGravity(listing.contract_address, listing.token_id.toString());
          
          activeListings.push({
            collection: listing.contract_address,
            tokenId: BigInt(listing.token_id),
            seller: listing.seller_wallet_address,
            price: BigInt(Math.floor(Number(listing.price) * 1e18)),
            isPrivate: listing.is_private || false,
            allowedBuyer: listing.allowed_buyer || '0x0000000000000000000000000000000000000000',
            marketplace: 'v2',
            metadata: metadata || {
              name: `NFT #${listing.token_id}`,
              description: '',
              image: '',
              attributes: [],
            },
          });
          successCount++;
        } catch (err) {
          console.error(`Error processing V2 listing for ${listing.contract_address}/${listing.token_id}:`, err);
          errorCount++;
        }
      }

      // Process V2 auctions from marketplace_items
      for (const auction of v2Auctions) {
        try {
          // Fetch metadata from Gravity API
          const metadata = await fetchMetadataFromGravity(auction.contract_address, auction.token_id.toString());
          
          activeAuctions.push({
            collection: auction.contract_address,
            tokenId: BigInt(auction.token_id),
            seller: auction.seller_wallet_address,
            startingPrice: BigInt(Math.floor(Number(auction.price) * 1e18)),
            highestBid: BigInt(Math.floor(Number(auction.highest_bid || 0) * 1e18)),
            highestBidder: auction.highest_bidder_wallet || '0x0000000000000000000000000000000000000000',
            endTime: BigInt(new Date(auction.auction_end_time).getTime() / 1000),
            metadata: metadata || {
              name: `NFT #${auction.token_id}`,
              description: '',
              image: '',
              attributes: [],
            },
          });
          successCount++;
        } catch (err) {
          console.error(`Error processing V2 auction for ${auction.contract_address}/${auction.token_id}:`, err);
          errorCount++;
        }
      }

      // Process V1 marketplace listings (legacy)
      for (const listing of v1Listings) {
        try {
          // Fetch metadata from Gravity API
          const metadata = await fetchMetadataFromGravity(listing.contract_address, listing.token_id.toString());
          
          activeListings.push({
            collection: listing.contract_address,
            tokenId: BigInt(listing.token_id),
            seller: listing.seller_wallet_address,
            price: BigInt(Math.floor(Number(listing.price) * 1e18)),
            isPrivate: listing.is_private || false,
            allowedBuyer: listing.allowed_buyer || '0x0000000000000000000000000000000000000000',
            marketplace: 'v1',
            metadata: metadata || {
              name: `NFT #${listing.token_id}`,
              description: '',
              image: '',
              attributes: [],
            },
          });
          successCount++;
        } catch (err) {
          console.error(`Error processing V1 listing for ${listing.contract_address}/${listing.token_id}:`, err);
          errorCount++;
        }
      }

      DEBUG && console.log(`Marketplace query completed: ${activeListings.length} listings (V1+V2), ${activeAuctions.length} auctions (V2 only), ${successCount} successes, ${errorCount} errors`);
      return { listings: activeListings, auctions: activeAuctions };
    },
    enabled: !!publicClient,
    refetchInterval: 3600000, // 1 hour
    staleTime: 3500000,
  });

  const listings = data?.listings || [];
  const auctions = data?.auctions || [];

  // Log query errors for debugging
  if (error) {
    console.error('Marketplace listings query error:', error);
  }

  // Refresh marketplace state
  /**
   * Refresh marketplace listings - now just invalidates React Query cache.
   * DEPRECATED: nft_metadata sync removed - Gravity Explorer API is source of truth.
   */
  const refresh = async () => {
    if (!publicClient) {
      toast.error('Not connected to network');
      return;
    }

    setIsRefreshing(true);
    toast.info('Refreshing marketplace listings...');

    try {
      // Just refetch - no more nft_metadata updates needed
      // Gravity Explorer API provides current metadata
      await refetch();
      toast.success('Marketplace listings refreshed');
    } catch (error) {
      console.error('Error refreshing marketplace:', error);
      toast.error('Failed to refresh marketplace');
    } finally {
      setIsRefreshing(false);
    }
  };

  return {
    listings,
    auctions,
    loading: isLoading,
    isRefreshing,
    refresh,
    totalListings: listings.length,
    totalAuctions: auctions.length,
  };
};
