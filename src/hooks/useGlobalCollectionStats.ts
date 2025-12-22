/**
 * Global Collection Statistics Updater
 * 
 * This hook ensures collection statistics are up-to-date by:
 * 1. Fetching historical sale events for ALL collections
 * 2. Updating the activities table with missing sales
 * 3. Triggering collection statistics recalculation
 * 
 * Runs once per app session with a 1-hour cooldown.
 */

import { useEffect, useState } from 'react';
import { usePublicClient } from 'wagmi';
import { parseAbiItem } from 'viem';
import { supabase } from '@/integrations/supabase/client';
import { MARKETPLACE_CONTRACT_ADDRESS } from '@/config/contracts';

const DEBUG = import.meta.env.DEV && false;

interface GlobalSyncStatus {
  isSyncing: boolean;
  salesSynced: number;
  error: string | null;
}

export function useGlobalCollectionStats() {
  const client = usePublicClient();
  const [syncStatus, setSyncStatus] = useState<GlobalSyncStatus>({
    isSyncing: false,
    salesSynced: 0,
    error: null,
  });

  useEffect(() => {
    if (!client) return;

    // Check if we've synced recently (within last hour)
    const lastSyncKey = 'global_collection_stats_sync';
    const lastSync = localStorage.getItem(lastSyncKey);
    if (lastSync && Date.now() - parseInt(lastSync) < 60 * 60 * 1000) {
      DEBUG && console.log('⏭️ Skipping global stats sync - recent sync found');
      return;
    }

    let isMounted = true;

    const syncCollectionStats = async () => {
      if (!isMounted) return;

      setSyncStatus({ isSyncing: true, salesSynced: 0, error: null });
      DEBUG && console.log('📊 Starting global collection statistics sync...');

      try {
        const latestBlock = await client.getBlockNumber();
        const fromBlock = latestBlock - 100000n; // Last ~100k blocks

        DEBUG && console.log(`📈 Fetching NFTSold events from block ${fromBlock} to ${latestBlock}`);

        // Fetch ALL sales events (not filtered by user)
        const soldEvents = await client.getLogs({
          address: MARKETPLACE_CONTRACT_ADDRESS,
          event: parseAbiItem('event NFTSold(address indexed buyer, address indexed seller, address indexed collection, uint256 tokenId, uint256 price)'),
          fromBlock,
          toBlock: 'latest',
        });

        DEBUG && console.log(`📋 Found ${soldEvents.length} sale events`);

        if (!isMounted || soldEvents.length === 0) {
          if (isMounted) {
            setSyncStatus({ isSyncing: false, salesSynced: 0, error: null });
            localStorage.setItem(lastSyncKey, Date.now().toString());
          }
          return;
        }

        // Group sales by user to get user_ids
        const sellerAddresses = new Set<string>();
        const buyerAddresses = new Set<string>();

        soldEvents.forEach((log: any) => {
          if (log.args.seller) sellerAddresses.add(log.args.seller.toLowerCase());
          if (log.args.buyer) buyerAddresses.add(log.args.buyer.toLowerCase());
        });

        const allAddresses = Array.from(new Set([...sellerAddresses, ...buyerAddresses]));

        // Fetch user profiles for these addresses
        const { data: userProfiles } = await supabase
          .from('users')
          .select('id, wallet_address')
          .in('wallet_address', allAddresses);

        const addressToUserId = new Map<string, string>();
        userProfiles?.forEach(profile => {
          addressToUserId.set(profile.wallet_address.toLowerCase(), profile.id);
        });

        // Prepare activities to insert
        const activitiesToInsert: any[] = [];

        for (const log of soldEvents) {
          const { buyer, seller, collection, tokenId, price } = log.args;
          const sellerAddress = seller?.toLowerCase();
          const buyerAddress = buyer?.toLowerCase();
          const sellerId = addressToUserId.get(sellerAddress);
          const buyerId = addressToUserId.get(buyerAddress);

          // Add sale activity (seller's perspective)
          if (sellerId) {
            activitiesToInsert.push({
              user_id: sellerId,
              activity_type: 'sale',
              from_address: sellerAddress,
              to_address: buyerAddress,
              collection_address: collection?.toLowerCase(),
              token_id: Number(tokenId),
              price: Number(price) / 1e18,
              buyer_address: buyerAddress,
              seller_address: sellerAddress,
              transaction_hash: log.transactionHash,
              currency: 'G',
              created_at: new Date().toISOString(),
            });
          }

          // Add purchase activity (buyer's perspective)
          if (buyerId) {
            activitiesToInsert.push({
              user_id: buyerId,
              activity_type: 'purchase',
              from_address: sellerAddress,
              to_address: buyerAddress,
              collection_address: collection?.toLowerCase(),
              token_id: Number(tokenId),
              price: Number(price) / 1e18,
              buyer_address: buyerAddress,
              seller_address: sellerAddress,
              transaction_hash: log.transactionHash,
              currency: 'G',
              created_at: new Date().toISOString(),
            });
          }
        }

        if (!isMounted) return;

        // Batch insert with deduplication
        if (activitiesToInsert.length > 0) {
          DEBUG && console.log(`💾 Inserting ${activitiesToInsert.length} sale/purchase activities...`);

          const chunkSize = 100;
          let insertedCount = 0;

          for (let i = 0; i < activitiesToInsert.length; i += chunkSize) {
            const chunk = activitiesToInsert.slice(i, i + chunkSize);

            const { data, error } = await supabase
              .from('activities')
              .upsert(chunk, {
                onConflict: 'transaction_hash',
                ignoreDuplicates: true,
              });

            if (error && error.code !== '23505') {
              DEBUG && console.error('Error inserting activities chunk:', error);
            } else {
              insertedCount += chunk.length;
            }
          }

          DEBUG && console.log(`✅ Collection stats sync complete: ${insertedCount} activities processed`);

          if (isMounted) {
            setSyncStatus({
              isSyncing: false,
              salesSynced: insertedCount,
              error: null,
            });
          }
        } else {
          DEBUG && console.log('ℹ️ No new sale activities to sync');
          if (isMounted) {
            setSyncStatus({ isSyncing: false, salesSynced: 0, error: null });
          }
        }

        // Cache floor prices for trend tracking
        DEBUG && console.log('💾 Caching floor prices...');
        const { error: cacheError } = await supabase.rpc('cache_floor_prices');
        if (cacheError) {
          DEBUG && console.error('Error caching floor prices:', cacheError);
        } else {
          DEBUG && console.log('✅ Floor prices cached');
        }

        // Mark sync as complete
        localStorage.setItem(lastSyncKey, Date.now().toString());

        // Trigger collection statistics refresh
        DEBUG && console.log('🔄 Refreshing collection statistics...');
        const { error: statsError } = await supabase.rpc('get_collection_statistics');
        if (statsError) {
          DEBUG && console.error('Error refreshing collection statistics:', statsError);
        } else {
          DEBUG && console.log('✅ Collection statistics refreshed');
        }
      } catch (error: any) {
        DEBUG && console.error('❌ Global collection stats sync failed:', error);
        if (isMounted) {
          setSyncStatus({
            isSyncing: false,
            salesSynced: 0,
            error: error.message || 'Failed to sync collection statistics',
          });
        }
      }
    };

    syncCollectionStats();

    return () => {
      isMounted = false;
    };
  }, [client]);

  return syncStatus;
}
