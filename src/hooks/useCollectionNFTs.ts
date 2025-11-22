import { useQuery } from '@tanstack/react-query';
import { usePublicClient } from 'wagmi';
import { supabase } from '@/integrations/supabase/client';
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI } from '@/config/contracts';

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

  return useQuery({
    queryKey: ['collection-nfts', collectionAddress],
    queryFn: async () => {
      if (!collectionAddress || !publicClient) return [];

      console.log(`🔍 Fetching ALL NFTs for collection: ${collectionAddress}`);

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
          // Fetch all pages from the Indexer API
          let allNFTs: any[] = [];
          let page = 1;
          let hasMore = true;
          const limit = 100; // Reduced to 100 per page to avoid rate limits

          while (hasMore) {
            const response = await fetch(
              `${INDEXER_BASE_URL}/nfts/collection/${collectionAddress}?page=${page}&limit=${limit}`
            );

            if (!response.ok) {
              console.error(`❌ API error on page ${page}:`, response.status);
              // If rate limited, wait a bit and retry
              if (response.status === 429) {
                console.log('⏳ Rate limited, waiting 1 second...');
                await new Promise(resolve => setTimeout(resolve, 1000));
                continue; // Retry same page
              }
              throw new Error('Failed to fetch collection NFTs from indexer');
            }

            const result = await response.json();

            if (result.success && result.data?.nfts && result.data.nfts.length > 0) {
              allNFTs = [...allNFTs, ...result.data.nfts];
              
              // Check if there are more pages
              hasMore = result.data.pagination?.has_more || false;
              page++;
              
              console.log(`📄 Fetched page ${page - 1}: ${result.data.nfts.length} NFTs (Total: ${allNFTs.length})`);
              
              // Small delay between requests to avoid rate limiting
              if (hasMore) {
                await new Promise(resolve => setTimeout(resolve, 200));
              }
            } else {
              hasMore = false;
            }
          }

          if (allNFTs.length > 0) {
            console.log(`✅ Found ${allNFTs.length} total NFTs from Indexer API (external collection)`);
            
            // Transform Indexer NFTs to CollectionNFT format
            const transformedNFTs = allNFTs.map((nft: any) => ({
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
            
            return transformedNFTs;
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
};
