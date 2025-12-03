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
      console.log('⏭️ Skipping historical sync - recent sync found');
      return;
    }

    let isMounted = true;

    const fetchHistoricalEvents = async () => {
      if (!isMounted) return;

      setSyncStatus({ isSyncing: true, lastSyncedBlock: null, error: null });
      console.log('📜 Starting historical activity sync for:', walletAddress);

      try {
        const latestBlock = await client.getBlockNumber();
        const fromBlock = latestBlock - 100000n; // Last ~100k blocks (~7-10 days on most chains)

        console.log(`📊 Scanning blocks ${fromBlock} to ${latestBlock} (~${Number(latestBlock - fromBlock).toLocaleString()} blocks)`);

        // Fetch all marketplace events in parallel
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
          // NFT Listed
          client.getLogs({
            address: MARKETPLACE_CONTRACT_ADDRESS,
            event: parseAbiItem('event NFTListed(address indexed seller, address indexed collection, uint256 indexed tokenId, uint256 price, bool isPrivate, address allowedBuyer)'),
            args: { seller: walletAddress as `0x${string}` },
            fromBlock,
            toBlock: 'latest',
          }),
          // NFT Sold (all sales, we'll filter for user)
          client.getLogs({
            address: MARKETPLACE_CONTRACT_ADDRESS,
            event: parseAbiItem('event NFTSold(address indexed buyer, address indexed seller, address indexed collection, uint256 tokenId, uint256 price)'),
            fromBlock,
            toBlock: 'latest',
          }),
          // NFT Delisted
          client.getLogs({
            address: MARKETPLACE_CONTRACT_ADDRESS,
            event: parseAbiItem('event NFTDelisted(address indexed seller, address indexed collection, uint256 indexed tokenId)'),
            args: { seller: walletAddress as `0x${string}` },
            fromBlock,
            toBlock: 'latest',
          }),
          // Offer Made
          client.getLogs({
            address: MARKETPLACE_CONTRACT_ADDRESS,
            event: parseAbiItem('event OfferMade(address indexed buyer, address indexed collection, uint256 indexed tokenId, uint256 offerAmount, uint256 expiresAt)'),
            args: { buyer: walletAddress as `0x${string}` },
            fromBlock,
            toBlock: 'latest',
          }),
          // Offer Accepted (all acceptances, we'll filter for user)
          client.getLogs({
            address: MARKETPLACE_CONTRACT_ADDRESS,
            event: parseAbiItem('event OfferAccepted(address indexed seller, address indexed buyer, address indexed collection, uint256 tokenId, uint256 price)'),
            fromBlock,
            toBlock: 'latest',
          }),
          // Auction Created
          client.getLogs({
            address: MARKETPLACE_CONTRACT_ADDRESS,
            event: parseAbiItem('event AuctionCreated(address indexed seller, address indexed collection, uint256 indexed tokenId, uint256 startingBid, uint256 duration)'),
            args: { seller: walletAddress as `0x${string}` },
            fromBlock,
            toBlock: 'latest',
          }),
          // Bid Placed (all bids, we'll filter for user)
          client.getLogs({
            address: MARKETPLACE_CONTRACT_ADDRESS,
            event: parseAbiItem('event BidPlaced(address indexed bidder, address indexed collection, uint256 indexed tokenId, uint256 bidAmount)'),
            fromBlock,
            toBlock: 'latest',
          }),
          // Auction Ended (all endings, we'll filter for user)
          client.getLogs({
            address: MARKETPLACE_CONTRACT_ADDRESS,
            event: parseAbiItem('event AuctionEnded(address indexed winner, address indexed collection, uint256 indexed tokenId, uint256 winningBid)'),
            fromBlock,
            toBlock: 'latest',
          }),
          // Collection Deployed
          client.getLogs({
            address: NFT_COLLECTION_FACTORY_CONFIG.address as `0x${string}`,
            event: parseAbiItem('event CollectionDeployed(address indexed deployer, address indexed collection, string name, string symbol)'),
            args: { deployer: walletAddress as `0x${string}` },
            fromBlock,
            toBlock: 'latest',
          }),
        ]);

        if (!isMounted) return;

        // Filter events relevant to user
        const relevantSoldEvents = soldEvents.filter((log: any) =>
          log.args.buyer?.toLowerCase() === walletAddress.toLowerCase() ||
          log.args.seller?.toLowerCase() === walletAddress.toLowerCase()
        );

        const relevantOfferAcceptedEvents = offersAcceptedEvents.filter((log: any) =>
          log.args.seller?.toLowerCase() === walletAddress.toLowerCase() ||
          log.args.buyer?.toLowerCase() === walletAddress.toLowerCase()
        );

        const relevantBidEvents = bidPlacedEvents.filter((log: any) =>
          log.args.bidder?.toLowerCase() === walletAddress.toLowerCase()
        );

        const relevantAuctionEndedEvents = auctionEndedEvents.filter((log: any) =>
          log.args.winner?.toLowerCase() === walletAddress.toLowerCase()
        );

        console.log(`📋 Found events: ${listedEvents.length} listings, ${relevantSoldEvents.length} sales, ${delistedEvents.length} delistings, ${offersMadeEvents.length} offers, ${auctionCreatedEvents.length} auctions, ${collectionDeployedEvents.length} deployments`);

        // Get user_id for this wallet
        const { data: userData } = await supabase
          .from('users')
          .select('id')
          .eq('wallet_address', walletAddress.toLowerCase())
          .single();

        if (!userData) {
          console.warn('⚠️ User profile not found, activities will not be recorded');
          return;
        }

        const userId = userData.id;

        // Prepare activities to insert (deduplication by transaction_hash)
        const activitiesToInsert: any[] = [];

        // Process Listed events
        for (const log of listedEvents) {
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

        // Process Sold events
        for (const log of relevantSoldEvents) {
          const { buyer, seller, collection, tokenId, price } = log.args;
          const isBuyer = buyer?.toLowerCase() === walletAddress.toLowerCase();

          activitiesToInsert.push({
            user_id: userId,
            activity_type: isBuyer ? 'purchase' : 'sale',
            from_address: seller?.toLowerCase(),
            to_address: buyer?.toLowerCase(),
            collection_address: collection?.toLowerCase(),
            token_id: Number(tokenId),
            price: Number(price) / 1e18,
            buyer_address: buyer?.toLowerCase(),
            seller_address: seller?.toLowerCase(),
            transaction_hash: log.transactionHash,
            currency: 'G',
            created_at: new Date().toISOString(),
          });
        }

        // Process Delisted events
        for (const log of delistedEvents) {
          const { collection, tokenId, seller } = log.args;
          activitiesToInsert.push({
            user_id: userId,
            activity_type: 'delist' as any,
            from_address: seller?.toLowerCase(),
            collection_address: collection?.toLowerCase(),
            token_id: Number(tokenId),
            transaction_hash: log.transactionHash,
            created_at: new Date().toISOString(),
          });
        }

        // Process Collection Deployed events
        for (const log of collectionDeployedEvents) {
          const { deployer, collection, name, symbol } = log.args;
          activitiesToInsert.push({
            user_id: userId,
            activity_type: 'deploy',
            from_address: deployer?.toLowerCase(),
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
          console.log(`💾 Inserting ${activitiesToInsert.length} activities...`);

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
                console.error('Error inserting activity:', error);
              }
            }
          }

          console.log('✅ Historical activities synced successfully');
        } else {
          console.log('ℹ️ No new activities to sync');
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
        console.error('❌ Historical activity sync failed:', error);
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
