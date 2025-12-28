/**
 * OPTIMIZED: Fast marketplace listings fetching using database + Gravity Explorer API
 * 
 * Performance optimizations:
 * - Uses professional cache system with LRU eviction (1-hour TTL)
 * - Parallel fetching from Gravity Explorer API
 * - 3-tier fallback: Gravity API → Lumio Indexer → Blockchain+IPFS
 */

import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { createPublicClient, http, parseAbi } from 'viem';
import { gravityChain } from '@/config/wagmi';
import { resolveUrl } from '@/lib/ipfs-resolver';
import { GravityExplorerAPI } from '@/services/gravityExplorerApi';
import { cache, CacheNamespace, CacheHelpers } from '@/lib/cache';

const INDEXER_BASE_URL = 'https://lumio-nft-api.possibleorieke.workers.dev/v1';

const DEBUG = import.meta.env.DEV && false;

// ========== API TESTING MODE ==========
// Change this to test different APIs:
// 1 = Lumio Indexer API
// 2 = Gravity Explorer API (no /v2)
// 3 = Gravity Explorer API v2
const TEST_API_MODE = 1;
// ======================================

// Create a viem public client for blockchain calls
const publicClient = createPublicClient({
  chain: gravityChain,
  transport: http('https://rpc.gravity.xyz'),
});

const ERC721_ABI = parseAbi([
  'function tokenURI(uint256 tokenId) view returns (string)',
]);

/**
 * Fetch NFT metadata - TEST MODE for API comparison
 */
async function fetchNFTFromGravityExplorer(collectionAddress: string, tokenId: string) {
  const cacheKey = `${collectionAddress.toLowerCase()}-${tokenId}`;
  
  // Check professional cache first (1-hour TTL with LRU eviction)
  const cached = cache.get(CacheNamespace.NFT_METADATA, cacheKey);
  if (cached) {
    console.log(`⚡ [API ${TEST_API_MODE}] Cache hit for ${cacheKey}`);
    return cached;
  }
  
  console.log(`🧪 Testing API ${TEST_API_MODE} for ${collectionAddress}/${tokenId}`);
  
  try {
    let result;
    
    if (TEST_API_MODE === 1) {
      // API 1: Lumio Indexer
      console.log(`📡 [API 1] Using Lumio Indexer: ${INDEXER_BASE_URL}`);
      const url = `${INDEXER_BASE_URL}/nft/${collectionAddress}/${tokenId}`;
      const response = await fetch(url);
      
      if (!response.ok) {
        throw new Error(`Lumio Indexer failed: ${response.status}`);
      }
      
      const data = await response.json();
      const nft = data.success ? data.data : data;
      
      result = {
        name: nft.name || `NFT #${tokenId}`,
        description: nft.description || '',
        image_url: nft.image_url || nft.image || '',
        attributes: nft.attributes || [],
        owner_address: nft.owner_address || '',
      };
      
    } else if (TEST_API_MODE === 2) {
      // API 2: Gravity Explorer API (no /v2)
      console.log(`📡 [API 2] Using Gravity Explorer (no /v2)`);
      const url = `https://explorer.gravity.xyz/api/tokens/${collectionAddress}/instances/${tokenId}`;
      const response = await fetch(url);
      
      if (!response.ok) {
        throw new Error(`Gravity API (no v2) failed: ${response.status}`);
      }
      
      const nft = await response.json();
      
      result = {
        name: nft.metadata?.name || `NFT #${tokenId}`,
        description: nft.metadata?.description || '',
        image_url: nft.image_url || nft.metadata?.image || '',
        attributes: nft.metadata?.attributes || [],
        owner_address: nft.owner?.hash || '',
      };
      
    } else if (TEST_API_MODE === 3) {
      // API 3: Gravity Explorer API v2
      console.log(`📡 [API 3] Using Gravity Explorer API v2`);
      const nft = await GravityExplorerAPI.getNFTInstance(collectionAddress, tokenId);
      
      if (!nft) {
        throw new Error('Gravity API v2 returned null');
      }
      
      const normalized = GravityExplorerAPI.normalizeGravityNFT(nft);
      
      result = {
        name: normalized.name || `NFT #${tokenId}`,
        description: normalized.description || '',
        image_url: normalized.image || '',
        attributes: normalized.attributes || [],
        owner_address: normalized.owner || '',
      };
    }
    
    if (!result) {
      throw new Error(`API ${TEST_API_MODE} returned no result`);
    }
    
    // Cache with professional cache system (1-hour TTL)
    cache.set(CacheNamespace.NFT_METADATA, cacheKey, result);
    
    console.log(`✅ [API ${TEST_API_MODE}] Success: ${result.name}`);
    return result;
    
  } catch (error) {
    console.error(`❌ [API ${TEST_API_MODE}] Failed for ${collectionAddress}/${tokenId}:`, error);
    // Return minimal data instead of null to avoid breaking UI
    return {
      name: `NFT #${tokenId}`,
      description: '',
      image_url: '',
      attributes: [],
      owner_address: '',
    };
  }
}

/**
 * PRIORITY 2: Fallback to Lumio Indexer API
 */
async function fetchFromLumioIndexer(collectionAddress: string, tokenId: string, cacheKey: string) {
  try {
    DEBUG && console.log(`🔍 [2/3] Lumio Indexer fallback for ${collectionAddress}/${tokenId}`);
    
    const url = `${INDEXER_BASE_URL}/nft/${collectionAddress}/${tokenId}`;
    const response = await fetch(url);
    
    if (!response.ok) {
      DEBUG && console.warn(`⚠️ Lumio Indexer failed, trying blockchain...`);
      return await fetchFromBlockchainAndIPFS(collectionAddress, tokenId, cacheKey);
    }
    
    const data = await response.json();
    const nft = data.success ? data.data : data;
    
    if (!nft) {
      DEBUG && console.warn(`⚠️ Lumio Indexer returned no data, trying blockchain...`);
      return await fetchFromBlockchainAndIPFS(collectionAddress, tokenId, cacheKey);
    }
    
    const result = {
      name: nft.name || `NFT #${tokenId}`,
      description: nft.description || '',
      image_url: nft.image_url || nft.image || '',
      attributes: nft.attributes || [],
      owner_address: nft.owner_address || '',
    };
    
    // Cache with professional cache system (1-hour TTL)
    cache.set(CacheNamespace.NFT_METADATA, cacheKey, result);
    
    DEBUG && console.log(`✅ Lumio Indexer success: ${result.name}`);
    return result;
  } catch (error) {
    DEBUG && console.warn(`⚠️ Lumio Indexer error, trying blockchain:`, error);
    return await fetchFromBlockchainAndIPFS(collectionAddress, tokenId, cacheKey);
  }
}

/**
 * PRIORITY 3: Final fallback - Fetch metadata from blockchain tokenURI + IPFS
 */
async function fetchFromBlockchainAndIPFS(collectionAddress: string, tokenId: string, cacheKey: string) {
  try {
    DEBUG && console.log(`⛓️ [3/3] Blockchain fallback for ${collectionAddress}/${tokenId}`);
    
    // Get tokenURI from contract
    const tokenURI = await publicClient.readContract({
      address: collectionAddress as `0x${string}`,
      abi: parseAbi(['function tokenURI(uint256) view returns (string)']),
      functionName: 'tokenURI',
      args: [BigInt(tokenId)],
    });

    if (!tokenURI) {
      DEBUG && console.warn(`⚠️ No tokenURI for ${collectionAddress}/${tokenId}`);
      return null;
    }

    // Resolve IPFS URL and fetch metadata
    const metadataUrl = resolveUrl(tokenURI);
    const response = await fetch(metadataUrl);
    
    if (!response.ok) {
      DEBUG && console.warn(`⚠️ Failed to fetch metadata from ${metadataUrl}`);
      return null;
    }

    const metadata = await response.json();
    
    const result = {
      name: metadata.name || `NFT #${tokenId}`,
      description: metadata.description || '',
      image_url: resolveUrl(metadata.image || ''),
      attributes: metadata.attributes || [],
      owner_address: '',
    };

    // Cache with professional cache system (1-hour TTL)
    cache.set(CacheNamespace.NFT_METADATA, cacheKey, result);

    DEBUG && console.log(`✅ Blockchain fallback success: ${result.name}`);
    return result;
  } catch (error) {
    DEBUG && console.warn(`⚠️ Blockchain fallback failed for ${collectionAddress}/${tokenId}:`, error);
    return null;
  }
}

/**
 * Save NFT metadata to database for caching (DEPRECATED - Gravity API is now primary source)
 * Keeping for backward compatibility but not actively used
 */
async function saveMetadataToDatabase(
  collectionAddress: string,
  tokenId: string,
  metadata: {
    name: string;
    description: string;
    image_url: string;
    attributes?: any[];
    owner_address?: string;
  }
) {
  try {
    const { error } = await supabase
      .from('nft_metadata')
      .upsert({
        collection_address: collectionAddress.toLowerCase(),
        token_id: parseInt(tokenId, 10),
        name: metadata.name,
        description: metadata.description || '',
        image_url: metadata.image_url,
        attributes: metadata.attributes || [],
        owner_address: metadata.owner_address || '0x0000000000000000000000000000000000000000',
        updated_at: new Date().toISOString(),
      }, {
        onConflict: 'collection_address,token_id',
      });
    
    if (error) {
      DEBUG && console.warn(`⚠️ Failed to cache metadata for ${collectionAddress}/${tokenId}:`, error.message);
    } else {
      DEBUG && console.log(`💾 Cached metadata for ${collectionAddress}/${tokenId}`);
    }
  } catch (err) {
    DEBUG && console.warn(`⚠️ Error saving metadata:`, err);
  }
}

/**
 * Fetch NFT metadata from blockchain (tokenURI) and metadata JSON
 */
async function fetchNFTFromBlockchain(collectionAddress: string, tokenId: string) {
  try {
    DEBUG && console.log(`🔗 Fetching tokenURI for ${collectionAddress}/${tokenId} from blockchain...`);
    
    // Step 1: Get tokenURI from blockchain
    const tokenURI = await publicClient.readContract({
      address: collectionAddress as `0x${string}`,
      abi: ERC721_ABI,
      functionName: 'tokenURI',
      args: [BigInt(tokenId)],
    } as any) as string;
    
    if (!tokenURI) {
      DEBUG && console.warn(`⚠️ No tokenURI returned for ${collectionAddress}/${tokenId}`);
      return null;
    }
    
    DEBUG && console.log(`📍 TokenURI: ${tokenURI}`);
    
    // Step 2: Fetch metadata JSON from URI
    const metadataUrl = resolveUrl(tokenURI) || tokenURI;
    
    const response = await fetch(metadataUrl, {
      signal: AbortSignal.timeout(10000), // 10 second timeout
    });
    
    if (!response.ok) {
      DEBUG && console.warn(`⚠️ Metadata fetch failed: ${response.status} for ${metadataUrl}`);
      return null;
    }
    
    const metadata = await response.json();
    
    // Convert IPFS image URLs
    let imageUrl = resolveUrl(metadata.image) || '';
    
    DEBUG && console.log(`✅ Fetched metadata for ${collectionAddress}/${tokenId}:`, {
      name: metadata.name,
      hasImage: !!imageUrl,
    });
    
    return {
      name: metadata.name || `NFT #${tokenId}`,
      description: metadata.description || '',
      image_url: imageUrl,
      attributes: metadata.attributes || [],
      owner_address: metadata.owner || '',
    };
  } catch (error) {
    DEBUG && console.warn(`⚠️ Error fetching from blockchain:`, error);
    return null;
  }
}

/**
 * Fetch NFT metadata from Indexer API as fallback (deprecated - Indexer doesn't have metadata)
 */
async function fetchNFTFromIndexer(collectionAddress: string, tokenId: string) {
  try {
    const url = `${INDEXER_BASE_URL}/nft/${collectionAddress}/${tokenId}`;
    const response = await fetch(url);
    
    if (!response.ok) {
      DEBUG && console.warn(`⚠️ Indexer API returned ${response.status} for ${collectionAddress}/${tokenId}`);
      return null;
    }
    
    const result = await response.json();
    
    if (result.success && result.data) {
      return {
        name: result.data.name,
        description: result.data.description,
        image_url: result.data.image_url,
        attributes: result.data.attributes,
        owner_address: result.data.owner_address,
      };
    }
    
    return null;
  } catch (error) {
    DEBUG && console.warn(`⚠️ Error fetching from Indexer API:`, error);
    return null;
  }
}

export interface MarketplaceListingFast {
  // Marketplace item fields
  id: string;
  collection_address: string;
  token_id: string;
  price: string;
  listing_type: 'fixed' | 'auction';
  listing_status: 'active' | 'sold' | 'cancelled';
  seller_address: string;
  buyer_address: string | null;
  marketplace_name: string;
  is_active: boolean;
  list_id: number | null;
  transaction_hash: string | null;
  block_number: number | null;
  created_at: string;
  updated_at: string;
  // NFT metadata fields
  nft_name: string | null;
  nft_description: string | null;
  nft_image_url: string | null;
  nft_attributes: any;
  owner_address: string;
}

export interface MarketplaceAuctionFast extends MarketplaceListingFast {
  // Auction-specific fields
  auction_end_time: string | null;
  highest_bid: string | null;
  highest_bidder: string | null;
  // Computed field for UI
  has_ended: boolean;
  needs_claiming: boolean;
}

/**
 * Get all active marketplace listings (fixed price)
 */
export const useAllMarketplaceListingsFast = (limit = 100) => {
  return useQuery({
    queryKey: ['marketplace-listings-fast', limit],
    queryFn: async () => {
      DEBUG && console.log('⚡ Fast query: Fetching marketplace listings from database');

      // Step 1a: Get EXTERNAL marketplace items (Galxe, etc.)
      const { data: externalItems, error: externalError } = await supabase
        .from('external_marketplace_items')
        .select('id, collection_address, token_id, price, listing_type, listing_status, seller_address, buyer_address, marketplace_name, is_active, list_id, transaction_hash, block_number, created_at, updated_at')
        .eq('is_active', true)
        .eq('listing_type', 'fixed')
        .order('price', { ascending: true })
        .limit(limit);

      if (externalError) {
        DEBUG && console.error('❌ Error fetching external marketplace listings:', externalError);
        throw externalError;
      }

      // Step 1b: Get LUMIO FACTORY marketplace items directly from marketplace_items table
      const { data: lumioItemsRaw, error: lumioError } = await supabase
        .from('marketplace_items')
        .select('id, contract_address, token_id, price, listing_type, seller_wallet_address, is_active, transaction_hash, created_at, updated_at')
        .eq('is_active', true)
        .eq('listing_type', 'fixed_price')
        .order('price', { ascending: true })
        .limit(limit);

      if (lumioError) {
        DEBUG && console.warn('⚠️ Error fetching Lumio factory listings:', lumioError);
      }

      // Convert Lumio items to common format
      const lumioItems = (lumioItemsRaw || []).map((item: any) => ({
        id: item.id,
        collection_address: item.contract_address,
        token_id: item.token_id?.toString() || '',
        price: item.price?.toString() || '0',
        listing_type: 'fixed' as const,
        listing_status: 'active' as const,
        seller_address: item.seller_wallet_address,
        buyer_address: null,
        marketplace_name: 'lumio',
        is_active: item.is_active,
        list_id: null,
        transaction_hash: item.transaction_hash,
        block_number: null,
        created_at: item.created_at,
        updated_at: item.updated_at,
      }));

      DEBUG && console.log(`📦 Fetched ${externalItems?.length || 0} external listings + ${lumioItems?.length || 0} Lumio factory listings`);

      // Combine both sources
      const marketplaceItems = [...(externalItems || []), ...lumioItems];

      if (marketplaceItems.length === 0) {
        DEBUG && console.log('✅ Fast query: 0 active listings');
        return [];
      }

      // Step 2: Fetch metadata from Gravity Explorer API (PRIMARY SOURCE)
      DEBUG && console.log(`🌍 Fetching metadata from Gravity Explorer for ${marketplaceItems.length} items...`);
      
      const metadataMap = new Map<string, any>();
      
      // Fetch metadata in parallel from Gravity Explorer API
      const metadataPromises = marketplaceItems.map(async (item: any) => {
        const collectionAddress = item.collection_address?.toLowerCase();
        const tokenId = item.token_id?.toString() || '0';
        const key = `${collectionAddress}-${tokenId}`;
        
        try {
          const metadata = await fetchNFTFromGravityExplorer(collectionAddress, tokenId);
          if (metadata) {
            return { key, metadata };
          }
        } catch (error) {
          DEBUG && console.warn(`⚠️ Failed to fetch ${key}:`, error);
        }
        return { key, metadata: null };
      });
      
      const metadataResults = await Promise.all(metadataPromises);
      metadataResults.forEach(({ key, metadata }) => {
        if (metadata) {
          metadataMap.set(key, metadata);
        }
      });
      
      DEBUG && console.log(`✅ Gravity Explorer: Got metadata for ${metadataMap.size}/${marketplaceItems.length} items`);

      // Step 3: Fallback to blockchain for any missing metadata
      const missingItems = marketplaceItems.filter((item: any) => {
        const key = `${item.collection_address?.toLowerCase()}-${item.token_id}`;
        return !metadataMap.has(key);
      });
      
      if (missingItems.length > 0) {
        DEBUG && console.log(`🔗 Fetching ${missingItems.length} missing NFTs from blockchain...`);
        
        const blockchainPromises = missingItems.map(item =>
          fetchNFTFromBlockchain(item.collection_address, item.token_id?.toString() || '0')
            .then(data => ({ item, data }))
        );
        
        const blockchainResults = await Promise.all(blockchainPromises);
        
        blockchainResults.forEach(({ item, data }) => {
          if (data) {
            const key = `${item.collection_address?.toLowerCase()}-${item.token_id}`;
            metadataMap.set(key, data);
          }
        });
        
        DEBUG && console.log(`✅ Blockchain fallback: Now have ${metadataMap.size} total`);
      }

      // Step 4: Combine data - always include listings even without metadata
      const listings: MarketplaceListingFast[] = marketplaceItems.map((item: any) => {
        const key = `${item.collection_address?.toLowerCase()}-${item.token_id}`;
        const nft = metadataMap.get(key);
        
        // Generate fallback name/image for display
        const fallbackName = `NFT #${item.token_id}`;
        const fallbackImage = ''; // Empty string will trigger placeholder in UI

        return {
          id: item.id,
          collection_address: item.collection_address,
          token_id: item.token_id?.toString() || '',
          price: item.price?.toString() || '0',
          listing_type: item.listing_type || 'fixed',
          listing_status: item.listing_status || 'active',
          seller_address: item.seller_address,
          buyer_address: item.buyer_address,
          marketplace_name: item.marketplace_name || 'openmarket',
          is_active: item.is_active,
          list_id: item.list_id,
          transaction_hash: item.transaction_hash,
          block_number: item.block_number,
          created_at: item.created_at,
          updated_at: item.updated_at,
          // NFT metadata from Gravity API with fallbacks
          nft_name: nft?.name || fallbackName,
          nft_description: nft?.description || null,
          nft_image_url: nft?.image_url || fallbackImage,
          nft_attributes: nft?.attributes || null,
          owner_address: item.seller_address,
        };
      });

      const withMetadata = listings.filter(l => l.nft_image_url).length;
      DEBUG && console.log(`✅ Fast query: ${marketplaceItems.length} listings total, ${withMetadata} with images from Gravity API`);

      return listings;
    },
    staleTime: 30000, // 30 seconds - Gravity API is fast
    gcTime: 5 * 60 * 1000, // 5 minutes
  });
};

/**
 * Get all active marketplace auctions
 */
export const useAllAuctionsFast = (limit = 50) => {
  return useQuery({
    queryKey: ['marketplace-auctions-fast', limit],
    queryFn: async () => {
      DEBUG && console.log('⚡ Fast query: Fetching marketplace auctions from database');

      // Step 1a: Get EXTERNAL marketplace auction items
      const { data: externalItems, error: externalError } = await supabase
        .from('external_marketplace_items')
        .select('id, collection_address, token_id, price, listing_type, listing_status, seller_address, buyer_address, marketplace_name, is_active, list_id, transaction_hash, block_number, created_at, updated_at')
        .eq('is_active', true)
        .eq('listing_type', 'auction')
        .order('created_at', { ascending: false })
        .limit(limit);

      if (externalError) {
        DEBUG && console.error('❌ Error fetching external marketplace auctions:', externalError);
        throw externalError;
      }

      // Step 1b: Get LUMIO FACTORY auction items from marketplace_items table
      const { data: lumioItemsRaw, error: lumioError } = await supabase
        .from('marketplace_items')
        .select('id, contract_address, token_id, price, listing_type, seller_wallet_address, is_active, transaction_hash, created_at, updated_at, auction_end_time, highest_bid, highest_bidder_wallet')
        .eq('is_active', true)
        .eq('listing_type', 'auction')
        .order('created_at', { ascending: false })
        .limit(limit);

      if (lumioError) {
        DEBUG && console.warn('⚠️ Error fetching Lumio factory auctions:', lumioError);
      }

      // Convert Lumio items to common format
      const lumioItems = (lumioItemsRaw || []).map((item: any) => ({
        id: item.id,
        collection_address: item.contract_address,
        token_id: item.token_id?.toString() || '',
        price: item.price?.toString() || '0',
        listing_type: 'auction' as const,
        listing_status: 'active' as const,
        seller_address: item.seller_wallet_address,
        buyer_address: null,
        marketplace_name: 'lumio',
        is_active: item.is_active,
        list_id: null,
        transaction_hash: item.transaction_hash,
        block_number: null,
        created_at: item.created_at,
        updated_at: item.updated_at,
        // Auction-specific fields
        auction_end_time: item.auction_end_time,
        highest_bid: item.highest_bid?.toString() || '0',
        highest_bidder: item.highest_bidder_wallet,
      }));

      DEBUG && console.log(`📦 Fetched ${externalItems?.length || 0} external auctions + ${lumioItems?.length || 0} Lumio factory auctions`);

      // Combine both sources
      const marketplaceItems = [...(externalItems || []), ...lumioItems];

      if (marketplaceItems.length === 0) {
        DEBUG && console.log('✅ Fast query: 0 active auctions');
        return [];
      }

      // Step 2: Fetch metadata from Gravity Explorer API
      DEBUG && console.log(`🌍 Fetching auction metadata from Gravity Explorer for ${marketplaceItems.length} items...`);
      
      const metadataMap = new Map<string, any>();
      
      const metadataPromises = marketplaceItems.map(async (item: any) => {
        const collectionAddress = item.collection_address?.toLowerCase();
        const tokenId = item.token_id?.toString() || '0';
        const key = `${collectionAddress}-${tokenId}`;
        
        try {
          const metadata = await fetchNFTFromGravityExplorer(collectionAddress, tokenId);
          if (metadata) {
            return { key, metadata };
          }
        } catch (error) {
          DEBUG && console.warn(`⚠️ Failed to fetch ${key}:`, error);
        }
        return { key, metadata: null };
      });
      
      const metadataResults = await Promise.all(metadataPromises);
      metadataResults.forEach(({ key, metadata }) => {
        if (metadata) {
          metadataMap.set(key, metadata);
        }
      });

      // Step 3: Fallback to blockchain for missing metadata
      const missingItems = marketplaceItems.filter((item: any) => {
        const key = `${item.collection_address?.toLowerCase()}-${item.token_id}`;
        return !metadataMap.has(key);
      });
      
      if (missingItems.length > 0) {
        DEBUG && console.log(`🔗 Fetching ${missingItems.length} missing auction NFTs from blockchain...`);
        
        const blockchainResults = await Promise.all(
          missingItems.map(item =>
            fetchNFTFromBlockchain(item.collection_address, item.token_id?.toString() || '0')
              .then(data => ({ item, data }))
          )
        );
        
        blockchainResults.forEach(({ item, data }) => {
          if (data) {
            const key = `${item.collection_address?.toLowerCase()}-${item.token_id}`;
            metadataMap.set(key, data);
          }
        });
      }

      // Step 4: Combine data and filter expired auctions
      const now = Math.floor(Date.now() / 1000);
      
      const auctions: MarketplaceAuctionFast[] = marketplaceItems.map((item: any) => {
        const key = `${item.collection_address?.toLowerCase()}-${item.token_id}`;
        const nft = metadataMap.get(key);
        
        // Parse auction end time
        const endTimeStr = item.auction_end_time;
        let endTimeSeconds = 0;
        if (endTimeStr) {
          // Handle both ISO date strings and Unix timestamps
          const parsed = Date.parse(endTimeStr);
          endTimeSeconds = isNaN(parsed) ? Number(endTimeStr) : Math.floor(parsed / 1000);
        }
        
        const hasEnded = endTimeSeconds > 0 && endTimeSeconds <= now;
        const hasBids = item.highest_bid && BigInt(item.highest_bid || '0') > 0n;
        const needsClaiming = hasEnded && hasBids;

        return {
          id: item.id,
          collection_address: item.collection_address,
          token_id: item.token_id,
          price: item.price?.toString() || '0',
          listing_type: item.listing_type,
          listing_status: item.listing_status,
          seller_address: item.seller_address,
          buyer_address: item.buyer_address,
          marketplace_name: item.marketplace_name,
          is_active: item.is_active,
          list_id: item.list_id,
          transaction_hash: item.transaction_hash,
          block_number: item.block_number,
          created_at: item.created_at,
          updated_at: item.updated_at,
          nft_name: nft?.name || null,
          nft_description: nft?.description || null,
          nft_image_url: nft?.image_url || null,
          nft_attributes: nft?.attributes || null,
          owner_address: nft?.owner_address || '',
          // Auction-specific fields
          auction_end_time: endTimeStr || null,
          highest_bid: item.highest_bid?.toString() || null,
          highest_bidder: item.highest_bidder || null,
          has_ended: hasEnded,
          needs_claiming: needsClaiming,
        };
      });
      
      // Filter out expired auctions that don't need claiming (no bids)
      // Keep: active auctions OR ended auctions with bids (need to be claimed)
      const activeAuctions = auctions.filter(a => !a.has_ended || a.needs_claiming);

      const withMetadata = activeAuctions.filter(a => a.nft_image_url).length;
      const fromBlockchain = metadataMap.size;
      const expiredFiltered = auctions.length - activeAuctions.length;
      DEBUG && console.log(`✅ Fast query: ${marketplaceItems.length} auctions → ${activeAuctions.length} active (${expiredFiltered} expired filtered out), ${withMetadata} with metadata (${fromBlockchain} from API/blockchain)`);

      return activeAuctions;
    },
    staleTime: 3500000,
    refetchInterval: 3600000, // 1 hour
  });
};

/**
 * Get marketplace items for a specific collection
 */
export const useCollectionMarketplaceItemsFast = (collectionAddress: string | undefined) => {
  return useQuery({
    queryKey: ['collection-marketplace-fast', collectionAddress?.toLowerCase()],
    queryFn: async () => {
      if (!collectionAddress) return [];

      const { data: marketplaceItems, error: marketplaceError } = await supabase
        .from('external_marketplace_items')
        .select('id, collection_address, token_id, price, listing_type, listing_status, seller_address, buyer_address, marketplace_name, is_active, list_id, transaction_hash, block_number, created_at, updated_at')
        .eq('collection_address', collectionAddress.toLowerCase())
        .eq('is_active', true)
        .order('price', { ascending: true });

      if (marketplaceError) throw marketplaceError;
      if (!marketplaceItems || marketplaceItems.length === 0) return [];

      // Fetch metadata from Gravity Explorer API
      const metadataMap = new Map<string, any>();
      
      const metadataPromises = marketplaceItems.map(async (item: any) => {
        const key = `${item.collection_address?.toLowerCase()}-${item.token_id}`;
        try {
          const metadata = await fetchNFTFromGravityExplorer(item.collection_address, item.token_id?.toString() || '0');
          if (metadata) return { key, metadata };
        } catch (error) {
          DEBUG && console.warn(`⚠️ Failed to fetch ${key}:`, error);
        }
        return { key, metadata: null };
      });
      
      const results = await Promise.all(metadataPromises);
      results.forEach(({ key, metadata }) => {
        if (metadata) metadataMap.set(key, metadata);
      });

      return marketplaceItems.map((item: any) => {
        const key = `${item.collection_address?.toLowerCase()}-${item.token_id}`;
        const nft = metadataMap.get(key);
        return {
          ...item,
          price: item.price?.toString() || '0',
          nft_name: nft?.name || `NFT #${item.token_id}`,
          nft_description: nft?.description || null,
          nft_image_url: nft?.image_url || null,
          nft_attributes: nft?.attributes || null,
          owner_address: nft?.owner_address || item.seller_address || '',
        };
      });
    },
    enabled: !!collectionAddress,
    staleTime: 30000,
  });
};

/**
 * Get paginated marketplace listings
 */
export const useAllMarketplaceListingsPaginated = (page = 1, limit = 20) => {
  return useQuery({
    queryKey: ['marketplace-listings-paginated', page, limit],
    queryFn: async () => {
      const from = (page - 1) * limit;
      const to = from + limit - 1;

      const { data: marketplaceItems, error: marketplaceError, count } = await supabase
        .from('external_marketplace_items')
        .select('*', { count: 'exact' })
        .eq('is_active', true)
        .eq('listing_type', 'fixed')
        .order('price', { ascending: true })
        .range(from, to);

      if (marketplaceError) throw marketplaceError;
      if (!marketplaceItems || marketplaceItems.length === 0) {
        return {
          listings: [],
          pagination: { page, limit, total: 0, totalPages: 0, hasMore: false },
        };
      }

      // Fetch metadata from Gravity Explorer API
      const metadataMap = new Map<string, any>();
      
      const metadataPromises = marketplaceItems.map(async (item: any) => {
        const key = `${item.collection_address?.toLowerCase()}-${item.token_id}`;
        try {
          const metadata = await fetchNFTFromGravityExplorer(item.collection_address, item.token_id?.toString() || '0');
          if (metadata) return { key, metadata };
        } catch (error) {
          DEBUG && console.warn(`⚠️ Failed to fetch ${key}:`, error);
        }
        return { key, metadata: null };
      });
      
      const results = await Promise.all(metadataPromises);
      results.forEach(({ key, metadata }) => {
        if (metadata) metadataMap.set(key, metadata);
      });

      const listings = marketplaceItems.map((item: any) => {
        const key = `${item.collection_address?.toLowerCase()}-${item.token_id}`;
        const nft = metadataMap.get(key);
        return {
          ...item,
          price: item.price?.toString() || '0',
          nft_name: nft?.name || `NFT #${item.token_id}`,
          nft_description: nft?.description || null,
          nft_image_url: nft?.image_url || null,
          nft_attributes: nft?.attributes || null,
          owner_address: nft?.owner_address || item.seller_address || '',
        };
      });

      return {
        listings,
        pagination: {
          page,
          limit,
          total: count || 0,
          totalPages: Math.ceil((count || 0) / limit),
          hasMore: to < (count || 0),
        },
      };
    },
    staleTime: 60000,
    placeholderData: (previousData) => previousData,
  });
};
