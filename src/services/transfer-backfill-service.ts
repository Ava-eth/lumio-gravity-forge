/**
 * Manual backfill service for historical ERC721 Transfer events
 * Fetches Transfer events from a block range and syncs to external indexer API
 */

import { createPublicClient, http, parseAbiItem } from 'viem';
import { gravityChain } from '@/config/wagmi';
import { batchUpdateIndexer, type TransferUpdateData } from './indexer-transfer-service';

const publicClient = createPublicClient({
  chain: gravityChain,
  transport: http(),
});

export interface BackfillProgress {
  totalBlocks: number;
  processedBlocks: number;
  totalTransfers: number;
  successfulUpdates: number;
  errors: number;
  currentBlock: bigint;
}

export interface BackfillOptions {
  fromBlock: bigint;
  toBlock: bigint;
  collectionAddress?: string; // Optional filter for specific collection
  batchSize?: number; // Blocks per batch (default 1000)
  onProgress?: (progress: BackfillProgress) => void;
  abortSignal?: AbortSignal; // Signal to cancel backfill
}

/**
 * Backfill historical Transfer events and sync to indexer
 */
export async function backfillTransferEvents(options: BackfillOptions): Promise<BackfillProgress> {
  const {
    fromBlock,
    toBlock,
    collectionAddress,
    batchSize = 1000,
    onProgress,
  } = options;

  const totalBlocks = Number(toBlock - fromBlock) + 1;
  const progress: BackfillProgress = {
    totalBlocks,
    processedBlocks: 0,
    totalTransfers: 0,
    successfulUpdates: 0,
    errors: 0,
    currentBlock: fromBlock,
  };

  console.log(`🔄 [BACKFILL] Starting backfill from block ${fromBlock} to ${toBlock} (${totalBlocks} blocks)`);
  if (collectionAddress) {
    console.log(`🎯 [BACKFILL] Filtering for collection: ${collectionAddress}`);
  }

  // Process in batches to avoid RPC limits
  for (let currentFrom = fromBlock; currentFrom <= toBlock; currentFrom += BigInt(batchSize)) {
    // Check if backfill was aborted
    if (options.abortSignal?.aborted) {
      console.log('🛑 [BACKFILL] Aborted by user');
      break;
    }
    
    const currentTo = currentFrom + BigInt(batchSize) - 1n > toBlock 
      ? toBlock 
      : currentFrom + BigInt(batchSize) - 1n;

    progress.currentBlock = currentFrom;
    
    try {
      console.log(`📦 [BACKFILL] Fetching Transfer events for blocks ${currentFrom} to ${currentTo}...`);

      // Fetch Transfer events
      const transferLogs = await publicClient.getLogs({
        address: collectionAddress ? (collectionAddress as `0x${string}`) : undefined,
        event: parseAbiItem('event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)'),
        fromBlock: currentFrom,
        toBlock: currentTo,
      });

      console.log(`   Found ${transferLogs.length} Transfer events`);
      progress.totalTransfers += transferLogs.length;

      // Filter out mint events (from zero address)
      const nonMintTransfers = transferLogs.filter(log => {
        const { from } = log.args as any;
        return from !== '0x0000000000000000000000000000000000000000';
      });

      console.log(`   Processing ${nonMintTransfers.length} non-mint transfers...`);

      // Prepare batch data
      const transferData = nonMintTransfers.map(log => {
        const { from, to, tokenId } = log.args as any;
        
        // Validate tokenId exists
        if (!tokenId && tokenId !== 0n && tokenId !== 0) {
          console.error('⚠️ Transfer event missing tokenId:', log);
          return null;
        }
        
        return {
          collection: log.address.toLowerCase(),
          tokenId: tokenId.toString(),
          from: from?.toLowerCase() || '0x0000000000000000000000000000000000000000',
          to: to?.toLowerCase() || '0x0000000000000000000000000000000000000000',
          txHash: log.transactionHash,
          blockNumber: Number(log.blockNumber),
        };
      }).filter(Boolean) as TransferUpdateData[];

      // Batch update indexer
      if (transferData.length > 0) {
        const batchResult = await batchUpdateIndexer(transferData, (completed, total, current) => {
          // Progress callback from batchUpdateIndexer
          console.log(`   [${completed}/${total}] Processing ${current.collection}/${current.tokenId}`);
        });

        progress.successfulUpdates += batchResult.successful;
        progress.errors += batchResult.failed;
        
        // Log any errors
        if (batchResult.errors.length > 0) {
          console.error(`   ⚠️ Batch had ${batchResult.errors.length} errors:`, batchResult.errors.slice(0, 5));
        }
      }

      progress.processedBlocks += Number(currentTo - currentFrom) + 1;

      if (onProgress) {
        onProgress({ ...progress });
      }

      // Rate limiting: delay between batches to avoid overwhelming API
      if (currentTo < toBlock) {
        await new Promise(resolve => setTimeout(resolve, 500));
      }

    } catch (error) {
      console.error(`❌ [BACKFILL] Error processing batch ${currentFrom}-${currentTo}:`, error);
      progress.errors++;
      
      if (onProgress) {
        onProgress({ ...progress });
      }
    }
  }

  console.log(`✅ [BACKFILL] Complete! Processed ${progress.totalTransfers} transfers, ${progress.successfulUpdates} successful, ${progress.errors} errors`);
  return progress;
}

/**
 * Get current block number
 */
export async function getCurrentBlockNumber(): Promise<bigint> {
  return await publicClient.getBlockNumber();
}

/**
 * Estimate blocks for a time range (Gravity: ~3 second blocks)
 */
export function estimateBlocksForTimeRange(hours: number): number {
  const blocksPerHour = 1200; // 3600 seconds / 3 seconds per block
  return hours * blocksPerHour;
}
