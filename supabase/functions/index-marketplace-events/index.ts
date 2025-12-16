// Supabase Edge Function: Index ALL marketplace events
// Runs periodically via cron to track marketplace activity for:
// 1. TheOpenMarket (external collections like Galxe)
// 2. Lumio Marketplace V1 (legacy factory collections)
// 3. Lumio Marketplace V2 (all factory collections + offers/auctions)

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { createPublicClient, http, parseAbiItem, formatEther } from 'https://esm.sh/viem@2.x';

// Contract addresses
const OPEN_MARKET_ADDRESS = '0x8Aa4264b11dDceb272DE50CE5792D3B299845184';
const MARKETPLACE_V1_ADDRESS = '0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473';
const MARKETPLACE_V2_ADDRESS = '0x7626B51d7Dc02d4FFE15336fCF26BacEA2Ff6140';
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

// Lumio Marketplace event ABIs (same for V1 and V2)
const LUMIO_EVENTS = {
  NFTListed: parseAbiItem('event NFTListed(address indexed collection, uint256 indexed tokenId, address seller, uint256 price, bool isPrivate)'),
  NFTSold: parseAbiItem('event NFTSold(address indexed collection, uint256 indexed tokenId, address buyer, uint256 price)'),
  NFTDelisted: parseAbiItem('event NFTDelisted(address indexed collection, uint256 indexed tokenId)'),
};

interface ProcessingState {
  last_processed_block: bigint;
  last_updated: string;
}

Deno.serve(async (req) => {
  const stats = {
    openMarket: { listed: 0, sold: 0, delisted: 0, errors: 0 },
    lumioV1: { listed: 0, sold: 0, delisted: 0, errors: 0 },
    lumioV2: { listed: 0, sold: 0, delisted: 0, errors: 0 },
  };

  try {
    // Get last processed block from database
    const { data: state, error: stateError } = await supabaseClient
      .from('indexer_state')
      .select('last_processed_block, last_updated')
      .eq('indexer_name', 'all_marketplace_events')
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

    // ========================================
    // OPEN MARKET EVENTS
    // ========================================
    const [listedLogs, soldLogs, delistedLogs] = await Promise.all([
      publicClient.getLogs({
        address: OPEN_MARKET_ADDRESS,
        event: parseAbiItem('event Listed(address indexed seller, address indexed token, uint256 indexed tokenId, address payToken, uint256 pricePerUnit, uint256 expiresAt, bool verified)'),
        fromBlock: lastProcessedBlock + 1n,
        toBlock,
      }),
      publicClient.getLogs({
        address: OPEN_MARKET_ADDRESS,
        event: parseAbiItem('event Bought(uint256 indexed listId, address indexed buyer, uint256 amount)'),
        fromBlock: lastProcessedBlock + 1n,
        toBlock,
      }),
      publicClient.getLogs({
        address: OPEN_MARKET_ADDRESS,
        event: parseAbiItem('event Canceled(uint256 indexed listId)'),
        fromBlock: lastProcessedBlock + 1n,
        toBlock,
      }),
    ]);

    // Process OpenMarket Listed events
    for (const log of listedLogs) {
      try {
        const { seller, token, tokenId, pricePerUnit } = log.args as any;
        
        await supabaseClient.from('external_marketplace_items').upsert({
          collection_address: token.toLowerCase(),
          token_id: tokenId.toString(),
          price: formatEther(pricePerUnit),
          listing_type: 'fixed',
          listing_status: 'active',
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

        stats.openMarket.listed++;
      } catch (error) {
        console.error('Error processing OpenMarket Listed:', error);
        stats.openMarket.errors++;
      }
    }

    // Process OpenMarket Bought events
    for (const log of soldLogs) {
      try {
        const { listId, buyer } = log.args as any;
        
        await supabaseClient
          .from('external_marketplace_items')
          .update({ 
            is_active: false,
            listing_status: 'sold',
            buyer_address: buyer.toLowerCase(),
            updated_at: new Date().toISOString(),
          })
          .eq('list_id', Number(listId));

        stats.openMarket.sold++;
      } catch (error) {
        console.error('Error processing OpenMarket Bought:', error);
        stats.openMarket.errors++;
      }
    }

    // Process OpenMarket Canceled events
    for (const log of delistedLogs) {
      try {
        const { listId } = log.args as any;
        
        await supabaseClient
          .from('external_marketplace_items')
          .update({ 
            is_active: false,
            listing_status: 'canceled',
            updated_at: new Date().toISOString(),
          })
          .eq('list_id', Number(listId));

        stats.openMarket.delisted++;
      } catch (error) {
        console.error('Error processing OpenMarket Canceled:', error);
        stats.openMarket.errors++;
      }
    }

    // ========================================
    // LUMIO MARKETPLACE V1 EVENTS
    // ========================================
    const [lumioV1ListedLogs, lumioV1SoldLogs, lumioV1DelistedLogs] = await Promise.all([
      publicClient.getLogs({
        address: MARKETPLACE_V1_ADDRESS,
        event: LUMIO_EVENTS.NFTListed,
        fromBlock: lastProcessedBlock + 1n,
        toBlock,
      }),
      publicClient.getLogs({
        address: MARKETPLACE_V1_ADDRESS,
        event: LUMIO_EVENTS.NFTSold,
        fromBlock: lastProcessedBlock + 1n,
        toBlock,
      }),
      publicClient.getLogs({
        address: MARKETPLACE_V1_ADDRESS,
        event: LUMIO_EVENTS.NFTDelisted,
        fromBlock: lastProcessedBlock + 1n,
        toBlock,
      }),
    ]);

    // Process Lumio V1 Sold events (most important for fixing the bug)
    for (const log of lumioV1SoldLogs) {
      try {
        const { collection, tokenId, buyer, price } = log.args as any;
        
        console.log(`💰 Lumio V1 Sold: ${collection}/${tokenId} to ${buyer} for ${formatEther(price)} G`);
        
        // Update nft_metadata - mark as not listed, update owner
        // IMPORTANT: Use .select() to verify update succeeded (RLS can silently fail)
        const { data: nftUpdateResult, error: nftUpdateError } = await supabaseClient
          .from('nft_metadata')
          .update({
            is_listed: false,
            price: null,
            owner_address: buyer.toLowerCase(),
            seller_address: null,
            marketplace_contract: null,
            updated_at: new Date().toISOString(),
          })
          .eq('collection_address', collection.toLowerCase())
          .eq('token_id', Number(tokenId))
          .select();

        if (nftUpdateError) {
          console.error(`  ❌ Error updating nft_metadata:`, nftUpdateError);
        } else if (!nftUpdateResult || nftUpdateResult.length === 0) {
          console.warn(`  ⚠️ nft_metadata update returned empty (NFT might not exist in DB)`);
        } else {
          console.log(`  ✅ Updated nft_metadata for ${collection}/${tokenId}`);
        }

        // Update marketplace_items - mark as inactive
        const { data: miUpdateResult, error: miUpdateError } = await supabaseClient
          .from('marketplace_items')
          .update({
            is_active: false,
            updated_at: new Date().toISOString(),
          })
          .eq('contract_address', collection.toLowerCase())
          .eq('token_id', Number(tokenId))
          .eq('is_active', true)
          .select();

        if (miUpdateError) {
          console.error(`  ❌ Error updating marketplace_items:`, miUpdateError);
        } else if (!miUpdateResult || miUpdateResult.length === 0) {
          console.warn(`  ⚠️ marketplace_items update returned empty (might not have active listing in DB)`);
        } else {
          console.log(`  ✅ Deactivated marketplace_items listing`);
        }

        stats.lumioV1.sold++;
      } catch (error) {
        console.error('Error processing Lumio V1 Sold:', error);
        stats.lumioV1.errors++;
      }
    }

    // Process Lumio V1 Listed events
    for (const log of lumioV1ListedLogs) {
      try {
        const { collection, tokenId, seller, price } = log.args as any;
        
        await supabaseClient
          .from('nft_metadata')
          .update({
            is_listed: true,
            price: Number(formatEther(price)),
            seller_address: seller.toLowerCase(),
            owner_address: MARKETPLACE_V1_ADDRESS.toLowerCase(),
            marketplace_contract: MARKETPLACE_V1_ADDRESS.toLowerCase(),
            updated_at: new Date().toISOString(),
          })
          .eq('collection_address', collection.toLowerCase())
          .eq('token_id', Number(tokenId));

        await supabaseClient.from('marketplace_items').upsert({
          contract_address: collection.toLowerCase(),
          token_id: Number(tokenId),
          price: Number(formatEther(price)),
          listing_type: 'fixed_price',
          seller_wallet_address: seller.toLowerCase(),
          marketplace_contract: MARKETPLACE_V1_ADDRESS.toLowerCase(),
          is_active: true,
          updated_at: new Date().toISOString(),
        }, {
          onConflict: 'contract_address,token_id',
          ignoreDuplicates: false,
        });

        stats.lumioV1.listed++;
      } catch (error) {
        console.error('Error processing Lumio V1 Listed:', error);
        stats.lumioV1.errors++;
      }
    }

    // Process Lumio V1 Delisted events
    for (const log of lumioV1DelistedLogs) {
      try {
        const { collection, tokenId } = log.args as any;
        
        const { data: nft } = await supabaseClient
          .from('nft_metadata')
          .select('seller_address')
          .eq('collection_address', collection.toLowerCase())
          .eq('token_id', Number(tokenId))
          .single();

        await supabaseClient
          .from('nft_metadata')
          .update({
            is_listed: false,
            price: null,
            owner_address: nft?.seller_address || null,
            seller_address: null,
            marketplace_contract: null,
            updated_at: new Date().toISOString(),
          })
          .eq('collection_address', collection.toLowerCase())
          .eq('token_id', Number(tokenId));

        await supabaseClient
          .from('marketplace_items')
          .update({
            is_active: false,
            updated_at: new Date().toISOString(),
          })
          .eq('contract_address', collection.toLowerCase())
          .eq('token_id', Number(tokenId));

        stats.lumioV1.delisted++;
      } catch (error) {
        console.error('Error processing Lumio V1 Delisted:', error);
        stats.lumioV1.errors++;
      }
    }

    // ========================================
    // LUMIO MARKETPLACE V2 EVENTS
    // ========================================
    const [lumioV2ListedLogs, lumioV2SoldLogs, lumioV2DelistedLogs] = await Promise.all([
      publicClient.getLogs({
        address: MARKETPLACE_V2_ADDRESS,
        event: LUMIO_EVENTS.NFTListed,
        fromBlock: lastProcessedBlock + 1n,
        toBlock,
      }),
      publicClient.getLogs({
        address: MARKETPLACE_V2_ADDRESS,
        event: LUMIO_EVENTS.NFTSold,
        fromBlock: lastProcessedBlock + 1n,
        toBlock,
      }),
      publicClient.getLogs({
        address: MARKETPLACE_V2_ADDRESS,
        event: LUMIO_EVENTS.NFTDelisted,
        fromBlock: lastProcessedBlock + 1n,
        toBlock,
      }),
    ]);

    // Process Lumio V2 Sold events (most important for fixing the bug)
    for (const log of lumioV2SoldLogs) {
      try {
        const { collection, tokenId, buyer, price } = log.args as any;
        
        console.log(`💰 Lumio V2 Sold: ${collection}/${tokenId} to ${buyer} for ${formatEther(price)} G`);
        
        // Update nft_metadata - mark as not listed, update owner
        // IMPORTANT: Use .select() to verify update succeeded (RLS can silently fail)
        const { data: nftUpdateResult, error: nftUpdateError } = await supabaseClient
          .from('nft_metadata')
          .update({
            is_listed: false,
            price: null,
            owner_address: buyer.toLowerCase(),
            seller_address: null,
            marketplace_contract: null,
            updated_at: new Date().toISOString(),
          })
          .eq('collection_address', collection.toLowerCase())
          .eq('token_id', Number(tokenId))
          .select();

        if (nftUpdateError) {
          console.error(`  ❌ Error updating nft_metadata:`, nftUpdateError);
        } else if (!nftUpdateResult || nftUpdateResult.length === 0) {
          console.warn(`  ⚠️ nft_metadata update returned empty (NFT might not exist in DB)`);
        } else {
          console.log(`  ✅ Updated nft_metadata for ${collection}/${tokenId}`);
        }

        // Update marketplace_items - mark as inactive
        const { data: miUpdateResult, error: miUpdateError } = await supabaseClient
          .from('marketplace_items')
          .update({
            is_active: false,
            updated_at: new Date().toISOString(),
          })
          .eq('contract_address', collection.toLowerCase())
          .eq('token_id', Number(tokenId))
          .eq('is_active', true)
          .select();

        if (miUpdateError) {
          console.error(`  ❌ Error updating marketplace_items:`, miUpdateError);
        } else if (!miUpdateResult || miUpdateResult.length === 0) {
          console.warn(`  ⚠️ marketplace_items update returned empty (might not have active listing in DB)`);
        } else {
          console.log(`  ✅ Deactivated marketplace_items listing`);
        }

        stats.lumioV2.sold++;
      } catch (error) {
        console.error('Error processing Lumio V2 Sold:', error);
        stats.lumioV2.errors++;
      }
    }

    // Process Lumio V2 Listed events
    for (const log of lumioV2ListedLogs) {
      try {
        const { collection, tokenId, seller, price } = log.args as any;
        
        await supabaseClient
          .from('nft_metadata')
          .update({
            is_listed: true,
            price: Number(formatEther(price)),
            seller_address: seller.toLowerCase(),
            owner_address: MARKETPLACE_V2_ADDRESS.toLowerCase(),
            marketplace_contract: MARKETPLACE_V2_ADDRESS.toLowerCase(),
            updated_at: new Date().toISOString(),
          })
          .eq('collection_address', collection.toLowerCase())
          .eq('token_id', Number(tokenId));

        await supabaseClient.from('marketplace_items').upsert({
          contract_address: collection.toLowerCase(),
          token_id: Number(tokenId),
          price: Number(formatEther(price)),
          listing_type: 'fixed_price',
          seller_wallet_address: seller.toLowerCase(),
          marketplace_contract: MARKETPLACE_V2_ADDRESS.toLowerCase(),
          is_active: true,
          updated_at: new Date().toISOString(),
        }, {
          onConflict: 'contract_address,token_id',
          ignoreDuplicates: false,
        });

        stats.lumioV2.listed++;
      } catch (error) {
        console.error('Error processing Lumio V2 Listed:', error);
        stats.lumioV2.errors++;
      }
    }

    // Process Lumio V2 Delisted events
    for (const log of lumioV2DelistedLogs) {
      try {
        const { collection, tokenId } = log.args as any;
        
        const { data: nft } = await supabaseClient
          .from('nft_metadata')
          .select('seller_address')
          .eq('collection_address', collection.toLowerCase())
          .eq('token_id', Number(tokenId))
          .single();

        await supabaseClient
          .from('nft_metadata')
          .update({
            is_listed: false,
            price: null,
            owner_address: nft?.seller_address || null,
            seller_address: null,
            marketplace_contract: null,
            updated_at: new Date().toISOString(),
          })
          .eq('collection_address', collection.toLowerCase())
          .eq('token_id', Number(tokenId));

        await supabaseClient
          .from('marketplace_items')
          .update({
            is_active: false,
            updated_at: new Date().toISOString(),
          })
          .eq('contract_address', collection.toLowerCase())
          .eq('token_id', Number(tokenId));

        stats.lumioV2.delisted++;
      } catch (error) {
        console.error('Error processing Lumio V2 Delisted:', error);
        stats.lumioV2.errors++;
      }
    }

    // ========================================
    // UPDATE PROCESSING STATE
    // ========================================
    await supabaseClient
      .from('indexer_state')
      .upsert({
        indexer_name: 'all_marketplace_events',
        last_processed_block: toBlock.toString(),
        last_updated: new Date().toISOString(),
      }, {
        onConflict: 'indexer_name',
      });

    // ========================================
    // UPDATE FLOOR PRICES FOR AFFECTED COLLECTIONS
    // ========================================
    const affectedCollections = new Set([
      ...listedLogs.map(l => (l.args as any).token?.toLowerCase()),
      ...lumioV1ListedLogs.map(l => (l.args as any).collection?.toLowerCase()),
      ...lumioV1SoldLogs.map(l => (l.args as any).collection?.toLowerCase()),
      ...lumioV2ListedLogs.map(l => (l.args as any).collection?.toLowerCase()),
      ...lumioV2SoldLogs.map(l => (l.args as any).collection?.toLowerCase()),
    ].filter(Boolean));

    for (const collection of affectedCollections) {
      try {
        const { data: floorPrice } = await supabaseClient
          .rpc('calculate_external_collection_floor_price', { 
            p_collection_address: collection 
          });

        if (floorPrice !== null) {
          await supabaseClient
            .from('collection_floor_price_cache')
            .upsert({
              collection_address: collection,
              floor_price: floorPrice || 0,
              updated_at: new Date().toISOString(),
            }, {
              onConflict: 'collection_address',
            });
        }
      } catch (error) {
        console.error(`Error updating floor price for ${collection}:`, error);
      }
    }

    const totalStats = {
      listed: stats.openMarket.listed + stats.lumioV1.listed + stats.lumioV2.listed,
      sold: stats.openMarket.sold + stats.lumioV1.sold + stats.lumioV2.sold,
      delisted: stats.openMarket.delisted + stats.lumioV1.delisted + stats.lumioV2.delisted,
      errors: stats.openMarket.errors + stats.lumioV1.errors + stats.lumioV2.errors,
    };

    return new Response(
      JSON.stringify({
        success: true,
        blocks_processed: {
          from: lastProcessedBlock.toString(),
          to: toBlock.toString(),
          count: (toBlock - lastProcessedBlock).toString(),
        },
        stats: {
          openMarket: stats.openMarket,
          lumioV1: stats.lumioV1,
          lumioV2: stats.lumioV2,
          total: totalStats,
        },
        affected_collections: Array.from(affectedCollections).length,
      }),
      { headers: { 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    console.error('Indexer error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: errorMessage,
        stats,
      }),
      { 
        status: 500,
        headers: { 'Content-Type': 'application/json' } 
      }
    );
  }
});
