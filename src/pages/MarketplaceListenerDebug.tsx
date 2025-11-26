import { useState, useEffect } from 'react';
import { usePublicClient } from 'wagmi';
import { parseAbiItem, formatEther } from 'viem';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useMarketplaceEventListener } from '@/hooks/useMarketplaceEventListener';
import { useExternalMarketplaceItems } from '@/hooks/useExternalMarketplaceItems';
import { OPEN_MARKET_CONFIG } from '@/config/contracts';
import { Loader2 } from 'lucide-react';

export default function MarketplaceListenerDebug() {
  const publicClient = usePublicClient();
  const { lastProcessedBlock, isProcessing } = useMarketplaceEventListener();
  const { data: marketplaceItems, isLoading } = useExternalMarketplaceItems();
  const [currentBlock, setCurrentBlock] = useState<bigint>(0n);
  const [logs, setLogs] = useState<string[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [customBlockRange, setCustomBlockRange] = useState({ from: '111565900', to: '111566100' });
  const [searchBackwards, setSearchBackwards] = useState(false);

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
        event: parseAbiItem('event Bought(address indexed buyer, address indexed seller, address indexed token, uint256 tokenId, address payToken, uint256 totalPrice, uint256 quantity)'),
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
          // Query contract to find the listId for this listing
          // The contract stores listIds in sellerListings[seller][token][tokenId] array
          let listId: number | null = null;
          
          try {
            const sellerListingsArray = await publicClient.readContract({
              address: OPEN_MARKET_CONFIG.address as `0x${string}`,
              abi: OPEN_MARKET_CONFIG.abi,
              functionName: 'sellerListings',
              args: [
                event.args.seller,
                event.args.token,
                event.args.tokenId
              ],
            }) as bigint[];
            
            addLog(`   📋 Found ${sellerListingsArray.length} listing(s) for this NFT`);
            
            // Find the most recent active listing that matches this event
            // Check each listId in reverse order (newest first)
            for (let i = sellerListingsArray.length - 1; i >= 0; i--) {
              const currentListId = sellerListingsArray[i];
              
              const listing = await publicClient.readContract({
                address: OPEN_MARKET_CONFIG.address as `0x${string}`,
                abi: OPEN_MARKET_CONFIG.abi,
                functionName: 'listings',
                args: [currentListId],
              }) as any;
              
              // Check if this listing matches the event (price and expiry match)
              if (listing.pricePerUnit === event.args.pricePerUnit && 
                  listing.expiresAt === event.args.expiresAt) {
                listId = Number(currentListId);
                addLog(`   ✅ Matched to listId: ${listId}`);
                break;
              }
            }
            
            if (!listId && sellerListingsArray.length > 0) {
              // Fallback: use the newest listId
              listId = Number(sellerListingsArray[sellerListingsArray.length - 1]);
              addLog(`   ⚠️ Using newest listId as fallback: ${listId}`);
            }
          } catch (contractError: any) {
            addLog(`   ❌ Error querying contract for listId: ${contractError.message}`);
          }
          
          const { error } = await supabase
            .from('external_marketplace_items')
            .upsert({
              collection_address: event.args.token.toLowerCase(),
              token_id: event.args.tokenId.toString(),
              price: formatEther(event.args.pricePerUnit),
              listing_type: 'fixed',
              listing_status: 'active',
              seller_address: event.args.seller.toLowerCase(),
              marketplace_name: 'openmarket',
              is_active: true,
              list_id: listId,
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
          }
        }
        
        // Write Auction events to database
        for (const event of auctionLogs) {
          const { error } = await supabase
            .from('external_marketplace_items')
            .upsert({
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
          
          // First, try to find the listing by list_id
          const { data: existingListings, error: fetchError } = await supabase
            .from('external_marketplace_items')
            .select('*')
            .eq('list_id', Number(event.args.listId))
            .eq('seller_address', event.args.seller.toLowerCase());
          
          if (fetchError) {
            addLog(`❌ Error fetching listing: ${fetchError.message}`);
            continue;
          }
          
          if (existingListings && existingListings.length > 0) {
            const existingListing = existingListings[0];
            addLog(`   Found listing: ${existingListing.collection_address} #${existingListing.token_id}`);
            
            const { error: updateError } = await supabase
              .from('external_marketplace_items')
              .update({
                is_active: false,
                listing_status: 'cancelled',
                updated_at: new Date().toISOString(),
              })
              .eq('id', existingListing.id);
            
            if (updateError) {
              addLog(`❌ Failed to cancel listing: ${updateError.message}`);
            } else {
              addLog(`✅ Canceled listing: ${existingListing.collection_address} #${existingListing.token_id}`);
            }
          } else {
            addLog(`⚠️ Could not find listing with list_id ${event.args.listId}`);
          }
        }
        
        // Process Bought events - mark as sold
        for (const event of soldLogs) {
          addLog(`🔍 Processing sale for ${event.args.token} #${event.args.tokenId}`);
          
          const { data: existingListing, error: fetchError } = await (supabase.from('external_marketplace_items') as any)
            .select('*')
            .eq('collection_address', event.args.token.toLowerCase())
            .eq('token_id', event.args.tokenId.toString())
            .eq('seller_address', event.args.seller.toLowerCase())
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
                buyer_address: event.args.buyer.toLowerCase(),
                updated_at: new Date().toISOString(),
              })
              .eq('id', existingListing.id);
            
            if (updateError) {
              addLog(`❌ Failed to mark as sold: ${updateError.message}`);
            } else {
              addLog(`✅ Marked as sold: ${event.args.token} #${event.args.tokenId}`);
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
            <Button onClick={clearLocalStorage} variant="destructive">Clear & Rescan</Button>
          </div>

          <div className="border-t pt-4 mt-4">
            <p className="text-sm font-semibold mb-2">Scan Specific Block Range</p>
            <div className="flex gap-2 items-end">
              <div className="flex-1">
                <label className="text-xs text-muted-foreground">From Block</label>
                <input
                  type="text"
                  value={customBlockRange.from}
                  onChange={(e) => setCustomBlockRange(prev => ({ ...prev, from: e.target.value }))}
                  className="w-full px-3 py-2 bg-muted rounded-md text-sm"
                  placeholder="111565900"
                />
              </div>
              <div className="flex-1">
                <label className="text-xs text-muted-foreground">To Block</label>
                <input
                  type="text"
                  value={customBlockRange.to}
                  onChange={(e) => setCustomBlockRange(prev => ({ ...prev, to: e.target.value }))}
                  className="w-full px-3 py-2 bg-muted rounded-md text-sm"
                  placeholder="111566100"
                />
              </div>
              <Button onClick={scanCustomRange} disabled={isScanning}>
                Scan Range
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Transaction at block 111565989 was a Canceled event (delisting).
            </p>
            <div className="flex items-center gap-2 mt-2">
              <input
                type="checkbox"
                id="searchBackwards"
                checked={searchBackwards}
                onChange={(e) => setSearchBackwards(e.target.checked)}
                className="rounded"
              />
              <label htmlFor="searchBackwards" className="text-sm">
                Search for earlier listings (scan backwards 10,000 blocks)
              </label>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Database Items ({marketplaceItems?.length || 0})</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-muted-foreground">Loading...</p>
          ) : marketplaceItems && marketplaceItems.length > 0 ? (
            <div className="space-y-2 max-h-96 overflow-auto">
              {marketplaceItems.map((item) => (
                <div key={item.id} className="p-3 bg-muted rounded-lg text-sm">
                  <div className="font-mono text-xs">{item.collection_address}</div>
                  <div>Token #{item.token_id} - {item.price} G - {item.listing_type}</div>
                  <div className="text-muted-foreground">
                    Seller: {item.seller_address.slice(0, 6)}...{item.seller_address.slice(-4)}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground">No items found yet</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Console Logs</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="bg-black text-green-400 p-4 rounded-lg font-mono text-xs space-y-1 max-h-96 overflow-auto">
            {logs.length === 0 ? (
              <p className="text-muted-foreground">No logs yet. Click buttons above to debug.</p>
            ) : (
              logs.map((log, i) => <div key={i}>{log}</div>)
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
