import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { usePublicClient } from 'wagmi';
import { supabase } from '@/integrations/supabase/client';
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI } from '@/config/contracts';
import { toast } from 'sonner';

export interface AllMarketplaceListing {
  collection: string;
  tokenId: bigint;
  seller: string;
  price: bigint;
  isPrivate: boolean;
  allowedBuyer: string;
  metadata: {
    name: string;
    description: string;
    image: string;
    attributes: any[];
  };
}

export const useAllMarketplaceListingsOptimized = () => {
  const publicClient = usePublicClient();
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Fetch all active marketplace listings from database
  const { data: listings = [], isLoading, refetch } = useQuery({
    queryKey: ['all-marketplace-listings-optimized'],
    queryFn: async () => {
      // Get all NFTs owned by marketplace
      const { data: marketplaceNFTs } = await supabase
        .from('nft_metadata')
        .select('*')
        .eq('owner_address', MARKETPLACE_CONTRACT_ADDRESS.toLowerCase())
        .order('token_id', { ascending: true });

      if (!marketplaceNFTs || !publicClient) return [];

      const activeListings: AllMarketplaceListing[] = [];

      // Check each escrowed NFT for active listing
      for (const nft of marketplaceNFTs) {
        try {
          const listingData = await publicClient.readContract({
            address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
            abi: MARKETPLACE_ABI,
            functionName: 'listings',
            args: [nft.collection_address as `0x${string}`, BigInt(nft.token_id)],
          } as any) as readonly [string, bigint, string, bigint, boolean, boolean, string];

          const [, , seller, price, active, isPrivate, allowedBuyer] = listingData;

          if (active) {
            activeListings.push({
              collection: nft.collection_address,
              tokenId: BigInt(nft.token_id),
              seller,
              price,
              isPrivate,
              allowedBuyer,
              metadata: {
                name: nft.name || `Token #${nft.token_id}`,
                description: nft.description || '',
                image: nft.image_url || '',
                attributes: Array.isArray(nft.attributes) ? nft.attributes : [],
              },
            });
          }
        } catch (err) {
          console.error(`Error checking listing for ${nft.collection_address}/${nft.token_id}:`, err);
        }
      }

      return activeListings;
    },
    enabled: !!publicClient,
  });

  // Refresh marketplace state
  const refresh = async () => {
    if (!publicClient) {
      toast.error('Not connected to network');
      return;
    }

    setIsRefreshing(true);
    toast.info('Syncing all marketplace listings...');

    try {
      const { data: contracts } = await supabase
        .from('user_contracts')
        .select('contract_address, contract_name, base_uri');

      if (!contracts) {
        toast.warning('No contracts found');
        setIsRefreshing(false);
        return;
      }

      let syncedCount = 0;

      // Sync marketplace ownership for all contracts
      for (const contract of contracts) {
        try {
          // Check marketplace balance
          const balance = await publicClient.readContract({
            address: contract.contract_address as `0x${string}`,
            abi: [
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
            ],
            functionName: 'balanceOf',
            args: [MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`],
          } as any) as bigint;

          if (balance > 0n) {
            // Scan for marketplace-owned tokens and update database
            for (let tokenId = 0; tokenId < 100; tokenId++) {
              try {
                const owner = await publicClient.readContract({
                  address: contract.contract_address as `0x${string}`,
                  abi: [
                    {
                      inputs: [{ name: 'tokenId', type: 'uint256' }],
                      name: 'ownerOf',
                      outputs: [{ name: '', type: 'address' }],
                      stateMutability: 'view',
                      type: 'function',
                    },
                  ],
                  functionName: 'ownerOf',
                  args: [BigInt(tokenId)],
                } as any) as string;

                if (owner.toLowerCase() === MARKETPLACE_CONTRACT_ADDRESS.toLowerCase()) {
                  await supabase
                    .from('nft_metadata')
                    .update({ 
                      owner_address: MARKETPLACE_CONTRACT_ADDRESS.toLowerCase(),
                      last_synced_at: new Date().toISOString(),
                    })
                    .eq('collection_address', contract.contract_address.toLowerCase())
                    .eq('token_id', tokenId);

                  syncedCount++;
                }
              } catch (e) {
                // Token doesn't exist
              }
            }
          }
        } catch (err) {
          console.error(`Error syncing ${contract.contract_address}:`, err);
        }
      }

      toast.success(`Synced ${syncedCount} marketplace NFTs`);
      await refetch();
    } catch (error) {
      console.error('Error refreshing marketplace:', error);
      toast.error('Failed to sync marketplace');
    } finally {
      setIsRefreshing(false);
    }
  };

  return {
    listings,
    loading: isLoading,
    isRefreshing,
    refresh,
    totalListings: listings.length,
  };
};
