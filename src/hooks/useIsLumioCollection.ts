import { useReadContract } from 'wagmi';
import { NFT_COLLECTION_FACTORY_CONFIG } from '@/config/contracts';
import { useMemo } from 'react';

/**
 * Hook to check if an NFT collection is from the Lumio Factory
 * Returns true if the collection was created via our factory, false if it's an external/public collection
 * 
 * Usage:
 * - true  -> Use Main Marketplace (2.5% fee, no listing fee)
 * - false -> Use Open Marketplace (10% fee, 5G listing fee)
 */
export function useIsLumioCollection(collectionAddress: string | undefined) {
  const { data: deployedCollections, isLoading } = useReadContract({
    address: NFT_COLLECTION_FACTORY_CONFIG.address as `0x${string}`,
    abi: NFT_COLLECTION_FACTORY_CONFIG.abi,
    functionName: 'getDeployedCollections',
  });

  const isLumioCollection = useMemo(() => {
    if (!collectionAddress || !deployedCollections) {
      return false;
    }

    const collections = deployedCollections as string[];
    return collections.some(
      (addr) => addr.toLowerCase() === collectionAddress.toLowerCase()
    );
  }, [collectionAddress, deployedCollections]);

  return {
    isLumioCollection,
    isLoading,
    deployedCollections: deployedCollections as string[] | undefined,
  };
}
