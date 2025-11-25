// Client-side blockchain event listener for external collection marketplace activity
// Runs in browser background when app is open - no server costs
// Distributed across all active users

import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { usePublicClient } from 'wagmi';
import { parseAbiItem, formatEther, type Log } from 'viem';
import { supabase } from '@/integrations/supabase/client';
import { OPEN_MARKET_CONFIG } from '@/config/contracts';

const POLL_INTERVAL = 2 * 60 * 1000; // 2 minutes
const BLOCKS_PER_POLL = 100; // Check last 100 blocks each time

interface IndexerState {
  lastProcessedBlock: bigint;
  isProcessing: boolean;
}

export function useMarketplaceEventListener() {
  const publicClient = usePublicClient();
  const queryClient = useQueryClient();
  const stateRef = useRef<IndexerState>({
    lastProcessedBlock: 0n,
    isProcessing: false,
  });
  const intervalRef = useRef<NodeJS.Timeout>();

  useEffect(() => {
    if (!publicClient) return;

    // Initialize: Get last processed block from localStorage or use recent block
    const initializeState = async () => {
      const storedBlock = localStorage.getItem('marketplace_indexer_last_block');
      const currentBlock = await publicClient.getBlockNumber();
      
      stateRef.current.lastProcessedBlock = storedBlock 
        ? BigInt(storedBlock)
        : currentBlock - 1000n; // Start from 1000 blocks ago on first run
      
      console.log('🎧 Marketplace event listener initialized at block:', stateRef.current.lastProcessedBlock.toString());
      
      // Process immediately, then every 2 minutes
      processEvents();
    };

    const processEvents = async () => {
      if (stateRef.current.isProcessing) {
        console.log('⏭️ Already processing events, skipping...');
        return;
      }

      stateRef.current.isProcessing = true;

      try {
        const currentBlock = await publicClient.getBlockNumber();
        const fromBlock = stateRef.current.lastProcessedBlock + 1n;
        const toBlock = fromBlock + BigInt(BLOCKS_PER_POLL) > currentBlock 
          ? currentBlock 
          : fromBlock + BigInt(BLOCKS_PER_POLL);

        if (fromBlock > toBlock) {
          console.log('✅ Already synced to latest block');
          stateRef.current.isProcessing = false;
          return;
        }

        console.log(`🔍 Scanning blocks ${fromBlock} to ${toBlock} for marketplace events...`);

        // Fetch all marketplace events in parallel
        const [listedLogs, soldLogs, delistedLogs, auctionCreatedLogs] = await Promise.all([
          publicClient.getLogs({
            address: OPEN_MARKET_CONFIG.address,
            event: parseAbiItem('event ItemListed(uint256 indexed itemId, address indexed collection, uint256 indexed tokenId, address seller, uint256 price, bool isAuction)'),
            fromBlock,
            toBlock,
          }),
          publicClient.getLogs({
            address: OPEN_MARKET_CONFIG.address,
            event: parseAbiItem('event ItemSold(uint256 indexed itemId, address indexed collection, uint256 indexed tokenId, address seller, address buyer, uint256 price)'),
            fromBlock,
            toBlock,
          }),
          publicClient.getLogs({
            address: OPEN_MARKET_CONFIG.address,
            event: parseAbiItem('event ItemDelisted(uint256 indexed itemId, address indexed collection, uint256 indexed tokenId, address seller)'),
            fromBlock,
            toBlock,
          }),
          publicClient.getLogs({
            address: OPEN_MARKET_CONFIG.address,
            event: parseAbiItem('event AuctionCreated(uint256 indexed itemId, address indexed collection, uint256 indexed tokenId, address seller, uint256 startingPrice, uint256 endTime)'),
            fromBlock,
            toBlock,
          }),
        ]);

        const stats = {
          listed: 0,
          sold: 0,
          delisted: 0,
          auctions: 0,
          errors: 0,
        };

        // Process ItemListed events
        for (const log of listedLogs) {
          try {
            const { collection, tokenId, seller, price, isAuction } = log.args as any;
            
            await supabase.from('external_marketplace_items').upsert({
              collection_address: collection.toLowerCase(),
              token_id: tokenId.toString(),
              price: formatEther(price),
              listing_type: isAuction ? 'auction' : 'fixed',
              seller_address: seller.toLowerCase(),
              marketplace_name: 'openmarket',
              is_active: true,
              transaction_hash: log.transactionHash,
              block_number: Number(log.blockNumber),
              updated_at: new Date().toISOString(),
            }, {
              onConflict: 'collection_address,token_id',
              ignoreDuplicates: false,
            });

            // Record activity
            await supabase.from('activities').insert({
              activity_type: 'list',
              collection_address: collection.toLowerCase(),
              token_id: tokenId.toString(),
              seller_address: seller.toLowerCase(),
              price: formatEther(price),
              transaction_hash: log.transactionHash,
              data_source: 'blockchain',
              created_at: new Date().toISOString(),
            });

            stats.listed++;
          } catch (error) {
            console.error('❌ Error processing ItemListed:', error);
            stats.errors++;
          }
        }

        // Process AuctionCreated events
        for (const log of auctionCreatedLogs) {
          try {
            const { collection, tokenId, seller, startingPrice } = log.args as any;
            
            await supabase.from('external_marketplace_items').upsert({
              collection_address: collection.toLowerCase(),
              token_id: tokenId.toString(),
              price: formatEther(startingPrice),
              listing_type: 'auction',
              seller_address: seller.toLowerCase(),
              marketplace_name: 'openmarket',
              is_active: true,
              transaction_hash: log.transactionHash,
              block_number: Number(log.blockNumber),
              updated_at: new Date().toISOString(),
            }, {
              onConflict: 'collection_address,token_id',
              ignoreDuplicates: false,
            });

            stats.auctions++;
          } catch (error) {
            console.error('❌ Error processing AuctionCreated:', error);
            stats.errors++;
          }
        }

        // Process ItemSold events
        for (const log of soldLogs) {
          try {
            const { collection, tokenId, seller, buyer, price } = log.args as any;
            
            // Mark listing as inactive
            await supabase
              .from('external_marketplace_items')
              .update({ 
                is_active: false,
                updated_at: new Date().toISOString(),
              })
              .eq('collection_address', collection.toLowerCase())
              .eq('token_id', tokenId.toString());

            // Record sale activity
            await supabase.from('activities').insert({
              activity_type: 'sale',
              collection_address: collection.toLowerCase(),
              token_id: tokenId.toString(),
              seller_address: seller.toLowerCase(),
              buyer_address: buyer.toLowerCase(),
              price: formatEther(price),
              transaction_hash: log.transactionHash,
              data_source: 'blockchain',
              created_at: new Date().toISOString(),
            });

            stats.sold++;
          } catch (error) {
            console.error('❌ Error processing ItemSold:', error);
            stats.errors++;
          }
        }

        // Process ItemDelisted events
        for (const log of delistedLogs) {
          try {
            const { collection, tokenId, seller } = log.args as any;
            
            // Mark listing as inactive
            await supabase
              .from('external_marketplace_items')
              .update({ 
                is_active: false,
                updated_at: new Date().toISOString(),
              })
              .eq('collection_address', collection.toLowerCase())
              .eq('token_id', tokenId.toString());

            // Record delist activity
            await supabase.from('activities').insert({
              activity_type: 'delist',
              collection_address: collection.toLowerCase(),
              token_id: tokenId.toString(),
              seller_address: seller.toLowerCase(),
              transaction_hash: log.transactionHash,
              data_source: 'blockchain',
              created_at: new Date().toISOString(),
            });

            stats.delisted++;
          } catch (error) {
            console.error('❌ Error processing ItemDelisted:', error);
            stats.errors++;
          }
        }

        // Update state
        stateRef.current.lastProcessedBlock = toBlock;
        localStorage.setItem('marketplace_indexer_last_block', toBlock.toString());

        const totalEvents = stats.listed + stats.sold + stats.delisted + stats.auctions;
        if (totalEvents > 0) {
          console.log(`✅ Processed ${totalEvents} marketplace events:`, stats);
          
          // Invalidate relevant queries to refresh UI
          queryClient.invalidateQueries({ queryKey: ['external-marketplace-items'] });
          queryClient.invalidateQueries({ queryKey: ['collection-stats'] });
          queryClient.invalidateQueries({ queryKey: ['activities'] });
        } else {
          console.log('📭 No new marketplace events found');
        }

        // Update floor prices for affected collections
        const affectedCollections = new Set([
          ...listedLogs.map(l => (l.args as any).collection?.toLowerCase()),
          ...soldLogs.map(l => (l.args as any).collection?.toLowerCase()),
          ...delistedLogs.map(l => (l.args as any).collection?.toLowerCase()),
        ].filter(Boolean));

        if (affectedCollections.size > 0) {
          console.log(`📊 Updating floor prices for ${affectedCollections.size} collections...`);
          for (const collection of affectedCollections) {
            queryClient.invalidateQueries({ 
              queryKey: ['collection-floor-price', collection] 
            });
          }
        }

      } catch (error) {
        console.error('❌ Marketplace event listener error:', error);
      } finally {
        stateRef.current.isProcessing = false;
      }
    };

    // Start the listener
    initializeState();
    intervalRef.current = setInterval(processEvents, POLL_INTERVAL);

    // Cleanup on unmount
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [publicClient, queryClient]);

  return {
    lastProcessedBlock: stateRef.current.lastProcessedBlock,
    isProcessing: stateRef.current.isProcessing,
  };
}
