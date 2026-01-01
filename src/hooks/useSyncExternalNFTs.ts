import { useCallback, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useQueryClient } from '@tanstack/react-query';

interface SyncResult {
  success: boolean;
  synced?: number;
  skipped?: number;
  errors?: number;
  collections?: string[];
  error?: string;
}

/**
 * Hook to sync external NFTs from Gravity Explorer to the database
 * This captures NFTs from external collections (Galxe, Fuglys, etc.)
 * that aren't minted through Lumio Factory
 */
export function useSyncExternalNFTs(walletAddress: string | undefined) {
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const queryClient = useQueryClient();

  // Check when the wallet was last synced
  const { data: lastSyncTime } = useQuery({
    queryKey: ['external-nft-sync-time', walletAddress?.toLowerCase()],
    queryFn: async () => {
      if (!walletAddress) return null;
      
      // Get most recent sync time from nft_metadata for this wallet
      const { data } = await supabase
        .from('nft_metadata')
        .select('last_synced_at')
        .ilike('owner_address', walletAddress)
        .order('last_synced_at', { ascending: false })
        .limit(1)
        .single();
      
      return data?.last_synced_at ? new Date(data.last_synced_at) : null;
    },
    enabled: !!walletAddress,
    staleTime: 60000, // 1 minute
  });

  // Trigger sync via edge function
  const syncNFTs = useCallback(async (): Promise<SyncResult> => {
    if (!walletAddress || isSyncing) {
      return { success: false, error: 'No wallet address or sync in progress' };
    }

    setIsSyncing(true);

    try {
      const { data, error } = await supabase.functions.invoke('sync-external-nfts', {
        body: { walletAddress },
      });

      if (error) {
        console.error('Sync error:', error);
        return { success: false, error: error.message };
      }

      setLastSync(new Date());

      // Invalidate relevant queries to refresh UI
      queryClient.invalidateQueries({ queryKey: ['portfolio-nfts', walletAddress.toLowerCase()] });
      queryClient.invalidateQueries({ queryKey: ['portfolio-value-calc', walletAddress.toLowerCase()] });
      queryClient.invalidateQueries({ queryKey: ['user-nfts', walletAddress.toLowerCase()] });
      queryClient.invalidateQueries({ queryKey: ['external-nft-sync-time', walletAddress.toLowerCase()] });

      return {
        success: true,
        synced: data?.synced || 0,
        skipped: data?.skipped || 0,
        errors: data?.errors || 0,
        collections: data?.collections || [],
      };
    } catch (err: any) {
      console.error('Sync failed:', err);
      return { success: false, error: err.message };
    } finally {
      setIsSyncing(false);
    }
  }, [walletAddress, isSyncing, queryClient]);

  // Auto-sync if needed (not synced in last hour)
  const shouldAutoSync = useCallback(() => {
    if (!lastSyncTime) return true;
    const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
    return lastSyncTime < hourAgo;
  }, [lastSyncTime]);

  return {
    syncNFTs,
    isSyncing,
    lastSync: lastSync || lastSyncTime,
    shouldAutoSync: shouldAutoSync(),
  };
}
