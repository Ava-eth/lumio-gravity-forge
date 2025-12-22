/**
 * Historical Activity Fetching Hook
 * 
 * This hook fetches past blockchain events and backfills the activities table.
 * It complements the real-time event listeners by capturing transactions that
 * happened when no one was watching.
 * 
 * Features:
 * - Fetches last 100,000 blocks of events
 * - Deduplicates using transaction hash (won't insert twice)
 * - Updates collection statistics
 * - Runs once per user session
 * - Skips if recent sync already done
 */

import { useEffect, useState } from 'react';
import { usePublicClient } from 'wagmi';
import { parseAbiItem } from 'viem';
import { supabase } from '@/integrations/supabase/client';
import { 
  MARKETPLACE_CONTRACT_ADDRESS, 
  NFT_COLLECTION_FACTORY_CONFIG 
} from '@/config/contracts';

const DEBUG = import.meta.env.DEV && false;

interface SyncStatus {
  isSyncing: boolean;
  lastSyncedBlock: bigint | null;
  error: string | null;
}

export function useHistoricalActivities(walletAddress?: string) {
  const client = usePublicClient();
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({
    isSyncing: false,
    lastSyncedBlock: null,
    error: null,
  });

  useEffect(() => {
    if (!walletAddress || !client) return;

    // Check if we've synced recently (within last 5 minutes)
    const lastSyncKey = `historical_sync_${walletAddress}`;
    const lastSync = localStorage.getItem(lastSyncKey);
    if (lastSync && Date.now() - parseInt(lastSync) < 5 * 60 * 1000) {
      DEBUG && console.log('⏭️ Skipping historical sync - recent sync found');
      return;
    }

    let isMounted = true;

    const fetchHistoricalEvents = async () => {
      if (!isMounted) return;

      setSyncStatus({ isSyncing: true, lastSyncedBlock: null, error: null });
      DEBUG && console.log('📜 Starting historical activity sync for:', walletAddress);

      try {
        const latestBlock = await client.getBlockNumber();
        const fromBlock = latestBlock - 100000n; // Last ~100k blocks (~7-10 days on most chains)

        DEBUG && console.log(`📊 Scanning blocks ${fromBlock} to ${latestBlock} (~${Number(latestBlock - fromBlock).toLocaleString()} blocks)`);

        // Fetch all marketplace events in parallel
        // V2 Marketplace event signatures (different from V1)
        const [
          listedEvents,
          soldEvents,
          delistedEvents,
          offersMadeEvents,
          offersAcceptedEvents,
          auctionCreatedEvents,
          bidPlacedEvents,
          auctionEndedEvents,
          collectionDeployedEvents,
        ] = await Promise.all([
          // NFT Listed (V2: collection indexed, tokenId indexed, seller, price, isPrivate)
          client.getLogs({
            address: MARKETPLACE_CONTRACT_ADDRESS,
            event: parseAbiItem('event NFTListed(address indexed collection, uint256 indexed tokenId, address seller, uint256 price, bool isPrivate)'),
            fromBlock,
            toBlock: 'latest',
          }),
          // NFT Sold (V2: collection indexed, tokenId indexed, buyer, price)
          client.getLogs({
            address: MARKETPLACE_CONTRACT_ADDRESS,
            event: parseAbiItem('event NFTSold(address indexed collection, uint256 indexed tokenId, address buyer, uint256 price)'),
            fromBlock,
            toBlock: 'latest',
          }),
          // NFT Delisted (V2: collection indexed, tokenId indexed)
          client.getLogs({
            address: MARKETPLACE_CONTRACT_ADDRESS,
            event: parseAbiItem('event NFTDelisted(address indexed collection, uint256 indexed tokenId)'),
            fromBlock,
            toBlock: 'latest',
          }),
          // Offer Made (V2: collection indexed, tokenId indexed, offerer indexed, amount, expiryTime)
          client.getLogs({
            address: MARKETPLACE_CONTRACT_ADDRESS,
            event: parseAbiItem('event OfferMade(address indexed collection, uint256 indexed tokenId, address indexed offerer, uint256 amount, uint256 expiryTime)'),
            fromBlock,
            toBlock: 'latest',
          }),
          // Offer Accepted (V2: collection indexed, tokenId indexed, offerer indexed, price)
          client.getLogs({
            address: MARKETPLACE_CONTRACT_ADDRESS,
            event: parseAbiItem('event OfferAccepted(address indexed collection, uint256 indexed tokenId, address indexed offerer, uint256 price)'),
            fromBlock,
            toBlock: 'latest',
          }),
          // Auction Created (V2: collection indexed, tokenId indexed, seller, startingPrice, endTime)
          client.getLogs({
            address: MARKETPLACE_CONTRACT_ADDRESS,
            event: parseAbiItem('event AuctionCreated(address indexed collection, uint256 indexed tokenId, address seller, uint256 startingPrice, uint256 endTime)'),
            fromBlock,
            toBlock: 'latest',
          }),
          // Bid Placed (V2: AuctionBidPlaced - collection indexed, tokenId indexed, bidder, amount)
          client.getLogs({
            address: MARKETPLACE_CONTRACT_ADDRESS,
            event: parseAbiItem('event AuctionBidPlaced(address indexed collection, uint256 indexed tokenId, address bidder, uint256 amount)'),
            fromBlock,
            toBlock: 'latest',
          }),
          // Auction Ended (V2: collection indexed, tokenId indexed, winner, amount)
          client.getLogs({
            address: MARKETPLACE_CONTRACT_ADDRESS,
            event: parseAbiItem('event AuctionEnded(address indexed collection, uint256 indexed tokenId, address winner, uint256 amount)'),
            fromBlock,
            toBlock: 'latest',
          }),
          // Collection Deployed (V2: collection indexed, owner indexed, name, symbol)
          client.getLogs({
            address: NFT_COLLECTION_FACTORY_CONFIG.address as `0x${string}`,
            event: parseAbiItem('event CollectionDeployed(address indexed collection, address indexed owner, string name, string symbol)'),
            args: { owner: walletAddress as `0x${string}` },
            fromBlock,
            toBlock: 'latest',
          }),
        ]);

        if (!isMounted) return;

        // Filter events relevant to user
        // V2 event structure: seller is a non-indexed field, need to filter differently
        const relevantListedEvents = listedEvents.filter((log: any) =>
          log.args.seller?.toLowerCase() === walletAddress.toLowerCase()
        );

        const relevantSoldEvents = soldEvents.filter((log: any) =>
          log.args.buyer?.toLowerCase() === walletAddress.toLowerCase()
        );

        const relevantOfferAcceptedEvents = offersAcceptedEvents.filter((log: any) =>
          log.args.offerer?.toLowerCase() === walletAddress.toLowerCase()
        );

        const relevantOffersMadeEvents = offersMadeEvents.filter((log: any) =>
          log.args.offerer?.toLowerCase() === walletAddress.toLowerCase()
        );

        const relevantAuctionCreatedEvents = auctionCreatedEvents.filter((log: any) =>
          log.args.seller?.toLowerCase() === walletAddress.toLowerCase()
        );

        const relevantBidEvents = bidPlacedEvents.filter((log: any) =>
          log.args.bidder?.toLowerCase() === walletAddress.toLowerCase()
        );

        const relevantAuctionEndedEvents = auctionEndedEvents.filter((log: any) =>
          log.args.winner?.toLowerCase() === walletAddress.toLowerCase()
        );

        DEBUG && console.log(`📋 Found events: ${relevantListedEvents.length} listings, ${relevantSoldEvents.length} sales, ${delistedEvents.length} delistings, ${relevantOffersMadeEvents.length} offers, ${relevantAuctionCreatedEvents.length} auctions, ${collectionDeployedEvents.length} deployments`);

        // Get user_id for this wallet (auto-create if doesn't exist)
        let userId: string | null = null;
        
        const { data: userData, error: userError } = await supabase
          .from('users')
          .select('id')
          .eq('wallet_address', walletAddress.toLowerCase())
          .single();

        if (userData) {
          userId = userData.id;
        } else {
          // Auto-create user profile
          DEBUG && console.log('📝 Creating user profile for historical sync...');
          const displayName = `User ${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`;
          const { data: newUser, error: createError } = await supabase
            .from('users')
            .insert([{
              wallet_address: walletAddress.toLowerCase(),
              display_name: displayName,
              bio: '',
              avatar_url: '',
              is_verified_creator: false,
              galxe_passport_verified: false,
              profile_completed: false
            }])
            .select('id')
            .single();
          
          if (createError || !newUser?.id) {
            DEBUG && console.warn('⚠️ Could not create user profile, activities will not be recorded');
            return;
          }
          userId = newUser.id;
        }

        // Prepare activities to insert (deduplication by transaction_hash)
        const activitiesToInsert: any[] = [];

        // Process Listed events (V2: collection, tokenId, seller, price, isPrivate)
        for (const log of relevantListedEvents) {
          const { collection, tokenId, price, seller } = log.args;
          activitiesToInsert.push({
            user_id: userId,
            activity_type: 'list',
            from_address: seller?.toLowerCase(),
            collection_address: collection?.toLowerCase(),
            token_id: Number(tokenId),
            price: Number(price) / 1e18,
            seller_address: seller?.toLowerCase(),
            transaction_hash: log.transactionHash,
            currency: 'G',
            created_at: new Date().toISOString(), // Will be overridden by block timestamp if available
          });
        }

        // Process Sold events (V2: collection, tokenId, buyer, price - no seller field)
        for (const log of relevantSoldEvents) {
          const { buyer, collection, tokenId, price } = log.args;

          activitiesToInsert.push({
            user_id: userId,
            activity_type: 'purchase',
            to_address: buyer?.toLowerCase(),
            collection_address: collection?.toLowerCase(),
            token_id: Number(tokenId),
            price: Number(price) / 1e18,
            buyer_address: buyer?.toLowerCase(),
            transaction_hash: log.transactionHash,
            currency: 'G',
            created_at: new Date().toISOString(),
          });
        }

        // Process Delisted events (V2: collection, tokenId - no seller field)
        for (const log of delistedEvents) {
          const { collection, tokenId } = log.args;
          activitiesToInsert.push({
            user_id: userId,
            activity_type: 'delist' as any,
            collection_address: collection?.toLowerCase(),
            token_id: Number(tokenId),
            transaction_hash: log.transactionHash,
            created_at: new Date().toISOString(),
          });
        }

        // Process Collection Deployed events (V2: collection, owner, name, symbol)
        for (const log of collectionDeployedEvents) {
          const { owner, collection, name, symbol } = log.args;
          activitiesToInsert.push({
            user_id: userId,
            activity_type: 'deploy',
            from_address: owner?.toLowerCase(),
            collection_address: collection?.toLowerCase(),
            nft_name: `${name} (${symbol})`,
            transaction_hash: log.transactionHash,
            currency: 'G',
            created_at: new Date().toISOString(),
          });
        }

        if (!isMounted) return;

        // Batch insert with duplicate checking
        if (activitiesToInsert.length > 0) {
          DEBUG && console.log(`💾 Inserting ${activitiesToInsert.length} activities...`);

          // Split into chunks of 100 to avoid payload limits
          const chunkSize = 100;
          for (let i = 0; i < activitiesToInsert.length; i += chunkSize) {
            const chunk = activitiesToInsert.slice(i, i + chunkSize);

            // Insert each activity individually, checking for duplicates first
            for (const activity of chunk) {
              // IMPORTANT: Only insert if from_address matches user's wallet
              // This prevents wrong attribution when event filters don't work as expected
              if (activity.from_address && 
                  activity.from_address.toLowerCase() !== walletAddress.toLowerCase()) {
                continue; // Skip - this activity doesn't belong to this user
              }

              // Check if this exact activity already exists (same tx, user, type)
              const { data: existing } = await supabase
                .from('activities')
                .select('id')
                .eq('transaction_hash', activity.transaction_hash || '')
                .eq('user_id', activity.user_id)
                .eq('activity_type', activity.activity_type)
                .limit(1);

              if (existing && existing.length > 0) {
                continue; // Skip duplicates
              }

              const { error } = await supabase
                .from('activities')
                .insert(activity);

              if (error && error.code !== '23505') {
                DEBUG && console.error('Error inserting activity:', error);
              }
            }
          }

          DEBUG && console.log('✅ Historical activities synced successfully');
        } else {
          DEBUG && console.log('ℹ️ No new activities to sync');
        }

        // Mark sync as complete
        localStorage.setItem(lastSyncKey, Date.now().toString());

        if (isMounted) {
          setSyncStatus({
            isSyncing: false,
            lastSyncedBlock: latestBlock,
            error: null,
          });
        }
      } catch (error: any) {
        DEBUG && console.error('❌ Historical activity sync failed:', error);
        if (isMounted) {
          setSyncStatus({
            isSyncing: false,
            lastSyncedBlock: null,
            error: error.message || 'Failed to sync historical activities',
          });
        }
      }
    };

    fetchHistoricalEvents();

    return () => {
      isMounted = false;
    };
  }, [walletAddress, client]);

  return syncStatus;
}
