import { useEffect } from 'react';
import { usePublicClient } from 'wagmi';
import { supabase } from '@/integrations/supabase/client';
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI } from '@/config/contracts';

const DEBUG = import.meta.env.DEV && false;

interface EventListenerOptions {
  enabled?: boolean;
}

/**
 * Hook to automatically update NFT stats when sales occur
 * This keeps the users table nfts_sold and nfts_bought counts accurate
 */
export function useNFTStatsUpdater(options: EventListenerOptions = {}) {
  const { enabled = true } = options;
  const publicClient = usePublicClient();

  useEffect(() => {
    if (!publicClient || !enabled) return;

    // Listen to NFTSold events to update stats
    const unwatchSold = publicClient.watchContractEvent({
      address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
      abi: MARKETPLACE_ABI,
      eventName: 'NFTSold',
      onLogs: async (logs) => {
        for (const log of logs) {
          try {
            const { buyer } = log.args as any;
            const buyerAddress = buyer.toLowerCase();

            // Update buyer's nfts_bought count
            const { error } = await supabase.rpc('increment_nfts_bought', {
              wallet_addr: buyerAddress
            });

            if (error) {
              DEBUG && console.error('Error updating buyer stats:', error);
            } else {
              DEBUG && console.log('Buyer stats updated:', buyerAddress);
            }
          } catch (error) {
            DEBUG && console.error('Error updating NFT stats:', error);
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
            const { winner } = log.args as any;
            
            // Skip if no winner
            if (winner === '0x0000000000000000000000000000000000000000') continue;

            const winnerAddress = winner.toLowerCase();

            // Update winner's nfts_bought count
            const { error } = await supabase.rpc('increment_nfts_bought', {
              wallet_addr: winnerAddress
            });

            if (error) {
              DEBUG && console.error('Error updating winner stats:', error);
            } else {
              DEBUG && console.log('Auction winner stats updated:', winnerAddress);
            }
          } catch (error) {
            DEBUG && console.error('Error updating auction stats:', error);
          }
        }
      },
    });

    return () => {
      unwatchSold();
      unwatchAuction();
    };
  }, [publicClient, enabled]);
}
