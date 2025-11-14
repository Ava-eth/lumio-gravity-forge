import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { usePublicClient } from 'wagmi';
import { supabase } from '@/integrations/supabase/client';
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI } from '@/config/contracts';
import { useWallet } from '@/hooks/useWallet';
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

export interface AllMarketplaceAuction {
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

export const useAllMarketplaceListingsOptimized = () => {
  const publicClient = usePublicClient();
  const { address: currentUserAddress } = useWallet();
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Fetch all active marketplace listings and auctions from blockchain with auto-refresh
  const { data, isLoading, refetch, error } = useQuery({
    queryKey: ['all-marketplace-listings-optimized'], // Removed currentUserAddress - marketplace data is public
    queryFn: async () => {
      // Get all NFTs owned by marketplace
      let marketplaceNFTs = null;
      let supabaseError = null;
      
      try {
        const { data, error } = await supabase
          .from('nft_metadata')
          .select('*')
          .eq('owner_address', MARKETPLACE_CONTRACT_ADDRESS.toLowerCase())
          .order('token_id', { ascending: true });
        
        marketplaceNFTs = data;
        supabaseError = error;
        
        if (error) {
          console.error('Supabase query error:', error);
          // Return empty data instead of failing completely
          return { listings: [], auctions: [] };
        }
      } catch (e) {
        console.error('Supabase connection error:', e);
        return { listings: [], auctions: [] };
      }

      if (!marketplaceNFTs || !publicClient) {
        console.warn('Missing marketplaceNFTs or publicClient', { 
          hasNFTs: !!marketplaceNFTs, 
          hasPubClient: !!publicClient,
          nftCount: marketplaceNFTs?.length || 0
        });
        return { listings: [], auctions: [] };
      }

      const activeListings: AllMarketplaceListing[] = [];
      const activeAuctions: AllMarketplaceAuction[] = [];
      let successCount = 0;
      let errorCount = 0;

      // Check each escrowed NFT for active listing or auction
      for (const nft of marketplaceNFTs) {
        try {
          // Check for listing
          let listingData;
          try {
            listingData = await publicClient.readContract({
              address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
              abi: MARKETPLACE_ABI,
              functionName: 'listings',
              args: [nft.collection_address as `0x${string}`, BigInt(nft.token_id)],
            } as any) as readonly [string, bigint, string, bigint, boolean, boolean, string];
          } catch (e) {
            console.debug(`Failed to read listing for ${nft.collection_address}/${nft.token_id}:`, e);
            errorCount++;
            continue;
          }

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
            successCount++;
          }

          // Check for auction
          let auctionData;
          try {
            auctionData = await publicClient.readContract({
              address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
              abi: MARKETPLACE_ABI,
              functionName: 'auctions',
              args: [nft.collection_address as `0x${string}`, BigInt(nft.token_id)],
            } as any) as readonly [string, bigint, string, bigint, bigint, string, bigint, boolean, boolean, string];
          } catch (e) {
            console.debug(`Failed to read auction for ${nft.collection_address}/${nft.token_id}:`, e);
            errorCount++;
            continue;
          }

          const [, , auctionSeller, minBid, highestBid, highestBidder, endTime, auctionActive, auctionIsPrivate, allowedBidder] = auctionData;

          if (auctionActive) {
            // Filter private auctions - only show to allowed bidder or seller
            if (auctionIsPrivate) {
              const isAllowedBidder = currentUserAddress && allowedBidder.toLowerCase() === currentUserAddress.toLowerCase();
              const isSeller = currentUserAddress && auctionSeller.toLowerCase() === currentUserAddress.toLowerCase();
              
              if (!isAllowedBidder && !isSeller) {
                continue; // Skip this private auction
              }
            }
            
            activeAuctions.push({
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
            successCount++;
          }
        } catch (err) {
          console.error(`Error checking listing/auction for ${nft.collection_address}/${nft.token_id}:`, err);
          errorCount++;
        }
      }

      console.log(`Marketplace query completed: ${activeListings.length} listings, ${activeAuctions.length} auctions, ${successCount} successes, ${errorCount} errors`);
      return { listings: activeListings, auctions: activeAuctions };
    },
    enabled: !!publicClient,
    refetchInterval: 60000, // Auto-refresh every 60 seconds (1 minute)
    staleTime: 50000, // Consider data stale after 50 seconds
  });

  const listings = data?.listings || [];
  const auctions = data?.auctions || [];

  // Log query errors for debugging
  if (error) {
    console.error('Marketplace listings query error:', error);
  }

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
    auctions,
    loading: isLoading,
    isRefreshing,
    refresh,
    totalListings: listings.length,
    totalAuctions: auctions.length,
  };
};
