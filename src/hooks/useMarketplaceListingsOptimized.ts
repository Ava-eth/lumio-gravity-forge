import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { usePublicClient } from 'wagmi';
import { supabase } from '@/integrations/supabase/client';
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI } from '@/config/contracts';
import { toast } from 'sonner';

export interface OptimizedListing {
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

export interface OptimizedAuction {
  collection: string;
  tokenId: bigint;
  seller: string;
  minBid: bigint;
  highestBid: bigint;
  highestBidder: string;
  endTime: bigint;
  isPrivate: boolean;
  allowedBidder: string;
  metadata: {
    name: string;
    description: string;
    image: string;
    attributes: any[];
  };
}

export const useMarketplaceListingsOptimized = (userAddress?: string) => {
  const publicClient = usePublicClient();
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Fetch from database first
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['marketplace-listings-optimized', userAddress],
    queryFn: async () => {
      if (!userAddress) return { listings: [], auctions: [] };

      // Get NFTs owned by marketplace (escrowed)
      const { data: marketplaceNFTs } = await supabase
        .from('nft_metadata')
        .select('*')
        .eq('owner_address', MARKETPLACE_CONTRACT_ADDRESS.toLowerCase());

      const listings: OptimizedListing[] = [];
      const auctions: OptimizedAuction[] = [];

      if (!marketplaceNFTs || !publicClient) return { listings, auctions };

      // Check marketplace state for each escrowed NFT
      for (const nft of marketplaceNFTs) {
        try {
          // Check listing
          const listingData = await publicClient.readContract({
            address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
            abi: MARKETPLACE_ABI,
            functionName: 'listings',
            args: [nft.collection_address as `0x${string}`, BigInt(nft.token_id)],
          } as any) as readonly [string, bigint, string, bigint, boolean, boolean, string];

          const [, , seller, price, active, isPrivate, allowedBuyer] = listingData;

          if (active && seller.toLowerCase() === userAddress.toLowerCase()) {
            listings.push({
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

          // Check auction
          const auctionData = await publicClient.readContract({
            address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
            abi: MARKETPLACE_ABI,
            functionName: 'auctions',
            args: [nft.collection_address as `0x${string}`, BigInt(nft.token_id)],
          } as any) as readonly [string, bigint, string, bigint, bigint, string, bigint, boolean, boolean, string];

          const [, , auctionSeller, minBid, highestBid, highestBidder, endTime, auctionActive, auctionIsPrivate, allowedBidder] = auctionData;

          if (auctionActive && auctionSeller.toLowerCase() === userAddress.toLowerCase()) {
            auctions.push({
              collection: nft.collection_address,
              tokenId: BigInt(nft.token_id),
              seller: auctionSeller,
              minBid,
              highestBid,
              highestBidder,
              endTime,
              isPrivate: auctionIsPrivate,
              allowedBidder,
              metadata: {
                name: nft.name || `Token #${nft.token_id}`,
                description: nft.description || '',
                image: nft.image_url || '',
                attributes: Array.isArray(nft.attributes) ? nft.attributes : [],
              },
            });
          }
        } catch (err) {
          console.error(`Error checking marketplace state for ${nft.collection_address}/${nft.token_id}:`, err);
        }
      }

      return { listings, auctions };
    },
    enabled: !!userAddress && !!publicClient,
  });

  // Refresh: sync marketplace-owned NFTs
  const refresh = async () => {
    if (!publicClient) {
      toast.error('Not connected to network');
      return;
    }

    setIsRefreshing(true);
    toast.info('Syncing marketplace listings...');

    try {
      // Get all contracts
      const { data: contracts } = await supabase
        .from('user_contracts')
        .select('contract_address');

      if (!contracts) {
        toast.warning('No contracts found');
        setIsRefreshing(false);
        return;
      }

      let syncedCount = 0;

      // For each contract, update ownership of marketplace-held NFTs
      for (const contract of contracts) {
        try {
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
            ],
            functionName: 'balanceOf',
            args: [MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`],
          } as any) as bigint;

          if (balance > 0n) {
            // Update ownership in database for escrowed NFTs
            await supabase
              .from('nft_metadata')
              .update({ 
                owner_address: MARKETPLACE_CONTRACT_ADDRESS.toLowerCase(),
                last_synced_at: new Date().toISOString(),
              })
              .eq('collection_address', contract.contract_address.toLowerCase());

            syncedCount++;
          }
        } catch (err) {
          console.error(`Error syncing ${contract.contract_address}:`, err);
        }
      }

      toast.success(`Synced marketplace state`);
      await refetch();
    } catch (error) {
      console.error('Error refreshing marketplace:', error);
      toast.error('Failed to sync marketplace');
    } finally {
      setIsRefreshing(false);
    }
  };

  return {
    listings: data?.listings || [],
    auctions: data?.auctions || [],
    loading: isLoading,
    isRefreshing,
    refresh,
    totalListings: (data?.listings.length || 0) + (data?.auctions.length || 0),
  };
};
