import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { createPublicClient, http } from 'viem';
import { gravityChain, monadChain } from '@/config/chains';
import { resolveUrl } from '@/lib/ipfs-resolver';
import { GravityExplorerAPI } from '@/services/gravityExplorerApi';

const INDEXER_BASE_URL = 'https://lumio-nft-api.possibleorieke.workers.dev/v1';

// Debug mode - set to false in production for performance
const DEBUG = import.meta.env.DEV && false;

// Create public clients for each chain
const gravityClient = createPublicClient({
  chain: gravityChain as any,
  transport: http('https://rpc.gravity.xyz'),
});

const monadClient = createPublicClient({
  chain: monadChain as any,
  transport: http(monadChain.rpcUrls.default.http[0]),
});

function getPublicClientForChain(chainId?: number) {
  return chainId === monadChain.id ? monadClient : gravityClient;
}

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


/**
 * Fetch NFT metadata from tokenURI via RPC call
 */
async function fetchNFTMetadataViaRPC(
  collectionAddress: string,
  tokenId: number
): Promise<string> {
  try {
    // Get tokenURI from contract
    const tokenURI = await gravityClient.readContract({
      address: collectionAddress as `0x${string}`,
      abi: ERC721_ABI,
      functionName: 'tokenURI',
      args: [BigInt(tokenId)],
    } as any) as string;

    if (!tokenURI) return '';

    // Convert IPFS URL if needed
    const metadataUrl = resolveUrl(tokenURI) || tokenURI;

    // Fetch metadata JSON
    const metadataResponse = await fetch(metadataUrl);
    if (!metadataResponse.ok) return '';

    const metadata = await metadataResponse.json();
    return resolveUrl(metadata.image) || '';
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
      `${INDEXER_BASE_URL}/collection/${collectionAddress}/nfts?page=1&limit=1`,
      {
        cache: 'no-cache', // Prevent stale cached data
      }
    );
    
    if (response.ok) {
      const result = await response.json();
      const responseData = result.success ? result.data : result;
      const nftsArray = responseData.nfts || [];
      
      if (nftsArray.length > 0) {
        const firstNFT = nftsArray[0];
        const imageUrl = firstNFT.image_url || firstNFT.image;
        const convertedUrl = resolveUrl(imageUrl);
        
        // If we have a valid image URL from indexer, use it
        if (convertedUrl) {
          return convertedUrl;
        }
      }
    }

    // Fallback to RPC: Try to fetch tokenURI for token ID 0 or 1
    DEBUG && console.log(`Falling back to RPC for collection: ${collectionAddress}`);
    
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
  volume_1h: number;
  volume_24h: number;
  volume_7d: number;
  volume_change_24h: number;
  volume_change_7d: number;
  total_supply: number;
  total_holders: number;
  total_sales: number;
  sales_1h: number;
  sales_24h: number;
  sales_7d: number;
  listed_count: number;
  avg_price: number;
  highest_sale: number;
  is_verified: boolean;
  deployer_address?: string;
}

interface IndexerCollection {
  contract_address: string;
  name?: string; // From collections list endpoint
  collection_name?: string; // From single collection endpoint
  symbol?: string;
  collection_symbol?: string; // From single collection endpoint
  contract_type?: string;
  total_supply?: number;
  total_nfts?: number; // From single collection endpoint
  is_verified?: boolean;
  profile_image?: string | null; // New field from API
  image_url?: string | null; // Legacy field
  deployer_address?: string; // Contract deployer address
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
  return useQuery({
    queryKey: ['external-collections', page, limit, verifiedOnly],
    queryFn: async () => {
      DEBUG && console.log('🌐 useExternalCollections queryFn called with:', { page, limit, verifiedOnly });
      
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        verified_only: verifiedOnly.toString(),
      });

      try {
        const url = `${INDEXER_BASE_URL}/collections?${params}`;
        DEBUG && console.log('📡 Fetching external collections from:', url);
        
        const response = await fetch(url, {
          cache: 'no-cache', // Prevent stale cached data
        });
        
        DEBUG && console.log('📡 Response status:', response.status, response.statusText);
        
        if (!response.ok) {
          const errorText = await response.text();
          console.error('❌ External collections API error:', errorText);
          
          // Return empty result instead of throwing to prevent UI breaking
          return {
            collections: [],
            pagination: {
              page,
              limit,
              total: 0,
              total_pages: 0,
              has_more: false,
            },
          };
        }
        
        const result = await response.json();
        DEBUG && console.log('📦 External collections API raw response:', result);
        
        // Handle new API structure: { success: true, data: [...] }
        // Also handle case where API returns array directly or object with collections array
        let collections: IndexerCollectionsResponse;
        
        if (result.success && result.data) {
          // New structure: { success: true, data: { collections: [...] } } or { success: true, data: [...] }
          collections = Array.isArray(result.data) ? result.data : (result.data.collections || result.data);
          DEBUG && console.log('✅ Parsed from result.data:', collections.length, 'collections');
        } else if (Array.isArray(result)) {
          // Direct array response
          collections = result;
          DEBUG && console.log('✅ Direct array response:', collections.length, 'collections');
        } else if (result.collections) {
          // Object with collections property
          collections = result.collections;
          DEBUG && console.log('✅ Parsed from result.collections:', collections.length, 'collections');
        } else {
          console.error('❌ Unexpected API response structure:', result);
          return {
            collections: [],
            pagination: {
              page,
              limit,
              total: 0,
              total_pages: 0,
              has_more: false,
            },
          };
        }
        
        DEBUG && console.log('📊 Total collections before filtering:', collections.length);

        // Filter out Invalid/Spam collections if verifiedOnly is true
        const filteredCollections = verifiedOnly 
          ? collections.filter(col => col.name !== 'Invalid/Spam')
          : collections;
          
        DEBUG && console.log('📊 Filtered collections:', filteredCollections.length);

        // Transform indexer format to marketplace stats format
        const transformedCollections: ExternalCollectionStats[] = filteredCollections.map(col => {
          // Prefer profile_image (new API field), fall back to image_url (legacy)
          const collectionImage = resolveUrl(col.profile_image) || resolveUrl(col.image_url) || '';
          
          return {
            collection_address: col.contract_address,
            collection_name: col.name,
            collection_image: collectionImage,
            floor_price: 0, // Will be enriched with database data below
            total_volume: 0,
            volume_1h: 0,
            volume_24h: 0,
            volume_7d: 0,
            volume_change_24h: 0,
            volume_change_7d: 0,
            total_supply: col.total_supply,
            total_holders: col.stats?.unique_holders || 0,
            total_sales: 0,
            sales_1h: 0,
            sales_24h: 0,
            sales_7d: 0,
            listed_count: col.stats?.listed_count || 0,
            avg_price: 0,
            highest_sale: 0,
            is_verified: col.is_verified || false,
            deployer_address: col.deployer_address,
          };
        });

        // Batch fetch floor prices and stats from marketplace_collections table (much faster than individual RPC calls)
        DEBUG && console.log('🔗 Batch fetching floor prices from marketplace_collections...');
        const collectionAddresses = transformedCollections.map(c => c.collection_address.toLowerCase());
        
        // Fetch from marketplace_collections first
        const { data: marketplaceData } = await supabase
          .from('marketplace_collections')
          .select('collection_address, floor_price, total_volume, volume_24h, listed_count')
          .in('collection_address', collectionAddresses);
        
        // Also fetch from external_marketplace_items for fallback floor price and listed count
        const { data: externalListings } = await supabase
          .from('external_marketplace_items')
          .select('collection_address, price')
          .in('collection_address', collectionAddresses)
          .eq('is_active', true)
          .eq('listing_type', 'fixed')
          .order('price', { ascending: true });
        
        // Also fetch total volume from activities table (for external collections)
        const { data: salesData } = await supabase
          .from('activities')
          .select('collection_address, price')
          .in('collection_address', collectionAddresses)
          .eq('activity_type', 'sale')
          .not('price', 'is', null);
        
        // Create stats map from external_marketplace_items
        const externalStatsMap = new Map<string, { floor_price: number; listed_count: number }>();
        if (externalListings) {
          externalListings.forEach(item => {
            const addr = item.collection_address.toLowerCase();
            if (!externalStatsMap.has(addr)) {
              // First item is the floor price (already sorted by price ASC)
              externalStatsMap.set(addr, { floor_price: Number(item.price) || 0, listed_count: 1 });
            } else {
              // Increment listed count
              const existing = externalStatsMap.get(addr)!;
              existing.listed_count++;
            }
          });
        }
        
        // Create volume map from activities
        const volumeMap = new Map<string, number>();
        if (salesData) {
          salesData.forEach(sale => {
            const addr = sale.collection_address.toLowerCase();
            const current = volumeMap.get(addr) || 0;
            volumeMap.set(addr, current + Number(sale.price || 0));
          });
        }
        
        // Create a map for fast lookup from marketplace_collections
        const statsMap = new Map<string, { floor_price: number; total_volume: number; volume_24h: number; listed_count: number }>();
        if (marketplaceData) {
          (marketplaceData as any[]).forEach((item: any) => {
            statsMap.set(item.collection_address.toLowerCase(), {
              floor_price: item.floor_price || 0,
              total_volume: item.total_volume || 0,
              volume_24h: item.volume_24h || 0,
              listed_count: item.listed_count || 0,
            });
          });
        }
        
        // Enrich collections with stats - use marketplace_collections first, fallback to external_marketplace_items and activities
        const enrichedCollections = transformedCollections.map(col => {
          const addr = col.collection_address.toLowerCase();
          const marketplaceStats = statsMap.get(addr);
          const externalStats = externalStatsMap.get(addr);
          const activityVolume = volumeMap.get(addr);
          
          // Use marketplace_collections data if available and non-zero, otherwise use calculated data
          const floor_price = (marketplaceStats?.floor_price || 0) > 0 
            ? marketplaceStats!.floor_price 
            : (externalStats?.floor_price || 0);
          
          const total_volume = (marketplaceStats?.total_volume || 0) > 0
            ? marketplaceStats!.total_volume
            : (activityVolume || 0);
          
          const listed_count = (marketplaceStats?.listed_count || 0) > 0
            ? marketplaceStats!.listed_count
            : (externalStats?.listed_count || col.listed_count || 0);
          
          return {
            ...col,
            floor_price,
            total_volume,
            volume_24h: marketplaceStats?.volume_24h || 0,
            listed_count,
          };
        });

        DEBUG && console.log('✅ Returning', enrichedCollections.length, 'enriched collections with floor prices');

        return {
          collections: enrichedCollections,
          pagination: {
            page,
            limit,
            total: enrichedCollections.length,
            total_pages: 1,
            has_more: false,
          },
        };
      } catch (error) {
        console.error('❌ Exception in useExternalCollections:', error);
        // Return empty result instead of throwing
        return {
          collections: [],
          pagination: {
            page,
            limit,
            total: 0,
            total_pages: 0,
            has_more: false,
          },
        };
      }
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // Keep in cache for 10 minutes
    refetchOnWindowFocus: false,
    retry: 1, // Only retry once if it fails
    enabled: true, // Always enabled
  });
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

      const normalizedAddress = collectionAddress.toLowerCase();

      // Fetch from Gravity Explorer API FIRST - this is the authoritative source for stats
      let gravityTokenInfo: Awaited<ReturnType<typeof GravityExplorerAPI.getTokenInfo>> = null;
      try {
        gravityTokenInfo = await GravityExplorerAPI.getTokenInfo(collectionAddress);
        DEBUG && console.log('Gravity Explorer token info:', gravityTokenInfo);
      } catch (e) {
        DEBUG && console.log('Could not fetch from Gravity Explorer:', e);
      }

      // Fetch from Lumio indexer for image and deployer (not for stats!)
      let indexerData: IndexerCollection | null = null;
      let deployerAddress: string | undefined;
      
      try {
        const response = await fetch(
          `${INDEXER_BASE_URL}/collection/${collectionAddress}`,
          { cache: 'no-cache' }
        );
        if (response.ok) {
          indexerData = await response.json();
          DEBUG && console.log('Indexer data:', indexerData);
        }
      } catch (e) {
        DEBUG && console.log('Could not fetch from Lumio indexer:', e);
      }

      // Try to get deployer from collections list
      try {
        const collectionsResponse = await fetch(
          `${INDEXER_BASE_URL}/collections?page=1&limit=500`,
          { cache: 'no-cache' }
        );
        if (collectionsResponse.ok) {
          const collectionsData = await collectionsResponse.json();
          const collections = collectionsData.collections || collectionsData;
          if (Array.isArray(collections)) {
            const matchingCollection = collections.find(
              (c: IndexerCollection) => c.contract_address?.toLowerCase() === normalizedAddress
            );
            if (matchingCollection) {
              deployerAddress = matchingCollection.deployer_address;
            }
          }
        }
      } catch (e) {
        DEBUG && console.log('Could not fetch deployer from collections list:', e);
      }

      // If neither source has data, return null
      if (!gravityTokenInfo && !indexerData) {
        return null;
      }

      // Get collection image from indexer (Gravity Explorer doesn't have custom images)
      let collectionImage = '';
      if (indexerData) {
        collectionImage = resolveUrl(indexerData.profile_image) || resolveUrl(indexerData.image_url) || '';
      }
      
      // If no image from indexer, try RPC fallback
      if (!collectionImage) {
        const name = gravityTokenInfo?.name || indexerData?.collection_name || indexerData?.name || 'Unknown';
        DEBUG && console.log(`No indexer image for ${name}, trying RPC fallback...`);
        collectionImage = await fetchFirstNFTImage(collectionAddress);
      }

      // PRIORITY: Use Gravity Explorer for name, holders, supply (always accurate)
      // Fallback to indexer only if Gravity fails
      const collectionName = gravityTokenInfo?.name 
        || indexerData?.collection_name 
        || indexerData?.name 
        || 'Unknown Collection';
      
      const holdersCount = gravityTokenInfo?.holders_count 
        ? parseInt(gravityTokenInfo.holders_count, 10) 
        : (indexerData?.stats?.unique_holders || 0);
      
      const totalSupply = gravityTokenInfo?.total_supply 
        ? parseInt(gravityTokenInfo.total_supply, 10) 
        : (indexerData?.total_supply || indexerData?.total_nfts || 0);

      // Transform to marketplace stats format
      const stats: ExternalCollectionStats = {
        collection_address: normalizedAddress,
        collection_name: collectionName,
        collection_image: collectionImage,
        floor_price: 0,
        total_volume: 0,
        volume_1h: 0,
        volume_24h: 0,
        volume_7d: 0,
        volume_change_24h: 0,
        volume_change_7d: 0,
        total_supply: totalSupply,
        total_holders: holdersCount,
        total_sales: 0,
        sales_1h: 0,
        sales_24h: 0,
        sales_7d: 0,
        listed_count: indexerData?.stats?.listed_count || 0,
        avg_price: 0,
        highest_sale: 0,
        is_verified: indexerData?.is_verified || false,
        deployer_address: deployerAddress || indexerData?.deployer_address,
      };

      return stats;
    },
    enabled: !!collectionAddress,
    staleTime: 2 * 60 * 1000, // 2 minutes - external collections can have metadata updates
    gcTime: 10 * 60 * 1000, // 10 minutes in cache
    refetchOnMount: 'always', // Always fetch fresh data when component mounts
    refetchOnWindowFocus: false,
  });
}
