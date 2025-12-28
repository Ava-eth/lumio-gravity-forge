/**
 * Contract Sync Hook
 * 
 * IMPORTANT: NFT metadata sync to nft_metadata table is DEPRECATED.
 * Gravity Explorer API (https://explorer.gravity.xyz/api/v2) is now the source of truth.
 * 
 * This hook now ONLY syncs:
 * - Contract stats (total_minted) to user_contracts table
 * 
 * The nft_metadata table will be deprecated and eventually dropped.
 * Use useGravityWalletNFTs or useGravityNFTsWithListings for NFT data.
 */

import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from './use-toast';

const DEBUG = import.meta.env.DEV && false;

export function useContractSync() {
  const { toast } = useToast();
  const [isSyncing, setIsSyncing] = useState(false);

  const syncContractStats = async (contractAddress: string) => {
    try {
      // Fetch tokenCounter from blockchain
      const response = await fetch(`https://rpc.gravity.xyz`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'eth_call',
          params: [{
            to: contractAddress,
            data: '0xd082e381' // tokenCounter() function signature
          }, 'latest']
        })
      });

      const data = await response.json();
      if (!data.result) {
        console.error('No result from tokenCounter');
        return 0;
      }

      const tokenCounter = parseInt(data.result, 16);
      
      // Update database
      const { error } = await supabase
        .from('user_contracts')
        .update({ total_minted: tokenCounter })
        .eq('contract_address', contractAddress.toLowerCase());

      if (error) {
        console.error('Error updating contract stats:', error);
      }

      return tokenCounter;
    } catch (error) {
      console.error('Error syncing contract stats:', error);
      return 0;
    }
  };

  const syncAllContractsStats = async (contracts: any[]) => {
    setIsSyncing(true);
    try {
      const promises = contracts.map(contract => 
        syncContractStats(contract.contract_address)
      );
      await Promise.all(promises);
      
      toast({
        title: "Contracts synced",
        description: "Contract statistics updated from blockchain"
      });
    } catch (error) {
      console.error('Error syncing all contracts:', error);
    } finally {
      setIsSyncing(false);
    }
  };

  /**
   * DEPRECATED: NFT metadata sync no longer writes to nft_metadata
   * Gravity Explorer API is now the source of truth for NFT metadata.
   * 
   * This function now only syncs contract stats and returns success.
   * NFT metadata is fetched directly from Gravity Explorer API at runtime.
   */
  const syncAllNFTsForContract = async (
    contractAddress: string,
    _contractName: string
  ) => {
    try {
      // Only sync contract stats - no more nft_metadata writes
      const totalMinted = await syncContractStats(contractAddress);
      
      DEBUG && console.log(`[DEPRECATED] syncAllNFTsForContract called for ${contractAddress}. ` +
        `NFT metadata is now fetched from Gravity Explorer API. Total minted: ${totalMinted}`);
      
      // Return as if all synced - metadata comes from Gravity API now
      return { synced: totalMinted, total: totalMinted };
    } catch (error) {
      console.error('Error syncing contract:', error);
      return { synced: 0, total: 0 };
    }
  };

  /**
   * DEPRECATED: No longer syncs NFT metadata to database.
   * Just syncs contract stats for all contracts owned by wallet.
   */
  const syncNFTsForWallet = async (walletAddress: string) => {
    try {
      // Get user ID from wallet
      const { data: userData } = await supabase
        .from('users')
        .select('id')
        .eq('wallet_address', walletAddress)
        .maybeSingle();

      if (!userData) return { synced: 0, contracts: 0 };

      // Get all contracts from factory
      const { data: contracts } = await supabase
        .from('user_contracts')
        .select('contract_address, contract_name');

      if (!contracts) return { synced: 0, contracts: 0 };

      let totalSynced = 0;

      // Sync contract stats only (no more nft_metadata writes)
      for (const contract of contracts) {
        const result = await syncAllNFTsForContract(
          contract.contract_address,
          contract.contract_name
        );
        totalSynced += result.synced;
      }

      return { synced: totalSynced, contracts: contracts.length };
    } catch (error) {
      console.error('Error syncing NFTs for wallet:', error);
      return { synced: 0, contracts: 0 };
    }
  };

  return {
    syncContractStats,
    syncAllContractsStats,
    syncAllNFTsForContract,
    syncNFTsForWallet,
    isSyncing
  };
}
