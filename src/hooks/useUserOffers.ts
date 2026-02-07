/**
 * Hook to fetch all offers made by a user across all NFTs
 * Reads OfferMade events from both Main Marketplace and Open Market
 */

import { useQuery } from '@tanstack/react-query';
import { usePublicClient } from 'wagmi';
import { parseAbiItem, encodeFunctionData, decodeFunctionResult } from 'viem';
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI, OPEN_MARKET_CONFIG } from '@/config/contracts';
import { gravityChain } from '@/config/wagmi';

const DEBUG = import.meta.env.DEV && false;

export type OfferStatus = 'active' | 'expired' | 'cancelled' | 'accepted';

export interface UserOffer {
  collection: string;
  tokenId: bigint;
  offerIndex: number;
  offerPrice: bigint;
  expiryTime: bigint;
  active: boolean;
  isExpired: boolean;
  canWithdraw: boolean; // expired + active = can withdraw
  status: OfferStatus; // Final status of the offer
  txHash?: string;
  blockNumber?: bigint;
  marketplace: 'main' | 'open'; // Which marketplace
  listId?: bigint; // For Open Market offers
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
        event: parseAbiItem('event OfferMade(address indexed collection, uint256 indexed tokenId, address indexed offeror, uint256 amount, uint256 expiryTime)'),
        args: { offeror: walletAddress as `0x${string}` },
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

      // Pre-fetch cancellation and acceptance events for all NFTs
      const cancelledOffersMap = new Map<string, boolean>();
      const acceptedOffersMap = new Map<string, boolean>();

      try {
        // Get all OfferCancelled events for this user
        const cancelledEvents = await publicClient.getLogs({
          address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
          event: parseAbiItem('event OfferCancelled(address indexed collection, uint256 indexed tokenId, address indexed offeror)'),
          args: { offeror: walletAddress as `0x${string}` },
          fromBlock: BigInt(0),
          toBlock: 'latest',
        });

        for (const ev of cancelledEvents) {
          const col = (ev.args as any).collection?.toLowerCase();
          const tid = (ev.args as any).tokenId?.toString();
          cancelledOffersMap.set(`${col}-${tid}`, true);
        }

        // Get all OfferAccepted events where this user was buyer
        const acceptedEvents = await publicClient.getLogs({
          address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
          event: parseAbiItem('event OfferAccepted(address indexed collection, uint256 indexed tokenId, address indexed seller, address buyer, uint256 amount)'),
          fromBlock: BigInt(0),
          toBlock: 'latest',
        });

        for (const ev of acceptedEvents) {
          const buyer = (ev.args as any).buyer?.toLowerCase();
          if (buyer === walletAddress.toLowerCase()) {
            const col = (ev.args as any).collection?.toLowerCase();
            const tid = (ev.args as any).tokenId?.toString();
            acceptedOffersMap.set(`${col}-${tid}`, true);
          }
        }
      } catch (error) {
        DEBUG && console.error('Error fetching cancel/accept events:', error);
      }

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

              // Determine final status
              let status: OfferStatus = 'active';
              if (!offer.active) {
                // Check if cancelled or accepted
                if (cancelledOffersMap.has(key)) {
                  status = 'cancelled';
                } else if (acceptedOffersMap.has(key)) {
                  status = 'accepted';
                } else {
                  status = 'cancelled'; // Default to cancelled if inactive but no event found
                }
              } else if (isExpired) {
                status = 'expired';
              }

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
                status,
                txHash: matchingEvent?.transactionHash,
                blockNumber: matchingEvent?.blockNumber,
                marketplace: 'main',
              });
            }
          }
        } catch (error) {
          DEBUG && console.error(`Error fetching offers for ${key}:`, error);
        }
      }

      // ======== OPEN MARKET OFFERS ========
      DEBUG && console.log('🔍 Fetching Open Market offers...');
      
      try {
        // Get OfferCreated events from Open Market where user is buyer
        const openMarketOfferEvents = await publicClient.getLogs({
          address: OPEN_MARKET_CONFIG.address as `0x${string}`,
          event: parseAbiItem('event OfferCreated(uint256 indexed listId, uint256 indexed offerId, address indexed buyer, uint256 amount, address payToken, uint256 quantity)'),
          args: { buyer: walletAddress as `0x${string}` },
          fromBlock: BigInt(0),
          toBlock: 'latest',
        });

        DEBUG && console.log('📋 Found Open Market OfferCreated events:', openMarketOfferEvents.length);

        // Process Open Market offers
        for (const event of openMarketOfferEvents) {
          const listId = (event.args as any).listId;
          const offerId = (event.args as any).offerId;
          
          try {
            // Fetch offer details from contract
            const OFFERS_ABI = [{
              inputs: [
                { name: "", type: "uint256" },
                { name: "", type: "uint256" }
              ],
              name: "offers",
              outputs: [
                { name: "buyer", type: "address" },
                { name: "offerAmount", type: "uint256" },
                { name: "payToken", type: "address" },
                { name: "quantity", type: "uint256" },
                { name: "expiresAt", type: "uint256" },
                { name: "accepted", type: "bool" },
                { name: "canceled", type: "bool" }
              ],
              stateMutability: "view",
              type: "function"
            }] as const;

            const data = encodeFunctionData({
              abi: OFFERS_ABI,
              functionName: "offers",
              args: [listId, offerId],
            });

            const result = await publicClient.call({
              to: OPEN_MARKET_CONFIG.address as `0x${string}`,
              data,
            });

            if (!result.data) continue;

            const offerData = decodeFunctionResult({
              abi: OFFERS_ABI,
              functionName: "offers",
              data: result.data,
            }) as readonly [string, bigint, string, bigint, bigint, boolean, boolean];

            const [buyer, offerAmount, payToken, quantity, expiresAt, accepted, canceled] = offerData;
            
            // Skip if not this user's offer
            if (buyer.toLowerCase() !== walletAddress.toLowerCase()) continue;
            
            // Check if active (not accepted, not canceled)
            const isActive = !accepted && !canceled;
            const isExpired = now > expiresAt;
            const canWithdraw = isActive && isExpired;

            // Get listing details for collection/tokenId
            const LISTINGS_ABI = [{
              inputs: [{ name: "", type: "uint256" }],
              name: "listings",
              outputs: [
                { name: "seller", type: "address" },
                { name: "token", type: "address" },
                { name: "tokenId", type: "uint256" },
                { name: "payToken", type: "address" },
                { name: "pricePerUnit", type: "uint256" },
                { name: "amount", type: "uint256" },
                { name: "expiresAt", type: "uint256" },
                { name: "sold", type: "bool" },
                { name: "canceled", type: "bool" }
              ],
              stateMutability: "view",
              type: "function"
            }] as const;

            const listingData = encodeFunctionData({
              abi: LISTINGS_ABI,
              functionName: "listings",
              args: [listId],
            });

            const listingResult = await publicClient.call({
              to: OPEN_MARKET_CONFIG.address as `0x${string}`,
              data: listingData,
            });

            if (!listingResult.data) continue;

            const listing = decodeFunctionResult({
              abi: LISTINGS_ABI,
              functionName: "listings",
              data: listingResult.data,
            }) as readonly [string, string, bigint, string, bigint, bigint, bigint, boolean, boolean];

            const [, collectionAddr, tokenIdVal] = listing;

            // Determine status for Open Market offers
            let openStatus: OfferStatus = 'active';
            if (accepted) {
              openStatus = 'accepted';
            } else if (canceled) {
              openStatus = 'cancelled';
            } else if (isExpired) {
              openStatus = 'expired';
            }

            userOffers.push({
              collection: collectionAddr.toLowerCase(),
              tokenId: tokenIdVal,
              offerIndex: Number(offerId),
              offerPrice: offerAmount,
              expiryTime: expiresAt,
              active: isActive,
              isExpired,
              canWithdraw,
              status: openStatus,
              txHash: event.transactionHash,
              blockNumber: event.blockNumber,
              marketplace: 'open',
              listId,
            });
          } catch (error) {
            DEBUG && console.error(`Error fetching Open Market offer ${listId}/${offerId}:`, error);
          }
        }
      } catch (error) {
        DEBUG && console.error('Error fetching Open Market offers:', error);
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
