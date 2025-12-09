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

const INDEXER_BASE_URL = 'https://lumio-nft-api.possibleorieke.workers.dev/v1';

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
        console.log('🛑 Aborting background NFT loading (component unmounted)');
        abortController.abort();
      }
    };
  }, [abortController]);

  // Function to fetch metadata from blockchain for NFTs without image_url
  const enrichWithBlockchainMetadata = async (nfts: CollectionNFT[], limit: number = 20) => {
    if (!publicClient || !collectionAddress) return nfts;

    // Only enrich NFTs that don't have metadata - limit to first batch for performance
    const nftsNeedingMetadata = nfts.filter(nft => !nft.image_url).slice(0, limit);
    if (nftsNeedingMetadata.length === 0) return nfts;

    console.log(`🔗 Fetching blockchain metadata for first ${nftsNeedingMetadata.length} NFTs (out of ${nfts.filter(n => !n.image_url).length} total)...`);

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

    console.log(`✅ Enriched ${nftsNeedingMetadata.length} NFTs with blockchain metadata`);
    return nfts;
  };

  const query = useQuery({
    queryKey: ['collection-nfts', collectionAddress],
    queryFn: async () => {
      console.log(`🔍 useCollectionNFTs queryFn called for: ${collectionAddress}, publicClient: ${!!publicClient}`);
      
      if (!collectionAddress) {
        console.log(`⚠️ Skipping - no collectionAddress`);
        return [];
      }

      console.log(`🔍 Fetching NFTs for collection: ${collectionAddress}`);

      // First try to fetch from Supabase (Lumio Factory collections)
      const { data: nfts, error } = await supabase
        .from('nft_metadata')
        .select('*')
        .eq('collection_address', collectionAddress.toLowerCase())
        .order('token_id', { ascending: true });

      if (error) {
        console.error('Error fetching collection NFTs from Supabase:', error);
      }

      // If no NFTs found in Supabase
      if (!nfts || nfts.length === 0) {
        // For Lumio Factory collections, don't use Indexer API (it may have stale data)
        // Instead, we should fetch from blockchain or wait for Supabase sync
        if (isLumioCollection) {
          console.log(`⚠️ Lumio Factory collection found but no NFTs in Supabase. This collection needs to be synced.`);
          console.log(`📝 To fix: NFT metadata must be added to Supabase nft_metadata table after minting.`);
          return []; // Return empty - blockchain fallback will be handled by enrichment
        }
        
        console.log(`⚠️ No NFTs in Supabase, trying Indexer API for external collection...`);
        
        try {
          // Indexer now supports pagination! Start with first page
          const url = `${INDEXER_BASE_URL}/collection/${collectionAddress}/nfts?page=1&limit=100`;
          console.log(`🌐 Fetching from Indexer API (paginated):`, url);
          
          const response = await fetch(url, {
            cache: 'no-cache', // Prevent stale cached data
          });
          console.log(`📡 Indexer API response status:`, response.status);

          if (!response.ok) {
            const errorText = await response.text();
            console.error(`❌ Indexer API error:`, errorText);
            throw new Error('Failed to fetch collection NFTs from indexer');
          }

          const result = await response.json();
          
          // Handle new paginated response structure: { success, data: { nfts, pagination } }
          const responseData = result.success ? result.data : result;
          const nftsArray = responseData.nfts || [];
          const pagination = responseData.pagination;
          
          console.log(`📦 Indexer API result (paginated):`, {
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

            console.log(`✅ Loaded ${allNFTs.length} NFTs from Indexer (page ${pagination?.page || 1}/${pagination?.total_pages || '?'}, total: ${pagination?.total || 'unknown'})`);
            
            // Set all NFTs immediately first
            setProgressiveNFTs(allNFTs);

            // Fetch remaining pages in background if there are more
            if (pagination && pagination.has_more && pagination.total_pages > 1) {
              console.log(`📚 Collection has ${pagination.total_pages} pages total. Loading remaining pages in background...`);
              setIsLoadingMore(true);
              
              // Create abort controller for background loading
              const controller = new AbortController();
              setAbortController(controller);
              
              // Fetch remaining pages starting from page 2
              setTimeout(() => {
                fetchRemainingPages(collectionAddress, 2, 100, controller.signal);
              }, 100);
            }

            // Enrich NFTs without images via RPC in background (non-blocking)
            setTimeout(() => {
              enrichWithBlockchainMetadata(allNFTs, 30); // Fetch first 30 missing images
            }, 0);

            return allNFTs;
          }
        } catch (error) {
          console.error('❌ Error fetching from Indexer API:', error);
        }
        
        console.log(`⚠️ No NFTs found for collection ${collectionAddress}`);
        return [];
      }

      console.log(`✅ Found ${nfts.length} NFTs in collection (Lumio Factory)`);

      // Only enrich with marketplace data if we have publicClient
      if (!publicClient) {
        console.log(`⚠️ No publicClient available, returning NFTs without marketplace data`);
        const basicNFTs = nfts.map(nft => ({
          collection_address: nft.collection_address,
          token_id: nft.token_id,
          name: nft.name,
          description: nft.description,
          image_url: nft.image_url,
          owner_address: nft.owner_address,
          attributes: nft.attributes,
          isListed: false,
          isAuction: false,
        }));
        
        // Progressive loading: show first 100 immediately, load rest in background
        setProgressiveNFTs(basicNFTs.slice(0, 100));
        if (basicNFTs.length > 100) {
          setTimeout(() => setProgressiveNFTs(basicNFTs), 0);
        }
        return basicNFTs;
      }

      // Progressive loading strategy: Load in batches of 100 to keep UI smooth
      const BATCH_SIZE = 100;
      const totalBatches = Math.ceil(nfts.length / BATCH_SIZE);
      console.log(`📊 Loading ${nfts.length} NFTs in ${totalBatches} batches of ${BATCH_SIZE}`);

      // Process first batch immediately
      const firstBatchNFTs = nfts.slice(0, BATCH_SIZE);
      
      // Enrich first batch with marketplace data (check BOTH V1 and V2)
      const firstBatchEnriched: CollectionNFT[] = await Promise.all(
        firstBatchNFTs.map(async (nft) => {
          try {
            // Check for active listing on V2 marketplace first
            let isListed = false;
            let price: bigint | undefined;
            let seller: string | undefined;
            let isPrivate: boolean | undefined;
            let allowedBuyer: string | undefined;
            let marketplaceVersion: 'v1' | 'v2' | undefined;

            // Try V2 marketplace
            try {
              const v2ListingData = await publicClient.readContract({
                address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
                abi: MARKETPLACE_ABI,
                functionName: 'listings',
                args: [nft.collection_address as `0x${string}`, BigInt(nft.token_id)],
              } as any) as readonly [string, bigint, string, bigint, boolean, boolean, string];

              const [, , v2Seller, v2Price, v2Active, v2IsPrivate, v2AllowedBuyer] = v2ListingData;
              
              if (v2Active) {
                isListed = true;
                price = v2Price;
                seller = v2Seller;
                isPrivate = v2IsPrivate;
                allowedBuyer = v2AllowedBuyer;
                marketplaceVersion = 'v2';
              }
            } catch (e) {
              // V2 listing check failed, continue to V1
            }

            // If not listed on V2, check V1 marketplace
            if (!isListed) {
              try {
                const v1ListingData = await publicClient.readContract({
                  address: MARKETPLACE_V1_CONTRACT_ADDRESS as `0x${string}`,
                  abi: MARKETPLACE_V1_ABI,
                  functionName: 'listings',
                  args: [nft.collection_address as `0x${string}`, BigInt(nft.token_id)],
                } as any) as readonly [string, bigint, string, bigint, boolean, boolean, string];

                const [, , v1Seller, v1Price, v1Active, v1IsPrivate, v1AllowedBuyer] = v1ListingData;
                
                if (v1Active) {
                  isListed = true;
                  price = v1Price;
                  seller = v1Seller;
                  isPrivate = v1IsPrivate;
                  allowedBuyer = v1AllowedBuyer;
                  marketplaceVersion = 'v1';
                }
              } catch (e) {
                // V1 listing check failed
              }
            }

            // Check for active auction (V2 only - V1 doesn't have auctions)
            let isAuction = false;
            let startingPrice: bigint | undefined;
            let highestBid: bigint | undefined;
            let endTime: bigint | undefined;

            try {
              const auctionData = await publicClient.readContract({
                address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
                abi: MARKETPLACE_ABI,
                functionName: 'auctions',
                args: [nft.collection_address as `0x${string}`, BigInt(nft.token_id)],
              } as any) as readonly [string, bigint, string, bigint, bigint, string, bigint, boolean];

              const [, , , aStartingPrice, aHighestBid, , aEndTime, auctionActive] = auctionData;
              
              if (auctionActive) {
                isAuction = true;
                startingPrice = aStartingPrice;
                highestBid = aHighestBid;
                endTime = aEndTime;
              }
            } catch (e) {
              // Auction check failed
            }

            return {
              collection_address: nft.collection_address,
              token_id: nft.token_id,
              name: nft.name,
              description: nft.description,
              image_url: nft.image_url,
              owner_address: nft.owner_address,
              attributes: nft.attributes,
              isListed,
              price,
              seller,
              isPrivate,
              allowedBuyer,
              isAuction,
              startingPrice,
              highestBid,
              endTime,
            };
          } catch (error) {
            console.error(`Error fetching marketplace data for token ${nft.token_id}:`, error);
            // Return NFT without marketplace data
            return {
              collection_address: nft.collection_address,
              token_id: nft.token_id,
              name: nft.name,
              description: nft.description,
              image_url: nft.image_url,
              owner_address: nft.owner_address,
              attributes: nft.attributes,
              isListed: false,
              isAuction: false,
            };
          }
        })
      );

      console.log(`✅ First batch loaded: ${firstBatchEnriched.length} NFTs`);
      
      // Show first batch immediately
      setProgressiveNFTs(firstBatchEnriched);

      // Process remaining batches in background
      if (nfts.length > BATCH_SIZE) {
        setIsLoadingMore(true);
        
        // Process remaining batches asynchronously
        (async () => {
          const allEnrichedNFTs = [...firstBatchEnriched];
          
          for (let i = 1; i < totalBatches; i++) {
            const batchStart = i * BATCH_SIZE;
            const batchEnd = Math.min((i + 1) * BATCH_SIZE, nfts.length);
            const batchNFTs = nfts.slice(batchStart, batchEnd);
            
            console.log(`📦 Loading batch ${i + 1}/${totalBatches} (${batchNFTs.length} NFTs)`);
            
            const batchEnriched = await Promise.all(
              batchNFTs.map(async (nft) => {
                try {
                  // Check for active listing on V2 marketplace first
                  let isListed = false;
                  let price: bigint | undefined;
                  let seller: string | undefined;
                  let isPrivate: boolean | undefined;
                  let allowedBuyer: string | undefined;

                  // Try V2 marketplace
                  try {
                    const v2ListingData = await publicClient.readContract({
                      address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
                      abi: MARKETPLACE_ABI,
                      functionName: 'listings',
                      args: [nft.collection_address as `0x${string}`, BigInt(nft.token_id)],
                    } as any) as readonly [string, bigint, string, bigint, boolean, boolean, string];

                    const [, , v2Seller, v2Price, v2Active, v2IsPrivate, v2AllowedBuyer] = v2ListingData;
                    
                    if (v2Active) {
                      isListed = true;
                      price = v2Price;
                      seller = v2Seller;
                      isPrivate = v2IsPrivate;
                      allowedBuyer = v2AllowedBuyer;
                    }
                  } catch (e) {
                    // V2 listing check failed
                  }

                  // If not listed on V2, check V1 marketplace
                  if (!isListed) {
                    try {
                      const v1ListingData = await publicClient.readContract({
                        address: MARKETPLACE_V1_CONTRACT_ADDRESS as `0x${string}`,
                        abi: MARKETPLACE_V1_ABI,
                        functionName: 'listings',
                        args: [nft.collection_address as `0x${string}`, BigInt(nft.token_id)],
                      } as any) as readonly [string, bigint, string, bigint, boolean, boolean, string];

                      const [, , v1Seller, v1Price, v1Active, v1IsPrivate, v1AllowedBuyer] = v1ListingData;
                      
                      if (v1Active) {
                        isListed = true;
                        price = v1Price;
                        seller = v1Seller;
                        isPrivate = v1IsPrivate;
                        allowedBuyer = v1AllowedBuyer;
                      }
                    } catch (e) {
                      // V1 listing check failed
                    }
                  }

                  // Check for active auction (V2 only)
                  let isAuction = false;
                  let startingPrice: bigint | undefined;
                  let highestBid: bigint | undefined;
                  let endTime: bigint | undefined;

                  try {
                    const auctionData = await publicClient.readContract({
                      address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
                      abi: MARKETPLACE_ABI,
                      functionName: 'auctions',
                      args: [nft.collection_address as `0x${string}`, BigInt(nft.token_id)],
                    } as any) as readonly [string, bigint, string, bigint, bigint, string, bigint, boolean];

                    const [, , , aStartingPrice, aHighestBid, , aEndTime, auctionActive] = auctionData;
                    
                    if (auctionActive) {
                      isAuction = true;
                      startingPrice = aStartingPrice;
                      highestBid = aHighestBid;
                      endTime = aEndTime;
                    }
                  } catch (e) {
                    // Auction check failed
                  }

                  return {
                    collection_address: nft.collection_address,
                    token_id: nft.token_id,
                    name: nft.name,
                    description: nft.description,
                    image_url: nft.image_url,
                    owner_address: nft.owner_address,
                    attributes: nft.attributes,
                    isListed,
                    price,
                    seller,
                    isPrivate,
                    allowedBuyer,
                    isAuction,
                    startingPrice,
                    highestBid,
                    endTime,
                  };
                } catch (error) {
                  console.error(`Error fetching marketplace data for token ${nft.token_id}:`, error);
                  return {
                    collection_address: nft.collection_address,
                    token_id: nft.token_id,
                    name: nft.name,
                    description: nft.description,
                    image_url: nft.image_url,
                    owner_address: nft.owner_address,
                    attributes: nft.attributes,
                    isListed: false,
                    isAuction: false,
                  };
                }
              })
            );
            
            // Add this batch to accumulated results
            allEnrichedNFTs.push(...batchEnriched);
            
            // Update UI progressively
            setProgressiveNFTs([...allEnrichedNFTs]);
            
            console.log(`✅ Batch ${i + 1}/${totalBatches} loaded. Total: ${allEnrichedNFTs.length} NFTs`);
          }
          
          setIsLoadingMore(false);
          const listedCount = allEnrichedNFTs.filter(nft => nft.isListed).length;
          console.log(`🎉 All batches loaded! ${allEnrichedNFTs.length} total, ${listedCount} listed`);
        })();
      }

      const listedCount = firstBatchEnriched.filter(nft => nft.isListed).length;
      console.log(`📊 Initial batch stats: ${firstBatchEnriched.length} NFTs, ${listedCount} listed`);

      return firstBatchEnriched;
    },
    enabled: !!collectionAddress, // publicClient not required for Indexer API path
    staleTime: Infinity, // Don't refetch - data is static for a collection
    refetchOnMount: false, // Don't refetch when component mounts
    refetchOnWindowFocus: false, // Don't refetch on window focus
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
          console.log('🛑 Background loading aborted at page', page);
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
                    console.log('⏳ Rate limited on page', currentPage);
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
          console.log('🛑 Background loading aborted after batch completion');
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
          const updatedNFTs = [...progressiveNFTs, ...allNewNFTs];
          setProgressiveNFTs(updatedNFTs);
          console.log(`📦 Loaded batch (pages ${page}-${page + validResults.length - 1}): ${allNewNFTs.length} NFTs (Total: ${updatedNFTs.length})`);
          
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
        console.error(`Error fetching batch starting at page ${page}:`, error);
        break;
      }
    }

    setIsLoadingMore(false);
    console.log(`✅ Finished loading all NFTs`);
  };

  // Return progressive NFTs consistently once loaded
  return {
    data: progressiveNFTs.length > 0 ? progressiveNFTs : (query.data || []),
    isLoading: query.isLoading && progressiveNFTs.length === 0,
    isLoadingMore,
    refetch: () => {
      setProgressiveNFTs([]);
      return query.refetch();
    },
  };
};
