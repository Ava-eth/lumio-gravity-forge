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
      
      console.log('🎧 [MARKETPLACE INDEXER] Initialized at block:', stateRef.current.lastProcessedBlock.toString());
      console.log('🎧 [MARKETPLACE INDEXER] Current block:', currentBlock.toString());
      console.log('🎧 [MARKETPLACE INDEXER] Will scan immediately, then every 2 minutes');
      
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
        const toBlock = currentBlock; // Scan all the way to current block

        if (fromBlock > toBlock) {
          console.log('✅ Already synced to latest block');
          stateRef.current.isProcessing = false;
          return;
        }

        console.log(`🔍 [MARKETPLACE INDEXER] Scanning blocks ${fromBlock} to ${toBlock} for marketplace events (${Number(toBlock - fromBlock) + 1} blocks)...`);

        // Fetch all marketplace events in parallel (using actual TheOpenMarket event signatures)
        const [listedLogs, soldLogs, canceledLogs, auctionCreatedLogs] = await Promise.all([
          publicClient.getLogs({
            address: OPEN_MARKET_CONFIG.address,
            event: parseAbiItem('event Listed(address indexed seller, address indexed token, uint256 indexed tokenId, address payToken, uint256 pricePerUnit, uint256 amount, uint256 expiresAt)'),
            fromBlock,
            toBlock,
          }),
          publicClient.getLogs({
            address: OPEN_MARKET_CONFIG.address,
            event: parseAbiItem('event Bought(uint256 indexed listId, address indexed buyer, uint256 amount)'),
            fromBlock,
            toBlock,
          }),
          publicClient.getLogs({
            address: OPEN_MARKET_CONFIG.address,
            event: parseAbiItem('event Canceled(address indexed seller, uint256 indexed listId)'),
            fromBlock,
            toBlock,
          }),
          publicClient.getLogs({
            address: OPEN_MARKET_CONFIG.address,
            event: parseAbiItem('event AuctionCreated(address indexed seller, uint256 indexed auctionId, address indexed token, uint256 tokenId, uint256 minBid, uint256 endTime, uint256 amount)'),
            fromBlock,
            toBlock,
          }),
        ]);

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
            
            // Check if this event is newer than existing data
            const { data: existing } = await (supabase
              .from('external_marketplace_items') as any)
              .select('block_number')
              .eq('collection_address', token.toLowerCase())
              .eq('token_id', tokenId.toString())
              .single();
            
            // Only update if this event is newer (higher block number) or doesn't exist
            if (!existing || Number(log.blockNumber) > (existing.block_number || 0)) {
              console.log(`🔄 BEFORE UPSERT - Token ${token}/${tokenId} - Existing:`, existing, 'New block:', log.blockNumber);
              
              // Query contract to find the listId using sellerListings mapping
              // Note: sellerListings returns uint256[] but Solidity's getter requires index parameter
              let listId: number | null = null;
              
              try {
                // Try to access up to 10 array indices (most NFTs have 1-3 listings)
                const sellerListingsArray: bigint[] = [];
                for (let idx = 0; idx < 10; idx++) {
                  try {
                    const listingId = await publicClient.readContract({
                      address: OPEN_MARKET_CONFIG.address as `0x${string}`,
                      abi: OPEN_MARKET_CONFIG.abi,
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
                
                console.log(`   📋 Found ${sellerListingsArray.length} listing(s) for ${token}/${tokenId}`);
                
                // Find the most recent active listing that matches this event
                for (let i = sellerListingsArray.length - 1; i >= 0; i--) {
                  const currentListId = sellerListingsArray[i];
                  
                  try {
                    const listing = await publicClient.readContract({
                      address: OPEN_MARKET_CONFIG.address as `0x${string}`,
                      abi: OPEN_MARKET_CONFIG.abi,
                      functionName: 'listings',
                      args: [currentListId],
                    }) as any;
                    
                    // Match by price and expiry
                    if (listing.pricePerUnit === pricePerUnit && listing.expiresAt === expiresAt) {
                      listId = Number(currentListId);
                      console.log(`   ✅ Matched to listId: ${listId}`);
                      break;
                    }
                  } catch (e) {
                    continue;
                  }
                }
                
                if (!listId && sellerListingsArray.length > 0) {
                  listId = Number(sellerListingsArray[sellerListingsArray.length - 1]);
                  console.log(`   ⚠️ Using newest listId as fallback: ${listId}`);
                }
              } catch (contractError) {
                console.error(`   ❌ Error querying contract for listId:`, contractError);
              }
              
              const { error: upsertError } = await (supabase.from('external_marketplace_items') as any).upsert({
                collection_address: token.toLowerCase(),
                token_id: tokenId.toString(),
                price: formatEther(pricePerUnit),
                listing_type: 'fixed',
                listing_status: 'active',
                seller_address: seller.toLowerCase(),
                marketplace_name: 'openmarket',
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
                console.error(`❌ UPSERT ERROR for Listed:`, upsertError);
                throw upsertError;
              }

              // Verify the update
              const { data: afterUpdate } = await (supabase
                .from('external_marketplace_items') as any)
                .from('external_marketplace_items')
                .select('is_active, listing_status, block_number')
                .eq('collection_address', token.toLowerCase())
                .eq('token_id', tokenId.toString())
                .single();
              
              console.log(`✅ AFTER UPSERT - Listed ${token}/${tokenId}:`, afterUpdate);

              // Record activity and notify seller
              const sellerId = await getUserIdFromWallet(seller);
              await (supabase.from('activities') as any).insert({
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

              stats.listed++;
            }
          } catch (error) {
            console.error('❌ Error processing Listed:', error);
            stats.errors++;
          }
        }

        // Process AuctionCreated events
        for (const log of auctionCreatedLogs) {
          try {
            const { seller, token, tokenId, minBid } = log.args as any;
            
            // Check if this event is newer than existing data
            const { data: existing } = await (supabase
              .from('external_marketplace_items') as any)
              .from('external_marketplace_items')
              .select('block_number')
              .eq('collection_address', token.toLowerCase())
              .eq('token_id', tokenId.toString())
              .single();
            
            // Only update if this event is newer or doesn't exist
            if (!existing || Number(log.blockNumber) > (existing.block_number || 0)) {
              console.log(`🔄 BEFORE UPSERT - Auction ${token}/${tokenId} - Existing:`, existing, 'New block:', log.blockNumber);
              
              const { error: upsertError } = await (supabase.from('external_marketplace_items') as any).upsert({
                collection_address: token.toLowerCase(),
                token_id: tokenId.toString(),
                price: formatEther(minBid),
                listing_type: 'auction',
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

              if (upsertError) {
                console.error(`❌ UPSERT ERROR for Auction:`, upsertError);
                throw upsertError;
              }

              // Verify the update
              const { data: afterUpdate } = await (supabase
                .from('external_marketplace_items') as any)
                .from('external_marketplace_items')
                .select('is_active, listing_status, block_number')
                .eq('collection_address', token.toLowerCase())
                .eq('token_id', tokenId.toString())
                .single();
              
              console.log(`✅ AFTER UPSERT - Auction ${token}/${tokenId}:`, afterUpdate);

              stats.auctions++;
            }
          } catch (error) {
            console.error('❌ Error processing AuctionCreated:', error);
            stats.errors++;
          }
        }

        // Process Bought events (purchases)
        for (const log of soldLogs) {
          try {
            const { listId, buyer, amount } = log.args as any;
            
            console.log(`💰 Processing Bought event: ListID ${listId}, Buyer ${buyer}`);
            
            // Query contract to get listing details
            let seller, token, tokenId, totalPrice;
            
            try {
              const listing = await publicClient.readContract({
                address: OPEN_MARKET_CONFIG.address as `0x${string}`,
                abi: OPEN_MARKET_CONFIG.abi,
                functionName: 'listings',
                args: [listId],
              }) as any;
              
              if (listing && listing.token && listing.token !== '0x0000000000000000000000000000000000000000') {
                seller = listing.seller;
                token = listing.token;
                tokenId = listing.tokenId;
                totalPrice = listing.pricePerUnit * amount; // Calculate total from price per unit
                
                console.log(`   📦 Found listing details: ${token}/${tokenId}, Seller: ${seller}`);
              } else {
                // Listing was already deleted (already processed or canceled)
                console.log(`   ⚠️ Listing ${listId} was deleted from contract (already processed)`);
                
                // Try to find it in our database by list_id
                const { data: dbListing } = await (supabase
                  .from('external_marketplace_items') as any)
                  .select('*')
                  .eq('list_id', Number(listId))
                  .eq('is_active', true)
                  .single();
                
                if (dbListing) {
                  seller = dbListing.seller_address;
                  token = dbListing.collection_address;
                  tokenId = dbListing.token_id;
                  totalPrice = parseFloat(dbListing.price) * Number(amount);
                  
                  console.log(`   ✅ Found in database: ${token}/${tokenId}`);
                } else {
                  console.log(`   ❌ Could not find listing ${listId} in database either`);
                  continue;
                }
              }
            } catch (error) {
              console.error(`   ❌ Error querying listing ${listId}:`, error);
              continue;
            }
            
            // Check if this event is newer than existing data
            const { data: existing } = await (supabase
              .from('external_marketplace_items') as any)
              .select('block_number')
              .eq('collection_address', token.toLowerCase())
              .eq('token_id', tokenId.toString())
              .single();
            
            // Only update if this event is newer or doesn't exist
            if (!existing || Number(log.blockNumber) > (existing.block_number || 0)) {
              console.log(`🔄 BEFORE UPDATE - Bought ${token}/${tokenId} - Existing:`, existing, 'New block:', log.blockNumber);
              
              // Mark listing as inactive
              const { error: updateError } = await (supabase
                .from('external_marketplace_items') as any)
                .from('external_marketplace_items')
                .update({ 
                  is_active: false,
                  listing_status: 'sold',
                  buyer_address: buyer.toLowerCase(),
                  block_number: Number(log.blockNumber),
                  updated_at: new Date().toISOString(),
                })
                .eq('collection_address', token.toLowerCase())
                .eq('token_id', tokenId.toString());

              if (updateError) {
                console.error(`❌ UPDATE ERROR for Bought:`, updateError);
                throw updateError;
              }

              // Verify the update
              const { data: afterUpdate } = await (supabase
                .from('external_marketplace_items') as any)
                .from('external_marketplace_items')
                .select('is_active, listing_status, block_number')
                .eq('collection_address', token.toLowerCase())
                .eq('token_id', tokenId.toString())
                .single();
              
              console.log(`✅ AFTER UPDATE - Bought ${token}/${tokenId}:`, afterUpdate);

              // Record sale activity - notify seller (their NFT was sold)
              const sellerId = await getUserIdFromWallet(seller);
              await (supabase.from('activities') as any).insert({
                activity_type: 'sale',
                user_id: sellerId,
                collection_address: token.toLowerCase(),
                token_id: tokenId.toString(),
                seller_address: seller.toLowerCase(),
                buyer_address: buyer.toLowerCase(),
                price: formatEther(totalPrice),
                transaction_hash: log.transactionHash,
                data_source: 'blockchain',
                is_read: false, // Notify seller their NFT was sold
                created_at: new Date().toISOString(),
              });

              // Record purchase activity - notify buyer (they bought an NFT)
              const buyerId = await getUserIdFromWallet(buyer);
              await (supabase.from('activities') as any).insert({
                activity_type: 'purchase',
                user_id: buyerId,
                collection_address: token.toLowerCase(),
                token_id: tokenId.toString(),
                seller_address: seller.toLowerCase(),
                buyer_address: buyer.toLowerCase(),
                price: formatEther(totalPrice),
                transaction_hash: log.transactionHash,
                data_source: 'blockchain',
                is_read: false, // Notify buyer of their purchase
                created_at: new Date().toISOString(),
              });

              stats.sold++;
            }
          } catch (error) {
            console.error('❌ Error processing Bought:', error);
            stats.errors++;
          }
        }

        // Process Canceled events
        for (const log of canceledLogs) {
          try {
            const { seller, listId } = log.args as any;
            
            console.log(`🗑️ Processing Canceled event: listId=${listId}, seller=${seller}, block=${log.blockNumber}`);
            
            // Query the contract to get the exact NFT that was canceled
            let canceledCollection: string | null = null;
            let canceledTokenId: string | null = null;
            
            try {
              const listingData = await (publicClient.readContract as any)({
                address: OPEN_MARKET_CONFIG.address,
                abi: OPEN_MARKET_CONFIG.abi,
                functionName: 'listings',
                args: [listId],
              });
              
              console.log(`📋 Contract returned for listId ${listId}:`, listingData);
              
              // Check if listing data is valid (not deleted)
              // If deleted, contract returns zero address
              if (listingData && listingData.token && listingData.token !== '0x0000000000000000000000000000000000000000' && listingData.tokenId !== undefined) {
                canceledCollection = listingData.token.toLowerCase();
                canceledTokenId = listingData.tokenId.toString();
                console.log(`📍 Canceled listId ${listId} maps to: ${canceledCollection} #${canceledTokenId}`);
              } else {
                console.warn(`⚠️ Listing ${listId} already deleted from contract (zero address returned)`);
              }
            } catch (contractError) {
              console.warn(`⚠️ Could not query listing ${listId} from contract:`, contractError);
            }
            
            if (canceledCollection && canceledTokenId) {
              // We know exactly which NFT was canceled - update only that one
              const { data: existing } = await supabase
                .from('external_marketplace_items')
                .select('block_number, is_active, listing_status')
                .eq('collection_address', canceledCollection)
                .eq('token_id', canceledTokenId)
                .single();
              
              console.log(`📊 Existing data: block=${existing?.block_number}, is_active=${existing?.is_active}, status=${existing?.listing_status}`);
              console.log(`🔍 Event block: ${log.blockNumber}, Will update: ${!existing || Number(log.blockNumber) > (existing.block_number || 0)}`);
              
              // Only cancel if this event is newer than existing data
              if (!existing || Number(log.blockNumber) > (existing.block_number || 0)) {
                console.log(`🔄 BEFORE UPDATE - Cancel ${canceledCollection}/${canceledTokenId} - Existing:`, existing, 'New block:', log.blockNumber);
                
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
                  console.error(`❌ Update ERROR:`, updateError);
                  throw updateError;
                }

                console.log(`✅ UPDATE SUCCESS! Result:`, updateResult);
                
                // Verify the actual database state
                const { data: verification } = await supabase
                  .from('external_marketplace_items')
                  .select('is_active, listing_status, block_number, updated_at')
                  .eq('collection_address', canceledCollection)
                  .eq('token_id', canceledTokenId)
                  .single();
                
                console.log(`🔍 VERIFIED STATE after cancel: ${canceledCollection}/#${canceledTokenId}:`, verification);

                // Record delist activity and notify seller
                const sellerId = await getUserIdFromWallet(seller);
                await (supabase.from('activities') as any).insert({
                  activity_type: 'delist',
                  user_id: sellerId,
                  collection_address: canceledCollection,
                  token_id: canceledTokenId,
                  seller_address: seller.toLowerCase(),
                  transaction_hash: log.transactionHash,
                  data_source: 'blockchain',
                  is_read: true, // Don't notify for own delisting
                  created_at: new Date().toISOString(),
                });

                stats.canceled++;
              }
            } else {
              // Fallback: If we couldn't determine the exact NFT, cancel all seller's active listings
              // that are older than this cancel event (old behavior)
              console.warn(`⚠️ Falling back to canceling all active listings for seller ${seller}`);
              
              const { data: activeListings } = await (supabase
                .from('external_marketplace_items') as any)
                .from('external_marketplace_items')
                .select('collection_address, token_id, block_number')
                .eq('seller_address', seller.toLowerCase())
                .eq('is_active', true);
              
              if (activeListings && activeListings.length > 0) {
                for (const listing of activeListings) {
                  if (Number(log.blockNumber) > (listing.block_number || 0)) {
                    const { error: updateError } = await (supabase
                      .from('external_marketplace_items') as any)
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
                      console.error(`❌ Failed to cancel listing ${listing.collection_address}/#${listing.token_id}:`, updateError);
                      continue; // Skip to next listing
                    }

                    console.log(`✅ Cancelled (fallback): ${listing.collection_address}/#${listing.token_id} at block ${log.blockNumber}`);

                    // Record delist activity
                    await (supabase.from('activities') as any).insert({
                      activity_type: 'delist',
                      collection_address: listing.collection_address,
                      token_id: listing.token_id,
                      seller_address: seller.toLowerCase(),
                      transaction_hash: log.transactionHash,
                      data_source: 'blockchain',
                      created_at: new Date().toISOString(),
                    });

                    stats.canceled++;
                  }
                }
              }
            }
          } catch (error) {
            console.error('❌ Error processing Canceled:', error);
            stats.errors++;
          }
        }

        // Update state
        stateRef.current.lastProcessedBlock = toBlock;
        localStorage.setItem('marketplace_indexer_last_block', toBlock.toString());

        const totalEvents = stats.listed + stats.sold + stats.canceled + stats.auctions;
        if (totalEvents > 0) {
          console.log(`✅ [MARKETPLACE INDEXER] Processed ${totalEvents} marketplace events:`, stats);
          console.log(`📍 [MARKETPLACE INDEXER] Progress saved: Now at block ${toBlock.toString()}`);
          
          // Invalidate relevant queries to refresh UI
          queryClient.invalidateQueries({ queryKey: ['external-marketplace-items'] });
          queryClient.invalidateQueries({ queryKey: ['collection-stats'] });
          queryClient.invalidateQueries({ queryKey: ['activities'] });
        } else {
          console.log('📭 [MARKETPLACE INDEXER] No new marketplace events found');
          console.log(`📍 [MARKETPLACE INDEXER] Progress saved: Now at block ${toBlock.toString()}`);
        }

        // Update floor prices for affected collections
        const affectedCollections = new Set([
          ...listedLogs.map(l => (l.args as any).token?.toLowerCase()),
          ...soldLogs.map(l => (l.args as any).token?.toLowerCase()),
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
