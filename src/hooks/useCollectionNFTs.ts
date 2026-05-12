import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useState, useEffect, useRef } from 'react';
import { resolveUrl } from '@/lib/ipfs-resolver';
import { syncCollectionNFTsFromChain } from '@/services/nftChainSync';

const INDEXER_BASE_URL = 'https://lumio-nft-api.possibleorieke.workers.dev/v1';

// Debug mode - set to false in production for performance
const DEBUG = import.meta.env.DEV && false;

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
  const queryClient = useQueryClient();
  
  // Get cached data on mount to initialize state
  const queryKey = ['collection-nfts', collectionAddress, isLumioCollection ?? 'unknown'];
  const cachedData = queryClient.getQueryData<CollectionNFT[]>(queryKey);
  
  // Initialize state from cache if available - prevents data disappearing on navigation
  const [progressiveNFTs, setProgressiveNFTs] = useState<CollectionNFT[]>(cachedData || []);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [abortController, setAbortController] = useState<AbortController | null>(null);
  
  // Track if we've initialized from cache to avoid overwriting with stale data
  const initializedFromCache = useRef(!!cachedData);
  
  // Pagination state for scroll-to-load-more
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMorePages, setHasMorePages] = useState(false);
  const [totalPages, setTotalPages] = useState(1);
  
  // Track data source for load more - 'indexer' or 'supabase'
  const [dataSource, setDataSource] = useState<'indexer' | 'supabase'>('indexer');
  
  // Sync progressiveNFTs with cached query data when returning to page
  useEffect(() => {
    if (cachedData && cachedData.length > 0 && progressiveNFTs.length === 0) {
      DEBUG && console.log('📦 Restoring NFTs from cache:', cachedData.length);
      setProgressiveNFTs(cachedData);
    }
  }, [cachedData]);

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

  // Load more NFTs when user scrolls (scroll-to-load-more pattern)
  const loadMoreNFTs = async () => {
    if (!collectionAddress || isLoadingMore || !hasMorePages) {
      DEBUG && console.log(`⏭️ loadMoreNFTs skipped - loading: ${isLoadingMore}, hasMore: ${hasMorePages}`);
      return;
    }

    const nextPage = currentPage + 1;
    DEBUG && console.log(`📜 Loading more NFTs - page ${nextPage}/${totalPages} (source: ${dataSource})`);
    setIsLoadingMore(true);

    try {
      if (dataSource === 'indexer') {
        // Load from Indexer API for external collections
        const url = `${INDEXER_BASE_URL}/collection/${collectionAddress}/nfts?page=${nextPage}&limit=12`;
        const response = await fetch(url, { cache: 'no-cache' });

        if (response.ok) {
          const result = await response.json();
          const responseData = result.success ? result.data : result;
          const nftsArray = responseData.nfts || [];
          const pagination = responseData.pagination;

          if (nftsArray.length > 0) {
            const newNFTs = nftsArray.map((nft: any) => ({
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

            setProgressiveNFTs(prev => [...prev, ...newNFTs]);
            setCurrentPage(nextPage);
            
            if (pagination) {
              setHasMorePages(pagination.has_more || false);
            }
            
            DEBUG && console.log(`✅ Loaded ${newNFTs.length} more NFTs from Indexer (page ${nextPage})`);
          } else {
            setHasMorePages(false);
          }
        }
      } else {
        // Load from Supabase for Lumio Factory collections
        const PAGE_SIZE = 12;
        const offset = (nextPage - 1) * PAGE_SIZE;
        
        const { data: nfts, error } = await supabase
          .from('nft_metadata')
          .select('collection_address, token_id, name, description, image_url, attributes, owner_address')
          .eq('collection_address', collectionAddress.toLowerCase())
          .order('token_id', { ascending: true })
          .range(offset, offset + PAGE_SIZE - 1);

        if (error) {
          DEBUG && console.error('Error loading more NFTs from Supabase:', error);
        } else if (nfts && nfts.length > 0) {
          // Fetch marketplace data for these NFTs
          const { data: listings } = await supabase
            .from('marketplace_items')
            .select('token_id, price, seller_wallet_address, listing_type, is_active, auction_end_time, highest_bid, highest_bidder_wallet')
            .eq('contract_address', collectionAddress.toLowerCase())
            .eq('is_active', true)
            .in('token_id', nfts.map(n => n.token_id));
          
          const listingsMap = new Map<number, typeof listings[0]>();
          (listings || []).forEach(listing => {
            listingsMap.set(listing.token_id, listing);
          });

          const newNFTs: CollectionNFT[] = nfts.map(nft => {
            const listing = listingsMap.get(nft.token_id);
            const isListed = listing?.listing_type === 'fixed_price';
            const isAuction = listing?.listing_type === 'auction';
            
            return {
              collection_address: nft.collection_address,
              token_id: nft.token_id,
              name: nft.name,
              description: nft.description,
              image_url: resolveUrl(nft.image_url),
              owner_address: nft.owner_address,
              attributes: nft.attributes,
              isListed,
              price: listing && isListed ? BigInt(listing.price) : undefined,
              seller: listing?.seller_wallet_address,
              isAuction,
              startingPrice: listing && isAuction ? BigInt(listing.price) : undefined,
              highestBid: listing?.highest_bid ? BigInt(listing.highest_bid) : undefined,
              endTime: listing?.auction_end_time ? BigInt(new Date(listing.auction_end_time).getTime() / 1000) : undefined,
            };
          });

          setProgressiveNFTs(prev => [...prev, ...newNFTs]);
          setCurrentPage(nextPage);
          setHasMorePages(nextPage < totalPages);
          
          DEBUG && console.log(`✅ Loaded ${newNFTs.length} more NFTs from Supabase (page ${nextPage}/${totalPages})`);
        } else {
          setHasMorePages(false);
        }
      }
    } catch (error) {
      DEBUG && console.error(`❌ Error loading more NFTs:`, error);
    } finally {
      setIsLoadingMore(false);
    }
  };

  const query = useQuery({
    // Include isLumioCollection in key to prevent stale cache across collection types
    // Use 'unknown' as key when undefined to avoid double-fetching when collection type is determined
    queryKey: ['collection-nfts', collectionAddress, isLumioCollection ?? 'unknown'],
    queryFn: async () => {
      DEBUG && console.log(`🔍 useCollectionNFTs queryFn called for: ${collectionAddress}, isLumioCollection: ${isLumioCollection}`);
      
      if (!collectionAddress) {
        DEBUG && console.log(`⚠️ Skipping - no collectionAddress`);
        return [];
      }

      DEBUG && console.log(`🔍 Fetching NFTs for collection: ${collectionAddress}`);

      // For EXTERNAL collections (not Lumio Factory) or unknown type, prefer Indexer API
      // The Indexer API has all NFTs while Supabase may only have listed ones
      // When isLumioCollection is undefined, default to Indexer API which works for all collection types
      if (isLumioCollection === false || isLumioCollection === undefined) {
        DEBUG && console.log(`🌐 External collection detected - using Indexer API as primary source`);
        
        try {
          // Initial load: Only 12 NFTs for fast first paint
          // Remaining NFTs loaded on scroll via loadMoreNFTs
          const url = `${INDEXER_BASE_URL}/collection/${collectionAddress}/nfts?page=1&limit=12`;
          DEBUG && console.log(`🌐 Fetching from Indexer API (initial 12):`, url);
          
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

              DEBUG && console.log(`✅ Loaded ${allNFTs.length} NFTs from Indexer (page ${pagination?.page || 1}/${pagination?.total_pages || '?'}, total: ${pagination?.total || 'unknown'})`);
              
              setProgressiveNFTs(allNFTs);
              setCurrentPage(1);
              setDataSource('indexer');

              // Store pagination info for scroll-to-load-more
              // No background loading - user will trigger load more by scrolling
              if (pagination) {
                setHasMorePages(pagination.has_more || false);
                setTotalPages(pagination.total_pages || 1);
                DEBUG && console.log(`📚 Collection has ${pagination.total_pages} pages total. User can scroll to load more.`);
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

      // For Lumio Factory collections OR as fallback - fetch from Supabase with pagination
      // Initial load: 12 NFTs to match the Indexer API behavior
      const PAGE_SIZE = 12;
      let { data: nfts, error, count } = await supabase
        .from('nft_metadata')
        .select('collection_address, token_id, name, description, image_url, attributes, owner_address, created_at, updated_at', { count: 'exact' })
        .eq('collection_address', collectionAddress.toLowerCase())
        .order('token_id', { ascending: true })
        .range(0, PAGE_SIZE - 1);

      if (error) {
        DEBUG && console.error('Error fetching collection NFTs from Supabase:', error);
      }

      // If no NFTs found in Supabase
      if (!nfts || nfts.length === 0) {
        // For Lumio Factory collections, recover missing DB rows directly from-chain.
        if (isLumioCollection) {
          const synced = await syncCollectionNFTsFromChain(collectionAddress);
          nfts = synced.slice(0, PAGE_SIZE).map((nft) => ({
            ...nft,
            attributes: nft.attributes as any,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })) as any;
          count = synced.length;
          if (nfts.length === 0) return [];
        } else {
          DEBUG && console.log(`⚠️ No NFTs found for collection ${collectionAddress}`);
          return [];
        }
      }

      // Set up pagination state for Supabase path
      const totalCount = count || nfts.length;
      const supabaseTotalPages = Math.ceil(totalCount / PAGE_SIZE);
      setCurrentPage(1);
      setHasMorePages(totalCount > PAGE_SIZE);
      setTotalPages(supabaseTotalPages);
      setDataSource('supabase');
      DEBUG && console.log(`✅ Found ${nfts.length} NFTs (of ${totalCount} total) in collection (Lumio Factory), page 1/${supabaseTotalPages}`);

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
      
      setProgressiveNFTs(enrichedNFTs);
      return enrichedNFTs;
    },
    enabled: !!collectionAddress,
    // Simple caching: fetch once, user reloads for fresh data
    staleTime: Infinity,
    gcTime: 30 * 60 * 1000, // Keep during navigation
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

  // Return progressive NFTs consistently once loaded
  return {
    data: progressiveNFTs.length > 0 ? progressiveNFTs : (query.data || []),
    isLoading: query.isLoading && progressiveNFTs.length === 0,
    isLoadingMore,
    hasMore: hasMorePages,
    loadMore: loadMoreNFTs,
    refetch: () => {
      setProgressiveNFTs([]);
      setCurrentPage(1);
      setHasMorePages(false);
      return query.refetch();
    },
  };
};
