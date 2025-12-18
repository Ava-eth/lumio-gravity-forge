import { useQuery } from "@tanstack/react-query";
import { usePublicClient } from "wagmi";
import { OPEN_MARKET_CONFIG } from "@/config/contracts";
import { supabase } from "@/integrations/supabase/client";
import { resolveUrl } from "@/lib/ipfs-resolver";

export interface Auction {
  auctionId: number;
  seller: string;
  token: string;
  tokenId: string;
  payToken: string;
  minBid: string;
  reservePrice: string;
  highestBid: string;
  highestBidder: string;
  endTime: number;
  isERC1155: boolean;
  amount: string;
  reserveMet: boolean;
  isActive: boolean;
  hasEnded?: boolean;
  needsClaiming?: boolean;
  name?: string;
  image?: string;
  collectionName?: string;
  verified?: boolean;
}

/**
 * Hook to fetch all active auctions from Open Marketplace
 * Uses contract events to build auction list with metadata
 */
export function useOpenMarketAuctions() {
  const publicClient = usePublicClient();

  const fetchAuctions = async (): Promise<Auction[]> => {
    if (!publicClient) {
      console.log('⚠️ No publicClient available for Open Market Auctions');
      return [];
    }

    try {
      // Get next auction ID to know how many auctions exist
      const nextAuctionId = await publicClient.readContract({
        address: OPEN_MARKET_CONFIG.address as `0x${string}`,
        abi: OPEN_MARKET_CONFIG.abi,
        functionName: 'nextAuctionId',
      } as any);

      const numAuctions = Number(nextAuctionId);
      
      console.log('🎯 Open Market Auctions - nextAuctionId:', numAuctions);
      
      if (numAuctions === 0) {
        console.log('⚠️ No Open Market auctions exist yet');
        return [];
      }

      // Fetch all auctions from contract
      const auctionPromises = [];
      for (let i = 0; i < numAuctions; i++) {
        auctionPromises.push(
          publicClient.readContract({
            address: OPEN_MARKET_CONFIG.address as `0x${string}`,
            abi: OPEN_MARKET_CONFIG.abi,
            functionName: 'auctions',
            args: [BigInt(i)],
          } as any)
        );
      }

      const auctionResults = await Promise.all(auctionPromises);

      // Map results to Auction interface
      const auctions: Auction[] = auctionResults.map((result: any, index) => {
        const [
          seller,
          token,
          tokenId,
          payToken,
          minBid,
          reservePrice,
          highestBid,
          highestBidder,
          endTime,
          isERC1155,
          amount,
          reserveMet
        ] = result;

        const now = Math.floor(Date.now() / 1000);
        // Auction is "active" if seller is not zero address (indicating it exists and hasn't been finalized)
        // We include ended auctions here so owners can see and claim them
        const hasEnded = Number(endTime) <= now;
        const exists = seller !== '0x0000000000000000000000000000000000000000';
        
        // Consider auction as "active" if it exists (not finalized/claimed yet)
        // This includes:
        // - Active auctions (not ended yet)
        // - Ended auctions that need to be claimed/finalized
        const isActive = exists;
        
        // Track if auction has bids and has ended (needs claiming)
        const needsClaiming = hasEnded && highestBid > 0n && exists;

        return {
          auctionId: index,
          seller: seller as string,
          token: token as string,
          tokenId: tokenId.toString(),
          payToken: payToken as string,
          minBid: minBid.toString(),
          reservePrice: reservePrice.toString(),
          highestBid: highestBid.toString(),
          highestBidder: highestBidder as string,
          endTime: Number(endTime),
          isERC1155: isERC1155 as boolean,
          amount: amount.toString(),
          reserveMet: reserveMet as boolean,
          isActive,
          hasEnded,
          needsClaiming,
        };
      });

      // Filter auctions for display:
      // - Active auctions that haven't ended yet
      // - OR ended auctions with bids that need claiming (for owner to finalize)
      const displayableAuctions = auctions.filter(auction => 
        auction.isActive && (!auction.hasEnded || auction.needsClaiming)
      );
      
      console.log('✅ Open Market Auctions fetched:', {
        total: auctions.length,
        displayable: displayableAuctions.length,
        expiredFiltered: auctions.filter(a => a.isActive).length - displayableAuctions.length,
        auctions: displayableAuctions.map(a => ({
          auctionId: a.auctionId,
          seller: a.seller,
          token: a.token,
          tokenId: a.tokenId,
          minBid: a.minBid,
          endTime: a.endTime,
          isActive: a.isActive,
          hasEnded: a.hasEnded,
          needsClaiming: a.needsClaiming
        }))
      });

      // Fetch metadata for displayable auctions
      const auctionsWithMetadata = await Promise.all(
        displayableAuctions.map(async (auction) => {
          try {
            // Try to fetch from chain
            try {
              const tokenURI = await publicClient.readContract({
                address: auction.token as `0x${string}`,
                abi: [
                  {
                    inputs: [{ name: 'tokenId', type: 'uint256' }],
                    name: 'tokenURI',
                    outputs: [{ name: '', type: 'string' }],
                    stateMutability: 'view',
                    type: 'function',
                  },
                ],
                functionName: 'tokenURI',
                args: [BigInt(auction.tokenId)],
              } as any) as string;

              if (tokenURI) {
                const ipfsGateway = 'https://gateway.pinata.cloud/ipfs/';
                const metadataUrl = tokenURI.startsWith('ipfs://')
                  ? tokenURI.replace('ipfs://', ipfsGateway)
                  : tokenURI;

                const response = await fetch(metadataUrl);
                const metadata = await response.json();

                let imageUrl = metadata.image || '';
                if (imageUrl.startsWith('ipfs://')) {
                  imageUrl = imageUrl.replace('ipfs://', ipfsGateway);
                }

                return {
                  ...auction,
                  name: metadata.name || `NFT #${auction.tokenId}`,
                  image: imageUrl,
                };
              }
            } catch (err) {
              console.error('Error fetching metadata for auction:', err);
            }

            return auction;
          } catch (error) {
            console.error('Error fetching auction metadata:', error);
            return auction;
          }
        })
      );

      console.log('📦 Open Market Auctions with metadata:', {
        count: auctionsWithMetadata.length,
        auctions: auctionsWithMetadata
      });

      return auctionsWithMetadata;
    } catch (error) {
      console.error('❌ Error fetching Open Market auctions:', error);
      return [];
    }
  };

  const { data: auctions = [], isLoading: loading } = useQuery({
    queryKey: ['openMarketAuctions'],
    queryFn: fetchAuctions,
    refetchInterval: 3600000, // 1 hour
    staleTime: 3500000,
    enabled: !!publicClient,
  });

  console.log('🔄 useOpenMarketAuctions hook state:', {
    auctionsCount: auctions.length,
    loading,
    auctions
  });

  return {
    auctions,
    loading,
  };
}
