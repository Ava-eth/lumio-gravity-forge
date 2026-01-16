/**
 * Rabby Backfill Hook
 * 
 * Smart background NFT syncing:
 * 1. Always show database data FIRST (instant load)
 * 2. Background comparison with Rabby API
 * 3. Only sync if Rabby has MORE NFTs than our database
 * 
 * This creates organic data growth - the database improves
 * as users naturally browse profiles, without needing
 * expensive global indexing.
 */

import { useEffect, useRef, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { fetchRabbyNFTs, type NormalizedRabbyNFT, type RabbyCollection } from './useRabbyNFTs';

const DEBUG = import.meta.env.DEV;

// Minimum time between backfill checks for the same address (6 hours)
// Persisted in localStorage so it survives page refreshes
const BACKFILL_COOLDOWN_MS = 6 * 60 * 60 * 1000; // 6 hours

// LocalStorage key for persistent cooldown tracking
const STORAGE_KEY = 'rabby_backfill_timestamps';

/**
 * Get persisted cooldown timestamps from localStorage
 */
function getCooldownTimestamps(): Record<string, number> {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return {};
    const data = JSON.parse(stored);
    
    // Clean up entries older than 24 hours on read
    const now = Date.now();
    const cleaned: Record<string, number> = {};
    for (const [addr, timestamp] of Object.entries(data)) {
      if (typeof timestamp === 'number' && now - timestamp < 24 * 60 * 60 * 1000) {
        cleaned[addr] = timestamp;
      }
    }
    return cleaned;
  } catch {
    return {};
  }
}

/**
 * Save cooldown timestamp for an address
 */
function setCooldownTimestamp(address: string): void {
  try {
    const timestamps = getCooldownTimestamps();
    timestamps[address.toLowerCase()] = Date.now();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(timestamps));
  } catch {
    // Ignore localStorage errors
  }
}

/**
 * Check if address is still in cooldown period
 */
function isInCooldown(address: string): boolean {
  const timestamps = getCooldownTimestamps();
  const lastCheck = timestamps[address.toLowerCase()];
  if (!lastCheck) return false;
  return Date.now() - lastCheck < BACKFILL_COOLDOWN_MS;
}

/**
 * Clear cooldown for an address (for manual sync button)
 */
function clearCooldown(address: string): void {
  try {
    const timestamps = getCooldownTimestamps();
    delete timestamps[address.toLowerCase()];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(timestamps));
  } catch {
    // Ignore localStorage errors
  }
}

/**
 * Sync a single NFT to database (upsert)
 */
async function syncNFTToDatabase(nft: NormalizedRabbyNFT): Promise<boolean> {
  try {
    const { data: existing } = await supabase
      .from('nft_metadata')
      .select('id, image_url')
      .eq('collection_address', nft.collection_address)
      .eq('token_id', parseInt(nft.token_id))
      .maybeSingle();

    // If already exists, skip (don't overwrite)
    if (existing) {
      // Only update image if missing
      if (!existing.image_url && nft.image_url) {
        await supabase
          .from('nft_metadata')
          .update({ 
            image_url: nft.image_url,
            last_synced_at: new Date().toISOString()
          })
          .eq('id', existing.id);
      }
      return false; // Not a new NFT
    }

    // Insert new NFT
    const { error } = await supabase
      .from('nft_metadata')
      .insert({
        collection_address: nft.collection_address.toLowerCase(),
        token_id: parseInt(nft.token_id),
        owner_address: nft.owner_address.toLowerCase(),
        name: nft.name,
        description: nft.description,
        image_url: nft.image_url || null,
        attributes: nft.attributes,
        is_listed: false,
        price: 0,
        last_synced_at: new Date().toISOString(),
      });

    return !error;
  } catch (err) {
    DEBUG && console.error('Error syncing NFT:', err);
    return false;
  }
}

/**
 * Sync collection to marketplace_collections if not exists
 */
async function syncCollectionIfNew(collection: RabbyCollection): Promise<void> {
  try {
    const { data: existing } = await supabase
      .from('marketplace_collections')
      .select('id')
      .eq('collection_address', collection.id.toLowerCase())
      .maybeSingle();

    if (!existing) {
      await supabase
        .from('marketplace_collections')
        .insert({
          collection_address: collection.id.toLowerCase(),
          name: collection.name || 'Unknown Collection',
          description: collection.description,
          logo_url: collection.logo_url || null,
          floor_price: collection.floor_price?.toString() || null,
          is_verified: false,
          source: 'rabby',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
    }
  } catch (err) {
    // Ignore - collection might already exist
  }
}

/**
 * Get NFT count from database for a wallet
 */
async function getDatabaseNFTCount(walletAddress: string): Promise<number> {
  const { count, error } = await supabase
    .from('nft_metadata')
    .select('*', { count: 'exact', head: true })
    .eq('owner_address', walletAddress.toLowerCase());

  if (error) return 0;
  return count || 0;
}

/**
 * Background backfill - compares Rabby vs DB and syncs missing NFTs
 * @param skipCooldown - Set to true for manual sync (bypasses 6hr cooldown)
 */
async function performBackfill(
  walletAddress: string,
  queryClient: any,
  skipCooldown: boolean = false
): Promise<{ checked: boolean; backfilled: number; error?: string }> {
  const address = walletAddress.toLowerCase();
  
  // Validate address format
  if (!address || !address.startsWith('0x') || address.length !== 42) {
    return { checked: false, backfilled: 0, error: 'Invalid address' };
  }
  
  // Check cooldown (unless manual sync)
  if (!skipCooldown && isInCooldown(address)) {
    DEBUG && console.log(`⏳ Backfill cooldown active for ${address.slice(0, 10)}... (6hr)`);
    return { checked: false, backfilled: 0 };
  }

  DEBUG && console.log(`🔍 Background check for ${address.slice(0, 10)}...`);
  
  try {
    // Get counts from both sources (with error handling for Rabby)
    const [dbCount, rabbyData] = await Promise.all([
      getDatabaseNFTCount(address),
      fetchRabbyNFTs(address).catch(err => {
        DEBUG && console.error('Rabby API error:', err);
        return { nfts: [], collections: [] };
      }),
    ]);

    const rabbyCount = rabbyData.nfts.length;
    
    DEBUG && console.log(`📊 DB: ${dbCount} NFTs, Rabby: ${rabbyCount} NFTs`);

    // Update cooldown timestamp AFTER successful check
    setCooldownTimestamp(address);

    // If Rabby returned 0 but we have data, might be API issue - don't clear DB
    if (rabbyCount === 0 && dbCount > 0) {
      DEBUG && console.log(`⚠️ Rabby returned 0 but DB has ${dbCount} - possible API issue, skipping`);
      return { checked: true, backfilled: 0 };
    }

    // If Rabby has same or fewer, nothing to do
    if (rabbyCount <= dbCount) {
      DEBUG && console.log(`✓ Database is up to date (${dbCount} >= ${rabbyCount})`);
      return { checked: true, backfilled: 0 };
    }

    // Rabby has more NFTs - backfill the missing ones
    const potentialNew = rabbyCount - dbCount;
    DEBUG && console.log(`📥 Backfilling up to ${potentialNew} missing NFTs...`);
    
    let backfilled = 0;
    let errors = 0;

    // Sync collections first (best-effort)
    for (const collection of rabbyData.collections) {
      await syncCollectionIfNew(collection);
    }

    // Sync NFTs (only inserts new ones, doesn't overwrite)
    for (const nft of rabbyData.nfts) {
      try {
        const isNew = await syncNFTToDatabase(nft);
        if (isNew) backfilled++;
      } catch {
        errors++;
      }
    }

    if (backfilled > 0) {
      DEBUG && console.log(`✅ Backfilled ${backfilled} new NFTs${errors > 0 ? ` (${errors} errors)` : ''}`);
      
      // Invalidate queries to refresh UI with new data
      queryClient.invalidateQueries({
        queryKey: ['user-nfts-enriched-fast', address],
      });
    } else {
      DEBUG && console.log(`✓ No new NFTs to backfill (all ${rabbyCount} already in DB)`);
    }

    return { checked: true, backfilled };
  } catch (err) {
    DEBUG && console.error('Backfill error:', err);
    return { checked: false, backfilled: 0, error: String(err) };
  }
}

/**
 * Hook for background NFT backfilling
 * 
 * Usage: Just call this hook on profile pages.
 * It will automatically check Rabby in the background
 * and sync any missing NFTs to the database.
 * 
 * The UI always shows database data first - this just
 * improves the database over time.
 */
export function useRabbyBackfill(
  walletAddress: string | undefined,
  options: { enabled?: boolean } = {}
) {
  const { enabled = true } = options;
  const queryClient = useQueryClient();
  const isRunning = useRef(false);

  const runBackfill = useCallback(async () => {
    if (!walletAddress || isRunning.current) return;
    
    isRunning.current = true;
    try {
      await performBackfill(walletAddress, queryClient);
    } finally {
      isRunning.current = false;
    }
  }, [walletAddress, queryClient]);

  useEffect(() => {
    if (!enabled || !walletAddress) return;

    // Run backfill after a short delay (let DB data load first)
    const timer = setTimeout(() => {
      runBackfill();
    }, 1500); // 1.5 second delay

    return () => clearTimeout(timer);
  }, [enabled, walletAddress, runBackfill]);

  return { runBackfill };
}

/**
 * Manual backfill trigger (for "Sync" button)
 * Bypasses the 6-hour cooldown for immediate sync
 */
export function useManualBackfill() {
  const queryClient = useQueryClient();

  const backfill = useCallback(async (walletAddress: string): Promise<{ backfilled: number; error?: string }> => {
    if (!walletAddress) return { backfilled: 0, error: 'No wallet address' };
    
    // Clear cooldown for manual sync
    clearCooldown(walletAddress);
    
    const result = await performBackfill(walletAddress, queryClient, true);
    return { backfilled: result.backfilled, error: result.error };
  }, [queryClient]);

  return { backfill };
}
