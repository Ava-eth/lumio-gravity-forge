/**
 * Rabby-Synced NFTs Hook
 * 
 * Smart NFT fetching with automatic database caching:
 * 1. First, check Supabase for user's NFTs (instant)
 * 2. If empty or stale, fetch from Rabby API
 * 3. Sync Rabby data to Supabase for future fast loads
 * 4. Return combined data with source tracking
 * 
 * This ensures new users see their NFTs immediately via Rabby,
 * and subsequent loads are fast from our database.
 */

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { fetchRabbyNFTs, NormalizedRabbyNFT, RabbyCollection } from './useRabbyNFTs';
import { useCallback, useState } from 'react';

const DEBUG = import.meta.env.DEV;

// Sync threshold - if last sync was more than this long ago, refresh from Rabby
const SYNC_STALE_MS = 5 * 60 * 1000; // 5 minutes

export interface SyncedNFT {
  id?: string;
  token_id: string;
  collection_address: string;
  collection_name: string;
  name: string;
  description: string | null;
  image_url: string;
  thumbnail_url?: string;
  attributes: any[];
  owner_address: string;
  is_listed: boolean;
  price: string | null;
  source: 'database' | 'rabby' | 'hybrid';
  last_synced_at?: string;
}

export interface SyncStats {
  totalNFTs: number;
  fromDatabase: number;
  fromRabby: number;
  newlySynced: number;
  syncedAt: string | null;
}

/**
 * Sync a single NFT from Rabby to the database
 */
async function syncNFTToDatabase(nft: NormalizedRabbyNFT): Promise<boolean> {
  try {
    // Check if NFT already exists
    const { data: existing } = await supabase
      .from('nft_metadata')
      .select('id, is_listed, image_url')
      .eq('collection_address', nft.collection_address)
      .eq('token_id', parseInt(nft.token_id))
      .maybeSingle();

    const upsertData: any = {
      collection_address: nft.collection_address.toLowerCase(),
      token_id: parseInt(nft.token_id),
      owner_address: nft.owner_address.toLowerCase(),
      name: nft.name,
      description: nft.description,
      attributes: nft.attributes,
      last_synced_at: new Date().toISOString(),
    };

    // Only update image_url if we have a valid one and existing doesn't have one
    // This preserves manually uploaded images while filling in missing ones
    if (nft.image_url && (!existing?.image_url || existing.image_url === '')) {
      upsertData.image_url = nft.image_url;
    }

    // Don't overwrite listing status for existing entries
    if (!existing) {
      upsertData.is_listed = false;
      upsertData.price = 0;
    }

    const { error } = await supabase
      .from('nft_metadata')
      .upsert(upsertData, { onConflict: 'collection_address,token_id' });

    if (error) {
      DEBUG && console.error('Failed to sync NFT:', nft.collection_address, nft.token_id, error);
      return false;
    }

    return true;
  } catch (err) {
    DEBUG && console.error('Error syncing NFT:', err);
    return false;
  }
}

/**
 * Sync collection metadata from Rabby
 */
async function syncCollectionToDatabase(collection: RabbyCollection): Promise<void> {
  try {
    // Check if collection exists in marketplace_collections
    const { data: existing } = await supabase
      .from('marketplace_collections')
      .select('id, logo_url')
      .eq('collection_address', collection.id.toLowerCase())
      .maybeSingle();

    // Only create/update if needed
    if (!existing) {
      await supabase
        .from('marketplace_collections')
        .upsert({
          collection_address: collection.id.toLowerCase(),
          name: collection.name || 'Unknown Collection',
          description: collection.description,
          logo_url: collection.logo_url || null,
          floor_price: collection.floor_price?.toString() || null,
          is_verified: false, // Rabby collections start unverified
          source: 'rabby',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }, { onConflict: 'collection_address' });
    } else if (!existing.logo_url && collection.logo_url) {
      // Update logo if missing
      await supabase
        .from('marketplace_collections')
        .update({ logo_url: collection.logo_url, updated_at: new Date().toISOString() })
        .eq('collection_address', collection.id.toLowerCase());
    }
  } catch (err) {
    DEBUG && console.error('Error syncing collection:', err);
  }
}

/**
 * Batch sync all NFTs from Rabby to database
 */
export async function syncRabbyNFTsToDatabase(
  walletAddress: string,
  onProgress?: (synced: number, total: number) => void
): Promise<{ synced: number; failed: number; collections: number }> {
  DEBUG && console.log(`🔄 Starting Rabby sync for ${walletAddress}`);
  
  const { collections, nfts } = await fetchRabbyNFTs(walletAddress);
  
  let synced = 0;
  let failed = 0;

  // Sync collections first
  for (const collection of collections) {
    await syncCollectionToDatabase(collection);
  }

  // Sync NFTs
  for (let i = 0; i < nfts.length; i++) {
    const success = await syncNFTToDatabase(nfts[i]);
    if (success) {
      synced++;
    } else {
      failed++;
    }
    onProgress?.(i + 1, nfts.length);
  }

  DEBUG && console.log(`✅ Rabby sync complete: ${synced} synced, ${failed} failed, ${collections.length} collections`);
  
  return { synced, failed, collections: collections.length };
}

/**
 * Check if user has any NFTs in database and when they were last synced
 */
async function checkDatabaseNFTs(walletAddress: string): Promise<{
  hasNFTs: boolean;
  count: number;
  lastSyncedAt: Date | null;
}> {
  const { data, error, count } = await supabase
    .from('nft_metadata')
    .select('last_synced_at', { count: 'exact' })
    .eq('owner_address', walletAddress.toLowerCase())
    .order('last_synced_at', { ascending: false })
    .limit(1);

  if (error) {
    DEBUG && console.error('Error checking database NFTs:', error);
    return { hasNFTs: false, count: 0, lastSyncedAt: null };
  }

  const lastSyncedAt = data?.[0]?.last_synced_at 
    ? new Date(data[0].last_synced_at) 
    : null;

  return {
    hasNFTs: (count || 0) > 0,
    count: count || 0,
    lastSyncedAt,
  };
}

/**
 * Fetch NFTs from database
 */
async function fetchDatabaseNFTs(walletAddress: string): Promise<SyncedNFT[]> {
  const { data, error } = await supabase
    .from('nft_metadata')
    .select(`
      id,
      token_id,
      collection_address,
      name,
      description,
      image_url,
      attributes,
      owner_address,
      is_listed,
      price,
      last_synced_at
    `)
    .eq('owner_address', walletAddress.toLowerCase())
    .order('created_at', { ascending: false });

  if (error) {
    DEBUG && console.error('Error fetching database NFTs:', error);
    return [];
  }

  // Get collection names for enrichment
  const collectionAddresses = [...new Set(data?.map(n => n.collection_address) || [])];
  
  let collectionNames: Record<string, string> = {};
  if (collectionAddresses.length > 0) {
    // Try user_contracts first (Lumio Factory)
    const { data: contracts } = await supabase
      .from('user_contracts')
      .select('contract_address, contract_name')
      .in('contract_address', collectionAddresses);
    
    contracts?.forEach(c => {
      collectionNames[c.contract_address.toLowerCase()] = c.contract_name;
    });

    // Then marketplace_collections for external
    const { data: collections } = await supabase
      .from('marketplace_collections')
      .select('collection_address, name')
      .in('collection_address', collectionAddresses);
    
    collections?.forEach(c => {
      if (!collectionNames[c.collection_address.toLowerCase()]) {
        collectionNames[c.collection_address.toLowerCase()] = c.name;
      }
    });
  }

  return (data || []).map(nft => ({
    id: nft.id,
    token_id: String(nft.token_id),
    collection_address: nft.collection_address,
    collection_name: collectionNames[nft.collection_address.toLowerCase()] || 'Unknown Collection',
    name: nft.name || `#${nft.token_id}`,
    description: nft.description,
    image_url: nft.image_url || '',
    attributes: nft.attributes || [],
    owner_address: nft.owner_address,
    is_listed: nft.is_listed || false,
    price: nft.price ? String(nft.price) : null,
    source: 'database' as const,
    last_synced_at: nft.last_synced_at,
  }));
}

/**
 * Main hook: Smart NFT fetching with Rabby sync
 * 
 * Behavior:
 * - If user has NFTs in DB and synced recently → return DB data (fast!)
 * - If user has no NFTs or sync is stale → fetch from Rabby, sync to DB
 * - Background refresh: always checks Rabby if data is > 5 min old
 */
export function useRabbySyncedNFTs(
  walletAddress: string | undefined,
  options: { 
    enabled?: boolean;
    forceRefresh?: boolean;
    autoSync?: boolean;
  } = {}
) {
  const { enabled = true, forceRefresh = false, autoSync = true } = options;
  const queryClient = useQueryClient();
  const [syncProgress, setSyncProgress] = useState<{ current: number; total: number } | null>(null);

  const query = useQuery({
    queryKey: ['rabby-synced-nfts', walletAddress?.toLowerCase(), forceRefresh],
    queryFn: async (): Promise<{ nfts: SyncedNFT[]; stats: SyncStats }> => {
      if (!walletAddress) {
        return { nfts: [], stats: { totalNFTs: 0, fromDatabase: 0, fromRabby: 0, newlySynced: 0, syncedAt: null } };
      }

      const address = walletAddress.toLowerCase();
      DEBUG && console.log(`🔍 Checking NFTs for ${address}`);

      // Step 1: Check what's in our database
      const dbStatus = await checkDatabaseNFTs(address);
      DEBUG && console.log(`📊 DB status: ${dbStatus.count} NFTs, last sync: ${dbStatus.lastSyncedAt}`);

      const now = new Date();
      const isStale = !dbStatus.lastSyncedAt || 
        (now.getTime() - dbStatus.lastSyncedAt.getTime()) > SYNC_STALE_MS;

      // Step 2: If we have recent data, return it immediately
      if (dbStatus.hasNFTs && !isStale && !forceRefresh) {
        DEBUG && console.log(`⚡ Using fresh database data`);
        const nfts = await fetchDatabaseNFTs(address);
        return {
          nfts,
          stats: {
            totalNFTs: nfts.length,
            fromDatabase: nfts.length,
            fromRabby: 0,
            newlySynced: 0,
            syncedAt: dbStatus.lastSyncedAt?.toISOString() || null,
          },
        };
      }

      // Step 3: Fetch from Rabby and sync
      DEBUG && console.log(`🌐 Fetching from Rabby API...`);
      
      try {
        const { nfts: rabbyNFTs, collections } = await fetchRabbyNFTs(address);
        DEBUG && console.log(`📦 Rabby returned ${rabbyNFTs.length} NFTs in ${collections.length} collections`);

        // Sync to database if autoSync is enabled
        let newlySynced = 0;
        if (autoSync && rabbyNFTs.length > 0) {
          DEBUG && console.log(`💾 Syncing to database...`);
          setSyncProgress({ current: 0, total: rabbyNFTs.length });
          
          // Sync collections
          for (const collection of collections) {
            await syncCollectionToDatabase(collection);
          }

          // Sync NFTs in batches
          for (let i = 0; i < rabbyNFTs.length; i++) {
            const success = await syncNFTToDatabase(rabbyNFTs[i]);
            if (success) newlySynced++;
            setSyncProgress({ current: i + 1, total: rabbyNFTs.length });
          }
          
          setSyncProgress(null);
          DEBUG && console.log(`✅ Synced ${newlySynced}/${rabbyNFTs.length} NFTs`);
        }

        // Now fetch from database to get canonical data with all fields
        const nfts = await fetchDatabaseNFTs(address);

        // Merge any Rabby NFTs that didn't make it to DB yet
        const dbTokenIds = new Set(nfts.map(n => `${n.collection_address}-${n.token_id}`));
        const missingNFTs: SyncedNFT[] = rabbyNFTs
          .filter(n => !dbTokenIds.has(`${n.collection_address}-${n.token_id}`))
          .map(n => ({
            token_id: n.token_id,
            collection_address: n.collection_address,
            collection_name: n.collection_name,
            name: n.name,
            description: n.description,
            image_url: n.image_url,
            thumbnail_url: n.thumbnail_url,
            attributes: n.attributes,
            owner_address: n.owner_address,
            is_listed: false,
            price: null,
            source: 'rabby' as const,
          }));

        const allNFTs = [...nfts, ...missingNFTs];

        return {
          nfts: allNFTs,
          stats: {
            totalNFTs: allNFTs.length,
            fromDatabase: nfts.length,
            fromRabby: missingNFTs.length,
            newlySynced,
            syncedAt: new Date().toISOString(),
          },
        };
      } catch (rabbyError) {
        DEBUG && console.error('Rabby API error, falling back to database:', rabbyError);
        
        // Fallback to database only
        const nfts = await fetchDatabaseNFTs(address);
        return {
          nfts,
          stats: {
            totalNFTs: nfts.length,
            fromDatabase: nfts.length,
            fromRabby: 0,
            newlySynced: 0,
            syncedAt: dbStatus.lastSyncedAt?.toISOString() || null,
          },
        };
      }
    },
    enabled: enabled && !!walletAddress,
    staleTime: 60_000, // Consider fresh for 1 minute
    gcTime: 5 * 60 * 1000, // Keep in cache for 5 minutes
  });

  // Manual refresh function
  const refresh = useCallback(async () => {
    if (!walletAddress) return;
    
    DEBUG && console.log(`🔄 Manual refresh triggered`);
    
    // Invalidate and refetch
    await queryClient.invalidateQueries({
      queryKey: ['rabby-synced-nfts', walletAddress.toLowerCase()],
    });
  }, [walletAddress, queryClient]);

  // Force sync function (ignores cache)
  const forceSync = useCallback(async () => {
    if (!walletAddress) return { synced: 0, failed: 0, collections: 0 };
    
    DEBUG && console.log(`⚡ Force sync triggered`);
    setSyncProgress({ current: 0, total: 0 });
    
    const result = await syncRabbyNFTsToDatabase(
      walletAddress,
      (current, total) => setSyncProgress({ current, total })
    );
    
    setSyncProgress(null);
    
    // Invalidate queries to refresh UI
    await queryClient.invalidateQueries({
      queryKey: ['rabby-synced-nfts', walletAddress.toLowerCase()],
    });
    await queryClient.invalidateQueries({
      queryKey: ['user-nfts-enriched-fast', walletAddress.toLowerCase()],
    });
    
    return result;
  }, [walletAddress, queryClient]);

  return {
    nfts: query.data?.nfts || [],
    stats: query.data?.stats || { totalNFTs: 0, fromDatabase: 0, fromRabby: 0, newlySynced: 0, syncedAt: null },
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    error: query.error,
    syncProgress,
    refresh,
    forceSync,
  };
}

/**
 * Hook for just checking if sync is needed (lightweight)
 */
export function useNeedsSyncCheck(walletAddress: string | undefined) {
  return useQuery({
    queryKey: ['needs-sync-check', walletAddress?.toLowerCase()],
    queryFn: async () => {
      if (!walletAddress) return { needsSync: false, reason: 'no-wallet' };
      
      const dbStatus = await checkDatabaseNFTs(walletAddress);
      
      if (!dbStatus.hasNFTs) {
        return { needsSync: true, reason: 'no-nfts-in-db' };
      }
      
      const now = new Date();
      const isStale = !dbStatus.lastSyncedAt || 
        (now.getTime() - dbStatus.lastSyncedAt.getTime()) > SYNC_STALE_MS;
      
      if (isStale) {
        return { needsSync: true, reason: 'stale-data' };
      }
      
      return { needsSync: false, reason: 'fresh-data' };
    },
    enabled: !!walletAddress,
    staleTime: 30_000, // Check every 30 seconds max
  });
}
