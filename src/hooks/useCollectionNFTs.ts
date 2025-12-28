import { useQuery } from '@tanstack/react-query';
import { usePublicClient } from 'wagmi';
import { supabase } from '@/integrations/supabase/client';
import { 
  MARKETPLACE_CONTRACT_ADDRESS, 
  MARKETPLACE_ABI,
  MARKETPLACE_V1_CONTRACT_ADDRESS,
  MARKETPLACE_V1_ABI
} from '@/config/contracts';
import { useState, useEffect } from 'react';
import { resolveUrl } from '@/lib/ipfs-resolver';
import { GravityExplorerAPI } from '@/services/gravityExplorerApi';

const INDEXER_BASE_URL = 'https://lumio-nft-api.possibleorieke.workers.dev/v1';

// Debug mode - set to false in production for performance
const DEBUG = import.meta.env.DEV && false;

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

export interface CollectionNFT {
  collection_address: string;
  token_id: number;
  name: string | null;
  description: string | null;
  image_url: string | null;
  owner_address: string;
  attributes: any;
  // Marketplace data
  isListed: boolean;
  price?: bigint;
  seller?: string;
  isPrivate?: boolean;
  allowedBuyer?: string;
  // Auction data (V2 - no private auctions)
  isAuction: boolean;
  startingPrice?: bigint;  // V2 renamed from minBid
  highestBid?: bigint;
  endTime?: bigint;
}

export const useCollectionNFTs = (collectionAddress: string | undefined, isLumioCollection?: boolean) => {
  const publicClient = usePublicClient();
  const [progressiveNFTs, setProgressiveNFTs] = useState<CollectionNFT[]>([]);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [abortController, setAbortController] = useState<AbortController | null>(null);

  // Cleanup: abort background fetching when component unmounts
  useEffect(() => {
    return () => {
      if (abortController) {
        DEBUG && console.log('🛑 Aborting background NFT loading (component unmounted)');
        abortController.abort();
      }
    };
  }, [abortController]);

  // Function to refresh stale/hidden NFTs from single NFT endpoint
  // The collection endpoint may return cached "Hidden" metadata while single endpoint has fresh data
  const refreshStaleNFTsFromIndexer = async (nfts: CollectionNFT[], address: string) => {
    // Find NFTs with "Hidden" in the name - these likely have stale metadata
    const staleNFTs = nfts.filter(nft => 
      nft.name?.toLowerCase().includes('hidden') || 
      nft.image_url?.toLowerCase().includes('hidden')
    );
    
    if (staleNFTs.length === 0) {
      DEBUG && console.log('✅ No stale/hidden NFTs found, skipping refresh');
      return;
    }
    
    DEBUG && console.log(`🔄 Found ${staleNFTs.length} stale/hidden NFTs, refreshing from single-NFT endpoint...`);
    
    // Limit to first 50 for performance
    const nftsToRefresh = staleNFTs.slice(0, 50);
    const BATCH_SIZE = 10;
    
    for (let i = 0; i < nftsToRefresh.length; i += BATCH_SIZE) {
      const batch = nftsToRefresh.slice(i, i + BATCH_SIZE);
      
      const refreshedData = await Promise.all(
        batch.map(async (nft) => {
          try {
            const url = `${INDEXER_BASE_URL}/nft/${address}/${nft.token_id}`;
            const response = await fetch(url, { cache: 'no-cache' });
            
            if (!response.ok) return null;
            
            const result = await response.json();
            const freshNFT = result.success ? result.data : result;
            
            // Only use fresh data if it's actually different (revealed)
            if (freshNFT && freshNFT.name && !freshNFT.name.toLowerCase().includes('hidden')) {
              return {
                token_id: nft.token_id,
                name: freshNFT.name,
                description: freshNFT.description,
                image_url: resolveUrl(freshNFT.image_url || freshNFT.image),
                attributes: freshNFT.attributes,
              };
            }
            return null;
          } catch (error) {
            return null;
          }
        })
      );
      
      // Update progressiveNFTs with refreshed data
      const validRefreshes = refreshedData.filter(r => r !== null);
      if (validRefreshes.length > 0) {
        setProgressiveNFTs(prev => {
          const updated = [...prev];
          validRefreshes.forEach(refresh => {
            if (refresh) {
              const index = updated.findIndex(n => n.token_id === refresh.token_id);
              if (index !== -1) {
                updated[index] = {
                  ...updated[index],
                  name: refresh.name,
                  description: refresh.description,
                  image_url: refresh.image_url,
                  attributes: refresh.attributes,
                };
              }
            }
          });
          return updated;
        });
        DEBUG && console.log(`✅ Refreshed ${validRefreshes.length} NFTs with revealed metadata`);
      }
      
      // Small delay between batches
      if (i + BATCH_SIZE < nftsToRefresh.length) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
  };

  // Function to fetch metadata from blockchain for NFTs without image_url
  const enrichWithBlockchainMetadata = async (nfts: CollectionNFT[], limit: number = 20) => {
    if (!publicClient || !collectionAddress) return nfts;

    // Only enrich NFTs that don't have metadata - limit to first batch for performance
    const nftsNeedingMetadata = nfts.filter(nft => !nft.image_url).slice(0, limit);
    if (nftsNeedingMetadata.length === 0) return nfts;

    DEBUG && console.log(`🔗 Fetching blockchain metadata for first ${nftsNeedingMetadata.length} NFTs (out of ${nfts.filter(n => !n.image_url).length} total)...`);

    // Fetch metadata in small batches to avoid blocking
    const BATCH_SIZE = 5; // Reduced from 10 for faster incremental updates

    for (let i = 0; i < nftsNeedingMetadata.length; i += BATCH_SIZE) {
      const batch = nftsNeedingMetadata.slice(i, i + BATCH_SIZE);
      
      const batchResults = await Promise.all(
        batch.map(async (nft) => {
          try {
            const tokenURI = (await publicClient.readContract({
              address: collectionAddress as `0x${string}`,
              abi: ERC721_ABI,
              functionName: 'tokenURI',
              args: [BigInt(nft.token_id)],
            } as any)) as string;

            if (!tokenURI) return null;

            // Convert IPFS URLs to HTTP
            let httpUrl = resolveUrl(tokenURI) || tokenURI;
            
            // Fetch metadata with timeout
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 5000); // 5s timeout
            
            const metadataResponse = await fetch(httpUrl, { signal: controller.signal });
            clearTimeout(timeout);
            
            if (!metadataResponse.ok) return null;

            const metadata = await metadataResponse.json();
            
              return {
                tokenId: nft.token_id,
                metadata: {
                  name: metadata.name,
                  description: metadata.description,
                  image_url: resolveUrl(metadata.image) || metadata.image,
                  attributes: metadata.attributes,
                }
              };
          } catch (error) {
            // Silently fail - NFT will use collection image fallback
            return null;
          }
        })
      );

      // Update progressiveNFTs with enriched data from this batch
      setProgressiveNFTs(prev => {
        const updated = [...prev];
        batchResults.forEach(result => {
          if (result) {
            const index = updated.findIndex(
              n => n.token_id === result.tokenId && n.collection_address === collectionAddress.toLowerCase()
            );
            if (index !== -1 && result.metadata.image_url) {
              updated[index] = {
                ...updated[index],
                name: result.metadata.name || updated[index].name,
                description: result.metadata.description || updated[index].description,
                image_url: result.metadata.image_url,
                attributes: result.metadata.attributes || updated[index].attributes,
              };
            }
          }
        });
        return updated;
      });
      
      // Small delay between batches
      if (i + BATCH_SIZE < nftsNeedingMetadata.length) {
        await new Promise(resolve => setTimeout(resolve, 200));
      }
    }

    DEBUG && console.log(`✅ Enriched ${nftsNeedingMetadata.length} NFTs with blockchain metadata`);
    return nfts;
  };

  const query = useQuery({
    // Include isLumioCollection in key to prevent stale cache across collection types
    queryKey: ['collection-nfts', collectionAddress, isLumioCollection],
    queryFn: async () => {
      DEBUG && console.log(`🔍 useCollectionNFTs queryFn called for: ${collectionAddress}, publicClient: ${!!publicClient}, isLumioCollection: ${isLumioCollection}`);
      
      if (!collectionAddress) {
        DEBUG && console.log(`⚠️ Skipping - no collectionAddress`);
        return [];
      }

      DEBUG && console.log(`🔍 Fetching NFTs for collection: ${collectionAddress}`);

      // For EXTERNAL collections (not Lumio Factory), try Gravity API v2 first, then Lumio Indexer
      if (!isLumioCollection) {
        DEBUG && console.log(`🌐 External collection detected - trying Gravity API v2 first`);
        
        // PRIORITY 1: Try Gravity Explorer API v2 (same as NFT detail page)
        try {
          DEBUG && console.log(`📡 [1/2] Fetching from Gravity Explorer API v2...`);
          const gravityNFTs = await GravityExplorerAPI.getCollectionNFTs(collectionAddress, { maxItems: 100 });
          
          if (gravityNFTs && gravityNFTs.length > 0) {
            DEBUG && console.log(`📦 Got ${gravityNFTs.length} NFTs from collection endpoint`);
            
            // Fetch individual metadata for each NFT to get complete data
            // The collection endpoint may have incomplete/cached metadata
            const nftsWithMetadata = await Promise.all(
              gravityNFTs.slice(0, 50).map(async (nft) => { // Limit to first 50 for performance
                try {
                  const tokenId = nft.id;
                  const fullNFT = await GravityExplorerAPI.getNFTInstance(collectionAddress, tokenId);
                  if (fullNFT) {
                    return GravityExplorerAPI.normalizeGravityNFT(fullNFT);
                  }
                  // Fallback to collection data if individual fetch fails
                  return GravityExplorerAPI.normalizeGravityNFT(nft);
                } catch (error) {
                  DEBUG && console.warn(`Failed to fetch individual NFT ${nft.id}:`, error);
                  return GravityExplorerAPI.normalizeGravityNFT(nft);
                }
              })
            );

            const allNFTs = nftsWithMetadata
              .filter(nft => nft.image) // Only include NFTs with images
              .map((nft) => ({
                collection_address: collectionAddress.toLowerCase(),
                token_id: parseInt(nft.id),
                name: nft.name,
                description: nft.description,
                image_url: nft.image,
                owner_address: nft.owner || '',
                attributes: nft.attributes,
                isListed: false,
                isAuction: false,
              }));

            DEBUG && console.log(`✅ Gravity API v2: Loaded ${allNFTs.length} NFTs with complete metadata`);
            
            if (allNFTs.length > 0) {
              return allNFTs;
            }
          }
        } catch (error) {
          DEBUG && console.warn('⚠️ Gravity API v2 failed, trying Lumio Indexer...', error);
        }
        
        // PRIORITY 2: Fallback to Lumio Indexer API
        try {
          const url = `${INDEXER_BASE_URL}/collection/${collectionAddress}/nfts?page=1&limit=100`;
          DEBUG && console.log(`📡 [2/2] Fetching from Lumio Indexer API:`, url);
          
          const response = await fetch(url, {
            cache: 'no-cache',
          });
          DEBUG && console.log(`📡 Indexer API response status:`, response.status);

          if (response.ok) {
            const result = await response.json();
            const responseData = result.success ? result.data : result;
            const nftsArray = responseData.nfts || [];
            const pagination = responseData.pagination;
            
            DEBUG && console.log(`📦 Indexer API result:`, {
              success: result.success,
              nftsCount: nftsArray.length,
              pagination: pagination,
              collectionName: responseData.collection_name
            });

            if (nftsArray.length > 0) {
              const allNFTs = nftsArray.map((nft: any) => ({
                collection_address: collectionAddress.toLowerCase(),
                token_id: parseInt(nft.token_id),
                name: nft.name,
                description: nft.description,
                image_url: resolveUrl(nft.image_url || nft.image),
                owner_address: nft.owner_address,
                attributes: nft.attributes,
                isListed: nft.is_listed || false,
                isAuction: false,
              }));

              DEBUG && console.log(`✅ Loaded ${allNFTs.length} NFTs from Lumio Indexer (page ${pagination?.page || 1}/${pagination?.total_pages || '?'}, total: ${pagination?.total || 'unknown'})`);

              // Fetch remaining pages in background after initial render settles
              if (pagination && pagination.has_more && pagination.total_pages > 1) {
                DEBUG && console.log(`📚 Collection has ${pagination.total_pages} pages total. Loading remaining pages in background...`);
                setIsLoadingMore(true);
                
                const controller = new AbortController();
                setAbortController(controller);
                
                // Use requestIdleCallback for non-urgent background loading, fallback to setTimeout
                const startBackgroundLoading = () => {
                  fetchRemainingPages(collectionAddress, 2, 100, controller.signal);
                };
                
                if (typeof requestIdleCallback !== 'undefined') {
                  requestIdleCallback(startBackgroundLoading, { timeout: 2000 });
                } else {
                  setTimeout(startBackgroundLoading, 1000);
                }
              }

              // Refresh stale/hidden NFTs in background from single-NFT endpoint
              // The collection endpoint may have cached "Hidden" metadata while single-NFT has revealed data
              // Delay significantly to allow UI to stabilize first
              setTimeout(() => {
                refreshStaleNFTsFromIndexer(allNFTs, collectionAddress);
              }, 3000);

              return allNFTs;
            }
          }
        } catch (error) {
          DEBUG && console.error('❌ Error fetching from Indexer API:', error);
        }
        
        // Fallback to Supabase for external collections if Indexer fails
        DEBUG && console.log(`⚠️ Indexer API failed, falling back to Supabase for external collection...`);
      }

      // For Lumio Factory collections OR as fallback - fetch from Supabase
      const { data: nfts, error } = await supabase
        .from('nft_metadata')
        .select('collection_address, token_id, name, description, image_url, attributes, owner_address, created_at, updated_at')
        .eq('collection_address', collectionAddress.toLowerCase())
        .order('token_id', { ascending: true });

      if (error) {
        DEBUG && console.error('Error fetching collection NFTs from Supabase:', error);
      }

      // If no NFTs found in Supabase
      if (!nfts || nfts.length === 0) {
        // For Lumio Factory collections, don't use Indexer API (it may have stale data)
        if (isLumioCollection) {
          DEBUG && console.log(`⚠️ Lumio Factory collection found but no NFTs in Supabase. This collection needs to be synced.`);
          return [];
        }
        
        DEBUG && console.log(`⚠️ No NFTs found for collection ${collectionAddress}`);
        return [];
      }

      DEBUG && console.log(`✅ Found ${nfts.length} NFTs in collection (Lumio Factory)`);

      // FAST PATH: Fetch marketplace data from Supabase instead of blockchain
      // This is 100x faster than individual RPC calls
      DEBUG && console.log(`🚀 Fetching marketplace data from Supabase (fast path)...`);
      
      // Fetch all active listings for this collection in ONE query
      const { data: listings } = await supabase
        .from('marketplace_items')
        .select('token_id, price, seller_wallet_address, listing_type, is_active, auction_end_time, highest_bid, highest_bidder_wallet')
        .eq('contract_address', collectionAddress.toLowerCase())
        .eq('is_active', true);
      
      // Create a lookup map for O(1) access
      const listingsMap = new Map<number, typeof listings[0]>();
      (listings || []).forEach(listing => {
        listingsMap.set(listing.token_id, listing);
      });
      
      DEBUG && console.log(`📊 Found ${listingsMap.size} active listings in database`);

      // Enrich all NFTs with marketplace data from the map
      const enrichedNFTs: CollectionNFT[] = nfts.map(nft => {
        const listing = listingsMap.get(nft.token_id);
        
        const isListed = listing?.listing_type === 'fixed_price';
        const isAuction = listing?.listing_type === 'auction';
        
        return {
          collection_address: nft.collection_address,
          token_id: nft.token_id,
          name: nft.name,
          description: nft.description,
          image_url: nft.image_url,
          owner_address: nft.owner_address,
          attributes: nft.attributes,
          isListed,
          // Price is stored in G (not Wei) in marketplace_items
          price: listing && isListed ? BigInt(Math.floor(Number(listing.price) * 1e18)) : undefined,
          seller: listing?.seller_wallet_address,
          isAuction,
          startingPrice: listing && isAuction ? BigInt(Math.floor(Number(listing.price) * 1e18)) : undefined,
          highestBid: listing?.highest_bid ? BigInt(Math.floor(Number(listing.highest_bid) * 1e18)) : undefined,
          endTime: listing?.auction_end_time ? BigInt(new Date(listing.auction_end_time).getTime() / 1000) : undefined,
        };
      });

      const listedCount = enrichedNFTs.filter(nft => nft.isListed || nft.isAuction).length;
      DEBUG && console.log(`✅ Enriched ${enrichedNFTs.length} NFTs with ${listedCount} active listings (from database)`);
      
      return enrichedNFTs;
    },
    enabled: !!collectionAddress,
    // Prevent aggressive refetching that causes images to blink/disappear
    staleTime: 3600000, // 1 hour for both Lumio and external collections
    gcTime: 3600000, // Keep in cache for 1 hour
    refetchOnMount: false, // Don't refetch on mount - use cached data
    refetchOnWindowFocus: false, // Don't refetch on window focus
    refetchOnReconnect: false, // Don't refetch on reconnect
    placeholderData: (previousData) => previousData, // Keep previous data while refetching
  });

  // Background function to fetch remaining pages in parallel batches
  const fetchRemainingPages = async (address: string, startPage: number, limit: number, signal: AbortSignal) => {
    let page = startPage;
    let hasMore = true;
    const BATCH_SIZE = 2; // Fetch 2 pages in parallel (2 x 100 = 200 NFTs per batch) - reduced for better UX

    while (hasMore && !signal.aborted) {
      try {
        // Check if aborted before starting batch
        if (signal.aborted) {
          DEBUG && console.log('🛑 Background loading aborted at page', page);
          break;
        }

        // Create batch of parallel requests
        const batchPromises = [];
        for (let i = 0; i < BATCH_SIZE; i++) {
          const currentPage = page + i;
          batchPromises.push(
            fetch(`${INDEXER_BASE_URL}/collection/${address}/nfts?page=${currentPage}&limit=${limit}`, {
              cache: 'no-cache', // Prevent stale cached data
              signal, // Pass abort signal to fetch
            })
              .then(async (response) => {
                if (!response.ok) {
                  if (response.status === 429) {
                    DEBUG && console.log('⏳ Rate limited on page', currentPage);
                    return null;
                  }
                  return null;
                }
                const apiResult = await response.json();
                // Handle new API structure: { success: true, data: { nfts, pagination } }
                const result = apiResult.success ? apiResult.data : apiResult;
                return result.nfts ? { 
                  nfts: result.nfts, 
                  hasMore: result.pagination?.has_more || result.nfts.length === limit,
                  page: currentPage 
                } : null;
              })
              .catch((error) => {
                // Ignore abort errors
                if (error.name === 'AbortError') return null;
                return null;
              })
          );
        }

        // Wait for all requests in this batch
        const results = await Promise.all(batchPromises);
        
        // Check again after async operations
        if (signal.aborted) {
          DEBUG && console.log('🛑 Background loading aborted after batch completion');
          break;
        }
        
        // Process results
        const validResults = results.filter(r => r !== null);
        
        if (validResults.length === 0) {
          hasMore = false;
          break;
        }

        // Transform and append all NFTs from this batch
        const allNewNFTs: CollectionNFT[] = [];
        let batchHasMore = false;

        validResults.forEach(result => {
          if (result && result.nfts) {
            const newNFTs = result.nfts.map((nft: any) => ({
              collection_address: address.toLowerCase(),
              token_id: parseInt(nft.token_id),
              name: nft.name,
              description: nft.description,
              image_url: resolveUrl(nft.image_url || nft.image),
              owner_address: nft.owner_address,
              attributes: nft.attributes,
              isListed: nft.is_listed || false,
              isAuction: false,
            }));
            allNewNFTs.push(...newNFTs);
            if (result.hasMore) batchHasMore = true;
          }
        });

        if (allNewNFTs.length > 0) {
          setProgressiveNFTs((prev) => {
            const updatedNFTs = [...prev, ...allNewNFTs];
            DEBUG && console.log(
              `📦 Loaded batch (pages ${page}-${page + validResults.length - 1}): ${allNewNFTs.length} NFTs (Total: ${updatedNFTs.length})`,
            );
            return updatedNFTs;
          });

          // Don't enrich additional pages - users can click individual NFTs to see full metadata
          // This keeps the collection page fast even with 10k+ NFTs
        }

        hasMore = batchHasMore;
        page += BATCH_SIZE;

        // Small delay between batches to avoid overwhelming the API
        if (hasMore) {
          await new Promise(resolve => setTimeout(resolve, 300));
        }
      } catch (error) {
        DEBUG && console.error(`Error fetching batch starting at page ${page}:`, error);
        break;
      }
    }

    setIsLoadingMore(false);
    DEBUG && console.log(`✅ Finished loading all NFTs`);
  };

  // Return React Query data directly - don't use separate progressiveNFTs state
  // React Query's placeholderData handles keeping previous data during refetch
  return {
    data: query.data || [],
    isLoading: query.isLoading,
    isLoadingMore,
    refetch: query.refetch,
  };
};
