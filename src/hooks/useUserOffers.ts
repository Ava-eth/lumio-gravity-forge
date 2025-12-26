/**
 * Hook to fetch all offers made by a user across all NFTs
 * Reads OfferMade events and checks current offer state on-chain
 */

import { useQuery } from '@tanstack/react-query';
import { usePublicClient } from 'wagmi';
import { parseAbiItem } from 'viem';
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI } from '@/config/contracts';
import { gravityChain } from '@/config/wagmi';

const DEBUG = import.meta.env.DEV && false;

export interface UserOffer {
  collection: string;
  tokenId: bigint;
  offerIndex: number;
  offerPrice: bigint;
  expiryTime: bigint;
  active: boolean;
  isExpired: boolean;
  canWithdraw: boolean; // expired + active = can withdraw
  txHash?: string;
  blockNumber?: bigint;
}

export function useUserOffers(walletAddress: string | undefined) {
  const publicClient = usePublicClient({ chainId: gravityChain.id });

  return useQuery({
    queryKey: ['user-offers', walletAddress?.toLowerCase()],
    queryFn: async (): Promise<UserOffer[]> => {
      if (!walletAddress || !publicClient) return [];

      DEBUG && console.log('🔍 Fetching offers for:', walletAddress);

      // Get OfferMade events where this user is the offerer
      const fromBlock = BigInt(0); // Could optimize with a starting block
      
      const offerMadeEvents = await publicClient.getLogs({
        address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
        event: parseAbiItem('event OfferMade(address indexed collection, uint256 indexed tokenId, address indexed offerer, uint256 amount, uint256 expiryTime)'),
        args: { offerer: walletAddress as `0x${string}` },
        fromBlock,
        toBlock: 'latest',
      });

      DEBUG && console.log('📋 Found OfferMade events:', offerMadeEvents.length);

      // Group offers by collection+tokenId to track multiple offers
      const offersByNFT = new Map<string, typeof offerMadeEvents>();
      
      for (const event of offerMadeEvents) {
        const collection = (event.args as any).collection?.toLowerCase();
        const tokenId = (event.args as any).tokenId?.toString();
        const key = `${collection}-${tokenId}`;
        
        if (!offersByNFT.has(key)) {
          offersByNFT.set(key, []);
        }
        offersByNFT.get(key)!.push(event);
      }

      // For each unique NFT, fetch current offers and match with user's events
      const userOffers: UserOffer[] = [];
      const now = BigInt(Math.floor(Date.now() / 1000));

      for (const [key, events] of offersByNFT) {
        const [collection, tokenIdStr] = key.split('-');
        const tokenId = BigInt(tokenIdStr);

        try {
          // Fetch all current offers for this NFT
          const offers = await (publicClient as any).readContract({
            address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
            abi: MARKETPLACE_ABI,
            functionName: 'getOffers',
            args: [collection as `0x${string}`, tokenId],
          }) as any[];

          // Match user's offers by offeror address and check state
          for (let i = 0; i < offers.length; i++) {
            const offer = offers[i];
            if (offer.offeror?.toLowerCase() === walletAddress.toLowerCase()) {
              const isExpired = now > offer.expiryTime;
              const canWithdraw = offer.active && isExpired; // Can cancel expired offers to get refund

              // Find matching event for tx hash
              const matchingEvent = events.find(e => 
                (e.args as any).amount?.toString() === offer.offerPrice?.toString()
              );

              userOffers.push({
                collection,
                tokenId,
                offerIndex: i,
                offerPrice: offer.offerPrice,
                expiryTime: offer.expiryTime,
                active: offer.active,
                isExpired,
                canWithdraw,
                txHash: matchingEvent?.transactionHash,
                blockNumber: matchingEvent?.blockNumber,
              });
            }
          }
        } catch (error) {
          DEBUG && console.error(`Error fetching offers for ${key}:`, error);
        }
      }

      // Sort by: withdrawable first, then active, then by expiry time
      userOffers.sort((a, b) => {
        if (a.canWithdraw !== b.canWithdraw) return a.canWithdraw ? -1 : 1;
        if (a.active !== b.active) return a.active ? -1 : 1;
        return Number(b.expiryTime - a.expiryTime);
      });

      DEBUG && console.log('✅ User offers:', userOffers);
      return userOffers;
    },
    enabled: !!walletAddress && !!publicClient,
    staleTime: 30000, // 30 seconds
    refetchInterval: 60000, // Refetch every minute
  });
}
