import { useReadContract, useWriteContract, useWaitForTransactionReceipt, useAccount, useConfig } from 'wagmi';
import { useState, useCallback, useEffect, useMemo } from 'react';
import { parseEther, formatEther, decodeEventLog } from 'viem';
import { getPublicClient } from 'wagmi/actions';
import { useQueryClient, useQuery } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { getOpenMarketConfigForChain } from '@/config/contracts';
import { gravityChain } from '@/config/wagmi';
import { monadChain } from '@/config/chains';
import { supabase } from '@/integrations/supabase/client';

const DEBUG = import.meta.env.DEV && false;

/**
 * Collection Offer structure from TheOpenMarketV2 contract
 * For external NFT collections only (not factory collections)
 */
export interface OpenMarketCollectionOffer {
  offerId: number;
  collection: `0x${string}`;
  offeror: `0x${string}`;
  offerPrice: bigint;
  payToken: `0x${string}`;
  quantity: bigint;
  expiresAt: bigint;
  active: boolean;
}

/**
 * Raw tuple from contract getCollectionOffers()
 */
interface RawCollectionOffer {
  collection: `0x${string}`;
  offeror: `0x${string}`;
  offerPrice: bigint;
  payToken: `0x${string}`;
  quantity: bigint;
  expiresAt: bigint;
  active: boolean;
}

export interface UseOpenMarketCollectionOffersResult {
  offers: OpenMarketCollectionOffer[];
  bestOffer: OpenMarketCollectionOffer | null;
  isLoading: boolean;
  refetch: () => void;
  // Write functions
  makeOffer: (quantity: number, durationDays: number, priceInG: number) => Promise<`0x${string}` | null>;
  acceptOffer: (tokenId: bigint, offerId: number) => Promise<`0x${string}` | null>;
  cancelOffer: (offerId: number) => Promise<`0x${string}` | null>;
  isPending: boolean;
}

/**
 * Hook for Open Market V2 Collection Offers
 * Used for external/imported NFT collections (not Lumio Factory collections)
 * 
 * Features:
 * - Make collection-wide offers on any ERC721 collection
 * - Accept offers as an NFT owner (instant sell)
 * - Cancel your own offers and get refunded
 * 
 * Contract: TheOpenMarketV2 at 0x041e455Ab27EDc47b46592dBCEF4f43415029daD
 */
export function useOpenMarketCollectionOffers(
  collectionAddress: string | undefined
): UseOpenMarketCollectionOffersResult {
  const { toast } = useToast();
  const { address, chain } = useAccount();
  const { writeContractAsync } = useWriteContract();
  const queryClient = useQueryClient();
  const config = useConfig();
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();

  const isMonad = chain?.id === monadChain.id;
  const activeChain = isMonad ? monadChain : gravityChain;
  const activeOpenMarket = getOpenMarketConfigForChain(chain?.id);

  const { isLoading: isConfirming } = useWaitForTransactionReceipt({
    hash: txHash,
  });

  // Read all active collection offers from contract
  const { 
    data: rawOffers, 
    isLoading: isLoadingOffers, 
    refetch 
  } = useReadContract({
    address: activeOpenMarket.address as `0x${string}`,
    abi: activeOpenMarket.abi,
    functionName: 'getCollectionOffers',
    args: collectionAddress ? [collectionAddress as `0x${string}`] : undefined,
    chainId: activeChain.id,
    query: {
      enabled: !!collectionAddress,
      refetchInterval: 30000, // Refresh every 30 seconds
      staleTime: 10000,
    },
  });

  // Read next collection offer ID (for iterating through all offers)
  const { data: nextOfferId } = useReadContract({
    address: activeOpenMarket.address as `0x${string}`,
    abi: activeOpenMarket.abi,
    functionName: 'nextCollectionOfferId',
    chainId: activeChain.id,
    query: {
      enabled: !!collectionAddress,
      refetchInterval: 30000,
    },
  });

  // Fetch offers with actual IDs by iterating through getCollectionOfferById
  // This is necessary because getCollectionOffers() doesn't return the offer IDs
  const { data: offersWithIds, isLoading: isLoadingOfferIds } = useQuery({
    queryKey: ['openMarketCollectionOffers', collectionAddress, nextOfferId?.toString()],
    queryFn: async () => {
      if (!collectionAddress || !nextOfferId || nextOfferId === 0n) return [];
      
      const publicClient = getPublicClient(config, { chainId: activeChain.id });
      if (!publicClient) return [];

      const normalizedCollection = collectionAddress.toLowerCase();
      const offers: OpenMarketCollectionOffer[] = [];
      
      // Iterate through all offer IDs from 1 to nextOfferId-1
      for (let i = 1; i < Number(nextOfferId); i++) {
        try {
          const offer = await publicClient.readContract({
            address: activeOpenMarket.address as `0x${string}`,
            abi: activeOpenMarket.abi,
            functionName: 'getCollectionOfferById',
            args: [BigInt(i)],
          } as any) as RawCollectionOffer;
          
          // Only include offers for this collection that are active and not expired
          if (
            offer.collection.toLowerCase() === normalizedCollection &&
            offer.active &&
            Number(offer.expiresAt) * 1000 > Date.now() &&
            Number(offer.quantity) > 0
          ) {
            offers.push({
              offerId: i, // Use the ACTUAL contract offer ID
              collection: offer.collection,
              offeror: offer.offeror,
              offerPrice: offer.offerPrice,
              payToken: offer.payToken,
              quantity: offer.quantity,
              expiresAt: offer.expiresAt,
              active: offer.active,
            });
          }
        } catch (e) {
          DEBUG && console.log('Error fetching offer', i, e);
        }
      }
      
      // Sort by price descending (best first)
      return offers.sort((a, b) => Number(b.offerPrice - a.offerPrice));
    },
    enabled: !!collectionAddress && !!nextOfferId && nextOfferId > 0n,
    refetchInterval: 30000,
    staleTime: 10000,
  });

  // Use the offers with actual IDs
  const offers = useMemo(() => offersWithIds || [], [offersWithIds]);

  // Best offer is the highest priced active offer
  const bestOffer = offers.length > 0 ? offers[0] : null;

  // Combined loading state
  const isLoading = isLoadingOffers || isLoadingOfferIds;

  /**
   * Make a collection-wide offer
   * @param quantity Number of NFTs willing to buy at this price
   * @param durationDays How long the offer should be valid
   * @param priceInG Price per NFT in G tokens
   */
  const makeOffer = useCallback(async (
    quantity: number,
    durationDays: number,
    priceInG: number
  ): Promise<`0x${string}` | null> => {
    if (!collectionAddress || !address) {
      toast({
        title: "Error",
        description: "Please connect your wallet",
        variant: "destructive",
      });
      return null;
    }

    try {
      const totalValue = parseEther(String(priceInG * quantity)); // Total G to escrow
      const durationSeconds = BigInt(durationDays * 24 * 60 * 60);

      DEBUG && console.log('Making collection offer:', {
        collection: collectionAddress,
        quantity,
        durationSeconds: durationSeconds.toString(),
        totalValue: totalValue.toString(),
        pricePerNFT: priceInG,
      });

      toast({
        title: "Making Collection Offer",
        description: `Offering ${priceInG} G each for ${quantity} NFT(s)`,
      });

      const hash = await writeContractAsync({
        address: activeOpenMarket.address as `0x${string}`,
        abi: activeOpenMarket.abi,
        functionName: 'makeCollectionOffer',
        args: [
          collectionAddress as `0x${string}`,
          BigInt(quantity),
          durationSeconds,
        ],
        value: totalValue,
        account: address,
        chain: activeChain,
      });

      setTxHash(hash);

      // Wait for confirmation and record to database
      const publicClient = getPublicClient(config, { chainId: activeChain.id });
      if (publicClient) {
        const receipt = await publicClient.waitForTransactionReceipt({ hash });
        
        // Extract offerId from CollectionOfferMade event
        let offerId: number | null = null;
        for (const log of receipt.logs) {
          try {
            if (!('topics' in log) || !(log as any).topics) continue;
            const logWithTopics = log as { data: `0x${string}`; topics: [`0x${string}`, ...`0x${string}`[]] };
            const decoded = decodeEventLog({
              abi: activeOpenMarket.abi,
              data: logWithTopics.data,
              topics: logWithTopics.topics,
            }) as { eventName?: string; args?: { collectionOfferId?: bigint } };
            
            if (decoded.eventName === 'CollectionOfferMade' && decoded.args?.collectionOfferId !== undefined) {
              offerId = Number(decoded.args.collectionOfferId);
              break;
            }
          } catch {
            // Not our event
          }
        }

        // Record to database for indexing
        // Note: Using type assertion until DB types are regenerated after migration
        const { error: insertError } = await (supabase as any)
          .from('collection_offers')
          .insert({
            offer_id: offerId,
            collection_address: collectionAddress.toLowerCase(),
            offeror_address: address.toLowerCase(),
            offer_price: priceInG,
            quantity: quantity,
            expires_at: new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString(),
            is_active: true,
            marketplace: 'open_market_v2',
            transaction_hash: hash,
            block_number: Number(receipt.blockNumber),
          });

        if (insertError) {
          DEBUG && console.error('Failed to record collection offer:', insertError);
        }

        // Record activity
        const { data: userData } = await supabase
          .from('users')
          .select('id')
          .eq('wallet_address', address.toLowerCase())
          .maybeSingle();

        await supabase.from('activities').insert({
          user_id: userData?.id || null,
          activity_type: 'collection_offer',
          from_address: address.toLowerCase(),
          collection_address: collectionAddress.toLowerCase(),
          price: priceInG * quantity,
          transaction_hash: hash,
          marketplace: 'open_market_v2',
        });
      }

      toast({
        title: "Collection Offer Made!",
        description: `Your offer for ${quantity} NFT(s) at ${priceInG} G each is now active`,
      });

      // Invalidate queries
      queryClient.invalidateQueries({ queryKey: ['collectionOffers', collectionAddress.toLowerCase()] });
      queryClient.invalidateQueries({ queryKey: ['openMarketCollectionOffers', collectionAddress] });
      setTimeout(() => refetch(), 2000);

      return hash;
    } catch (error: any) {
      DEBUG && console.error('Make collection offer error:', error);
      toast({
        title: "Offer Failed",
        description: error.shortMessage || error.message || "Failed to make collection offer",
        variant: "destructive",
      });
      return null;
    }
  }, [collectionAddress, address, writeContractAsync, config, toast, queryClient, refetch]);

  /**
   * Accept a collection offer by selling your NFT
   * @param tokenId The token ID to sell
   * @param offerId The collection offer ID to accept
   */
  const acceptOffer = useCallback(async (
    tokenId: bigint,
    offerId: number
  ): Promise<`0x${string}` | null> => {
    if (!collectionAddress || !address) {
      toast({
        title: "Error",
        description: "Please connect your wallet",
        variant: "destructive",
      });
      return null;
    }

    try {
      DEBUG && console.log('Accepting collection offer:', {
        collection: collectionAddress,
        tokenId: tokenId.toString(),
        offerId,
      });

      toast({
        title: "Accepting Offer",
        description: `Selling NFT #${tokenId} to collection offer...`,
      });

      const hash = await writeContractAsync({
        address: activeOpenMarket.address as `0x${string}`,
        abi: activeOpenMarket.abi,
        functionName: 'acceptCollectionOffer',
        args: [
          collectionAddress as `0x${string}`,
          tokenId,
          BigInt(offerId),
        ],
        account: address,
        chain: activeChain,
      });

      setTxHash(hash);

      // Wait for confirmation
      const publicClient = getPublicClient(config, { chainId: activeChain.id });
      if (publicClient) {
        const receipt = await publicClient.waitForTransactionReceipt({ hash });

        // Update database - decrement quantity
        // Note: Using type assertion until DB types are regenerated after migration
        try {
          await (supabase as any).rpc('decrement_offer_quantity', { 
            p_offer_id: offerId, 
            p_marketplace: 'open_market_v2' 
          });
        } catch (dbError) {
          DEBUG && console.error('Failed to update offer quantity:', dbError);
        }

        // Record sale activity
        const { data: userData } = await supabase
          .from('users')
          .select('id')
          .eq('wallet_address', address.toLowerCase())
          .maybeSingle();

        // Get the offer details for price
        const offer = offers.find(o => o.offerId === offerId);
        const salePrice = offer ? Number(formatEther(offer.offerPrice)) : 0;

        await supabase.from('activities').insert({
          user_id: userData?.id || null,
          activity_type: 'sale',
          from_address: address.toLowerCase(),
          to_address: offer?.offeror.toLowerCase(),
          seller_address: address.toLowerCase(),
          buyer_address: offer?.offeror.toLowerCase(),
          collection_address: collectionAddress.toLowerCase(),
          token_id: Number(tokenId),
          price: salePrice,
          transaction_hash: hash,
          marketplace: 'open_market_v2',
        });
      }

      toast({
        title: "NFT Sold!",
        description: `Successfully sold NFT #${tokenId}`,
      });

      queryClient.invalidateQueries({ queryKey: ['collectionOffers', collectionAddress.toLowerCase()] });
      queryClient.invalidateQueries({ queryKey: ['openMarketCollectionOffers', collectionAddress] });
      queryClient.invalidateQueries({ queryKey: ['walletNFTs'] });
      setTimeout(() => refetch(), 2000);

      return hash;
    } catch (error: any) {
      DEBUG && console.error('Accept collection offer error:', error);
      toast({
        title: "Sale Failed",
        description: error.shortMessage || error.message || "Failed to accept collection offer",
        variant: "destructive",
      });
      return null;
    }
  }, [collectionAddress, address, offers, writeContractAsync, config, toast, queryClient, refetch]);

  /**
   * Cancel your own collection offer and get refunded
   * @param offerId The collection offer ID to cancel
   */
  const cancelOffer = useCallback(async (
    offerId: number
  ): Promise<`0x${string}` | null> => {
    if (!address) {
      toast({
        title: "Error",
        description: "Please connect your wallet",
        variant: "destructive",
      });
      return null;
    }

    try {
      DEBUG && console.log('Cancelling collection offer:', { offerId });

      toast({
        title: "Cancelling Offer",
        description: "Cancelling your collection offer...",
      });

      const hash = await writeContractAsync({
        address: activeOpenMarket.address as `0x${string}`,
        abi: activeOpenMarket.abi,
        functionName: 'cancelCollectionOffer',
        args: [BigInt(offerId)],
        account: address,
        chain: activeChain,
      });

      setTxHash(hash);

      // Wait for confirmation
      const publicClient = getPublicClient(config, { chainId: activeChain.id });
      if (publicClient) {
        await publicClient.waitForTransactionReceipt({ hash });

        // Update database
        // Note: Using type assertion until DB types are regenerated after migration
        try {
          await (supabase as any)
            .from('collection_offers')
            .update({ 
              is_active: false,
              updated_at: new Date().toISOString(),
            })
            .eq('offer_id', offerId)
            .eq('marketplace', 'open_market_v2');
        } catch (dbError) {
          DEBUG && console.error('Failed to update offer in database:', dbError);
        }
      }

      toast({
        title: "Offer Cancelled",
        description: "Your offer has been cancelled and funds refunded",
      });

      if (collectionAddress) {
        queryClient.invalidateQueries({ queryKey: ['collectionOffers', collectionAddress.toLowerCase()] });
        queryClient.invalidateQueries({ queryKey: ['openMarketCollectionOffers', collectionAddress] });
      }
      setTimeout(() => refetch(), 2000);

      return hash;
    } catch (error: any) {
      DEBUG && console.error('Cancel collection offer error:', error);
      toast({
        title: "Cancellation Failed",
        description: error.shortMessage || error.message || "Failed to cancel collection offer",
        variant: "destructive",
      });
      return null;
    }
  }, [address, collectionAddress, writeContractAsync, config, toast, queryClient, refetch]);

  // Combined refetch function
  const refetchAll = useCallback(() => {
    refetch();
    queryClient.invalidateQueries({ queryKey: ['openMarketCollectionOffers', collectionAddress] });
  }, [refetch, queryClient, collectionAddress]);

  return {
    offers,
    bestOffer,
    isLoading,
    refetch: refetchAll,
    makeOffer,
    acceptOffer,
    cancelOffer,
    isPending: isConfirming,
  };
}

/**
 * Hook to get a single collection offer by ID
 */
export function useOpenMarketCollectionOfferById(offerId: number | undefined) {
  const { chain } = useAccount();
  const isMonad = chain?.id === monadChain.id;
  const activeChainLocal = isMonad ? monadChain : gravityChain;
  const openMarket = getOpenMarketConfigForChain(chain?.id);
  
  const { data, isLoading, refetch } = useReadContract({
    address: openMarket.address as `0x${string}`,
    abi: openMarket.abi,
    functionName: 'getCollectionOfferById',
    args: offerId !== undefined ? [BigInt(offerId)] : undefined,
    chainId: activeChainLocal.id,
    query: {
      enabled: offerId !== undefined,
    },
  });

  const offer: OpenMarketCollectionOffer | null = data ? {
    offerId: offerId!,
    collection: (data as RawCollectionOffer).collection,
    offeror: (data as RawCollectionOffer).offeror,
    offerPrice: (data as RawCollectionOffer).offerPrice,
    payToken: (data as RawCollectionOffer).payToken,
    quantity: (data as RawCollectionOffer).quantity,
    expiresAt: (data as RawCollectionOffer).expiresAt,
    active: (data as RawCollectionOffer).active,
  } : null;

  return { offer, isLoading, refetch };
}
