import { useQuery } from '@tanstack/react-query';
import { usePublicClient } from 'wagmi';
import { supabase } from '@/integrations/supabase/client';
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI } from '@/config/contracts';
import { useState, useEffect } from 'react';

const INDEXER_BASE_URL = 'https://web-production-1b98e.up.railway.app/api/v1';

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
  // Auction data
  isAuction: boolean;
  minBid?: bigint;
  highestBid?: bigint;
  endTime?: bigint;
}

export const useCollectionNFTs = (collectionAddress: string | undefined) => {
  const publicClient = usePublicClient();
  const [progressiveNFTs, setProgressiveNFTs] = useState<CollectionNFT[]>([]);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const query = useQuery({
    queryKey: ['collection-nfts', collectionAddress],
    queryFn: async () => {
      if (!collectionAddress || !publicClient) return [];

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

      // If no NFTs found in Supabase, fetch from Indexer API for external collections
      if (!nfts || nfts.length === 0) {
        console.log(`⚠️ No NFTs in Supabase, trying Indexer API for external collection...`);
        
        try {
          // Fetch first page immediately
          const limit = 100;
          const response = await fetch(
            `${INDEXER_BASE_URL}/nfts/collection/${collectionAddress}?page=1&limit=${limit}`
          );

          if (!response.ok) {
            throw new Error('Failed to fetch collection NFTs from indexer');
          }

          const result = await response.json();

          if (result.success && result.data?.nfts && result.data.nfts.length > 0) {
            const firstPageNFTs = result.data.nfts.map((nft: any) => ({
              collection_address: collectionAddress.toLowerCase(),
              token_id: parseInt(nft.token_id),
              name: nft.name,
              description: nft.description,
              image_url: nft.image_url || nft.image,
              owner_address: nft.owner_address,
              attributes: nft.attributes,
              isListed: nft.is_listed || false,
              isAuction: false,
            }));

            console.log(`✅ Loaded first page: ${firstPageNFTs.length} NFTs`);
            
            // Set initial NFTs
            setProgressiveNFTs(firstPageNFTs);

            // Fetch remaining pages in background if there are more
            if (result.data.pagination?.has_more) {
              setIsLoadingMore(true);
              fetchRemainingPages(collectionAddress, 2, limit);
            }

            return firstPageNFTs;
          }
        } catch (error) {
          console.error('Error fetching from Indexer API:', error);
        }
        
        console.log(`⚠️ No NFTs found for collection ${collectionAddress}`);
        return [];
      }

      console.log(`✅ Found ${nfts.length} NFTs in collection (Lumio Factory)`);

      // Enrich each NFT with marketplace data
      const enrichedNFTs: CollectionNFT[] = await Promise.all(
        nfts.map(async (nft) => {
          try {
            // Check for active listing
            const listingData = await publicClient.readContract({
              address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
              abi: MARKETPLACE_ABI,
              functionName: 'listings',
              args: [nft.collection_address as `0x${string}`, BigInt(nft.token_id)],
            } as any) as readonly [string, bigint, string, bigint, boolean, boolean, string];

            const [, , seller, price, active, isPrivate, allowedBuyer] = listingData;

            // Check for active auction
            const auctionData = await publicClient.readContract({
              address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
              abi: MARKETPLACE_ABI,
              functionName: 'auctions',
              args: [nft.collection_address as `0x${string}`, BigInt(nft.token_id)],
            } as any) as readonly [string, bigint, string, bigint, bigint, string, bigint, boolean, boolean, string];

            const [, , auctionSeller, minBid, highestBid, , endTime, auctionActive] = auctionData;

            return {
              collection_address: nft.collection_address,
              token_id: nft.token_id,
              name: nft.name,
              description: nft.description,
              image_url: nft.image_url,
              owner_address: nft.owner_address,
              attributes: nft.attributes,
              isListed: active,
              price: active ? price : undefined,
              seller: active ? seller : undefined,
              isPrivate: active ? isPrivate : undefined,
              allowedBuyer: active ? allowedBuyer : undefined,
              isAuction: auctionActive,
              minBid: auctionActive ? minBid : undefined,
              highestBid: auctionActive ? highestBid : undefined,
              endTime: auctionActive ? endTime : undefined,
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

      const listedCount = enrichedNFTs.filter(nft => nft.isListed).length;
      console.log(`📊 Collection stats: ${enrichedNFTs.length} total, ${listedCount} listed`);

      return enrichedNFTs;
    },
    enabled: !!collectionAddress && !!publicClient,
    staleTime: 30000, // 30 seconds
    refetchInterval: 60000, // Refetch every 60 seconds
  });

  // Background function to fetch remaining pages in parallel batches
  const fetchRemainingPages = async (address: string, startPage: number, limit: number) => {
    let page = startPage;
    let hasMore = true;
    const BATCH_SIZE = 5; // Fetch 5 pages in parallel (5 x 100 = 500 NFTs per batch)

    while (hasMore) {
      try {
        // Create batch of parallel requests
        const batchPromises = [];
        for (let i = 0; i < BATCH_SIZE; i++) {
          const currentPage = page + i;
          batchPromises.push(
            fetch(`${INDEXER_BASE_URL}/nfts/collection/${address}?page=${currentPage}&limit=${limit}`)
              .then(async (response) => {
                if (!response.ok) {
                  if (response.status === 429) {
                    console.log('⏳ Rate limited on page', currentPage);
                    return null;
                  }
                  return null;
                }
                const result = await response.json();
                return result.success && result.data?.nfts ? { 
                  nfts: result.data.nfts, 
                  hasMore: result.data.pagination?.has_more || false,
                  page: currentPage 
                } : null;
              })
              .catch(() => null)
          );
        }

        // Wait for all requests in this batch
        const results = await Promise.all(batchPromises);
        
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
              image_url: nft.image_url || nft.image,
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
          setProgressiveNFTs(prev => [...prev, ...allNewNFTs]);
          console.log(`📦 Loaded batch (pages ${page}-${page + validResults.length - 1}): ${allNewNFTs.length} NFTs (Total: ${progressiveNFTs.length + allNewNFTs.length})`);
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

  // Return progressive NFTs if available, otherwise query data
  return {
    data: progressiveNFTs.length > 0 ? progressiveNFTs : (query.data || []),
    isLoading: query.isLoading,
    isLoadingMore,
    refetch: query.refetch,
  };
};
