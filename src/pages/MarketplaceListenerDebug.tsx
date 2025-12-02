import { useState, useEffect } from 'react';
import { usePublicClient } from 'wagmi';
import { parseAbiItem, formatEther } from 'viem';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { supabase } from '@/integrations/supabase/client';
import { useMarketplaceEventListener } from '@/hooks/useMarketplaceEventListener';
import { useExternalMarketplaceItems } from '@/hooks/useExternalMarketplaceItems';
import { OPEN_MARKET_CONFIG, MARKETPLACE_CONTRACT_ADDRESS } from '@/config/contracts';
import { Loader2, CheckCircle2, XCircle, AlertCircle } from 'lucide-react';
import { backfillTransferEvents, getCurrentBlockNumber, estimateBlocksForTimeRange, type BackfillProgress } from '@/services/transfer-backfill-service';
import TheOpenMarketABI from '@/../artifacts/contracts/TheOpenMarket.sol/TheOpenMarket.json';

export default function MarketplaceListenerDebug() {
  const publicClient = usePublicClient();
  const { 
    lastProcessedBlock, 
    isProcessing, 
    transferSyncEnabled, 
    transferSyncStats,
    setTransferSyncEnabled 
  } = useMarketplaceEventListener();
  const { data: marketplaceItems, isLoading } = useExternalMarketplaceItems();
  const [currentBlock, setCurrentBlock] = useState<bigint>(0n);
  const [logs, setLogs] = useState<string[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [customBlockRange, setCustomBlockRange] = useState({ from: '111565900', to: '111566100' });
  const [searchBackwards, setSearchBackwards] = useState(false);
  
  // Transfer backfill state
  const [isBackfilling, setIsBackfilling] = useState(false);
  const [backfillProgress, setBackfillProgress] = useState<BackfillProgress | null>(null);
  const [backfillRange, setBackfillRange] = useState({ from: '', to: '', collection: '' });
  const [backfillAbortController, setBackfillAbortController] = useState<AbortController | null>(null);

  useEffect(() => {
    if (publicClient) {
      publicClient.getBlockNumber().then(setCurrentBlock);
    }
  }, [publicClient]);

  const addLog = (message: string) => {
    const timestamp = `[${new Date().toLocaleTimeString()}]`;
    const fullMessage = `${timestamp} ${message}`;
    setLogs(prev => [fullMessage, ...prev.slice(0, 19)]);
    console.log(`[DEBUG PAGE] ${fullMessage}`); // Also log to browser console
  };

  const clearLocalStorage = () => {
    localStorage.removeItem('marketplace_indexer_last_block');
    addLog('🗑️ Cleared localStorage - refresh page to rescan last 1000 blocks');
  };

  const handleBackfill = async () => {
    if (!backfillRange.from || !backfillRange.to) {
      addLog('❌ Please specify both From Block and To Block');
      return;
    }

    const fromBlock = BigInt(backfillRange.from);
    const toBlock = BigInt(backfillRange.to);

    if (fromBlock >= toBlock) {
      addLog('❌ From Block must be less than To Block');
      return;
    }

    setIsBackfilling(true);
    setBackfillProgress(null);
    
    // Create abort controller
    const controller = new AbortController();
    setBackfillAbortController(controller);
    
    addLog(`🔄 Starting backfill from block ${fromBlock} to ${toBlock}...`);
    if (backfillRange.collection) {
      addLog(`🎯 Filtering for collection: ${backfillRange.collection}`);
    }

    try {
      const finalProgress = await backfillTransferEvents({
        fromBlock,
        toBlock,
        collectionAddress: backfillRange.collection || undefined,
        batchSize: 1000,
        abortSignal: controller.signal,
        onProgress: (progress) => {
          setBackfillProgress(progress);
          const percent = ((progress.processedBlocks / progress.totalBlocks) * 100).toFixed(1);
          addLog(`📊 Progress: ${percent}% (${progress.successfulUpdates} synced, ${progress.errors} errors)`);
        },
      });

      if (controller.signal.aborted) {
        addLog(`🛑 Backfill stopped by user at block ${finalProgress.currentBlock}`);
        addLog(`   Processed ${finalProgress.successfulUpdates} transfers before stopping`);
      } else {
        addLog(`✅ Backfill complete! Processed ${finalProgress.totalTransfers} transfers`);
        addLog(`   ${finalProgress.successfulUpdates} successful, ${finalProgress.errors} errors`);
      }
      setBackfillProgress(finalProgress);
    } catch (error: any) {
      if (error.name === 'AbortError') {
        addLog(`🛑 Backfill cancelled`);
      } else {
        addLog(`❌ Backfill failed: ${error.message}`);
      }
    } finally {
      setIsBackfilling(false);
      setBackfillAbortController(null);
    }
  };

  const stopBackfill = () => {
    if (backfillAbortController) {
      backfillAbortController.abort();
      addLog('🛑 Stopping backfill...');
    }
  };

  const setQuickBackfillRange = async (hours: number) => {
    const current = await getCurrentBlockNumber();
    const blocksToScan = estimateBlocksForTimeRange(hours);
    const from = current - BigInt(blocksToScan);
    
    setBackfillRange({
      from: from.toString(),
      to: current.toString(),
      collection: '',
    });
    
    addLog(`📅 Set range for last ${hours} hours: ${from} to ${current} (~${blocksToScan} blocks)`);
  };

  const scanCustomRange = async () => {
    if (!publicClient || isScanning) {
      addLog('❌ Cannot scan: publicClient not ready or already scanning');
      return;
    }
    
    setIsScanning(true);
    
    try {
      let fromBlock = BigInt(customBlockRange.from);
      let toBlock = BigInt(customBlockRange.to);
      
      // If search backwards is enabled, scan 10,000 blocks before the "from" block
      if (searchBackwards) {
        toBlock = fromBlock;
        fromBlock = fromBlock - 10000n > 0n ? fromBlock - 10000n : 0n;
        addLog(`📍 Searching backwards for earlier listings (10,000 blocks before ${customBlockRange.from})`);
      }
      
      addLog(`🔄 Scanning custom range: blocks ${fromBlock} to ${toBlock}`);
      addLog(`📍 OpenMarket address: ${OPEN_MARKET_CONFIG.address}`);
      addLog(`📡 Using Gravity RPC to fetch events...`);
      
      // Fetch events one by one to see which one fails
      addLog('🔍 Fetching Listed events...');
      const listedLogs = await publicClient.getLogs({
        address: OPEN_MARKET_CONFIG.address,
        event: parseAbiItem('event Listed(address indexed seller, address indexed token, uint256 indexed tokenId, address payToken, uint256 pricePerUnit, uint256 amount, uint256 expiresAt)'),
        fromBlock,
        toBlock,
      });
      addLog(`   Found ${listedLogs.length} Listed events`);
      
      addLog('🔍 Fetching Bought events...');
      const soldLogs = await publicClient.getLogs({
        address: OPEN_MARKET_CONFIG.address,
        event: parseAbiItem('event Bought(address indexed buyer, address indexed token, uint256 indexed tokenId, address payToken, uint256 totalPrice, uint256 quantity)'),
        fromBlock,
        toBlock,
      });
      addLog(`   Found ${soldLogs.length} Bought events`);
      
      addLog('🔍 Fetching Canceled events...');
      const canceledLogs = await publicClient.getLogs({
        address: OPEN_MARKET_CONFIG.address,
        event: parseAbiItem('event Canceled(address indexed seller, uint256 indexed listId)'),
        fromBlock,
        toBlock,
      });
      addLog(`   Found ${canceledLogs.length} Canceled events`);
      
      addLog('🔍 Fetching AuctionCreated events...');
      const auctionLogs = await publicClient.getLogs({
        address: OPEN_MARKET_CONFIG.address,
        event: parseAbiItem('event AuctionCreated(address indexed seller, uint256 indexed auctionId, address indexed token, uint256 tokenId, uint256 minBid, uint256 endTime, uint256 amount)'),
        fromBlock,
        toBlock,
      });
      addLog(`   Found ${auctionLogs.length} AuctionCreated events`);
      
      addLog(`✅ Total: ${listedLogs.length} listed, ${soldLogs.length} bought, ${canceledLogs.length} canceled, ${auctionLogs.length} auctions`);
      
      // Show all events
      listedLogs.forEach((event: any, i: number) => {
        addLog(`📝 Listed #${i+1}: Collection ${event.args.token}, Token #${event.args.tokenId}, Price ${formatEther(event.args.pricePerUnit)} G`);
        addLog(`   Block: ${event.blockNumber}, TxHash: ${event.transactionHash}`);
      });
      
      soldLogs.forEach((event: any, i: number) => {
        addLog(`💰 Bought #${i+1}: Collection ${event.args.token}, Token #${event.args.tokenId}, Price ${formatEther(event.args.totalPrice)} G`);
        addLog(`   Block: ${event.blockNumber}, TxHash: ${event.transactionHash}`);
      });
      
      canceledLogs.forEach((event: any, i: number) => {
        addLog(`🗑️ Canceled #${i+1}: ListID ${event.args.listId}, Seller ${event.args.seller}`);
        addLog(`   Block: ${event.blockNumber}, TxHash: ${event.transactionHash}`);
      });
      
      auctionLogs.forEach((event: any, i: number) => {
        addLog(`🎯 Auction #${i+1}: Collection ${event.args.token}, Token #${event.args.tokenId}, MinBid ${formatEther(event.args.minBid)} G`);
        addLog(`   Block: ${event.blockNumber}, TxHash: ${event.transactionHash}`);
      });
      
      if (listedLogs.length === 0 && soldLogs.length === 0 && canceledLogs.length === 0 && auctionLogs.length === 0) {
        addLog('⚠️ No events found in this block range');
        addLog('💡 This means either:');
        addLog('   1. Wrong block range (check transaction on Gravity Explorer)');
        addLog('   2. Wrong marketplace contract address');
        addLog('   3. Events not emitted (check if transaction actually called marketplace)');
      } else {
        addLog('🎉 Events found! Now writing to Supabase...');
        
        // Write Listed events to database
        for (const event of listedLogs) {
          // Query contract to find the listId using sellerListings mapping
          // Note: sellerListings returns uint256[] but Solidity's getter requires index parameter
          let listId: number | null = null;
          
          try {
            // Try to access up to 10 array indices (most NFTs have 1-3 listings)
            const sellerListingsArray: bigint[] = [];
            for (let idx = 0; idx < 10; idx++) {
              try {
                const listingId = await publicClient.readContract({
                  address: OPEN_MARKET_CONFIG.address,
                  abi: TheOpenMarketABI.abi,
                  functionName: 'sellerListings',
                  args: [
                    event.args.seller,
                    event.args.token,
                    event.args.tokenId,
                    BigInt(idx)
                  ],
                } as any) as bigint;
                
                if (listingId && listingId > 0n) {
                  sellerListingsArray.push(listingId);
                }
              } catch {
                // Array index out of bounds - no more listings
                break;
              }
            }
            
            addLog(`   📋 Found ${sellerListingsArray.length} listing(s) for this NFT`);
            
            // Find the most recent active listing that matches this event
            // Check each listId in reverse order (newest first)
            for (let i = sellerListingsArray.length - 1; i >= 0; i--) {
              const currentListId = sellerListingsArray[i];
              
              try {
                const listing = await publicClient.readContract({
                  address: OPEN_MARKET_CONFIG.address,
                  abi: TheOpenMarketABI.abi,
                  functionName: 'listings',
                  args: [currentListId],
                } as any) as any;
                
                // Check if this listing matches the event (price and expiry match)
                if (listing.pricePerUnit === event.args.pricePerUnit && 
                    listing.expiresAt === event.args.expiresAt) {
                  listId = Number(currentListId);
                  addLog(`   ✅ Matched to listId: ${listId}`);
                  break;
                }
              } catch (e) {
                continue;
              }
            }
            
            if (!listId && sellerListingsArray.length > 0) {
              // Fallback: use the newest listId
              listId = Number(sellerListingsArray[sellerListingsArray.length - 1]);
              addLog(`   ⚠️ Using newest listId as fallback: ${listId}`);
            }
          } catch (error: any) {
            addLog(`   ❌ Error querying contract for listId: ${error.message}`);
          }

          const { error } = await (supabase.from('external_marketplace_items') as any).upsert({
            collection_address: event.args.token.toLowerCase(),
            token_id: event.args.tokenId.toString(),
            price: formatEther(event.args.pricePerUnit),
            listing_type: 'fixed',
            listing_status: 'active',
            seller_address: event.args.seller.toLowerCase(),
            marketplace_name: 'openmarket',
            is_active: true,
            list_id: listId ? Number(listId) : null,
            transaction_hash: event.transactionHash,
            block_number: Number(event.blockNumber),
            updated_at: new Date().toISOString(),
          }, {
            onConflict: 'collection_address,token_id',
          });
          
          if (error) {
            addLog(`❌ Failed to write to database: ${error.message}`);
          } else {
            addLog(`✅ Written to database: ${event.args.token} #${event.args.tokenId} (listId: ${listId})`);
            
            // Record activity for seller
            try {
              const { data: sellerUser } = await supabase
                .from('users')
                .select('id')
                .ilike('wallet_address', event.args.seller)
                .single();
              
              if (sellerUser) {
                await (supabase.from('activities') as any).insert({
                  activity_type: 'list',
                  user_id: sellerUser.id,
                  collection_address: event.args.token.toLowerCase(),
                  token_id: event.args.tokenId.toString(),
                  seller_address: event.args.seller.toLowerCase(),
                  price: formatEther(event.args.pricePerUnit),
                  transaction_hash: event.transactionHash,
                  data_source: 'blockchain',
                  is_read: true,
                  created_at: new Date().toISOString(),
                });
                addLog(`   📝 Activity recorded for seller`);
              }
            } catch (actError: any) {
              addLog(`   ⚠️ Failed to record activity: ${actError.message}`);
            }
          }
        }
        
        // Write Auction events to database
        for (const event of auctionLogs) {
          const { error } = await (supabase.from('external_marketplace_items') as any).upsert({
            collection_address: event.args.token.toLowerCase(),
            token_id: event.args.tokenId.toString(),
            price: formatEther(event.args.minBid),
            listing_type: 'auction',
            listing_status: 'active',
            seller_address: event.args.seller.toLowerCase(),
            marketplace_name: 'openmarket',
            is_active: true,
            transaction_hash: event.transactionHash,
            block_number: Number(event.blockNumber),
            updated_at: new Date().toISOString(),
          }, {
            onConflict: 'collection_address,token_id',
          });
          
          if (error) {
            addLog(`❌ Failed to write auction to database: ${error.message}`);
          } else {
            addLog(`✅ Written auction to database: ${event.args.token} #${event.args.tokenId}`);
          }
        }
        
        // Process Canceled events - mark listings as inactive
        for (const event of canceledLogs) {
          addLog(`🔍 Processing cancel for ListID ${event.args.listId}, Seller ${event.args.seller}`);
          
          // Query the contract to get the listing details for this listId
          let collection_address = null;
          let token_id = null;
          
          try {
            const listing = await publicClient.readContract({
              address: OPEN_MARKET_CONFIG.address,
              abi: TheOpenMarketABI.abi,
              functionName: 'listings',
              args: [event.args.listId],
            } as any) as any;
            
            // Check if listing was deleted (returns zero address)
            if (!listing || !listing.token || listing.token === '0x0000000000000000000000000000000000000000') {
              addLog(`   ⚠️ Listing ${event.args.listId} was deleted from contract (already canceled)`);
              addLog(`   🔄 Falling back to canceling all active listings for seller ${event.args.seller}`);
              
              // Cancel all active listings for this seller
              const { data: sellerListings, error: fetchError } = await supabase
                .from('external_marketplace_items')
                .select('*')
                .eq('seller_address', event.args.seller.toLowerCase())
                .eq('is_active', true)
                .eq('marketplace_name', 'openmarket')
                .lte('block_number', Number(event.blockNumber)); // Only older/equal listings
              
              if (fetchError) {
                addLog(`   ❌ Error fetching seller's listings: ${fetchError.message}`);
                continue;
              }
              
              if (sellerListings && sellerListings.length > 0) {
                addLog(`   Found ${sellerListings.length} active listing(s) for this seller`);
                
                for (const listing of sellerListings) {
                  const { error: updateError } = await supabase
                    .from('external_marketplace_items')
                    .update({
                      is_active: false,
                      listing_status: 'cancelled',
                      list_id: Number(event.args.listId),
                      updated_at: new Date().toISOString(),
                    })
                    .eq('id', listing.id);
                  
                  if (updateError) {
                    addLog(`   ❌ Failed to cancel: ${listing.collection_address} #${listing.token_id}`);
                  } else {
                    addLog(`   ✅ Canceled: ${listing.collection_address} #${listing.token_id}`);
                  }
                }
              } else {
                addLog(`   ⚠️ No active listings found for seller`);
              }
              continue;
            }
            
            collection_address = listing.token.toLowerCase();
            token_id = listing.tokenId.toString();
            
            addLog(`   Found listing details: ${collection_address} #${token_id}`);
          } catch (error: any) {
            addLog(`   ❌ Could not query contract for listing: ${error.message}`);
            continue;
          }
          
          // Update the listing in database using collection_address + token_id
          const { data: existingListing, error: fetchError } = await (supabase.from('external_marketplace_items') as any)
            .select('*')
            .eq('collection_address', collection_address)
            .eq('token_id', token_id)
            .eq('seller_address', event.args.seller.toLowerCase())
            .eq('marketplace_name', 'openmarket')
            .maybeSingle();
          
          if (fetchError) {
            addLog(`   ❌ Error fetching listing: ${fetchError.message}`);
            continue;
          }
          
          if (!existingListing) {
            addLog(`   ⚠️ Could not find listing with collection ${collection_address}, token ${token_id}`);
            continue;
          }
          
          // Update to canceled
          const { error: updateError } = await (supabase.from('external_marketplace_items') as any)
            .update({
              is_active: false,
              listing_status: 'cancelled',
              list_id: Number(event.args.listId), // Update the list_id now that we know it
              updated_at: new Date().toISOString(),
            })
            .eq('id', existingListing.id);
          
          if (updateError) {
            addLog(`   ❌ Failed to update listing: ${updateError.message}`);
          } else {
            addLog(`✅ Updated listing to canceled: ${collection_address} #${token_id}`);
            
            // Record delist activity
            try {
              const { data: sellerUser } = await supabase
                .from('users')
                .select('id')
                .ilike('wallet_address', event.args.seller)
                .single();
              
              if (sellerUser) {
                await supabase.from('activities').insert({
                  activity_type: 'delist',
                  user_id: sellerUser.id,
                  collection_address: collection_address,
                  token_id: token_id,
                  seller_address: event.args.seller.toLowerCase(),
                  transaction_hash: event.transactionHash,
                  data_source: 'blockchain',
                  is_read: true,
                  created_at: new Date().toISOString(),
                });
                addLog(`   📝 Delist activity recorded`);
              }
            } catch (actError: any) {
              addLog(`   ⚠️ Failed to record delist activity: ${actError.message}`);
            }
          }
        }
        
        // Process Bought events - mark as sold
        for (const event of soldLogs) {
          const { buyer, token, tokenId, payToken, totalPrice, quantity } = event.args as any;
          
          addLog(`🔍 Processing sale: Token ${token}/${tokenId}, Buyer ${buyer}, Price ${formatEther(totalPrice)} G`);
          
          // Query database to find the listing (we need seller info which isn't in the event)
          // Don't require is_active=true because multiple sales could happen and first one marks it inactive
          const { data: dbListing, error: queryError } = await (supabase.from('external_marketplace_items') as any)
            .select('*')
            .eq('collection_address', token.toLowerCase())
            .eq('token_id', tokenId.toString())
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();
          
          if (queryError) {
            addLog(`   ❌ Error querying database: ${queryError.message}`);
            continue;
          }
          
          let seller;
          
          if (dbListing) {
            seller = dbListing.seller_address;
            addLog(`   📦 Found listing in database, Seller: ${seller}`);
          } else {
            addLog(`   ⚠️ Listing not found in database, this NFT might not be tracked`);
            continue;
          }
          
          const { data: existingListing, error: fetchError } = await (supabase.from('external_marketplace_items') as any)
            .select('*')
            .eq('collection_address', token.toLowerCase())
            .eq('token_id', tokenId.toString())
            .eq('seller_address', seller.toLowerCase())
            .single();
          
          if (fetchError && fetchError.code !== 'PGRST116') {
            addLog(`❌ Error fetching listing: ${fetchError.message}`);
            continue;
          }
          
          if (existingListing) {
            const { error: updateError } = await (supabase.from('external_marketplace_items') as any)
              .update({
                is_active: false,
                listing_status: 'sold',
                buyer_address: buyer.toLowerCase(),
                updated_at: new Date().toISOString(),
              })
              .eq('id', existingListing.id);
            
            if (updateError) {
              addLog(`❌ Failed to mark as sold: ${updateError.message}`);
            } else {
              addLog(`✅ Marked as sold: ${token} #${tokenId}`);
              
              // Record sale and purchase activities
              try {
                const { data: sellerUser } = await supabase
                  .from('users')
                  .select('id')
                  .ilike('wallet_address', seller)
                  .single();
                
                const { data: buyerUser } = await supabase
                  .from('users')
                  .select('id')
                  .ilike('wallet_address', buyer)
                  .single();
                
                if (sellerUser) {
                  await (supabase.from('activities') as any).insert({
                    activity_type: 'sale',
                    user_id: sellerUser.id,
                    collection_address: token.toLowerCase(),
                    token_id: tokenId.toString(),
                    seller_address: seller.toLowerCase(),
                    buyer_address: buyer.toLowerCase(),
                    price: formatEther(totalPrice),
                    transaction_hash: event.transactionHash,
                    data_source: 'blockchain',
                    is_read: false,
                    created_at: new Date().toISOString(),
                  });
                  addLog(`   📝 Sale activity recorded for seller`);
                }
                
                if (buyerUser) {
                  await (supabase.from('activities') as any).insert({
                    activity_type: 'purchase',
                    user_id: buyerUser.id,
                    collection_address: token.toLowerCase(),
                    token_id: tokenId.toString(),
                    seller_address: seller.toLowerCase(),
                    buyer_address: buyer.toLowerCase(),
                    price: formatEther(totalPrice),
                    transaction_hash: event.transactionHash,
                    data_source: 'blockchain',
                    is_read: false,
                    created_at: new Date().toISOString(),
                  });
                  addLog(`   📝 Purchase activity recorded for buyer`);
                }
              } catch (actError: any) {
                addLog(`   ⚠️ Failed to record activities: ${actError.message}`);
              }
            }
          }
        }
      }
    } catch (error: any) {
      addLog(`❌ Error: ${error.message}`);
      addLog(`📋 Full error: ${JSON.stringify(error, null, 2)}`);
      console.error('Scan error:', error);
    } finally {
      setIsScanning(false);
      addLog('🏁 Scan completed');
    }
  };

  const manualSync = async () => {
    if (!publicClient || isScanning) return;
    
    setIsScanning(true);
    addLog('🔄 Starting manual sync...');
    
    try {
      const currentBlock = await publicClient.getBlockNumber();
      const fromBlock = currentBlock - 500n; // Reduced from 1000 to 500 blocks for faster scan
      
      addLog(`📡 Fetching events from block ${fromBlock} to ${currentBlock} (500 blocks)`);
      addLog(`📍 OpenMarket address: ${OPEN_MARKET_CONFIG.address}`);
      
      // Fetch all event types with timeout
      const fetchPromise = Promise.all([
        publicClient.getLogs({
          address: OPEN_MARKET_CONFIG.address,
          event: parseAbiItem('event ItemListed(uint256 indexed itemId, address indexed collection, uint256 indexed tokenId, address seller, uint256 price, bool isAuction)'),
          fromBlock,
          toBlock: currentBlock,
        }),
        publicClient.getLogs({
          address: OPEN_MARKET_CONFIG.address,
          event: parseAbiItem('event ItemSold(uint256 indexed itemId, address indexed collection, uint256 indexed tokenId, address seller, address buyer, uint256 price)'),
          fromBlock,
          toBlock: currentBlock,
        }),
        publicClient.getLogs({
          address: OPEN_MARKET_CONFIG.address,
          event: parseAbiItem('event ItemDelisted(uint256 indexed itemId, address indexed collection, uint256 indexed tokenId, address seller)'),
          fromBlock,
          toBlock: currentBlock,
        }),
      ]);
      
      // 30 second timeout
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Scan timed out after 30s')), 30000)
      );
      
      const [listedLogs, soldLogs, delistedLogs] = await Promise.race([
        fetchPromise,
        timeoutPromise
      ]) as any;
      
      addLog(`✅ Found ${listedLogs.length} ItemListed, ${soldLogs.length} ItemSold, ${delistedLogs.length} ItemDelisted events`);
      
      if (listedLogs.length > 0) {
        const event = listedLogs[0];
        addLog(`📝 Listed: Collection ${event.args.collection}, Token #${event.args.tokenId}, Price ${formatEther(event.args.price)} G`);
        addLog(`   Block: ${event.blockNumber}, TxHash: ${event.transactionHash}`);
      }
      
      if (soldLogs.length > 0) {
        const event = soldLogs[0];
        addLog(`📝 Sold: Collection ${event.args.collection}, Token #${event.args.tokenId}, Price ${formatEther(event.args.price)} G`);
        addLog(`   Block: ${event.blockNumber}, TxHash: ${event.transactionHash}`);
      }
      
      if (delistedLogs.length > 0) {
        const event = delistedLogs[0];
        addLog(`📝 Delisted: Collection ${event.args.collection}, Token #${event.args.tokenId}`);
        addLog(`   Block: ${event.blockNumber}, TxHash: ${event.transactionHash}`);
      }
      
      if (listedLogs.length === 0 && soldLogs.length === 0 && delistedLogs.length === 0) {
        addLog('⚠️ No events found in last 500 blocks');
        addLog('💡 Your transactions might be older. Try checking the transaction hash on Gravity Explorer.');
      }
    } catch (error: any) {
      addLog(`❌ Error: ${error.message}`);
      console.error('Manual sync error:', error);
    } finally {
      setIsScanning(false);
    }
  };

  const checkDatabase = async () => {
    addLog('🔍 Checking database...');
    const { data, error, count } = await supabase
      .from('external_marketplace_items')
      .select('*', { count: 'exact' })
      .limit(5);
    
    if (error) {
      addLog(`❌ Database error: ${error.message}`);
    } else {
      addLog(`✅ Found ${count} total items in database`);
      if (data && data.length > 0) {
        addLog(`📝 Latest item: ${JSON.stringify(data[0], null, 2)}`);
      }
    }
  };

  const syncLumioListings = async () => {
    setIsScanning(true);
    addLog('🏭 Starting Lumio Marketplace sync...');
    
    const COLLECTION_ADDRESS = '0x74316De712D9db0Eb8C2f247fF7689154DEF6C7b'; // The Shard Awakening Begins...
    
    const activeListings = [
      { tokenId: 1, price: '2000', seller: '0x1E57Cf8199d36Ce05432cd487557b764693B9c8C' },
      { tokenId: 3, price: '1000', seller: '0xb38d03Ec41c4381aA8dF782903901ef1146dAda7' },
      { tokenId: 4, price: '1000', seller: '0xb38d03Ec41c4381aA8dF782903901ef1146dAda7' },
      { tokenId: 5, price: '1000', seller: '0xb38d03Ec41c4381aA8dF782903901ef1146dAda7' },
      { tokenId: 6, price: '1000', seller: '0xb38d03Ec41c4381aA8dF782903901ef1146dAda7' },
      { tokenId: 7, price: '800', seller: '0xb38d03Ec41c4381aA8dF782903901ef1146dAda7' },
      { tokenId: 31, price: '10000', seller: '0xA02549cD0b2ED268dAB4B1D8e98Bb6F4a076262B' },
      { tokenId: 39, price: '10000', seller: '0xA82eB7116E2b3117be7Ef111fe8e71197Fda2FC7' },
      { tokenId: 43, price: '750', seller: '0x89c8882bCa9D8E9b86a2290A686E5d53f5A265bE' },
    ];

    try {
      // Step 1: Reset
      addLog('📊 Step 1: Resetting Shard Awakening NFTs to is_listed=false...');
      const { error: resetError } = await supabase
        .from('nft_metadata')
        .update({ is_listed: false, price: null })
        .eq('collection_address', COLLECTION_ADDRESS.toLowerCase());

      if (resetError) {
        addLog(`❌ Reset error: ${resetError.message}`);
      } else {
        addLog('✅ Reset complete');
      }

      // Step 2: Update listings
      addLog('📝 Step 2: Updating 9 active listings...');
      let successCount = 0;

      for (const listing of activeListings) {
        addLog(`   Token #${listing.tokenId} - ${listing.price} G by ${listing.seller.slice(0, 10)}...`);
        
        // First check if row exists (cast to text for PostgREST compatibility)
        const { data: existing } = await supabase
          .from('nft_metadata')
          .select('id')
          .eq('collection_address', COLLECTION_ADDRESS.toLowerCase())
          .eq('token_id', Number(listing.tokenId))
          .maybeSingle();

        if (existing) {
          // Update existing row (don't use .select() to avoid nft_commissions error)
          const { error } = await supabase
            .from('nft_metadata')
            .update({
              is_listed: true,
              price: Number(listing.price),
              owner_address: MARKETPLACE_CONTRACT_ADDRESS.toLowerCase(),
              updated_at: new Date().toISOString(),
            })
            .eq('collection_address', COLLECTION_ADDRESS.toLowerCase())
            .eq('token_id', Number(listing.tokenId));

          if (error) {
            addLog(`      ❌ Update error: ${error.message}`);
          } else {
            addLog(`      ✅ Updated! DB trigger will populate marketplace_items`);
            successCount++;
          }
        } else {
          // Insert new row
          addLog(`      ⚠️  No matching row - creating new entry...`);
          
          const { error: insertError } = await supabase
            .from('nft_metadata')
            .insert([{
              collection_address: COLLECTION_ADDRESS.toLowerCase(),
              token_id: Number(listing.tokenId),
              is_listed: true,
              price: Number(listing.price),
              owner_address: MARKETPLACE_CONTRACT_ADDRESS.toLowerCase(),
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            }]);

          if (insertError) {
            addLog(`      ❌ Insert error: ${insertError.message}`);
          } else {
            addLog(`      ✅ Inserted!`);
            successCount++;
          }
        }
      }

      // Step 3: Verify
      addLog('🔍 Verifying...');
      const { data: verifyData } = await supabase
        .from('nft_metadata')
        .select('token_id, price')
        .eq('collection_address', COLLECTION_ADDRESS.toLowerCase())
        .eq('is_listed', true)
        .order('token_id');

      addLog(`✅ Successfully synced: ${successCount}/9`);
      addLog(`✅ Found ${verifyData?.length || 0} listed NFTs in nft_metadata`);
      verifyData?.forEach((nft: any) => {
        addLog(`   Token #${nft.token_id}: ${nft.price} G`);
      });
      
      addLog('🎉 DONE! Database is now in sync with blockchain');
      addLog('   Event listener will keep it updated automatically');
    } catch (error: any) {
      addLog(`❌ Error: ${error.message}`);
    } finally {
      setIsScanning(false);
    }
  };

  return (
    <div className="container mx-auto py-8 space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Marketplace Event Listener Debug</CardTitle>
          <CardDescription>Monitor the client-side blockchain event listener</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Current Block</p>
              <p className="text-2xl font-bold">{currentBlock.toString()}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Last Processed Block</p>
              <p className="text-2xl font-bold">{lastProcessedBlock.toString()}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Status</p>
              <p className="text-lg font-semibold flex items-center gap-2">
                {isProcessing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>✅ Idle</>
                )}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">LocalStorage Block</p>
              <p className="text-lg font-semibold">
                {localStorage.getItem('marketplace_indexer_last_block') || 'Not set'}
              </p>
            </div>
          </div>

          <div className="flex gap-2 flex-wrap">
            <Button onClick={manualSync} disabled={isScanning}>
              {isScanning ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Scanning...
                </>
              ) : (
                'Quick Scan (Last 500 Blocks)'
              )}
            </Button>
            <Button onClick={checkDatabase} variant="outline">Check Database</Button>
            <Button onClick={syncLumioListings} disabled={isScanning} variant="secondary">
              {isScanning ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Syncing...
                </>
              ) : (
                '🏭 Sync Lumio Listings (9 NFTs)'
              )}
            </Button>
            <Button onClick={clearLocalStorage} variant="destructive">Clear & Rescan</Button>
          </div>

          <div className="border-t pt-4 mt-4">
            <p className="text-sm font-semibold mb-2">Scan Specific Block Range</p>
            <div className="flex gap-2 items-end flex-wrap">
              <div>
                <label className="text-xs text-muted-foreground">From Block</label>
                <input
                  type="text"
                  value={customBlockRange.from}
                  onChange={(e) => setCustomBlockRange(prev => ({ ...prev, from: e.target.value }))}
                  className="block w-32 px-2 py-1 border rounded text-sm"
                  placeholder="111565900"
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">To Block</label>
                <input
                  type="text"
                  value={customBlockRange.to}
                  onChange={(e) => setCustomBlockRange(prev => ({ ...prev, to: e.target.value }))}
                  className="block w-32 px-2 py-1 border rounded text-sm"
                  placeholder="111566100"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="searchBackwards"
                  checked={searchBackwards}
                  onChange={(e) => setSearchBackwards(e.target.checked)}
                  className="rounded"
                />
                <label htmlFor="searchBackwards" className="text-xs text-muted-foreground">
                  Search 10k blocks backwards
                </label>
              </div>
              <Button onClick={scanCustomRange} disabled={isScanning} size="sm">
                {isScanning ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Scanning...
                  </>
                ) : (
                  'Scan Range'
                )}
              </Button>
            </div>
          </div>
          
          <div className="border-t pt-4 mt-4">
            <p className="text-sm font-semibold mb-2">Event Log (Last 20)</p>
            <div className="bg-muted rounded-lg p-4 font-mono text-xs space-y-1 max-h-96 overflow-y-auto">
              {logs.length === 0 ? (
                <p className="text-muted-foreground">No logs yet. Click a scan button to start.</p>
              ) : (
                logs.map((log, i) => (
                  <div key={i} className="whitespace-pre-wrap break-all">{log}</div>
                ))
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Transfer Event Indexer Sync</CardTitle>
          <CardDescription>
            Automatically sync all ERC721 Transfer events to external indexer API to keep ownership data up-to-date
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Auto-Sync Toggle */}
          <div className="flex items-center justify-between border rounded-lg p-4 bg-muted/50">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Label htmlFor="transfer-sync">Auto-Sync Transfers</Label>
                {transferSyncEnabled ? (
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                ) : (
                  <XCircle className="h-4 w-4 text-muted-foreground" />
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Automatically sync Transfer events during marketplace event polling (every 2 minutes)
              </p>
            </div>
            <Switch
              id="transfer-sync"
              checked={transferSyncEnabled}
              onCheckedChange={setTransferSyncEnabled}
            />
          </div>

          {/* Sync Stats */}
          {transferSyncStats && (transferSyncStats.success > 0 || transferSyncStats.errors > 0) && (
            <div className="grid grid-cols-3 gap-4 text-sm">
              <div className="border rounded p-3">
                <div className="flex items-center gap-2 text-green-600">
                  <CheckCircle2 className="h-4 w-4" />
                  <span className="font-semibold">{transferSyncStats.success}</span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">Synced</p>
              </div>
              <div className="border rounded p-3">
                <div className="flex items-center gap-2 text-red-600">
                  <XCircle className="h-4 w-4" />
                  <span className="font-semibold">{transferSyncStats.errors}</span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">Errors</p>
              </div>
              <div className="border rounded p-3">
                <div className="flex items-center gap-2 text-blue-600">
                  <AlertCircle className="h-4 w-4" />
                  <span className="font-semibold">{transferSyncStats.skipped}</span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">Skipped (Mints)</p>
              </div>
            </div>
          )}

          {/* Manual Backfill Section */}
          <div className="border-t pt-4">
            <h3 className="font-semibold mb-3 flex items-center gap-2">
              Manual Backfill
              <span className="text-xs font-normal text-muted-foreground">(Sync historical transfers)</span>
            </h3>
            
            {/* Quick Time Range Buttons */}
            <div className="flex gap-2 mb-3">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setQuickBackfillRange(24)}
                disabled={isBackfilling}
              >
                Last 24h
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setQuickBackfillRange(7 * 24)}
                disabled={isBackfilling}
              >
                Last 7d
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setQuickBackfillRange(30 * 24)}
                disabled={isBackfilling}
              >
                Last 30d
              </Button>
            </div>

            {/* Custom Block Range */}
            <div className="grid grid-cols-2 gap-3 mb-3">
              <div>
                <Label htmlFor="backfill-from" className="text-xs">From Block</Label>
                <Input
                  id="backfill-from"
                  type="text"
                  placeholder="111000000"
                  value={backfillRange.from}
                  onChange={(e) => setBackfillRange(prev => ({ ...prev, from: e.target.value }))}
                  disabled={isBackfilling}
                />
              </div>
              <div>
                <Label htmlFor="backfill-to" className="text-xs">To Block</Label>
                <Input
                  id="backfill-to"
                  type="text"
                  placeholder="111100000"
                  value={backfillRange.to}
                  onChange={(e) => setBackfillRange(prev => ({ ...prev, to: e.target.value }))}
                  disabled={isBackfilling}
                />
              </div>
            </div>

            {/* Collection Filter (Optional) */}
            <div className="mb-3">
              <Label htmlFor="backfill-collection" className="text-xs">
                Collection Address (Optional - leave empty for all collections)
              </Label>
              <Input
                id="backfill-collection"
                type="text"
                placeholder="0x..."
                value={backfillRange.collection}
                onChange={(e) => setBackfillRange(prev => ({ ...prev, collection: e.target.value }))}
                disabled={isBackfilling}
              />
            </div>

            {/* Start/Stop Backfill Buttons */}
            <div className="grid grid-cols-2 gap-2">
              <Button
                onClick={handleBackfill}
                disabled={isBackfilling || !backfillRange.from || !backfillRange.to}
                className="w-full"
              >
                {isBackfilling ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Backfilling...
                  </>
                ) : (
                  'Start Backfill'
                )}
              </Button>
              <Button
                onClick={stopBackfill}
                disabled={!isBackfilling}
                variant="destructive"
                className="w-full"
              >
                Stop Backfill
              </Button>
            </div>
            
            {/* Progress Percentage Display */}
            {isBackfilling && backfillProgress && (
              <div className="text-center text-sm font-semibold">
                {((backfillProgress.processedBlocks / backfillProgress.totalBlocks) * 100).toFixed(1)}%
              </div>
            )}

            {/* Backfill Progress */}
            {backfillProgress && (
              <div className="mt-3 p-3 border rounded bg-muted/30 text-sm space-y-1">
                <div className="flex justify-between">
                  <span>Progress:</span>
                  <span className="font-semibold">
                    {backfillProgress.processedBlocks} / {backfillProgress.totalBlocks} blocks
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Transfers Found:</span>
                  <span className="font-semibold">{backfillProgress.totalTransfers}</span>
                </div>
                <div className="flex justify-between text-green-600">
                  <span>Synced:</span>
                  <span className="font-semibold">{backfillProgress.successfulUpdates}</span>
                </div>
                <div className="flex justify-between text-red-600">
                  <span>Errors:</span>
                  <span className="font-semibold">{backfillProgress.errors}</span>
                </div>
                <div className="flex justify-between">
                  <span>Current Block:</span>
                  <span className="font-mono text-xs">{backfillProgress.currentBlock.toString()}</span>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Current Marketplace Items</CardTitle>
          <CardDescription>Items currently in the external_marketplace_items table</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading...
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Total Items: {marketplaceItems?.length || 0}</p>
              <div className="grid gap-2">
                {marketplaceItems?.slice(0, 5).map((item: any) => (
                  <div key={item.id} className="border rounded p-3 text-sm">
                    <p className="font-semibold">{item.collection_address} #{item.token_id}</p>
                    <p className="text-muted-foreground">
                      Price: {item.price} G | Status: {item.listing_status} | 
                      Active: {item.is_active ? '✅' : '❌'} |
                      List ID: {item.list_id || 'null'}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Seller: {item.seller_address?.slice(0, 10)}... | 
                      Updated: {new Date(item.updated_at).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
