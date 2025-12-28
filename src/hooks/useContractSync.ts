import { useState } from 'react';
import { useReadContract } from 'wagmi';
import { supabase } from '@/integrations/supabase/client';
import { NFT_COLLECTION_ABI } from '@/config/contracts';
import { useToast } from './use-toast';
import { resolveUrl } from '@/lib/ipfs-resolver';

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

  const syncAllNFTsForContract = async (
    contractAddress: string,
    contractName: string
  ) => {
    try {
      // Get total minted
      const totalMinted = await syncContractStats(contractAddress);
      if (totalMinted === 0) return { synced: 0, total: 0 };

      let syncedCount = 0;

      // Fetch all tokens and their owners
      for (let tokenId = 0; tokenId < totalMinted; tokenId++) {
        try {
          // Check if already in nft_metadata database
          const { data: existing } = await supabase
            .from('nft_metadata')
            .select('id, owner_address')
            .eq('collection_address', contractAddress.toLowerCase())
            .eq('token_id', tokenId)
            .maybeSingle();

          // Get owner from blockchain
          const ownerResponse = await fetch(`https://rpc.gravity.xyz`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              jsonrpc: '2.0',
              id: 1,
              method: 'eth_call',
              params: [{
                to: contractAddress,
                data: '0x6352211e' + tokenId.toString(16).padStart(64, '0') // ownerOf(uint256)
              }, 'latest']
            })
          });

          const ownerData = await ownerResponse.json();
          if (!ownerData.result || ownerData.result === '0x') continue;

          const ownerWallet = ('0x' + ownerData.result.slice(-40)).toLowerCase();

          // If exists, update owner if changed
          if (existing) {
            if (existing.owner_address.toLowerCase() !== ownerWallet) {
              await supabase
                .from('nft_metadata')
                .update({ 
                  owner_address: ownerWallet,
                  last_synced_at: new Date().toISOString()
                })
                .eq('id', existing.id);
              syncedCount++;
            }
            continue;
          }

          // Fetch metadata
          let nftName = `${contractName} #${tokenId}`;
          let nftDescription = `From ${contractName} collection`;
          let nftImage = '/lumio-logo.png';
          let attributes: any[] = [];

          try {
            const tokenURIResponse = await fetch(`https://rpc.gravity.xyz`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                jsonrpc: '2.0',
                id: 1,
                method: 'eth_call',
                params: [{
                  to: contractAddress,
                  data: '0xc87b56dd' + tokenId.toString(16).padStart(64, '0') // tokenURI(uint256)
                }, 'latest']
              })
            });

            const tokenURIData = await tokenURIResponse.json();
            if (tokenURIData.result && tokenURIData.result !== '0x') {
              const hexString = tokenURIData.result.slice(2);
              const tokenURI = hexString.match(/.{1,2}/g)
                ?.map(byte => String.fromCharCode(parseInt(byte, 16)))
                .join('')
                .replace(/\x00/g, '');

              if (tokenURI) {
                const metadataUrl = resolveUrl(tokenURI) || tokenURI;

                const metadataResponse = await fetch(metadataUrl);
                if (metadataResponse.ok) {
                  const metadata = await metadataResponse.json();
                  nftName = metadata.name || nftName;
                  nftDescription = metadata.description || nftDescription;
                  nftImage = resolveUrl(metadata.image) || nftImage;
                  attributes = metadata.attributes || [];
                }
              }
            }
          } catch (metadataError) {
            DEBUG && console.log(`No metadata for token ${tokenId}, using defaults`);
          }

          // Insert/upsert NFT into nft_metadata
          // CRITICAL: Don't overwrite is_listed, seller_address, marketplace_contract, price
          // These are managed by the listing flow, not sync
          const { data: existingForUpsert } = await supabase
            .from('nft_metadata')
            .select('is_listed')
            .eq('collection_address', contractAddress.toLowerCase())
            .eq('token_id', tokenId)
            .maybeSingle();
          
          const upsertData: any = {
            collection_address: contractAddress.toLowerCase(),
            token_id: tokenId,
            owner_address: ownerWallet,
            name: nftName,
            description: nftDescription,
            image_url: nftImage,
            attributes: attributes,
            last_synced_at: new Date().toISOString()
          };
          
          // Only set is_listed: false for NEW entries, not updates
          if (!existingForUpsert) {
            upsertData.is_listed = false;
          }
          
          const { error: insertError } = await supabase
            .from('nft_metadata')
            .upsert(upsertData, {
              onConflict: 'collection_address,token_id'
            });

          if (!insertError) {
            syncedCount++;
          }
        } catch (tokenError) {
          console.error(`Error syncing token ${tokenId}:`, tokenError);
        }
      }

      return { synced: syncedCount, total: totalMinted };
    } catch (error) {
      console.error('Error syncing NFTs for contract:', error);
      return { synced: 0, total: 0 };
    }
  };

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

      // Sync NFTs from each contract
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
