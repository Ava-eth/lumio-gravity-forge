import { useReadContract } from 'wagmi';
import { NFT_COLLECTION_FACTORY_CONFIG, NFT_COLLECTION_FACTORY_V1_CONFIG } from '@/config/contracts';
import { useMemo } from 'react';

/**
 * Hook to check if an NFT collection is from the Lumio Factory (V1 or V2)
 * Returns true if the collection was created via our factory, false if it's an external/public collection
 * 
 * Usage:
 * - true  -> Use Main Marketplace (2.5% fee, no listing fee)
 * - false -> Use Open Marketplace (5% fee, 2G listing fee)
 */
export function useIsLumioCollection(collectionAddress: string | undefined) {
  // Check V2 Factory (current)
  const { data: v2Collections, isLoading: isLoadingV2 } = useReadContract({
    address: NFT_COLLECTION_FACTORY_CONFIG.address as `0x${string}`,
    abi: NFT_COLLECTION_FACTORY_CONFIG.abi,
    functionName: 'getDeployedCollections',
  });

  // Check V1 Factory (legacy)
  const { data: v1Collections, isLoading: isLoadingV1 } = useReadContract({
    address: NFT_COLLECTION_FACTORY_V1_CONFIG.address as `0x${string}`,
    abi: NFT_COLLECTION_FACTORY_V1_CONFIG.abi,
    functionName: 'getDeployedCollections',
  });

  const isLumioCollection = useMemo(() => {
    if (!collectionAddress) {
      return false;
    }

    const addrLower = collectionAddress.toLowerCase();

    // Check V2 factory collections
    if (v2Collections) {
      const v2List = v2Collections as string[];
      if (v2List.some((addr) => addr.toLowerCase() === addrLower)) {
        return true;
      }
    }

    // Check V1 factory collections
    if (v1Collections) {
      const v1List = v1Collections as string[];
      if (v1List.some((addr) => addr.toLowerCase() === addrLower)) {
        return true;
      }
    }

    return false;
  }, [collectionAddress, v2Collections, v1Collections]);

  // Combine all deployed collections from both factories
  const deployedCollections = useMemo(() => {
    const all: string[] = [];
    if (v2Collections) all.push(...(v2Collections as string[]));
    if (v1Collections) all.push(...(v1Collections as string[]));
    return all.length > 0 ? all : undefined;
  }, [v2Collections, v1Collections]);

  return {
    isLumioCollection,
    isLoading: isLoadingV1 || isLoadingV2,
    deployedCollections,
  };
}
