import { useQuery } from '@tanstack/react-query';
import { usePublicClient } from 'wagmi';
import { supabase } from '@/integrations/supabase/client';
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI } from '@/config/contracts';

const DEBUG = import.meta.env.DEV && false;

export interface EnrichedNFT {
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
  // Auction data (V2 - uses startingPrice)
  isAuction: boolean;
  startingPrice?: bigint;  // V2 renamed from minBid
  highestBid?: bigint;
  endTime?: bigint;
}

export const useUserNFTsEnriched = (walletAddress: string | undefined) => {
  const publicClient = usePublicClient();

  return useQuery({
    queryKey: ['user-nfts-enriched', walletAddress],
    queryFn: async () => {
      if (!walletAddress || !publicClient) return [];

      DEBUG && console.log(`🔍 Fetching ALL NFTs for user: ${walletAddress}`);

      // Fetch all NFTs owned by this user from database
      const { data: nfts, error } = await supabase
        .from('nft_metadata')
        .select('*')
        .eq('owner_address', walletAddress.toLowerCase())
        .order('created_at', { ascending: false });

      if (error) {
        DEBUG && console.error('Error fetching user NFTs:', error);
        return [];
      }

      if (!nfts || nfts.length === 0) {
        DEBUG && console.log(`⚠️ No NFTs found for user ${walletAddress}`);
        return [];
      }

      DEBUG && console.log(`✅ Found ${nfts.length} NFTs owned by user`);

      // Enrich each NFT with marketplace data
      const enrichedNFTs: EnrichedNFT[] = await Promise.all(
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

            // V2 Auction struct: [collection, tokenId, seller, startingPrice, highestBid, highestBidder, endTime, active]
            const auctionData = await publicClient.readContract({
              address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
              abi: MARKETPLACE_ABI,
              functionName: 'auctions',
              args: [nft.collection_address as `0x${string}`, BigInt(nft.token_id)],
            } as any) as readonly [string, bigint, string, bigint, bigint, string, bigint, boolean];

            const [, , auctionSeller, startingPrice, highestBid, , endTime, auctionActive] = auctionData;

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
              startingPrice: auctionActive ? startingPrice : undefined,
              highestBid: auctionActive ? highestBid : undefined,
              endTime: auctionActive ? endTime : undefined,
            };
          } catch (error) {
            DEBUG && console.error(`Error fetching marketplace data for token ${nft.token_id}:`, error);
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
      const auctionCount = enrichedNFTs.filter(nft => nft.isAuction).length;
      DEBUG && console.log(`📊 User NFT stats: ${enrichedNFTs.length} total, ${listedCount} listed, ${auctionCount} in auction`);

      return enrichedNFTs;
    },
    enabled: !!walletAddress && !!publicClient,
    staleTime: 3500000,
    refetchInterval: 3600000, // 1 hour
  });
};
