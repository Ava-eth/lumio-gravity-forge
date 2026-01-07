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
  marketplace: 'main' | 'open'; // Which marketplace
  listId?: bigint; // For Open Market offers
  isCollectionOffer?: boolean; // Collection-wide offers
  quantity?: bigint; // For collection offers
}

export function useUserOffers(walletAddress: string | undefined) {
  const publicClient = usePublicClient({ chainId: gravityChain.id });

  return useQuery({
    queryKey: ['user-offers', walletAddress?.toLowerCase()],
    queryFn: async (): Promise<UserOffer[]> => {
      if (!walletAddress || !publicClient) return [];

      DEBUG && console.log('🔍 Fetching offers for:', walletAddress);

      const userOffers: UserOffer[] = [];
      const now = BigInt(Math.floor(Date.now() / 1000));
      const fromBlock = BigInt(0); // Could optimize with a starting block

      // ======== COLLECTION-WIDE OFFERS ========
      DEBUG && console.log('🔍 Fetching Collection Offers...');
      
      try {
        // Get CollectionOfferMade events where this user is the offeror
        const collectionOfferEvents = await publicClient.getLogs({
          address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
          event: parseAbiItem('event CollectionOfferMade(address indexed collection, address indexed offeror, uint256 price, uint256 quantity, uint256 expiryTime)'),
          args: { offeror: walletAddress as `0x${string}` },
          fromBlock,
          toBlock: 'latest',
        });

        DEBUG && console.log('📋 Found CollectionOfferMade events:', collectionOfferEvents.length);

        // Get unique collections
        const collections = new Set(
          collectionOfferEvents.map(e => ((e.args as any).collection as string).toLowerCase())
        );

        // For each collection, fetch current offers
        for (const collection of collections) {
          try {
            const offers = await (publicClient as any).readContract({
              address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
              abi: MARKETPLACE_ABI,
              functionName: 'getCollectionOffers',
              args: [collection as `0x${string}`],
            }) as any[];

            // Find user's offers in this collection
            for (let i = 0; i < offers.length; i++) {
              const offer = offers[i];
              if (offer.offeror?.toLowerCase() === walletAddress.toLowerCase() && offer.active) {
                const isExpired = now > offer.expiryTime;
                const canWithdraw = isExpired; // Can cancel expired offers

                userOffers.push({
                  collection,
                  tokenId: BigInt(0), // Collection-wide, no specific tokenId
                  offerIndex: i,
                  offerPrice: offer.offerPrice,
                  expiryTime: offer.expiryTime,
                  active: offer.active,
                  isExpired,
                  canWithdraw,
                  marketplace: 'main',
                  isCollectionOffer: true,
                  quantity: offer.quantity,
                });
              }
            }
          } catch (error) {
            DEBUG && console.error(`Error fetching collection offers for ${collection}:`, error);
          }
        }
      } catch (error) {
        DEBUG && console.error('Error fetching collection offer events:', error);
      }

      // ======== INDIVIDUAL NFT OFFERS ========
      // Get OfferMade events where this user is the offerer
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

            userOffers.push({
              collection: collectionAddr.toLowerCase(),
              tokenId: tokenIdVal,
              offerIndex: Number(offerId),
              offerPrice: offerAmount,
              expiryTime: expiresAt,
              active: isActive,
              isExpired,
              canWithdraw,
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
