import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from './use-toast';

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
  });

  return { 
    nfts: data || [], 
    isLoading, 
    error,
    refetch 
  };
}

export function useSyncMetadata() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const syncMutation = useMutation({
    mutationFn: async (collectionAddress: string) => {
      const { data, error } = await supabase.functions.invoke('sync-nft-metadata', {
        body: { collectionAddress }
      });

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      // Invalidate related queries
      queryClient.invalidateQueries({ queryKey: ['nft-metadata'] });
      queryClient.invalidateQueries({ queryKey: ['sync-status'] });
      
      // Show success message with sync stats
      if (data?.synced > 0) {
        toast({
          title: "Sync Complete",
          description: `Successfully synced ${data.synced} NFT${data.synced > 1 ? 's' : ''} from blockchain`,
        });
      }
    },
    onError: (error: any) => {
      console.error('Sync failed:', error);
      toast({
        title: "Sync Failed",
        description: error?.message || "Failed to sync metadata from blockchain",
        variant: "destructive"
      });
    }
  });

  return {
    syncMetadata: syncMutation.mutate,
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
