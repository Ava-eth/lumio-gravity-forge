/**
 * Indexer Transfer Update Service
 * 
 * Syncs NFT ownership changes to the external indexer's R2 database
 * when Transfer events are detected on-chain.
 */

const INDEXER_API_URL = 'https://lumio-nft-api.possibleorieke.workers.dev/v1/update/transfer';
const API_KEY = import.meta.env.VITE_INDEXER_API_KEY;

export interface TransferUpdateData {
  collection: string;
  tokenId: string;
  from: string | null;
  to: string;
  txHash?: string;
  blockNumber?: number;
}

export interface TransferUpdateResponse {
  success: boolean;
  message?: string;
  error?: string;
  data?: {
    collection: string;
    tokenId: string;
    from: string | null;
    to: string;
    txHash?: string;
    blockNumber?: number;
    updated_at: string;
  };
}

/**
 * Update NFT ownership in the indexer's R2 database
 * @param data Transfer event data
 * @param retries Number of retry attempts for 500 errors
 * @returns Promise<TransferUpdateResponse>
 */
export async function updateIndexerOwnership(
  data: TransferUpdateData,
  retries = 3
): Promise<TransferUpdateResponse> {
  if (!API_KEY) {
    console.error('❌ INDEXER_API_KEY not found in environment variables');
    return {
      success: false,
      error: 'Missing API key configuration',
    };
  }

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      console.log(`🔄 [Indexer Sync] Attempt ${attempt}/${retries} - Updating ${data.collection}/${data.tokenId}`);
      
      const response = await fetch(INDEXER_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${API_KEY}`,
        },
        body: JSON.stringify(data),
      });

      const result: TransferUpdateResponse = await response.json();

      // Success - return immediately
      if (result.success) {
        console.log(`✅ [Indexer Sync] Successfully updated ${data.collection}/${data.tokenId}`);
        console.log(`   From: ${data.from || 'MINT'} → To: ${data.to}`);
        return result;
      }

      // Client errors (400, 401, 403, 404) - don't retry
      if (response.status >= 400 && response.status < 500) {
        console.error(`❌ [Indexer Sync] Client error (${response.status}):`, result.error);
        return result;
      }

      // Server errors (500+) - retry with exponential backoff
      if (response.status >= 500) {
        console.warn(`⚠️  [Indexer Sync] Server error (${response.status}), retrying...`);
        
        if (attempt < retries) {
          const backoffMs = 1000 * attempt; // 1s, 2s, 3s
          console.log(`   Waiting ${backoffMs}ms before retry...`);
          await new Promise(resolve => setTimeout(resolve, backoffMs));
        } else {
          console.error(`❌ [Indexer Sync] Max retries (${retries}) exceeded`);
          return result;
        }
      }
    } catch (error) {
      console.error(`❌ [Indexer Sync] Network error on attempt ${attempt}:`, error);
      
      if (attempt === retries) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Network error',
        };
      }
      
      // Wait before retry
      await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
    }
  }

  return {
    success: false,
    error: 'Max retries exceeded',
  };
}

/**
 * Batch update multiple transfers (for historical backfill)
 * @param transfers Array of transfer data
 * @param onProgress Optional callback for progress updates
 * @returns Promise with results
 */
export async function batchUpdateIndexer(
  transfers: TransferUpdateData[],
  onProgress?: (completed: number, total: number, current: TransferUpdateData) => void
): Promise<{
  successful: number;
  failed: number;
  errors: Array<{ transfer: TransferUpdateData; error: string }>;
}> {
  const results = {
    successful: 0,
    failed: 0,
    errors: [] as Array<{ transfer: TransferUpdateData; error: string }>,
  };

  console.log(`📦 [Indexer Sync] Starting batch update for ${transfers.length} transfers`);

  for (let i = 0; i < transfers.length; i++) {
    const transfer = transfers[i];
    
    if (onProgress) {
      onProgress(i, transfers.length, transfer);
    }

    const result = await updateIndexerOwnership(transfer);

    if (result.success) {
      results.successful++;
    } else {
      results.failed++;
      results.errors.push({
        transfer,
        error: result.error || 'Unknown error',
      });
    }

    // Rate limiting: Wait 100ms between requests to avoid overwhelming the API
    if (i < transfers.length - 1) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }

  console.log(`✅ [Indexer Sync] Batch complete: ${results.successful} successful, ${results.failed} failed`);
  
  return results;
}

/**
 * Verify if NFT ownership is correctly synced in indexer
 * @param collection Contract address
 * @param tokenId Token ID
 * @returns Current owner address from indexer, or null if not found
 */
export async function verifyIndexerOwnership(
  collection: string,
  tokenId: string
): Promise<string | null> {
  try {
    const response = await fetch(
      `https://lumio-nft-api.possibleorieke.workers.dev/v1/nft/${collection}/${tokenId}`
    );

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    return data.owner_address || null;
  } catch (error) {
    console.error('[Indexer Sync] Error verifying ownership:', error);
    return null;
  }
}
