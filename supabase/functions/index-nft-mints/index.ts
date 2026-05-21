// Supabase Edge Function: Index NFT Mints (Auto-Backfill)
// Runs periodically via cron to track ALL NFT mints across factory collections
// Populates nft_metadata table automatically - no client-side event listener needed

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { createPublicClient, http, parseAbiItem, decodeEventLog } from 'npm:viem@2.21.55';

const GRAVITY_RPC = 'https://rpc.gravity.xyz';
const BLOCKS_PER_BATCH = 500; // Process 500 blocks at a time (Gravity has 5s block time)

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// NFT Collection ABI
const NFT_COLLECTION_ABI = [
  {
    "anonymous": false,
    "inputs": [
      { "indexed": true, "internalType": "address", "name": "minter", "type": "address" },
      { "indexed": true, "internalType": "uint256", "name": "tokenId", "type": "uint256" },
      { "indexed": false, "internalType": "uint256", "name": "mintPrice", "type": "uint256" }
    ],
    "name": "NFTMinted",
    "type": "event"
  }
] as const;

const NFTMintedEvent = parseAbiItem('event NFTMinted(address indexed minter, uint256 indexed tokenId, uint256 mintPrice)');

// Initialize clients
const supabaseClient = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
);

const publicClient = createPublicClient({
  transport: http(GRAVITY_RPC),
  chain: {
    id: 1625,
    name: 'Gravity',
    network: 'gravity',
    nativeCurrency: { name: 'Gravity', symbol: 'G', decimals: 18 },
    rpcUrls: {
      default: { http: [GRAVITY_RPC] },
      public: { http: [GRAVITY_RPC] },
    },
  },
});

// Helper to get or create user profile
async function ensureUserExists(walletAddress: string): Promise<string | null> {
  const normalized = walletAddress.toLowerCase();
  
  // Check if user exists
  const { data: existing } = await supabaseClient
    .from('users')
    .select('id')
    .ilike('wallet_address', normalized)
    .single();
  
  if (existing) return existing.id;
  
  // Create user profile
  const displayName = `User ${normalized.slice(0, 6)}...${normalized.slice(-4)}`;
  const { data: newUser, error } = await supabaseClient
    .from('users')
    .insert({
      wallet_address: normalized,
      display_name: displayName,
      bio: '',
      avatar_url: '',
      is_verified_creator: false,
      galxe_passport_verified: false,
      profile_completed: false,
    })
    .select('id')
    .single();
  
  if (error) {
    console.error('Failed to create user:', error);
    return null;
  }
  
  return newUser?.id || null;
}

// Process a single mint event
type MintRecord = {
  collectionAddress: string;
  collectionName: string;
  minter: string;
  tokenId: bigint;
  mintPrice: bigint;
  transactionHash: string;
  blockNumber?: bigint;
  logIndex?: number;
};

type MintBacklogRow = {
  id: string;
  collection_address: string;
  collection_name: string | null;
  minter_address: string;
  token_id: string;
  mint_price: string | null;
  transaction_hash: string;
  block_number: string | null;
  log_index: number | null;
  retry_count: number;
};

async function recordMintBacklog(record: MintRecord, errorMessage: string) {
  const { error } = await supabaseClient
    .from('mint_backlog')
    .upsert({
      collection_address: record.collectionAddress.toLowerCase(),
      collection_name: record.collectionName,
      minter_address: record.minter.toLowerCase(),
      token_id: Number(record.tokenId),
      mint_price: record.mintPrice.toString(),
      transaction_hash: record.transactionHash,
      block_number: record.blockNumber ? record.blockNumber.toString() : null,
      log_index: record.logIndex ?? null,
      status: 'pending',
      error_message: errorMessage,
      next_retry_at: new Date().toISOString(),
      last_attempt_at: new Date().toISOString(),
    }, {
      onConflict: 'collection_address,token_id,transaction_hash',
    });

  if (error) {
    console.error('  ⚠️ Failed to record mint backlog entry:', error);
  }
}

async function markMintBacklogComplete(record: MintRecord) {
  const { error } = await supabaseClient
    .from('mint_backlog')
    .update({
      status: 'completed',
      error_message: null,
      last_attempt_at: new Date().toISOString(),
    })
    .eq('collection_address', record.collectionAddress.toLowerCase())
    .eq('token_id', Number(record.tokenId))
    .eq('transaction_hash', record.transactionHash);

  if (error) {
    console.error('  ⚠️ Failed to mark mint backlog entry complete:', error);
  }
}

async function processMintRecord(record: MintRecord): Promise<{ success: boolean; error?: string }> {
  try {
    const tokenIdNum = Number(record.tokenId);

    console.log(`  📝 Processing mint: ${record.collectionName} #${tokenIdNum} by ${record.minter.slice(0, 6)}...`);
    
    // 1. Ensure user exists (auto-create if needed)
    const userId = await ensureUserExists(record.minter);
    if (!userId) {
      return { success: false, error: 'Failed to create/find user' };
    }
    
    // 2. Insert/update nft_metadata table (primary data source)
    const { error: metadataError } = await supabaseClient
      .from('nft_metadata')
      .upsert({
        collection_address: record.collectionAddress.toLowerCase(),
        token_id: tokenIdNum,
        owner_address: record.minter.toLowerCase(),
        name: `${record.collectionName} #${tokenIdNum}`,
        description: `NFT from ${record.collectionName} collection`,
        is_listed: false,
        last_synced_at: new Date().toISOString(),
      }, {
        onConflict: 'collection_address,token_id',
      });
    
    if (metadataError) {
      console.error(`  ❌ Failed to upsert nft_metadata:`, metadataError);
      return { success: false, error: metadataError.message };
    }
    
    // 3. Record activity (check if already exists to avoid duplicates)
    const { data: existingActivity } = await supabaseClient
      .from('activities')
      .select('id')
      .eq('transaction_hash', record.transactionHash)
      .eq('activity_type', 'mint')
      .maybeSingle();
    
    if (!existingActivity) {
      const { error: activityError } = await supabaseClient
        .from('activities')
        .insert({
          user_id: userId,
          activity_type: 'mint',
          from_address: record.minter.toLowerCase(),
          nft_name: `${record.collectionName} #${tokenIdNum}`,
          collection_address: record.collectionAddress.toLowerCase(),
          token_id: tokenIdNum,
          transaction_hash: record.transactionHash,
          currency: 'G',
          amount: record.mintPrice.toString(),
          created_at: new Date().toISOString(),
        });
      
      if (activityError) {
        console.error(`  ⚠️  Failed to record activity (non-critical):`, activityError);
      }
    }
    
    // 4. Update collection_wallet_mints counter
    const { error: mintCountError } = await supabaseClient.rpc('increment_mint_count', {
      p_collection_address: record.collectionAddress.toLowerCase(),
      p_wallet_address: record.minter.toLowerCase(),
    });
    
    if (mintCountError) {
      console.error(`  ⚠️  Failed to update mint count (non-critical):`, mintCountError);
    }

    await markMintBacklogComplete(record);
    
    console.log(`  ✅ Successfully processed mint #${tokenIdNum}`);
    return { success: true };
    
  } catch (error: any) {
    console.error(`  ❌ Error processing mint event:`, error);
    return { success: false, error: error.message };
  }
}

async function processMintEvent(
  log: any,
  collectionAddress: string,
  collectionName: string,
  transactionHash: string
): Promise<{ success: boolean; error?: string }> {
  const { minter, tokenId, mintPrice } = log.args as {
    minter: string;
    tokenId: bigint;
    mintPrice: bigint;
  };

  const record: MintRecord = {
    collectionAddress,
    collectionName,
    minter,
    tokenId,
    mintPrice,
    transactionHash,
    blockNumber: log.blockNumber,
    logIndex: typeof log.logIndex === 'number' ? log.logIndex : undefined,
  };

  const result = await processMintRecord(record);
  if (!result.success && result.error) {
    await recordMintBacklog(record, result.error);
  }

  return result;
}

async function drainMintBacklog(limit = 200): Promise<{ processed: number; failed: number }> {
  const summary = { processed: 0, failed: 0 };
  let iterations = 0;

  while (iterations < 10) {
    iterations++;

    const { data: backlogRows, error } = await supabaseClient
      .from('mint_backlog')
      .select('id, collection_address, collection_name, minter_address, token_id, mint_price, transaction_hash, block_number, log_index, retry_count')
      .in('status', ['pending', 'failed'])
      .lte('next_retry_at', new Date().toISOString())
      .order('created_at', { ascending: true })
      .limit(limit);

    if (error) {
      console.error('⚠️ Failed to read mint backlog:', error);
      break;
    }

    if (!backlogRows || backlogRows.length === 0) break;

    console.log(`📥 Draining ${backlogRows.length} pending mint backlog entries...`);

    for (const row of backlogRows as MintBacklogRow[]) {
      const record: MintRecord = {
        collectionAddress: row.collection_address,
        collectionName: row.collection_name || 'Unknown Collection',
        minter: row.minter_address,
        tokenId: BigInt(row.token_id),
        mintPrice: BigInt(row.mint_price || '0'),
        transactionHash: row.transaction_hash,
        blockNumber: row.block_number ? BigInt(row.block_number) : undefined,
        logIndex: row.log_index ?? undefined,
      };

      const { success, error: processError } = await processMintRecord(record);

      if (success) {
        summary.processed++;
        continue;
      }

      summary.failed++;
      const retryCount = row.retry_count + 1;
      const delayMinutes = Math.min(240, 5 * Math.pow(2, Math.min(retryCount, 5)));
      const nextRetryAt = new Date(Date.now() + delayMinutes * 60_000).toISOString();

      await supabaseClient
        .from('mint_backlog')
        .update({
          status: 'failed',
          error_message: processError || 'Unknown backlog processing error',
          retry_count: retryCount,
          last_attempt_at: new Date().toISOString(),
          next_retry_at: nextRetryAt,
        })
        .eq('id', row.id);
    }
  }

  return summary;
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const stats = {
    collectionsScanned: 0,
    mintsProcessed: 0,
    backlogProcessed: 0,
    backlogFailed: 0,
    errors: 0,
    blocksProcessed: 0,
  };

  try {
    console.log('🚀 Starting NFT mint indexer...\n');

    const backlog = await drainMintBacklog();
    stats.backlogProcessed = backlog.processed;
    stats.backlogFailed = backlog.failed;
    
    // Get all factory-deployed collections
    const { data: collections, error: collectionsError } = await supabaseClient
      .from('user_contracts')
      .select('contract_address, contract_name')
      .order('created_at', { ascending: true });
    
    if (collectionsError) throw collectionsError;
    
    console.log(`📦 Found ${collections.length} collections to scan\n`);
    
    // Get last processed block from database
    const { data: state, error: stateError } = await supabaseClient
      .from('indexer_state')
      .select('last_processed_block')
      .eq('indexer_name', 'nft_mints')
      .single();
    
    if (stateError && stateError.code !== 'PGRST116') {
      throw stateError;
    }
    
    const currentBlock = await publicClient.getBlockNumber();
    const lastProcessedBlock = state?.last_processed_block 
      ? BigInt(state.last_processed_block) 
      : currentBlock - 5000n; // Start from 5000 blocks ago if first run
    
    const toBlock = lastProcessedBlock + BigInt(BLOCKS_PER_BATCH) > currentBlock 
      ? currentBlock 
      : lastProcessedBlock + BigInt(BLOCKS_PER_BATCH);
    
    stats.blocksProcessed = Number(toBlock - lastProcessedBlock);
    
    console.log(`🔍 Scanning blocks ${lastProcessedBlock} to ${toBlock}`);
    console.log(`   (${stats.blocksProcessed} blocks)\n`);
    
    // Process each collection
    for (const collection of collections) {
      try {
        console.log(`📝 Scanning ${collection.contract_name} (${collection.contract_address})`);
        stats.collectionsScanned++;
        
        // Get NFTMinted events for this collection
        const logs = await publicClient.getLogs({
          address: collection.contract_address as `0x${string}`,
          event: NFTMintedEvent,
          fromBlock: lastProcessedBlock + 1n,
          toBlock,
        });
        
        if (logs.length > 0) {
          console.log(`  🎯 Found ${logs.length} mint events`);
          
          for (const log of logs) {
            const result = await processMintEvent(
              log,
              collection.contract_address,
              collection.contract_name,
              log.transactionHash
            );
            
            if (result.success) {
              stats.mintsProcessed++;
            } else {
              stats.errors++;
            }
          }
        }
        
        // Rate limiting to avoid RPC throttling
        await new Promise(resolve => setTimeout(resolve, 100));
        
      } catch (collectionError: any) {
        console.error(`❌ Error scanning collection ${collection.contract_name}:`, collectionError);
        stats.errors++;
      }
    }
    
    // Update last processed block
    const { error: updateError } = await supabaseClient
      .from('indexer_state')
      .upsert({
        indexer_name: 'nft_mints',
        last_processed_block: toBlock.toString(),
        last_updated: new Date().toISOString(),
      }, {
        onConflict: 'indexer_name',
      });
    
    if (updateError) {
      console.error('⚠️  Failed to update indexer state:', updateError);
    }
    
    console.log(`\n✅ Indexing complete!`);
    console.log(`📊 Stats:`);
    console.log(`   Collections scanned: ${stats.collectionsScanned}`);
    console.log(`   Backlog processed: ${stats.backlogProcessed}`);
    console.log(`   Backlog failed: ${stats.backlogFailed}`);
    console.log(`   Mints processed: ${stats.mintsProcessed}`);
    console.log(`   Blocks processed: ${stats.blocksProcessed}`);
    console.log(`   Errors: ${stats.errors}`);
    console.log(`   Last block: ${toBlock}`);
    
    return new Response(
      JSON.stringify({
        success: true,
        stats,
        lastBlock: toBlock.toString(),
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
    
  } catch (error: any) {
    console.error('❌ Fatal error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
        stats,
      }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
