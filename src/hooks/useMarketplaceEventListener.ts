// Client-side blockchain event listener for ALL marketplace activities
// Listens to:
// 1. TheOpenMarket (external collections like Galxe) - updates external_marketplace_items
// 2. LumioMarketplace V2 (Lumio Factory NFTs) - updates nft_metadata (triggers marketplace_items via DB trigger)
// 3. LumioMarketplace V1 (Legacy Lumio Factory NFTs) - updates nft_metadata (triggers marketplace_items via DB trigger)
// Runs in browser background when app is open - no server costs
// Distributed across all active users

import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { usePublicClient } from 'wagmi';
import { parseAbiItem, formatEther, type Log } from 'viem';
import { supabase } from '@/integrations/supabase/client';
import { 
  OPEN_MARKET_CONFIG, 
  OPEN_MARKET_V1_CONFIG,
  OPEN_MARKET_V1_ADDRESS,
  OPEN_MARKET_V2_ADDRESS,
  getOpenMarketConfig,
  MARKETPLACE_CONTRACT_ADDRESS, 
  MARKETPLACE_ABI, 
  MARKETPLACE_V1_CONTRACT_ADDRESS 
} from '@/config/contracts';
import { updateIndexerOwnership } from '@/services/indexer-transfer-service';

// Debug mode - only enable in development when explicitly needed
const DEBUG = import.meta.env.DEV && false;

// TEMPORARILY DISABLED: Event listener causing race conditions and data corruption
// TODO: Fix by:
// 1. Combine all events and sort by block number before processing
// 2. Add distributed locking to prevent multiple clients from processing same events
// 3. Use database timestamps to detect and skip stale updates
const EVENT_LISTENER_ENABLED = false;

const POLL_INTERVAL = 2 * 60 * 1000; // 2 minutes
const BLOCKS_PER_POLL = 100; // Check last 100 blocks each time

interface IndexerState {
  lastProcessedBlock: bigint;
  isProcessing: boolean;
  transferSyncEnabled: boolean; // Toggle for indexer sync
  transferSyncStats?: { success: number; errors: number; skipped: number };
}

interface EventListenerOptions {
  enabled?: boolean;
}

export function useMarketplaceEventListener(options: EventListenerOptions = {}) {
  const { enabled = true } = options;
  
  // Early exit if disabled
  if (!EVENT_LISTENER_ENABLED || !enabled) {
    DEBUG && console.log('⏸️ [MARKETPLACE INDEXER] Client-side event listener is DISABLED');
    return;
  }
  
  const publicClient = usePublicClient();
  const queryClient = useQueryClient();
  
  // Helper function to get user_id from wallet address for notifications
  const getUserIdFromWallet = async (walletAddress: string): Promise<string | null> => {
    try {
      const { data } = await supabase
        .from('users')
        .select('id')
        .ilike('wallet_address', walletAddress)
        .single();
      return data?.id || null;
    } catch {
      return null;
    }
  };

  // Helper function to check if activity already exists (prevents duplicates)
  // MUST match the unique index: (transaction_hash, activity_type, user_id)
  const activityExists = async (
    activityType: string,
    collectionAddress: string,
    tokenId: string | number,
    transactionHash: string | null,
    userId?: string | null
  ): Promise<boolean> => {
    try {
      // Check by the unique index key: transaction_hash + activity_type + user_id
      if (transactionHash && userId) {
        const { data, error } = await supabase
          .from('activities')
          .select('id')
          .eq('activity_type', activityType)
          .eq('transaction_hash', transactionHash)
          .eq('user_id', userId)
          .limit(1);
        
        if (!error && data && data.length > 0) {
          DEBUG && console.log(`⏭️ Activity already exists: ${activityType} for user ${userId} tx ${transactionHash}`);
          return true;
        }
      }
      // Fallback: check without user_id if not provided (less strict)
      else if (transactionHash) {
        const { data, error } = await supabase
          .from('activities')
          .select('id')
          .eq('activity_type', activityType)
          .eq('transaction_hash', transactionHash)
          .eq('collection_address', collectionAddress.toLowerCase())
          .eq('token_id', Number(tokenId))
          .limit(1);
        
        if (!error && data && data.length > 0) {
          DEBUG && console.log(`⏭️ Activity already exists (fallback): ${activityType} for ${collectionAddress}/${tokenId} tx ${transactionHash}`);
          return true;
        }
      }
      return false;
    } catch {
      return false;
    }
  };
  
  const stateRef = useRef<IndexerState>({
    lastProcessedBlock: 0n,
    isProcessing: false,
    transferSyncEnabled: true, // Enable indexer sync by default
    transferSyncStats: { success: 0, errors: 0, skipped: 0 },
  });
  const intervalRef = useRef<NodeJS.Timeout>();

  useEffect(() => {
    if (!publicClient) return;

    // Initialize: Get last processed block from localStorage or use recent block
    const initializeState = async () => {
      const storedBlock = localStorage.getItem('marketplace_indexer_last_block');
      const currentBlock = await publicClient.getBlockNumber();
      
      // Only scan last 24 hours worth of blocks on first run (Gravity: ~3s/block = 7200 blocks/day)
      // Prevents re-processing old events on every page reload
      const BLOCKS_PER_DAY = 28800n; // 24 hours * 3600 seconds / 3 seconds per block
      
      stateRef.current.lastProcessedBlock = storedBlock 
        ? BigInt(storedBlock)
        : currentBlock - BLOCKS_PER_DAY; // Start from 24 hours ago on first run
      
      DEBUG && console.log('🎧 [MARKETPLACE INDEXER] Initialized at block:', stateRef.current.lastProcessedBlock.toString());
      DEBUG && console.log('🎧 [MARKETPLACE INDEXER] Current block:', currentBlock.toString());
      DEBUG && console.log('🎧 [MARKETPLACE INDEXER] Scanning last ~24 hours of blocks');
      DEBUG && console.log('🎧 [MARKETPLACE INDEXER] Will scan immediately, then every 2 minutes');
      
      // Process immediately, then every 2 minutes
      processEvents();
    };

    const processEvents = async () => {
      if (stateRef.current.isProcessing) {
        DEBUG && console.log('⏭️ Already processing events, skipping...');
        return;
      }

      stateRef.current.isProcessing = true;

      try {
        const currentBlock = await publicClient.getBlockNumber();
        const fromBlock = stateRef.current.lastProcessedBlock + 1n;
        const toBlock = currentBlock; // Scan all the way to current block

        if (fromBlock > toBlock) {
          DEBUG && console.log('✅ Already synced to latest block');
          stateRef.current.isProcessing = false;
          return;
        }

        DEBUG && console.log(`🔍 [MARKETPLACE INDEXER] Scanning blocks ${fromBlock} to ${toBlock} for marketplace events (${Number(toBlock - fromBlock) + 1} blocks)...`);

        // Fetch all marketplace events in parallel from BOTH V1 and V2 Open Market contracts
        // (similar pattern to Main Marketplace V1/V2 handling)
        const listedEvent = parseAbiItem('event Listed(address indexed seller, address indexed token, uint256 indexed tokenId, address payToken, uint256 pricePerUnit, uint256 amount, uint256 expiresAt)');
        const boughtEvent = parseAbiItem('event Bought(address indexed buyer, address indexed token, uint256 indexed tokenId, address payToken, uint256 totalPrice, uint256 quantity)');
        const canceledEvent = parseAbiItem('event Canceled(address indexed seller, uint256 indexed listId)');
        const auctionEvent = parseAbiItem('event AuctionCreated(address indexed seller, uint256 indexed auctionId, address indexed token, uint256 tokenId, uint256 minBid, uint256 endTime, uint256 amount)');

        const [
          listedLogsV1, listedLogsV2,
          soldLogsV1, soldLogsV2,
          canceledLogsV1, canceledLogsV2,
          auctionLogsV1, auctionLogsV2
        ] = await Promise.all([
          // V1 Events
          publicClient.getLogs({ address: OPEN_MARKET_V1_ADDRESS as `0x${string}`, event: listedEvent, fromBlock, toBlock }),
          // V2 Events
          publicClient.getLogs({ address: OPEN_MARKET_V2_ADDRESS as `0x${string}`, event: listedEvent, fromBlock, toBlock }),
          // Bought V1/V2
          publicClient.getLogs({ address: OPEN_MARKET_V1_ADDRESS as `0x${string}`, event: boughtEvent, fromBlock, toBlock }),
          publicClient.getLogs({ address: OPEN_MARKET_V2_ADDRESS as `0x${string}`, event: boughtEvent, fromBlock, toBlock }),
          // Canceled V1/V2
          publicClient.getLogs({ address: OPEN_MARKET_V1_ADDRESS as `0x${string}`, event: canceledEvent, fromBlock, toBlock }),
          publicClient.getLogs({ address: OPEN_MARKET_V2_ADDRESS as `0x${string}`, event: canceledEvent, fromBlock, toBlock }),
          // Auctions V1/V2
          publicClient.getLogs({ address: OPEN_MARKET_V1_ADDRESS as `0x${string}`, event: auctionEvent, fromBlock, toBlock }),
          publicClient.getLogs({ address: OPEN_MARKET_V2_ADDRESS as `0x${string}`, event: auctionEvent, fromBlock, toBlock }),
        ]);

        // Combine V1 and V2 logs (log.address indicates which contract)
        const listedLogs = [...listedLogsV1, ...listedLogsV2];
        const soldLogs = [...soldLogsV1, ...soldLogsV2];
        const canceledLogs = [...canceledLogsV1, ...canceledLogsV2];
        const auctionCreatedLogs = [...auctionLogsV1, ...auctionLogsV2];

        DEBUG && console.log(`   📊 Open Market events - V1: ${listedLogsV1.length + soldLogsV1.length} | V2: ${listedLogsV2.length + soldLogsV2.length}`);

        const stats = {
          listed: 0,
          sold: 0,
          canceled: 0,
          auctions: 0,
          errors: 0,
        };

        // Process Listed events (fixed price listings)
        for (const log of listedLogs) {
          try {
            const { seller, token, tokenId, pricePerUnit, expiresAt } = log.args as any;
            
            // Determine which contract this event came from (V1 or V2)
            const isV1Event = log.address.toLowerCase() === OPEN_MARKET_V1_ADDRESS.toLowerCase();
            const marketplaceContract = isV1Event ? OPEN_MARKET_V1_ADDRESS : OPEN_MARKET_V2_ADDRESS;
            const contractConfig = getOpenMarketConfig(marketplaceContract);
            DEBUG && console.log(`📋 Open Market Listed (${isV1Event ? 'V1' : 'V2'}): ${token}/${tokenId} - ${formatEther(pricePerUnit)} G by ${seller}`);
            
            // Check if this event is newer than existing data
            const { data: existing } = await (supabase
              .from('external_marketplace_items') as any)
              .select('block_number')
              .eq('collection_address', token.toLowerCase())
              .eq('token_id', tokenId.toString())
              .single();
            
            // Only update if this event is newer (higher block number) or doesn't exist
            if (!existing || Number(log.blockNumber) > (existing.block_number || 0)) {
              DEBUG && console.log(`🔄 BEFORE UPSERT - Token ${token}/${tokenId} - Existing:`, existing, 'New block:', log.blockNumber);
              
              // Query contract to find the listId using sellerListings mapping
              // Note: sellerListings returns uint256[] but Solidity's getter requires index parameter
              let listId: number | null = null;
              
              try {
                // Try to access up to 10 array indices (most NFTs have 1-3 listings)
                const sellerListingsArray: bigint[] = [];
                for (let idx = 0; idx < 10; idx++) {
                  try {
                    const listingId = await (publicClient.readContract as any)({
                      address: contractConfig.address as `0x${string}`,
                      abi: contractConfig.abi,
                      functionName: 'sellerListings',
                      args: [seller, token, tokenId, BigInt(idx)],
                    }) as bigint;
                    
                    if (listingId && listingId > 0n) {
                      sellerListingsArray.push(listingId);
                    }
                  } catch {
                    // Array index out of bounds - no more listings
                    break;
                  }
                }
                
                DEBUG && console.log(`   📋 Found ${sellerListingsArray.length} listing(s) for ${token}/${tokenId}`);
                
                // Find the most recent active listing that matches this event
                for (let i = sellerListingsArray.length - 1; i >= 0; i--) {
                  const currentListId = sellerListingsArray[i];
                  
                  try {
                    const listing = await (publicClient.readContract as any)({
                      address: contractConfig.address as `0x${string}`,
                      abi: contractConfig.abi,
                      functionName: 'listings',
                      args: [currentListId],
                    }) as any;
                    
                    // Match by price and expiry
                    if (listing.pricePerUnit === pricePerUnit && listing.expiresAt === expiresAt) {
                      listId = Number(currentListId);
                      DEBUG && console.log(`   ✅ Matched to listId: ${listId}`);
                      break;
                    }
                  } catch (e) {
                    continue;
                  }
                }
                
                if (!listId && sellerListingsArray.length > 0) {
                  listId = Number(sellerListingsArray[sellerListingsArray.length - 1]);
                  DEBUG && console.log(`   ⚠️ Using newest listId as fallback: ${listId}`);
                }
              } catch (contractError) {
                DEBUG && console.error(`   ❌ Error querying contract for listId:`, contractError);
              }
              
              const { error: upsertError } = await (supabase.from('external_marketplace_items') as any).upsert({
                collection_address: token.toLowerCase(),
                token_id: tokenId.toString(),
                price: formatEther(pricePerUnit),
                listing_type: 'fixed',
                listing_status: 'active',
                seller_address: seller.toLowerCase(),
                marketplace_name: 'openmarket',
                marketplace_contract: marketplaceContract.toLowerCase(), // V1 or V2 contract address
                is_active: true,
                list_id: listId,
                transaction_hash: log.transactionHash,
                block_number: Number(log.blockNumber),
                updated_at: new Date().toISOString(),
              }, {
                onConflict: 'collection_address,token_id',
                ignoreDuplicates: false,
              });

              if (upsertError) {
                DEBUG && console.error(`❌ UPSERT ERROR for Listed:`, upsertError);
                throw upsertError;
              }

              // Verify the update
              const { data: afterUpdate } = await supabase
                .from('external_marketplace_items')
                .select('is_active, listing_status, block_number')
                .eq('collection_address', token.toLowerCase())
                .eq('token_id', tokenId.toString())
                .single();
              
              DEBUG && console.log(`✅ AFTER UPSERT - Listed ${token}/${tokenId}:`, afterUpdate);

              // Record activity and notify seller (with deduplication)
              const sellerId = await getUserIdFromWallet(seller);
              const listExists = await activityExists('list', token.toLowerCase(), tokenId.toString(), log.transactionHash);
              
              if (sellerId && !listExists) {
                const { error: listInsertError } = await (supabase.from('activities') as any).insert({
                  activity_type: 'list',
                  user_id: sellerId,
                  collection_address: token.toLowerCase(),
                  token_id: tokenId.toString(),
                  seller_address: seller.toLowerCase(),
                  price: formatEther(pricePerUnit),
                  transaction_hash: log.transactionHash,
                  data_source: 'blockchain',
                  is_read: true, // Don't notify for own listings
                  created_at: new Date().toISOString(),
                });
                
                if (!listInsertError) {
                  DEBUG && console.log(`   📧 Created list activity for seller`);
                } else {
                  DEBUG && console.log(`   ⚠️ Failed to insert list activity (might be duplicate):`, listInsertError.message);
                }
              } else if (listExists) {
                DEBUG && console.log(`   ⏭️ Skipping list notification - already exists in database`);
              }

              stats.listed++;
            }
          } catch (error) {
            DEBUG && console.error('❌ Error processing Listed:', error);
            stats.errors++;
          }
        }

        // Process AuctionCreated events
        for (const log of auctionCreatedLogs) {
          try {
            const { seller, token, tokenId, minBid } = log.args as any;
            
            // Determine which contract this event came from (V1 or V2)
            const isV1Event = log.address.toLowerCase() === OPEN_MARKET_V1_ADDRESS.toLowerCase();
            const marketplaceContract = isV1Event ? OPEN_MARKET_V1_ADDRESS : OPEN_MARKET_V2_ADDRESS;
            DEBUG && console.log(`🔨 Open Market Auction (${isV1Event ? 'V1' : 'V2'}): ${token}/${tokenId} - ${formatEther(minBid)} G by ${seller}`);
            
            // Check if this event is newer than existing data
            const { data: existing } = await supabase
              .from('external_marketplace_items')
              .select('block_number')
              .eq('collection_address', token.toLowerCase())
              .eq('token_id', tokenId.toString())
              .single();
            
            // Only update if this event is newer or doesn't exist
            if (!existing || Number(log.blockNumber) > (existing.block_number || 0)) {
              DEBUG && console.log(`🔄 BEFORE UPSERT - Auction ${token}/${tokenId} - Existing:`, existing, 'New block:', log.blockNumber);
              
              const { error: upsertError } = await (supabase.from('external_marketplace_items') as any).upsert({
                collection_address: token.toLowerCase(),
                token_id: tokenId.toString(),
                price: formatEther(minBid),
                listing_type: 'auction',
                listing_status: 'active',
                seller_address: seller.toLowerCase(),
                marketplace_name: 'openmarket',
                marketplace_contract: marketplaceContract.toLowerCase(), // V1 or V2 contract address
                is_active: true,
                transaction_hash: log.transactionHash,
                block_number: Number(log.blockNumber),
                updated_at: new Date().toISOString(),
              }, {
                onConflict: 'collection_address,token_id',
                ignoreDuplicates: false,
              });

              if (upsertError) {
                DEBUG && console.error(`❌ UPSERT ERROR for Auction:`, upsertError);
                throw upsertError;
              }

              // Verify the update
              const { data: afterUpdate } = await supabase
                .from('external_marketplace_items')
                .select('is_active, listing_status, block_number')
                .eq('collection_address', token.toLowerCase())
                .eq('token_id', tokenId.toString())
                .single();
              
              DEBUG && console.log(`✅ AFTER UPSERT - Auction ${token}/${tokenId}:`, afterUpdate);

              stats.auctions++;
            }
          } catch (error) {
            DEBUG && console.error('❌ Error processing AuctionCreated:', error);
            stats.errors++;
          }
        }

        // Process Bought events (purchases)
        for (const log of soldLogs) {
          try {
            const { buyer, token, tokenId, payToken, totalPrice, quantity } = log.args as any;
            
            // Determine which contract this event came from (V1 or V2)
            const isV1Event = log.address.toLowerCase() === OPEN_MARKET_V1_ADDRESS.toLowerCase();
            DEBUG && console.log(`💰 Open Market Bought (${isV1Event ? 'V1' : 'V2'}): Token ${token}/${tokenId}, Buyer ${buyer}`);
            
            // Query database to find the listing (we need seller info which isn't in the event)
            const { data: dbListing } = await (supabase
              .from('external_marketplace_items') as any)
              .select('*')
              .eq('collection_address', token.toLowerCase())
              .eq('token_id', tokenId.toString())
              .eq('is_active', true)
              .single();
            
            let seller, listId;
            
            if (dbListing) {
              seller = dbListing.seller_address;
              listId = dbListing.list_id;
              DEBUG && console.log(`   📦 Found listing in database: ListID ${listId}, Seller: ${seller}`);
            } else {
              // Fallback: query contract to find active listing for this NFT
              DEBUG && console.log(`   ⚠️ Listing not found in database, this NFT might not be tracked`);
              // Skip this event as we can't determine the seller
              continue;
            }
            
            // We already have all the info from the event
            const seller_address = seller;
            
            DEBUG && console.log(`   ✅ Processing sale: ${token}/${tokenId}, Price: ${formatEther(totalPrice)} G`);
            
            // Update database
            const { error: updateError } = await (supabase
              .from('external_marketplace_items') as any)
              .update({ 
                is_active: false,
                listing_status: 'sold',
                buyer_address: buyer.toLowerCase(),
                updated_at: new Date().toISOString(),
              })
              .eq('collection_address', token.toLowerCase())
              .eq('token_id', tokenId.toString())
              .eq('is_active', true);

            if (updateError) {
              DEBUG && console.error(`   ❌ Error updating database:`, updateError);
            } else {
              DEBUG && console.log(`   ✅ Database updated successfully`);
            }

            // Record sale activity - notify seller (with deduplication)
            // Check if activity already exists BEFORE attempting insert
            const sellerId = await getUserIdFromWallet(seller_address);
            const saleExists = await activityExists('sale', token.toLowerCase(), tokenId.toString(), log.transactionHash);
            
            if (sellerId && !saleExists) {
              const { error: saleInsertError } = await (supabase.from('activities') as any).insert({
                activity_type: 'sale',
                user_id: sellerId,
                collection_address: token.toLowerCase(),
                token_id: tokenId.toString(),
                seller_address: seller_address.toLowerCase(),
                buyer_address: buyer.toLowerCase(),
                price: formatEther(totalPrice),
                transaction_hash: log.transactionHash,
                data_source: 'blockchain',
                is_read: false,
                created_at: new Date().toISOString(),
              });
              
              if (!saleInsertError) {
                DEBUG && console.log(`   📧 Created sale notification for seller`);
              } else {
                DEBUG && console.log(`   ⚠️ Failed to insert sale activity (might be duplicate):`, saleInsertError.message);
              }
            } else if (saleExists) {
              DEBUG && console.log(`   ⏭️ Skipping sale notification - already exists in database`);
            }

            // Record purchase activity - notify buyer (with deduplication)
            const buyerId = await getUserIdFromWallet(buyer);
            const purchaseExists = await activityExists('purchase', token.toLowerCase(), tokenId.toString(), log.transactionHash);
            
            if (buyerId && !purchaseExists) {
              const { error: purchaseInsertError } = await (supabase.from('activities') as any).insert({
                activity_type: 'purchase',
                user_id: buyerId,
                collection_address: token.toLowerCase(),
                token_id: tokenId.toString(),
                seller_address: seller_address.toLowerCase(),
                buyer_address: buyer.toLowerCase(),
                price: formatEther(totalPrice),
                transaction_hash: log.transactionHash,
                data_source: 'blockchain',
                is_read: false,
                created_at: new Date().toISOString(),
              });
              
              if (!purchaseInsertError) {
                DEBUG && console.log(`   📧 Created purchase notification for buyer`);
              } else {
                DEBUG && console.log(`   ⚠️ Failed to insert purchase activity (might be duplicate):`, purchaseInsertError.message);
              }
            } else if (purchaseExists) {
              DEBUG && console.log(`   ⏭️ Skipping purchase notification - already exists in database`);
            }

            stats.sold++;
          } catch (error) {
            DEBUG && console.error('❌ Error processing Bought:', error);
            stats.errors++;
          }
        }

        // Process Canceled events
        for (const log of canceledLogs) {
          try {
            const { seller, listId } = log.args as any;
            
            // Determine which contract this event came from (V1 or V2)
            const isV1Event = log.address.toLowerCase() === OPEN_MARKET_V1_ADDRESS.toLowerCase();
            const marketplaceContract = isV1Event ? OPEN_MARKET_V1_ADDRESS : OPEN_MARKET_V2_ADDRESS;
            const contractConfig = getOpenMarketConfig(marketplaceContract);
            DEBUG && console.log(`🗑️ Open Market Canceled (${isV1Event ? 'V1' : 'V2'}): listId=${listId}, seller=${seller}, block=${log.blockNumber}`);
            
            // Query the contract to get the exact NFT that was canceled
            let canceledCollection: string | null = null;
            let canceledTokenId: string | null = null;
            
            try {
              const listingData = await (publicClient.readContract as any)({
                address: contractConfig.address,
                abi: contractConfig.abi,
                functionName: 'listings',
                args: [listId],
              });
              
              DEBUG && console.log(`📋 Contract returned for listId ${listId}:`, listingData);
              
              // Check if listing data is valid (not deleted)
              // If deleted, contract returns zero address
              if (listingData && listingData.token && listingData.token !== '0x0000000000000000000000000000000000000000' && listingData.tokenId !== undefined) {
                canceledCollection = listingData.token.toLowerCase();
                canceledTokenId = listingData.tokenId.toString();
                DEBUG && console.log(`📍 Canceled listId ${listId} maps to: ${canceledCollection} #${canceledTokenId}`);
              } else {
                DEBUG && console.warn(`⚠️ Listing ${listId} already deleted from contract (zero address returned)`);
              }
            } catch (contractError) {
              DEBUG && console.warn(`⚠️ Could not query listing ${listId} from contract:`, contractError);
            }
            
            if (canceledCollection && canceledTokenId) {
              // We know exactly which NFT was canceled - update only that one
              const { data: existing } = await supabase
                .from('external_marketplace_items')
                .select('block_number, is_active, listing_status')
                .eq('collection_address', canceledCollection)
                .eq('token_id', canceledTokenId)
                .single();
              
              DEBUG && console.log(`📊 Existing data: block=${existing?.block_number}, is_active=${existing?.is_active}, status=${existing?.listing_status}`);
              DEBUG && console.log(`🔍 Event block: ${log.blockNumber}, Will update: ${!existing || Number(log.blockNumber) > (existing.block_number || 0)}`);
              
              // Only cancel if this event is newer than existing data
              if (!existing || Number(log.blockNumber) > (existing.block_number || 0)) {
                DEBUG && console.log(`🔄 BEFORE UPDATE - Cancel ${canceledCollection}/${canceledTokenId} - Existing:`, existing, 'New block:', log.blockNumber);
                
                const { error: updateError, data: updateResult } = await supabase
                  .from('external_marketplace_items')
                  .update({ 
                    is_active: false,
                    listing_status: 'cancelled',
                    block_number: Number(log.blockNumber),
                    updated_at: new Date().toISOString(),
                  })
                  .eq('collection_address', canceledCollection)
                  .eq('token_id', canceledTokenId)
                  .select();

                if (updateError) {
                  DEBUG && console.error(`❌ Update ERROR:`, updateError);
                  throw updateError;
                }

                DEBUG && console.log(`✅ UPDATE SUCCESS! Result:`, updateResult);
                
                // Verify the actual database state
                const { data: verification } = await supabase
                  .from('external_marketplace_items')
                  .select('is_active, listing_status, block_number, updated_at')
                  .eq('collection_address', canceledCollection)
                  .eq('token_id', canceledTokenId)
                  .single();
                
                DEBUG && console.log(`🔍 VERIFIED STATE after cancel: ${canceledCollection}/#${canceledTokenId}:`, verification);

                // Record delist activity (with deduplication)
                const sellerId = await getUserIdFromWallet(seller);
                const delistExists = await activityExists('delist', canceledCollection, canceledTokenId, log.transactionHash, sellerId);
                
                if (sellerId && !delistExists) {
                  // Fetch NFT metadata for the notification image
                  const { data: nftMetaForDelist } = await supabase
                    .from('nft_metadata')
                    .select('name, image_url')
                    .eq('collection_address', canceledCollection)
                    .eq('token_id', parseInt(canceledTokenId, 10))
                    .single();
                  
                  const { error: delistInsertError } = await (supabase.from('activities') as any).insert({
                    activity_type: 'delist',
                    user_id: sellerId,
                    collection_address: canceledCollection,
                    token_id: canceledTokenId,
                    seller_address: seller.toLowerCase(),
                    transaction_hash: log.transactionHash,
                    data_source: 'blockchain',
                    is_read: true, // Don't notify for own delisting
                    nft_name: nftMetaForDelist?.name || `NFT #${canceledTokenId}`,
                    nft_image_url: nftMetaForDelist?.image_url || null,
                    created_at: new Date().toISOString(),
                  });
                  
                  if (!delistInsertError) {
                    DEBUG && console.log(`   📧 Created delist activity for seller with NFT image`);
                  } else {
                    DEBUG && console.log(`   ⚠️ Failed to insert delist activity (might be duplicate):`, delistInsertError.message);
                  }
                } else if (delistExists) {
                  DEBUG && console.log(`   ⏭️ Skipping delist notification - already exists in database`);
                }

                stats.canceled++;
              }
            } else {
              // Fallback: If we couldn't determine the exact NFT, cancel all seller's active listings
              // that are older than this cancel event (old behavior)
              DEBUG && console.warn(`⚠️ Falling back to canceling all active listings for seller ${seller}`);
              
              const { data: activeListings } = await supabase
                .from('external_marketplace_items')
                .select('collection_address, token_id, block_number')
                .eq('seller_address', seller.toLowerCase())
                .eq('is_active', true);
              
              if (activeListings && activeListings.length > 0) {
                for (const listing of activeListings) {
                  if (Number(log.blockNumber) > (listing.block_number || 0)) {
                    const { error: updateError } = await supabase
                      .from('external_marketplace_items')
                      .update({ 
                        is_active: false,
                        listing_status: 'cancelled',
                        block_number: Number(log.blockNumber),
                        updated_at: new Date().toISOString(),
                      })
                      .eq('collection_address', listing.collection_address)
                      .eq('token_id', listing.token_id);

                    if (updateError) {
                      DEBUG && console.error(`❌ Failed to cancel listing ${listing.collection_address}/#${listing.token_id}:`, updateError);
                      continue; // Skip to next listing
                    }

                    DEBUG && console.log(`✅ Cancelled (fallback): ${listing.collection_address}/#${listing.token_id} at block ${log.blockNumber}`);

                    // Record delist activity (with deduplication)
                    // CRITICAL: Get seller's user_id to ensure notification goes to correct user only
                    const sellerIdFallback = await getUserIdFromWallet(seller);
                    const delistExists2 = await activityExists('delist', listing.collection_address, listing.token_id, log.transactionHash, sellerIdFallback);
                    
                    if (sellerIdFallback && !delistExists2) {
                      // Fetch NFT metadata for the notification image
                      const { data: nftMetaFallback } = await supabase
                        .from('nft_metadata')
                        .select('name, image_url')
                        .eq('collection_address', listing.collection_address.toLowerCase())
                        .eq('token_id', parseInt(listing.token_id, 10))
                        .single();
                      
                      const { error: delistInsertError2 } = await (supabase.from('activities') as any).insert({
                        activity_type: 'delist',
                        user_id: sellerIdFallback,
                        collection_address: listing.collection_address,
                        token_id: listing.token_id,
                        seller_address: seller.toLowerCase(),
                        transaction_hash: log.transactionHash,
                        data_source: 'blockchain',
                        is_read: true,
                        nft_name: nftMetaFallback?.name || `NFT #${listing.token_id}`,
                        nft_image_url: nftMetaFallback?.image_url || null,
                        created_at: new Date().toISOString(),
                      });
                      
                      if (!delistInsertError2) {
                        DEBUG && console.log(`   📧 Created delist activity (fallback path) with NFT image`);
                      } else {
                        DEBUG && console.log(`   ⚠️ Failed to insert delist activity (might be duplicate):`, delistInsertError2.message);
                      }
                    } else if (delistExists2) {
                      DEBUG && console.log(`   ⏭️ Skipping delist notification (fallback path) - already exists`);
                    } else {
                      DEBUG && console.log(`   ⏭️ Skipping delist notification (fallback path) - no user_id found for seller`);
                    }

                    stats.canceled++;
                  }
                }
              }
            }
          } catch (error) {
            DEBUG && console.error('❌ Error processing Canceled:', error);
            stats.errors++;
          }
        }

        // ==================== LUMIO MARKETPLACE EVENTS (Factory NFTs) ====================
        // These events update nft_metadata table, which triggers marketplace_items via DB trigger
        // Listen to BOTH V1 and V2 marketplaces
        DEBUG && console.log('🏭 [LUMIO MARKETPLACE] Scanning for Lumio Factory NFT events (V1 + V2)...');

        // V2 Marketplace events
        const [lumioListedLogsV2, lumioSoldLogsV2, lumioDelistedLogsV2] = await Promise.all([
          publicClient.getLogs({
            address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
            event: parseAbiItem('event NFTListed(address indexed collection, uint256 indexed tokenId, address seller, uint256 price, bool isPrivate)'),
            fromBlock,
            toBlock,
          }),
          publicClient.getLogs({
            address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
            event: parseAbiItem('event NFTSold(address indexed collection, uint256 indexed tokenId, address buyer, uint256 price)'),
            fromBlock,
            toBlock,
          }),
          publicClient.getLogs({
            address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
            event: parseAbiItem('event NFTDelisted(address indexed collection, uint256 indexed tokenId)'),
            fromBlock,
            toBlock,
          }),
        ]);

        // V1 Marketplace events (same event signatures as V2)
        const [lumioListedLogsV1, lumioSoldLogsV1, lumioDelistedLogsV1] = await Promise.all([
          publicClient.getLogs({
            address: MARKETPLACE_V1_CONTRACT_ADDRESS as `0x${string}`,
            event: parseAbiItem('event NFTListed(address indexed collection, uint256 indexed tokenId, address seller, uint256 price, bool isPrivate)'),
            fromBlock,
            toBlock,
          }),
          publicClient.getLogs({
            address: MARKETPLACE_V1_CONTRACT_ADDRESS as `0x${string}`,
            event: parseAbiItem('event NFTSold(address indexed collection, uint256 indexed tokenId, address buyer, uint256 price)'),
            fromBlock,
            toBlock,
          }),
          publicClient.getLogs({
            address: MARKETPLACE_V1_CONTRACT_ADDRESS as `0x${string}`,
            event: parseAbiItem('event NFTDelisted(address indexed collection, uint256 indexed tokenId)'),
            fromBlock,
            toBlock,
          }),
        ]);

        // Combine V1 + V2 logs
        const lumioListedLogs = [...lumioListedLogsV2, ...lumioListedLogsV1];
        const lumioSoldLogs = [...lumioSoldLogsV2, ...lumioSoldLogsV1];
        const lumioDelistedLogs = [...lumioDelistedLogsV2, ...lumioDelistedLogsV1];

        DEBUG && console.log(`🔍 [LUMIO MARKETPLACE] Found: V2(${lumioListedLogsV2.length}/${lumioSoldLogsV2.length}/${lumioDelistedLogsV2.length}) V1(${lumioListedLogsV1.length}/${lumioSoldLogsV1.length}/${lumioDelistedLogsV1.length}) Listed/Sold/Delisted`);


        stats.listed += lumioListedLogs.length;
        stats.sold += lumioSoldLogs.length;
        stats.canceled += lumioDelistedLogs.length;

        // Process Lumio NFTListed events
        for (const log of lumioListedLogs) {
          try {
            const { collection, tokenId, seller, price } = log.args as any;
            // Determine which marketplace this event came from (V1 or V2)
            const isV1Event = log.address.toLowerCase() === MARKETPLACE_V1_CONTRACT_ADDRESS.toLowerCase();
            const marketplaceAddr = isV1Event ? MARKETPLACE_V1_CONTRACT_ADDRESS : MARKETPLACE_CONTRACT_ADDRESS;
            DEBUG && console.log(`📋 Lumio Listed (${isV1Event ? 'V1' : 'V2'}): ${collection}/${tokenId} - ${formatEther(price)} G by ${seller}`);

            // Update nft_metadata with marketplace_contract for V1/V2 detection
            const { error: metadataError } = await supabase
              .from('nft_metadata')
              .upsert([{
                collection_address: collection.toLowerCase(),
                token_id: Number(tokenId),
                is_listed: true,
                price: Number(formatEther(price)),
                owner_address: marketplaceAddr.toLowerCase(), // Set to marketplace contract (for escrow detection)
                seller_address: seller.toLowerCase(),
                marketplace_contract: marketplaceAddr.toLowerCase(), // Track which marketplace
                updated_at: new Date().toISOString(),
              }], {
                onConflict: 'collection_address,token_id',
                ignoreDuplicates: false,
              });

            if (metadataError) {
              DEBUG && console.error(`❌ Error updating nft_metadata:`, metadataError);
            } else {
              DEBUG && console.log(`✅ Updated nft_metadata`);
            }

            // Directly insert into marketplace_items (bypass trigger bug)
            const { error: marketplaceError } = await supabase
              .from('marketplace_items')
              .upsert([{
                token_id: Number(tokenId),
                contract_address: collection.toLowerCase(),
                seller_wallet_address: seller.toLowerCase(),
                marketplace_contract: log.address.toLowerCase(), // V1 or V2 marketplace address
                price: Number(formatEther(price)),
                currency: 'G',
                listing_type: 'fixed_price',
                is_active: true,
                updated_at: new Date().toISOString(),
              }], {
                onConflict: 'token_id,contract_address',
                ignoreDuplicates: false,
              });

            if (marketplaceError) {
              DEBUG && console.error(`❌ Error updating marketplace_items:`, marketplaceError);
            } else {
              DEBUG && console.log(`✅ Updated marketplace_items directly`);
            }

            // Record activity (with deduplication)
            const sellerId = await getUserIdFromWallet(seller);
            const listExists2 = await activityExists('list', collection.toLowerCase(), Number(tokenId), log.transactionHash);
            
            if (sellerId && !listExists2) {
              const { error: listInsertError2 } = await supabase.from('activities').insert([{
                activity_type: 'list',
                user_id: sellerId,
                collection_address: collection.toLowerCase(),
                token_id: Number(tokenId),
                seller_address: seller.toLowerCase(),
                price: Number(formatEther(price)),
                transaction_hash: log.transactionHash,
                data_source: 'blockchain',
                is_read: true,
                created_at: new Date().toISOString(),
              }]);
              
              if (!listInsertError2) {
                DEBUG && console.log(`   📧 Created Lumio list activity`);
              } else {
                DEBUG && console.log(`   ⚠️ Failed to insert Lumio list activity (might be duplicate):`, listInsertError2.message);
              }
            } else if (listExists2) {
              DEBUG && console.log(`   ⏭️ Skipping Lumio list notification - already exists`);
            }
          } catch (error) {
            DEBUG && console.error('❌ Error processing Lumio NFTListed:', error);
            stats.errors++;
          }
        }

        // Process Lumio NFTSold events
        for (const log of lumioSoldLogs) {
          try {
            const { collection, tokenId, buyer, price } = log.args as any;
            // Determine which marketplace this event came from (V1 or V2)
            const isV1Event = log.address.toLowerCase() === MARKETPLACE_V1_CONTRACT_ADDRESS.toLowerCase();
            DEBUG && console.log(`💰 Lumio Sold (${isV1Event ? 'V1' : 'V2'}): ${collection}/${tokenId} - ${formatEther(price)} G to ${buyer}`);

            // Get seller from nft_metadata before updating
            const { data: metadataBefore } = await supabase
              .from('nft_metadata')
              .select('owner_address, seller_address')
              .eq('collection_address', collection.toLowerCase())
              .eq('token_id', tokenId.toString())
              .single();

            // Use seller_address from metadata, or fallback to the marketplace contract
            const fallbackMarketplace = isV1Event ? MARKETPLACE_V1_CONTRACT_ADDRESS : MARKETPLACE_CONTRACT_ADDRESS;
            const seller = metadataBefore?.seller_address || metadataBefore?.owner_address || fallbackMarketplace.toLowerCase();
            
            // Skip if seller is still a marketplace contract (means we don't have real seller)
            const isSellerMarketplace = 
              seller.toLowerCase() === MARKETPLACE_CONTRACT_ADDRESS.toLowerCase() ||
              seller.toLowerCase() === MARKETPLACE_V1_CONTRACT_ADDRESS.toLowerCase();
            
            if (isSellerMarketplace) {
              DEBUG && console.warn(`⚠️ Seller is marketplace contract (${seller}), activity tracking may be incomplete`);
            }

            // Update nft_metadata (mark as not listed, new owner)
            const { error: metadataError } = await supabase
              .from('nft_metadata')
              .update({
                is_listed: false,
                price: null,
                owner_address: buyer.toLowerCase(),
                seller_address: null,
                updated_at: new Date().toISOString(),
              })
              .eq('collection_address', collection.toLowerCase())
              .eq('token_id', Number(tokenId));

            if (metadataError) {
              DEBUG && console.error(`❌ Error updating nft_metadata:`, metadataError);
            } else {
              DEBUG && console.log(`✅ Updated nft_metadata`);
            }

            // Directly update marketplace_items (bypass trigger bug)
            const { error: marketplaceError } = await supabase
              .from('marketplace_items')
              .update({
                is_active: false,
                updated_at: new Date().toISOString(),
              })
              .eq('contract_address', collection.toLowerCase())
              .eq('token_id', Number(tokenId))
              .eq('is_active', true);

            if (marketplaceError) {
              DEBUG && console.error(`❌ Error updating marketplace_items:`, marketplaceError);
            } else {
              DEBUG && console.log(`✅ Deactivated marketplace_items directly (bypassed trigger)`);
            }

            // Record sale activity for seller (with deduplication)
            const sellerId = await getUserIdFromWallet(seller);
            const saleExists2 = await activityExists('sale', collection.toLowerCase(), Number(tokenId), log.transactionHash);
            
            if (sellerId && !saleExists2) {
              const { error: saleInsertError2 } = await supabase.from('activities').insert([{
                activity_type: 'sale',
                user_id: sellerId,
                collection_address: collection.toLowerCase(),
                token_id: Number(tokenId),
                seller_address: seller.toLowerCase(),
                buyer_address: buyer.toLowerCase(),
                price: Number(formatEther(price)),
                transaction_hash: log.transactionHash,
                data_source: 'blockchain',
                is_read: false,
                created_at: new Date().toISOString(),
              }]);
              
              if (!saleInsertError2) {
                DEBUG && console.log(`   📧 Created Lumio sale activity for seller`);
              } else {
                DEBUG && console.log(`   ⚠️ Failed to insert Lumio sale activity (might be duplicate):`, saleInsertError2.message);
              }
            } else if (saleExists2) {
              DEBUG && console.log(`   ⏭️ Skipping Lumio sale notification - already exists`);
            }

            // Record purchase activity for buyer (with deduplication)
            const buyerId = await getUserIdFromWallet(buyer);
            const purchaseExists2 = await activityExists('purchase', collection.toLowerCase(), Number(tokenId), log.transactionHash);
            
            if (buyerId && !purchaseExists2) {
              const { error: purchaseInsertError2 } = await supabase.from('activities').insert([{
                activity_type: 'purchase',
                user_id: buyerId,
                collection_address: collection.toLowerCase(),
                token_id: Number(tokenId),
                seller_address: seller.toLowerCase(),
                buyer_address: buyer.toLowerCase(),
                price: Number(formatEther(price)),
                transaction_hash: log.transactionHash,
                data_source: 'blockchain',
                is_read: false,
                created_at: new Date().toISOString(),
              }]);
              
              if (!purchaseInsertError2) {
                DEBUG && console.log(`   📧 Created Lumio purchase activity for buyer`);
              } else {
                DEBUG && console.log(`   ⚠️ Failed to insert Lumio purchase activity (might be duplicate):`, purchaseInsertError2.message);
              }
            } else if (purchaseExists2) {
              DEBUG && console.log(`   ⏭️ Skipping Lumio purchase notification - already exists`);
            }
          } catch (error) {
            DEBUG && console.error('❌ Error processing Lumio NFTSold:', error);
            stats.errors++;
          }
        }

        // Process Lumio NFTDelisted events
        for (const log of lumioDelistedLogs) {
          try {
            const { collection, tokenId } = log.args as any;
            // Determine which marketplace this event came from (V1 or V2)
            const isV1Event = log.address.toLowerCase() === MARKETPLACE_V1_CONTRACT_ADDRESS.toLowerCase();
            DEBUG && console.log(`🗑️ Lumio Delisted (${isV1Event ? 'V1' : 'V2'}): ${collection}/${tokenId}`);

            // Get seller from current metadata
            const { data: metadata } = await supabase
              .from('nft_metadata')
              .select('owner_address')
              .eq('collection_address', collection.toLowerCase())
              .eq('token_id', Number(tokenId))
              .single();

            // Query blockchain to get actual current owner (no longer marketplace)
            const currentOwner = await publicClient.readContract({
              address: collection as `0x${string}`,
              abi: [{
                inputs: [{ name: 'tokenId', type: 'uint256' }],
                name: 'ownerOf',
                outputs: [{ name: '', type: 'address' }],
                stateMutability: 'view',
                type: 'function',
              }] as const,
              functionName: 'ownerOf',
              args: [tokenId],
            } as any) as string;

            // Update nft_metadata (mark as not listed, return to owner)
            const { error: metadataError } = await supabase
              .from('nft_metadata')
              .update({
                is_listed: false,
                price: null,
                owner_address: currentOwner.toLowerCase(),
                seller_address: null,
                updated_at: new Date().toISOString(),
              })
              .eq('collection_address', collection.toLowerCase())
              .eq('token_id', Number(tokenId));

            if (metadataError) {
              DEBUG && console.error(`❌ Error updating nft_metadata:`, metadataError);
            } else {
              DEBUG && console.log(`✅ Updated nft_metadata`);
            }

            // Directly update marketplace_items (bypass trigger bug)
            const { error: marketplaceError } = await supabase
              .from('marketplace_items')
              .update({
                is_active: false,
                updated_at: new Date().toISOString(),
              })
              .eq('contract_address', collection.toLowerCase())
              .eq('token_id', Number(tokenId))
              .eq('is_active', true);

            if (marketplaceError) {
              DEBUG && console.error(`❌ Error updating marketplace_items:`, marketplaceError);
            } else {
              DEBUG && console.log(`✅ Deactivated marketplace_items directly (bypassed trigger)`);
            }

            // Record delist activity (with deduplication)
            const ownerId = await getUserIdFromWallet(currentOwner);
            const delistExists3 = await activityExists('delist', collection.toLowerCase(), tokenId.toString(), log.transactionHash, ownerId);
            
            if (ownerId && !delistExists3) {
              // Fetch NFT metadata for the notification image
              const { data: nftMetaLumio } = await supabase
                .from('nft_metadata')
                .select('name, image_url')
                .eq('collection_address', collection.toLowerCase())
                .eq('token_id', Number(tokenId))
                .single();
              
              const { error: delistInsertError3 } = await supabase.from('activities').insert({
                activity_type: 'delist',
                user_id: ownerId,
                collection_address: collection.toLowerCase(),
                token_id: tokenId.toString(),
                seller_address: currentOwner.toLowerCase(),
                transaction_hash: log.transactionHash,
                data_source: 'blockchain',
                is_read: true,
                nft_name: nftMetaLumio?.name || `NFT #${tokenId}`,
                nft_image_url: nftMetaLumio?.image_url || null,
                created_at: new Date().toISOString(),
              });
              
              if (!delistInsertError3) {
                DEBUG && console.log(`   📧 Created Lumio delist activity with NFT image`);
              } else {
                DEBUG && console.log(`   ⚠️ Failed to insert Lumio delist activity (might be duplicate):`, delistInsertError3.message);
              }
            } else if (delistExists3) {
              DEBUG && console.log(`   ⏭️ Skipping Lumio delist notification - already exists`);
            }
          } catch (error) {
            DEBUG && console.error('❌ Error processing Lumio NFTDelisted:', error);
            stats.errors++;
          }
        }

        DEBUG && console.log(`🏭 [LUMIO MARKETPLACE] Processed ${lumioListedLogs.length} listed, ${lumioSoldLogs.length} sold, ${lumioDelistedLogs.length} delisted`);

        // Sync Transfer events to external indexer (if enabled)
        let transferSyncStats = { success: 0, errors: 0, skipped: 0 };
        if (stateRef.current.transferSyncEnabled) {
          try {
            DEBUG && console.log(`🔄 [TRANSFER SYNC] Fetching Transfer events from blocks ${fromBlock} to ${toBlock}...`);
            
            // Fetch all ERC721 Transfer events (no address filter - all collections)
            const transferLogs = await publicClient.getLogs({
              event: parseAbiItem('event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)'),
              fromBlock,
              toBlock,
            });

            DEBUG && console.log(`📦 [TRANSFER SYNC] Found ${transferLogs.length} Transfer events`);

            // Process each transfer
            for (const log of transferLogs) {
              try {
                const { from, to, tokenId } = log.args as any;
                const collectionAddress = log.address;

                // Skip if any required field is missing
                if (!from || !to || tokenId === undefined || tokenId === null) {
                  DEBUG && console.warn('⚠️ [TRANSFER SYNC] Skipping event with missing fields:', { from, to, tokenId, collection: collectionAddress });
                  transferSyncStats.errors++;
                  continue;
                }

                // Handle mint events (from zero address) - sync metadata to database
                if (from === '0x0000000000000000000000000000000000000000') {
                  DEBUG && console.log(`🎨 [MINT DETECTED] ${collectionAddress}/${tokenId} minted to ${to}`);
                  
                  // Check if this NFT already exists in nft_metadata
                  const { data: existing } = await supabase
                    .from('nft_metadata')
                    .select('id')
                    .eq('collection_address', collectionAddress.toLowerCase())
                    .eq('token_id', Number(tokenId))
                    .single();
                  
                  if (!existing) {
                    // Fetch metadata from blockchain and sync to database
                    try {
                      let tokenURI = '';
                      let metadata: any = {};
                      
                      try {
                        // @ts-ignore - viem version type mismatch
                        tokenURI = await publicClient.readContract({
                          address: collectionAddress as `0x${string}`,
                          abi: [{
                            inputs: [{ name: 'tokenId', type: 'uint256' }],
                            name: 'tokenURI',
                            outputs: [{ name: '', type: 'string' }],
                            stateMutability: 'view',
                            type: 'function',
                          }],
                          functionName: 'tokenURI',
                          args: [BigInt(tokenId)],
                        } as any) as string;
                        
                        // Convert IPFS to HTTP gateway
                        let fetchURI = tokenURI;
                        if (tokenURI.startsWith('ipfs://')) {
                          fetchURI = tokenURI.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/');
                        }
                        
                        // Fetch metadata JSON
                        const response = await fetch(fetchURI, { signal: AbortSignal.timeout(10000) });
                        if (response.ok) {
                          metadata = await response.json();
                          DEBUG && console.log(`   ✅ Fetched metadata: ${metadata.name || 'Unnamed'}`);
                        }
                      } catch (e) {
                        DEBUG && console.warn(`   ⚠️ Could not fetch tokenURI for ${collectionAddress}/${tokenId}`);
                      }
                      
                      // Convert image URL if IPFS
                      let imageUrl = metadata.image || '';
                      if (imageUrl.startsWith('ipfs://')) {
                        imageUrl = imageUrl.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/');
                      }
                      
                      // Get collection name for fallback
                      let collectionName = 'NFT';
                      try {
                        // @ts-ignore - viem version type mismatch
                        collectionName = await publicClient.readContract({
                          address: collectionAddress as `0x${string}`,
                          abi: [{
                            inputs: [],
                            name: 'name',
                            outputs: [{ name: '', type: 'string' }],
                            stateMutability: 'view',
                            type: 'function',
                          }],
                          functionName: 'name',
                        } as any) as string;
                      } catch (e) {}
                      
                      // Insert into nft_metadata
                      const { error: upsertError } = await supabase
                        .from('nft_metadata')
                        .upsert({
                          collection_address: collectionAddress.toLowerCase(),
                          token_id: Number(tokenId),
                          owner_address: to.toLowerCase(),
                          name: metadata.name || `${collectionName} #${tokenId}`,
                          description: metadata.description || '',
                          image_url: imageUrl || '',
                          metadata_uri: tokenURI,
                          attributes: metadata.attributes || [],
                          is_listed: false,
                          last_synced_at: new Date().toISOString(),
                          chain_id: currentChainId || 1625,
                        }, {
                          onConflict: 'collection_address,token_id',
                        });
                      
                      if (upsertError) {
                        DEBUG && console.error(`   ❌ Error syncing mint to nft_metadata:`, upsertError);
                        transferSyncStats.errors++;
                      } else {
                        DEBUG && console.log(`   ✅ Synced mint ${collectionAddress}/${tokenId} to nft_metadata`);
                        transferSyncStats.success++;
                        
                        // Record mint activity (with deduplication)
                        const minterId = await getUserIdFromWallet(to);
                        const mintExists = await activityExists('mint', collectionAddress.toLowerCase(), tokenId.toString(), log.transactionHash);
                        
                        if (!mintExists) {
                          // Auto-create user if not exists (handles minters who haven't visited site yet)
                          let actualMinterId = minterId;
                          if (!actualMinterId) {
                            const displayName = `User ${to.toLowerCase().slice(0, 6)}...${to.toLowerCase().slice(-4)}`;
                            const { data: newUser } = await supabase
                              .from('users')
                              .insert({ 
                                wallet_address: to.toLowerCase(),
                                display_name: displayName,
                                bio: '',
                                avatar_url: '',
                                is_verified_creator: false,
                                galxe_passport_verified: false,
                                profile_completed: false
                              })
                              .select('id')
                              .single();
                            actualMinterId = newUser?.id || null;
                          }
                          
                          if (actualMinterId) {
                            const { error: mintInsertError } = await (supabase.from('activities') as any).insert({
                              activity_type: 'mint',
                              user_id: actualMinterId,
                              from_address: to.toLowerCase(),
                              collection_address: collectionAddress.toLowerCase(),
                              token_id: Number(tokenId),
                              nft_name: metadata.name || `${collectionName} #${tokenId}`,
                              nft_image_url: imageUrl || '',
                              transaction_hash: log.transactionHash,
                              data_source: 'blockchain',
                              is_read: false,
                              created_at: new Date().toISOString(),
                              currency: 'G',
                            });
                            
                            if (!mintInsertError) {
                              DEBUG && console.log(`   📧 Created mint activity for ${to}`);
                            } else {
                              DEBUG && console.log(`   ⚠️ Failed to insert mint activity:`, mintInsertError.message);
                            }
                          }
                        } else {
                          DEBUG && console.log(`   ⏭️ Skipping mint activity - already exists`);
                        }
                      }
                    } catch (e) {
                      DEBUG && console.error(`   ❌ Error processing mint metadata:`, e);
                      transferSyncStats.errors++;
                    }
                  } else {
                    // Already exists, just update owner
                    await supabase
                      .from('nft_metadata')
                      .update({ owner_address: to.toLowerCase() })
                      .eq('collection_address', collectionAddress.toLowerCase())
                      .eq('token_id', Number(tokenId));
                    
                    // Still record mint activity even if metadata existed (deduplication will prevent duplicates)
                    const minterId = await getUserIdFromWallet(to);
                    const mintExists = await activityExists('mint', collectionAddress.toLowerCase(), tokenId.toString(), log.transactionHash);
                    
                    if (!mintExists) {
                      let actualMinterId = minterId;
                      if (!actualMinterId) {
                        const displayName = `User ${to.toLowerCase().slice(0, 6)}...${to.toLowerCase().slice(-4)}`;
                        const { data: newUser } = await supabase
                          .from('users')
                          .insert({ 
                            wallet_address: to.toLowerCase(),
                            display_name: displayName,
                            bio: '',
                            avatar_url: '',
                            is_verified_creator: false,
                            galxe_passport_verified: false,
                            profile_completed: false
                          })
                          .select('id')
                          .single();
                        actualMinterId = newUser?.id || null;
                      }
                      
                      if (actualMinterId) {
                        const { error: mintInsertError } = await (supabase.from('activities') as any).insert({
                          activity_type: 'mint',
                          user_id: actualMinterId,
                          from_address: to.toLowerCase(),
                          collection_address: collectionAddress.toLowerCase(),
                          token_id: Number(tokenId),
                          transaction_hash: log.transactionHash,
                          data_source: 'blockchain',
                          is_read: false,
                          created_at: new Date().toISOString(),
                          currency: 'G',
                        });
                        
                        if (!mintInsertError) {
                          DEBUG && console.log(`   📧 Created mint activity for ${to} (metadata existed)`);
                        }
                      }
                    }
                    
                    transferSyncStats.skipped++;
                  }
                  continue;
                }

                // Update indexer with new owner
                const result = await updateIndexerOwnership({
                  collection: collectionAddress.toLowerCase(),
                  tokenId: String(tokenId),
                  from: from.toLowerCase(),
                  to: to.toLowerCase(),
                  txHash: log.transactionHash,
                  blockNumber: Number(log.blockNumber),
                });

                if (result.success) {
                  transferSyncStats.success++;
                } else {
                  DEBUG && console.warn(`⚠️ [TRANSFER SYNC] Failed to update indexer for ${collectionAddress}/${tokenId}:`, result.error);
                  transferSyncStats.errors++;
                }
              } catch (error) {
                DEBUG && console.error('❌ [TRANSFER SYNC] Error processing Transfer event:', error);
                transferSyncStats.errors++;
              }
            }

            DEBUG && console.log(`✅ [TRANSFER SYNC] Complete: ${transferSyncStats.success} updated, ${transferSyncStats.errors} errors, ${transferSyncStats.skipped} skipped (mints)`);
          } catch (error) {
            DEBUG && console.error('❌ [TRANSFER SYNC] Failed to fetch Transfer events:', error);
          }
        }

        // Update state
        stateRef.current.lastProcessedBlock = toBlock;
        stateRef.current.transferSyncStats = transferSyncStats;
        localStorage.setItem('marketplace_indexer_last_block', toBlock.toString());

        const totalEvents = stats.listed + stats.sold + stats.canceled + stats.auctions;
        if (totalEvents > 0) {
          DEBUG && console.log(`✅ [MARKETPLACE INDEXER] Processed ${totalEvents} marketplace events (both OpenMarket + Lumio):`, stats);
          DEBUG && console.log(`📍 [MARKETPLACE INDEXER] Progress saved: Now at block ${toBlock.toString()}`);
          
          // Invalidate relevant queries to refresh UI
          queryClient.invalidateQueries({ queryKey: ['external-marketplace-items'] });
          queryClient.invalidateQueries({ queryKey: ['marketplace-listings-fast'] });
          queryClient.invalidateQueries({ queryKey: ['marketplace-items'] });
          queryClient.invalidateQueries({ queryKey: ['collection-stats'] });
          queryClient.invalidateQueries({ queryKey: ['activities'] });
        } else {
          DEBUG && console.log('📭 [MARKETPLACE INDEXER] No new marketplace events found');
          DEBUG && console.log(`📍 [MARKETPLACE INDEXER] Progress saved: Now at block ${toBlock.toString()}`);
        }

        // Update floor prices for affected collections (both marketplaces)
        const affectedCollections = new Set([
          // External marketplace (OpenMarket)
          ...listedLogs.map(l => (l.args as any).token?.toLowerCase()),
          ...soldLogs.map(l => (l.args as any).token?.toLowerCase()),
          // Lumio marketplace
          ...lumioListedLogs.map(l => (l.args as any).collection?.toLowerCase()),
          ...lumioSoldLogs.map(l => (l.args as any).collection?.toLowerCase()),
          ...lumioDelistedLogs.map(l => (l.args as any).collection?.toLowerCase()),
        ].filter(Boolean));

        if (affectedCollections.size > 0) {
          DEBUG && console.log(`📊 Updating floor prices for ${affectedCollections.size} collections...`);
          for (const collection of affectedCollections) {
            queryClient.invalidateQueries({ 
              queryKey: ['collection-floor-price', collection] 
            });
          }
        }

      } catch (error) {
        DEBUG && console.error('❌ Marketplace event listener error:', error);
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
    transferSyncEnabled: stateRef.current.transferSyncEnabled,
    transferSyncStats: stateRef.current.transferSyncStats,
    setTransferSyncEnabled: (enabled: boolean) => {
      stateRef.current.transferSyncEnabled = enabled;
      DEBUG && console.log(`🔄 [TRANSFER SYNC] ${enabled ? 'Enabled' : 'Disabled'}`);
    },
  };
}
