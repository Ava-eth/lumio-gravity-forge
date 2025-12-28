/**
 * Manual NFT Sync Hook - DEPRECATED
 * 
 * This hook previously synced NFTs from blockchain to nft_metadata table.
 * Now uses Gravity Explorer API as source of truth for NFT metadata.
 * 
 * The sync functionality is kept for backwards compatibility but 
 * NO LONGER writes to nft_metadata table.
 * 
 * Use useGravityWalletNFTs or useGravityNFTsWithListings instead.
 */

import { useState } from 'react';
import { useToast } from '@/hooks/use-toast';
// import { supabase } from '@/integrations/supabase/client'; // No longer needed
import { useQueryClient } from '@tanstack/react-query';

interface SyncProgress {
  current: number;
  total: number;
  collectionName?: string;
}

export const useSyncUserNFTs = (walletAddress: string | undefined) => {
  const [isSyncing, setIsSyncing] = useState(false);
  const [progress, setProgress] = useState<SyncProgress | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  /**
   * Sync NFTs - Now just invalidates React Query cache to refetch from Gravity API
   * No longer writes to nft_metadata table (deprecated)
   */
  const syncNFTs = async () => {
    if (!walletAddress) {
      toast({
        title: 'Error',
        description: 'Wallet address is required',
        variant: 'destructive',
      });
      return;
    }

    setIsSyncing(true);
    setProgress({ current: 1, total: 1, collectionName: 'Refreshing from Gravity...' });

    try {
      // Just invalidate queries to refresh from Gravity API
      // No need to write to nft_metadata anymore - Gravity Explorer is source of truth
      await queryClient.invalidateQueries({
        queryKey: ['gravity-wallet-nfts', walletAddress.toLowerCase()],
      });
      await queryClient.invalidateQueries({
        queryKey: ['gravity-nfts-with-listings', walletAddress.toLowerCase()],
      });
      await queryClient.invalidateQueries({
        queryKey: ['user-nfts-enriched-fast', walletAddress.toLowerCase()],
      });
      await queryClient.invalidateQueries({
        queryKey: ['user-marketplace-listings', walletAddress.toLowerCase()],
      });

      toast({
        title: 'Refresh complete!',
        description: 'NFT data refreshed from Gravity blockchain',
      });
    } catch (error: any) {
      console.error('NFT refresh error:', error);
      toast({
        title: 'Refresh failed',
        description: error.message || 'Failed to refresh NFT data',
        variant: 'destructive',
      });
    } finally {
      setIsSyncing(false);
      setProgress(null);
    }
  };

  return {
    syncNFTs,
    isSyncing,
    progress,
  };
};
