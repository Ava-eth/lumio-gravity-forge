import { useReadContract, useAccount } from 'wagmi';
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI, getMarketplaceConfigForChain, MONAD_CONTRACTS } from '@/config/contracts';
import { gravityChain, monadChain } from '@/config/chains';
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

// Raw struct from contract matches Solidity struct
interface RawCollectionOffer {
  collection: `0x${string}`;
  offeror: `0x${string}`;
  offerPrice: bigint;
  quantity: bigint;
  expiryTime: bigint;
  active: boolean;
}

export function useCollectionOffers(collectionAddress: string | undefined, chainId?: number): CollectionOffersData {
  const { address } = useAccount();
  const { makeCollectionOffer, acceptCollectionOffer, cancelCollectionOffer } = useMarketplace();

  // Determine the correct marketplace contract and chain
  const resolvedChainId = chainId || gravityChain.id;
  const isMonad = resolvedChainId === monadChain.id;
  const marketplaceAddress = isMonad ? MONAD_CONTRACTS.MARKETPLACE : MARKETPLACE_CONTRACT_ADDRESS;

  // Read collection offers from contract
  const { data: rawOffers, isLoading, refetch } = useReadContract({
    address: marketplaceAddress as `0x${string}`,
    abi: MARKETPLACE_ABI,
    functionName: 'getCollectionOffers',
    args: [collectionAddress as `0x${string}`],
    chainId: resolvedChainId,
    query: {
      enabled: !!collectionAddress,
      staleTime: Infinity,
    },
  });

  // Process offers - filter active ones and add index
  const offers: CollectionOffer[] = (rawOffers as readonly RawCollectionOffer[] || [])
    .map((offer, index) => {
      const qty = Number(offer.quantity) || 1;
      const pricePerItem = offer.offerPrice / BigInt(qty);
      
      return {
        offerer: offer.offeror,
        pricePerItem,
        quantity: offer.quantity,
        remainingQuantity: offer.quantity,
        expiryTime: offer.expiryTime,
        active: offer.active,
        index,
      };
    })
    .filter(offer => 
      offer.active && 
      Number(offer.expiryTime) * 1000 > Date.now() && 
      Number(offer.remainingQuantity) > 0
    )
    .sort((a, b) => Number(b.pricePerItem - a.pricePerItem));

  const bestOffer = offers.length > 0 ? offers[0] : null;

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
