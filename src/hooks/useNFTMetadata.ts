import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from './use-toast';

const DEBUG = import.meta.env.DEV && false;

export interface NFTMetadata {
  id: string;
  collection_address: string;
  token_id: number;
  owner_address: string;
  name: string;
  description: string;
  image_url: string;
  price: number;
  metadata_uri: string;
  attributes: any[];
  is_listed: boolean;
  last_synced_at: string;
  chain_id: number;
}

export interface SyncStatus {
  id: string;
  collection_address: string;
  status: string;
  tokens_synced: number;
  tokens_failed: number;
  total_tokens: number;
  sync_started_at: string;
  sync_completed_at: string | null;
  last_error: string | null;
}

export function useNFTMetadata(collectionAddress?: string, ownerAddress?: string) {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['nft-metadata', collectionAddress, ownerAddress],
    queryFn: async () => {
      let query = supabase.from('nft_metadata').select('*');
      
      if (collectionAddress) {
        query = query.eq('collection_address', collectionAddress.toLowerCase());
      }
      
      if (ownerAddress) {
        query = query.eq('owner_address', ownerAddress.toLowerCase());
      }
      
      const { data, error } = await query.order('token_id', { ascending: true });
      
      if (error) throw error;
      return data as NFTMetadata[];
    },
    enabled: !!(collectionAddress || ownerAddress),
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });

  return { 
    nfts: data || [], 
    isLoading, 
    error,
    refetch 
  };
}

// Sync entire collection (incremental by default - only syncs new tokens)
export function useSyncMetadata() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const syncMutation = useMutation({
    mutationFn: async ({ 
      collectionAddress, 
      incremental = true,
      startFrom,
      batchSize = 30
    }: { 
      collectionAddress: string; 
      incremental?: boolean;
      startFrom?: number;
      batchSize?: number;
    }) => {
      DEBUG && console.log(`Starting ${incremental ? 'incremental' : 'full'} sync for ${collectionAddress}${startFrom !== undefined ? ` from token ${startFrom}` : ''}`);
      
      let totalSynced = 0;
      let totalFailed = 0;
      let currentStartFrom = startFrom;
      let iterations = 0;
      const maxIterations = 50; // Safety limit: 50 batches * 30 tokens = 1500 NFTs max
      
      // For full resync, we loop until all tokens are processed
      while (true) {
        iterations++;
        if (iterations > maxIterations) {
          DEBUG && console.warn(`Full resync stopped after ${maxIterations} iterations`);
          break;
        }
        
        try {
          const body: any = { collectionAddress, incremental, batchSize };
          if (currentStartFrom !== undefined) {
            body.startFrom = currentStartFrom;
          }
          
          const response = await supabase.functions.invoke('sync-nft-metadata', { body });

          DEBUG && console.log(`Sync iteration ${iterations} response:`, response);
          
          // Check for response-level errors
          if (response.error) {
            DEBUG && console.error('Edge function error:', response.error);
            const errorMessage = response.error.message || String(response.error);
            
            // Provide more helpful error messages
            if (errorMessage.includes('Failed to send') || errorMessage.includes('FunctionsHttpError')) {
              throw new Error('Failed to reach the sync service. Please check your connection and try again.');
            }
            if (errorMessage.includes('timeout') || errorMessage.includes('504')) {
              throw new Error('Sync is taking too long. Try again - progress has been saved.');
            }
            if (response.error.context?.status === 500) {
              throw new Error('Server error during sync. The sync may have started - check the sync status.');
            }
            throw new Error(errorMessage);
          }
          
          const data = response.data;
          totalSynced += data?.synced || 0;
          totalFailed += data?.failed || 0;
          
          // Check if there are more tokens to sync
          if (data?.hasMore && data?.nextStartFrom !== null) {
            DEBUG && console.log(`More tokens remaining. Next batch starts at token ${data.nextStartFrom}`);
            currentStartFrom = data.nextStartFrom;
            // Continue to next iteration
          } else {
            // All done!
            DEBUG && console.log(`Full resync complete: ${totalSynced} synced, ${totalFailed} failed`);
            return {
              ...data,
              synced: totalSynced,
              failed: totalFailed,
              iterations
            };
          }
        } catch (err: any) {
          DEBUG && console.error('Sync request failed:', err);
          if (err instanceof Error) throw err;
          throw new Error(err?.message || 'Unknown sync error');
        }
      }
      
      // Reached max iterations
      return {
        success: true,
        synced: totalSynced,
        failed: totalFailed,
        iterations,
        message: `Partial sync completed (reached ${maxIterations} batch limit)`
      };
    },
    onSuccess: (data, variables) => {
      // Invalidate related queries
      queryClient.invalidateQueries({ queryKey: ['nft-metadata'] });
      queryClient.invalidateQueries({ queryKey: ['sync-status'] });
      queryClient.invalidateQueries({ queryKey: ['collection-nfts'] });
      
      const mode = variables.incremental === false ? 'Full resync' : 'Sync';
      
      // Show success message with sync stats
      if (data?.synced > 0) {
        const iterationInfo = data.iterations > 1 ? ` (${data.iterations} batches)` : '';
        toast({
          title: `${mode} Complete`,
          description: `Successfully synced ${data.synced} NFT${data.synced > 1 ? 's' : ''} from blockchain${iterationInfo}`,
        });
      } else if (data?.message === 'All tokens already synced') {
        toast({
          title: "Already Synced",
          description: `All ${data.total} NFTs are already up to date`,
        });
      } else if (data?.synced === 0 && !variables.incremental) {
        toast({
          title: "Resync Complete",
          description: `Verified ${data.total || 0} NFTs are up to date`,
        });
      }
    },
    onError: (error: any, variables) => {
      DEBUG && console.error('Sync failed:', error);
      const mode = variables.incremental === false ? 'Full resync' : 'Sync';
      toast({
        title: `${mode} Failed`,
        description: error?.message || "Failed to sync metadata from blockchain. Try again or use incremental sync.",
        variant: "destructive"
      });
    }
  });

  return {
    syncMetadata: (collectionAddress: string) => syncMutation.mutate({ collectionAddress }),
    syncMetadataFull: (collectionAddress: string) => syncMutation.mutate({ collectionAddress, incremental: false }),
    isSyncing: syncMutation.isPending,
  };
}

// Sync a single token (fast path for individual mints)
export function useSyncSingleToken() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const syncMutation = useMutation({
    mutationFn: async ({ collectionAddress, tokenId }: { collectionAddress: string; tokenId: number }) => {
      const { data, error } = await supabase.functions.invoke('sync-nft-metadata', {
        body: { collectionAddress, tokenId }
      });

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      // Invalidate related queries
      queryClient.invalidateQueries({ queryKey: ['nft-metadata'] });
      queryClient.invalidateQueries({ queryKey: ['sync-status'] });
      queryClient.invalidateQueries({ queryKey: ['collection-nfts'] });
      queryClient.invalidateQueries({ queryKey: ['wallet-nfts'] });
      
      if (data?.success) {
        toast({
          title: "NFT Synced!",
          description: `Token #${data.tokenId} synced successfully`,
        });
      }
    },
    onError: (error: any) => {
      DEBUG && console.error('Single token sync failed:', error);
      // Don't show toast for single token failures - handled by caller
    }
  });

  return {
    syncSingleToken: syncMutation.mutate,
    syncSingleTokenAsync: syncMutation.mutateAsync,
    isSyncing: syncMutation.isPending,
  };
}

export function useSyncStatus(collectionAddress?: string) {
  const queryClient = useQueryClient();
  
  const { data, isLoading } = useQuery({
    queryKey: ['sync-status', collectionAddress],
    queryFn: async () => {
      let query = supabase
        .from('nft_sync_status')
        .select('*')
        .order('created_at', { ascending: false });
      
      if (collectionAddress) {
        query = query.eq('collection_address', collectionAddress.toLowerCase());
      }
      
      const { data, error } = await query.limit(10);
      
      if (error) throw error;
      return data as SyncStatus[];
    },
    enabled: !!collectionAddress,
    refetchInterval: (query) => {
      // Auto-refetch if any sync is running
      const hasRunning = query.state.data?.some(s => s.status === 'running');
      return hasRunning ? 3000 : false;
    }
  });

  // Check if latest sync is stuck (running for more than 5 minutes)
  const latestSync = data?.[0];
  const isStuck = latestSync?.status === 'running' && latestSync?.sync_started_at && 
    (new Date().getTime() - new Date(latestSync.sync_started_at).getTime()) > 5 * 60 * 1000;

  // Function to clear stuck sync status
  const clearStuckSync = async () => {
    if (!latestSync || !isStuck) return;
    
    const { error } = await supabase
      .from('nft_sync_status')
      .update({
        status: 'failed',
        last_error: 'Sync timed out after 5 minutes',
        sync_completed_at: new Date().toISOString(),
      })
      .eq('id', latestSync.id);
    
    if (!error) {
      queryClient.invalidateQueries({ queryKey: ['sync-status', collectionAddress] });
    }
  };

  // Return adjusted status - treat stuck as failed
  const effectiveLatestSync = latestSync ? {
    ...latestSync,
    status: isStuck ? 'failed' : latestSync.status,
    last_error: isStuck ? 'Sync timed out - please try again' : latestSync.last_error,
  } : undefined;

  return { 
    syncHistory: data || [], 
    isLoading,
    latestSync: effectiveLatestSync,
    isStuck,
    clearStuckSync,
  };
}
