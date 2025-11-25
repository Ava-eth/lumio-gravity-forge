// Supabase Edge Function: Index OpenMarket events for all collections
// Runs periodically via cron to track external collection marketplace activity

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { createPublicClient, http, parseAbiItem, formatEther } from 'https://esm.sh/viem@2.x';

const OPEN_MARKET_ADDRESS = '0x8Aa4264b11dDceb272DE50CE5792D3B299845184';
const GRAVITY_RPC = 'https://rpc.gravity.xyz';
const BLOCKS_PER_BATCH = 1000; // Process 1000 blocks at a time

// Initialize clients
const supabaseClient = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
);

const publicClient = createPublicClient({
  transport: http(GRAVITY_RPC),
});

interface ProcessingState {
  last_processed_block: bigint;
  last_updated: string;
}

Deno.serve(async (req) => {
  try {
    // Get last processed block from database
    const { data: state, error: stateError } = await supabaseClient
      .from('indexer_state')
      .select('last_processed_block, last_updated')
      .eq('indexer_name', 'openmarket_events')
      .single();

    if (stateError && stateError.code !== 'PGRST116') {
      throw stateError;
    }

    const lastProcessedBlock = state?.last_processed_block 
      ? BigInt(state.last_processed_block) 
      : await publicClient.getBlockNumber() - 10000n; // Start from 10k blocks ago if first run

    const currentBlock = await publicClient.getBlockNumber();
    const toBlock = lastProcessedBlock + BigInt(BLOCKS_PER_BATCH) > currentBlock 
      ? currentBlock 
      : lastProcessedBlock + BigInt(BLOCKS_PER_BATCH);

    console.log(`Processing blocks ${lastProcessedBlock} to ${toBlock}`);

    // Fetch OpenMarket events
    const [listedLogs, soldLogs, delistedLogs] = await Promise.all([
      publicClient.getLogs({
        address: OPEN_MARKET_ADDRESS,
        event: parseAbiItem('event ItemListed(uint256 indexed itemId, address indexed collection, uint256 indexed tokenId, address seller, uint256 price, bool isAuction)'),
        fromBlock: lastProcessedBlock + 1n,
        toBlock,
      }),
      publicClient.getLogs({
        address: OPEN_MARKET_ADDRESS,
        event: parseAbiItem('event ItemSold(uint256 indexed itemId, address indexed collection, uint256 indexed tokenId, address seller, address buyer, uint256 price)'),
        fromBlock: lastProcessedBlock + 1n,
        toBlock,
      }),
      publicClient.getLogs({
        address: OPEN_MARKET_ADDRESS,
        event: parseAbiItem('event ItemDelisted(uint256 indexed itemId, address indexed collection, uint256 indexed tokenId, address seller)'),
        fromBlock: lastProcessedBlock + 1n,
        toBlock,
      }),
    ]);

    const stats = {
      listed: 0,
      sold: 0,
      delisted: 0,
      errors: 0,
    };

    // Process ItemListed events
    for (const log of listedLogs) {
      try {
        const { collection, tokenId, seller, price, isAuction } = log.args;
        
        await supabaseClient.from('marketplace_items').upsert({
          collection_address: collection.toLowerCase(),
          token_id: tokenId.toString(),
          price: formatEther(price),
          listing_type: isAuction ? 'auction' : 'fixed',
          seller_wallet_address: seller.toLowerCase(),
          marketplace_contract: 'openmarket',
          data_source: 'blockchain',
          is_active: true,
          updated_at: new Date().toISOString(),
        }, {
          onConflict: 'collection_address,token_id',
          ignoreDuplicates: false,
        });

        // Record activity
        await supabaseClient.from('activities').insert({
          activity_type: 'list',
          collection_address: collection.toLowerCase(),
          token_id: tokenId.toString(),
          from_address: seller.toLowerCase(),
          price: formatEther(price),
          transaction_hash: log.transactionHash,
          data_source: 'blockchain',
        });

        stats.listed++;
      } catch (error) {
        console.error('Error processing ItemListed event:', error);
        stats.errors++;
      }
    }

    // Process ItemSold events
    for (const log of soldLogs) {
      try {
        const { collection, tokenId, seller, buyer, price } = log.args;
        
        // Mark as inactive
        await supabaseClient
          .from('marketplace_items')
          .update({ 
            is_active: false,
            updated_at: new Date().toISOString(),
          })
          .eq('collection_address', collection.toLowerCase())
          .eq('token_id', tokenId.toString());

        // Record activity
        await supabaseClient.from('activities').insert({
          activity_type: 'sale',
          collection_address: collection.toLowerCase(),
          token_id: tokenId.toString(),
          from_address: seller.toLowerCase(),
          to_address: buyer.toLowerCase(),
          price: formatEther(price),
          transaction_hash: log.transactionHash,
          data_source: 'blockchain',
        });

        stats.sold++;
      } catch (error) {
        console.error('Error processing ItemSold event:', error);
        stats.errors++;
      }
    }

    // Process ItemDelisted events
    for (const log of delistedLogs) {
      try {
        const { collection, tokenId, seller } = log.args;
        
        // Mark as inactive
        await supabaseClient
          .from('marketplace_items')
          .update({ 
            is_active: false,
            updated_at: new Date().toISOString(),
          })
          .eq('collection_address', collection.toLowerCase())
          .eq('token_id', tokenId.toString());

        // Record activity
        await supabaseClient.from('activities').insert({
          activity_type: 'delist',
          collection_address: collection.toLowerCase(),
          token_id: tokenId.toString(),
          from_address: seller.toLowerCase(),
          transaction_hash: log.transactionHash,
          data_source: 'blockchain',
        });

        stats.delisted++;
      } catch (error) {
        console.error('Error processing ItemDelisted event:', error);
        stats.errors++;
      }
    }

    // Update processing state
    await supabaseClient
      .from('indexer_state')
      .upsert({
        indexer_name: 'openmarket_events',
        last_processed_block: toBlock.toString(),
        last_updated: new Date().toISOString(),
      }, {
        onConflict: 'indexer_name',
      });

    // Update floor prices for affected collections
    const affectedCollections = new Set([
      ...listedLogs.map(l => l.args.collection?.toLowerCase()),
      ...soldLogs.map(l => l.args.collection?.toLowerCase()),
      ...delistedLogs.map(l => l.args.collection?.toLowerCase()),
    ].filter(Boolean));

    for (const collection of affectedCollections) {
      try {
        const { data: floorPrice } = await supabaseClient
          .rpc('calculate_external_collection_floor_price', { 
            p_collection_address: collection 
          });

        await supabaseClient
          .from('collection_floor_price_cache')
          .upsert({
            collection_address: collection,
            floor_price: floorPrice || 0,
            updated_at: new Date().toISOString(),
          }, {
            onConflict: 'collection_address',
          });
      } catch (error) {
        console.error(`Error updating floor price for ${collection}:`, error);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        blocks_processed: {
          from: lastProcessedBlock.toString(),
          to: toBlock.toString(),
          count: (toBlock - lastProcessedBlock).toString(),
        },
        stats,
        affected_collections: Array.from(affectedCollections).length,
      }),
      { headers: { 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Indexer error:', error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error.message 
      }),
      { 
        status: 500,
        headers: { 'Content-Type': 'application/json' } 
      }
    );
  }
});
