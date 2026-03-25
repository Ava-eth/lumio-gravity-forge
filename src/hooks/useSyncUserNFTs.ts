/**
 * Manual NFT Sync Hook
 * 
 * Allows users to manually sync their NFTs from blockchain to database.
 * Useful for:
 * - Newly minted NFTs not yet indexed
 * - NFTs received via direct transfer
 * - Verifying blockchain state matches database
 * 
 * Uses existing useContractSync hook which was migrated to use nft_metadata table.
 */

import { useState } from 'react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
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
    setProgress({ current: 0, total: 0 });

    try {
      // Get all Lumio Factory collections (user_contracts)
      const { data: collections, error: collectionsError } = await supabase
        .from('user_contracts')
        .select('contract_address, contract_name, total_minted')
        .order('created_at', { ascending: false });

      if (collectionsError) throw collectionsError;

      if (!collections || collections.length === 0) {
        toast({
          title: 'No collections found',
          description: 'No Lumio Factory collections to sync',
        });
        setIsSyncing(false);
        return;
      }

      setProgress({ current: 0, total: collections.length });

      let totalNFTsSynced = 0;

      // Sync each collection
      for (let i = 0; i < collections.length; i++) {
        const collection = collections[i];
        setProgress({
          current: i + 1,
          total: collections.length,
          collectionName: collection.contract_name || 'Unknown Collection',
        });

        // Check each token in this collection for ownership
        const totalMinted = collection.total_minted || 0;
        
        for (let tokenId = 0; tokenId < totalMinted; tokenId++) {
          try {
            // Check blockchain ownership via RPC call
            const ownerResponse = await fetch('https://rpc.gravity.xyz', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                jsonrpc: '2.0',
                id: 1,
                method: 'eth_call',
                params: [
                  {
                    to: collection.contract_address,
                    data: '0x6352211e' + tokenId.toString(16).padStart(64, '0'), // ownerOf(uint256)
                  },
                  'latest',
                ],
              }),
            });

            const ownerData = await ownerResponse.json();
            if (!ownerData.result || ownerData.result === '0x') continue;

            const ownerWallet = ('0x' + ownerData.result.slice(-40)).toLowerCase();

            // If this NFT belongs to the user, ensure it's in nft_metadata
            if (ownerWallet === walletAddress.toLowerCase()) {
              // Check if entry exists first - don't overwrite listing status!
              const { data: existing } = await supabase
                .from('nft_metadata')
                .select('is_listed')
                .eq('collection_address', collection.contract_address.toLowerCase())
                .eq('token_id', tokenId)
                .maybeSingle();
              
              const upsertData: any = {
                collection_address: collection.contract_address.toLowerCase(),
                token_id: tokenId,
                owner_address: walletAddress.toLowerCase(),
                name: `${collection.contract_name} #${tokenId}`,
                description: `NFT from ${collection.contract_name} collection`,
                last_synced_at: new Date().toISOString(),
                chain_id: 1625, // Gravity - this hook uses Gravity RPC
              };
              
              // Only set is_listed: false for NEW entries
              if (!existing) {
                upsertData.is_listed = false;
              }
              
              // Upsert into nft_metadata
              const { error: upsertError } = await supabase
                .from('nft_metadata')
                .upsert(upsertData, {
                    onConflict: 'collection_address,token_id',
                  }
                );

              if (!upsertError) {
                totalNFTsSynced++;
              }
            }
          } catch (tokenError) {
            console.error(`Error syncing token ${tokenId}:`, tokenError);
            // Continue with next token
          }
        }
      }

      // Invalidate queries to refresh UI
      await queryClient.invalidateQueries({
        queryKey: ['user-nfts-enriched-fast', walletAddress.toLowerCase()],
      });
      await queryClient.invalidateQueries({
        queryKey: ['user-marketplace-listings', walletAddress.toLowerCase()],
      });

      toast({
        title: 'Sync complete!',
        description: `Synced ${totalNFTsSynced} NFT${totalNFTsSynced !== 1 ? 's' : ''} from ${collections.length} collection${collections.length !== 1 ? 's' : ''}`,
      });
    } catch (error: any) {
      console.error('NFT sync error:', error);
      toast({
        title: 'Sync failed',
        description: error.message || 'Failed to sync NFTs from blockchain',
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
