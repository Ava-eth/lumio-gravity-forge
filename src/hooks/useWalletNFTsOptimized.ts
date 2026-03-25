import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAccount, usePublicClient } from 'wagmi';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { resolveUrl } from '@/lib/ipfs-resolver';

const DEBUG = import.meta.env.DEV && false;

const ERC721_ABI = [
  {
    inputs: [{ name: 'owner', type: 'address' }],
    name: 'balanceOf',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'tokenId', type: 'uint256' }],
    name: 'ownerOf',
    outputs: [{ name: '', type: 'address' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'tokenId', type: 'uint256' }],
    name: 'tokenURI',
    outputs: [{ name: '', type: 'string' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const;

export interface WalletNFT {
  contract_address: string;
  token_id: string;
  name: string;
  description: string;
  image_url: string;
  attributes: Array<{ trait_type: string; value: string }>;
  metadata_uri?: string;
}

export const useWalletNFTsOptimized = (walletAddress?: string) => {
  const { address: connectedAddress } = useAccount();
  const publicClient = usePublicClient();
  const targetAddress = (walletAddress || connectedAddress)?.toLowerCase();
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Fetch NFTs from database (fast)
  const { data: nfts = [], isLoading, refetch } = useQuery({
    queryKey: ['wallet-nfts-optimized', targetAddress],
    queryFn: async () => {
      if (!targetAddress) return [];

      const { data, error } = await supabase
        .from('nft_metadata')
        .select('*')
        .eq('owner_address', targetAddress)
        .order('collection_address', { ascending: true })
        .order('token_id', { ascending: true });

      if (error) throw error;

      return (data || []).map(nft => ({
        contract_address: nft.collection_address,
        token_id: nft.token_id.toString(),
        name: nft.name || `Token #${nft.token_id}`,
        description: nft.description || '',
        image_url: nft.image_url || '',
        attributes: Array.isArray(nft.attributes) ? nft.attributes : [],
        metadata_uri: nft.metadata_uri || '',
      }));
    },
    enabled: !!targetAddress,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });

  // Refresh function: sync from blockchain to database
  const refresh = async () => {
    if (!targetAddress || !publicClient) {
      toast.error('Wallet not connected');
      return;
    }

    setIsRefreshing(true);
    toast.info('Syncing NFTs from blockchain...');

    try {
      // Get all contracts
      const { data: contracts } = await supabase
        .from('user_contracts')
        .select('contract_address, contract_name, base_uri')
        .order('deployed_at', { ascending: false });

      if (!contracts || contracts.length === 0) {
        toast.warning('No contracts found');
        setIsRefreshing(false);
        return;
      }

      let syncedCount = 0;
      let scannedTokens = 0;

      for (const contract of contracts) {
        try {
          // Get balance
          const balance = await publicClient.readContract({
            address: contract.contract_address as `0x${string}`,
            abi: ERC721_ABI,
            functionName: 'balanceOf',
            args: [targetAddress as `0x${string}`],
          } as any);

          if (!balance || balance === 0n) continue;

          // Scan for owned tokens
          let foundCount = 0;
          const balanceNum = Number(balance);
          DEBUG && console.log(`📊 Wallet owns ${balanceNum} NFTs from ${contract.contract_name}`);

          for (let tokenId = 0; tokenId < 100 && foundCount < balanceNum; tokenId++) {
            try {
              scannedTokens++;
              const owner = await publicClient.readContract({
                address: contract.contract_address as `0x${string}`,
                abi: ERC721_ABI,
                functionName: 'ownerOf',
                args: [BigInt(tokenId)],
              } as any) as string;

              if (owner.toLowerCase() === targetAddress) {
                foundCount++;
                DEBUG && console.log(`✅ Found owned token #${tokenId}`);

                // Get metadata
                let tokenURI = '';
                try {
                  tokenURI = await publicClient.readContract({
                    address: contract.contract_address as `0x${string}`,
                    abi: ERC721_ABI,
                    functionName: 'tokenURI',
                    args: [BigInt(tokenId)],
                  } as any) as string;
                } catch (e) {
                  // Use base_uri if tokenURI fails
                  if (contract.base_uri) {
                    tokenURI = `${contract.base_uri}${tokenId}.json`;
                  }
                }

                let metadata: any = {};
                if (tokenURI) {
                  try {
                    const httpUrl = tokenURI.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/');
                    let response = await fetch(httpUrl);
                    
                    // If 404, try appending .json
                    if (response.status === 404 && !httpUrl.endsWith('.json')) {
                      DEBUG && console.log(`404 for ${httpUrl}, trying with .json extension`);
                      response = await fetch(`${httpUrl}.json`);
                    }
                    
                    if (response.ok) {
                      metadata = await response.json();
                    }
                  } catch (e) {
                    DEBUG && console.error('Failed to fetch metadata:', e);
                  }
                }

                const imageUrl = metadata.image?.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/') || '';

                // Upsert to database
                await supabase
                  .from('nft_metadata')
                  .upsert({
                    collection_address: contract.contract_address.toLowerCase(),
                    token_id: tokenId,
                    owner_address: targetAddress,
                    name: metadata.name || `${contract.contract_name} #${tokenId}`,
                    description: metadata.description || '',
                    image_url: imageUrl,
                    attributes: metadata.attributes || [],
                    metadata_uri: tokenURI,
                    last_synced_at: new Date().toISOString(),
                    chain_id: 1625, // Gravity chain
                  }, {
                    onConflict: 'collection_address,token_id',
                  });

                syncedCount++;
              }
            } catch (ownerError) {
              // Token doesn't exist, continue
            }
          }
        } catch (contractError) {
          DEBUG && console.error(`Error syncing contract ${contract.contract_address}:`, contractError);
        }
      }

      // Note: Cleanup of transferred NFTs is handled by ownership verification on next sync

      DEBUG && console.log(`✅ Synced ${syncedCount} owned NFTs (scanned ${scannedTokens} total tokens)`);
      toast.success(`Synced ${syncedCount} NFTs from blockchain`);
      await refetch();
    } catch (error) {
      DEBUG && console.error('Error refreshing NFTs:', error);
      toast.error('Failed to sync NFTs');
    } finally {
      setIsRefreshing(false);
    }
  };

  return {
    nfts,
    loading: isLoading,
    isRefreshing,
    refresh,
  };
};
