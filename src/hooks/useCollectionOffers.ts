import { useReadContract, useAccount } from 'wagmi';
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI } from '@/config/contracts';
import { gravityChain } from '@/config/wagmi';
import { useMarketplace } from './useMarketplace';

export interface CollectionOffer {
  offerer: `0x${string}`;
  pricePerItem: bigint;
  quantity: bigint;
  remainingQuantity: bigint;
  expiryTime: bigint;
  active: boolean;
  index: number;
}

export interface CollectionOffersData {
  offers: CollectionOffer[];
  bestOffer: CollectionOffer | null;
  isLoading: boolean;
  refetch: () => void;
  makeOffer: (quantity: bigint, pricePerItem: bigint, durationSeconds: bigint) => Promise<void>;
  acceptOffer: (tokenId: bigint, offerIndex: bigint) => Promise<void>;
  cancelOffer: (offerIndex: bigint) => Promise<void>;
}

interface RawCollectionOffer {
  collection: `0x${string}`;
  offeror: `0x${string}`;
  offerPrice: bigint;
  quantity: bigint;
  expiryTime: bigint;
  active: boolean;
}

export function useCollectionOffers(collectionAddress: string | undefined): CollectionOffersData {
  const { address } = useAccount();
  const { makeCollectionOffer, acceptCollectionOffer, cancelCollectionOffer } = useMarketplace();

  // Read collection offers from contract
  const { data: rawOffers, isLoading, refetch } = useReadContract({
    address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
    abi: MARKETPLACE_ABI,
    functionName: 'getCollectionOffers',
    args: [collectionAddress as `0x${string}`],
    chainId: gravityChain.id,
    query: {
      enabled: !!collectionAddress,
      refetchInterval: 30000, // Refresh every 30 seconds
      staleTime: 10000,
    },
  });

  // Process offers - filter active ones and add index
  const offers: CollectionOffer[] = (rawOffers as readonly RawCollectionOffer[] || [])
    .map((offer, index) => {
      // Debug: log raw offer data
      console.log('🔍 Raw offer data:', offer);
      console.log('🔍 Offer keys:', Object.keys(offer as any));
      
      // Handle both object and array-like returns from contract
      // Contract struct order: collection[0], offeror[1], offerPrice[2], quantity[3], expiryTime[4], active[5]
      const offerorAddr = (offer as any).offeror ?? (offer as any)[1];
      const price = (offer as any).offerPrice ?? (offer as any)[2];
      const qty = (offer as any).quantity ?? (offer as any)[3];
      const expiry = (offer as any).expiryTime ?? (offer as any)[4];
      const isActive = (offer as any).active ?? (offer as any)[5] ?? false;
      
      console.log('🔍 Parsed values - price:', price?.toString(), 'qty:', qty?.toString(), 'expiry:', expiry?.toString());
      
      return {
        offerer: offerorAddr as `0x${string}`,
        pricePerItem: BigInt(price || 0),
        quantity: BigInt(qty || 0),
        remainingQuantity: BigInt(qty || 0),
        expiryTime: BigInt(expiry || 0),
        active: Boolean(isActive),
        index,
      };
    })
    .filter(offer => 
      offer.active && 
      Number(offer.expiryTime) * 1000 > Date.now() && 
      Number(offer.remainingQuantity) > 0
    )
    .sort((a, b) => Number(b.pricePerItem - a.pricePerItem)); // Sort by price descending

  // Best offer is the highest priced active offer
  const bestOffer = offers.length > 0 ? offers[0] : null;

  // Wrapper functions
  const makeOffer = async (quantity: bigint, pricePerItem: bigint, durationSeconds: bigint) => {
    if (!collectionAddress) throw new Error('Collection address required');
    await makeCollectionOffer(collectionAddress, quantity, pricePerItem, durationSeconds);
    setTimeout(() => refetch(), 2000);
  };

  const acceptOffer = async (tokenId: bigint, offerIndex: bigint) => {
    if (!collectionAddress) throw new Error('Collection address required');
    await acceptCollectionOffer(collectionAddress, tokenId, offerIndex);
    setTimeout(() => refetch(), 2000);
  };

  const cancelOffer = async (offerIndex: bigint) => {
    if (!collectionAddress) throw new Error('Collection address required');
    await cancelCollectionOffer(collectionAddress, offerIndex);
    setTimeout(() => refetch(), 2000);
  };

  return {
    offers,
    bestOffer,
    isLoading,
    refetch,
    makeOffer,
    acceptOffer,
    cancelOffer,
  };
}
