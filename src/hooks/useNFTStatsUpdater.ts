import { useEffect } from 'react';
import { usePublicClient } from 'wagmi';
import { supabase } from '@/integrations/supabase/client';
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI } from '@/config/contracts';

/**
 * Hook to automatically update NFT stats when sales occur
 * This keeps the users table nfts_sold and nfts_bought counts accurate
 */
export function useNFTStatsUpdater() {
  const publicClient = usePublicClient();

  useEffect(() => {
    if (!publicClient) return;

    // Listen to NFTSold events to update stats
    const unwatchSold = publicClient.watchContractEvent({
      address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
      abi: MARKETPLACE_ABI,
      eventName: 'NFTSold',
      onLogs: async (logs) => {
        for (const log of logs) {
          try {
            const { collection, tokenId, buyer } = log.args as any;
            
            // Get the listing to find the seller
            const listing = await publicClient.readContract({
              address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
              abi: MARKETPLACE_ABI,
              functionName: 'listings',
              args: [collection, tokenId],
            }) as any;

            const sellerAddress = listing.seller.toLowerCase();
            const buyerAddress = buyer.toLowerCase();

            // Update seller's nfts_sold count
            await supabase.rpc('increment_nfts_sold', {
              wallet_addr: sellerAddress
            });

            // Update buyer's nfts_bought count
            await supabase.rpc('increment_nfts_bought', {
              wallet_addr: buyerAddress
            });

            console.log('NFT stats updated:', { seller: sellerAddress, buyer: buyerAddress });
          } catch (error) {
            console.error('Error updating NFT stats:', error);
          }
        }
      },
    });

    // Listen to AuctionEnded events to update stats
    const unwatchAuction = publicClient.watchContractEvent({
      address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
      abi: MARKETPLACE_ABI,
      eventName: 'AuctionEnded',
      onLogs: async (logs) => {
        for (const log of logs) {
          try {
            const { collection, tokenId, winner, amount } = log.args as any;
            
            // Skip if no winner
            if (winner === '0x0000000000000000000000000000000000000000') continue;

            // Get the auction to find the seller
            const auction = await publicClient.readContract({
              address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
              abi: MARKETPLACE_ABI,
              functionName: 'auctions',
              args: [collection, tokenId],
            }) as any;

            const sellerAddress = auction.seller.toLowerCase();
            const winnerAddress = winner.toLowerCase();

            // Update seller's nfts_sold count
            await supabase.rpc('increment_nfts_sold', {
              wallet_addr: sellerAddress
            });

            // Update winner's nfts_bought count
            await supabase.rpc('increment_nfts_bought', {
              wallet_addr: winnerAddress
            });

            console.log('Auction stats updated:', { seller: sellerAddress, winner: winnerAddress });
          } catch (error) {
            console.error('Error updating auction stats:', error);
          }
        }
      },
    });

    return () => {
      unwatchSold();
      unwatchAuction();
    };
  }, [publicClient]);
}
