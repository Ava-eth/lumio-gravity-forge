import { useReadContract } from 'wagmi';
import { STATS_HELPER_ADDRESS, STATS_HELPER_ABI } from '@/config/stats-helper';

export interface CollectionStats {
  collectionAddress: string;
  name: string;
  symbol: string;
  owner: string;
  totalSupply: bigint;
  maxSupply: bigint;
  mintPrice: bigint;
  floorPrice: bigint;
  listedCount: bigint;
  uniqueHolders: bigint;
}

/**
 * Get comprehensive stats for a single collection
 */
export function useCollectionStats(collectionAddress: string | undefined) {
  return useReadContract({
    address: STATS_HELPER_ADDRESS,
    abi: STATS_HELPER_ABI,
    functionName: 'getCollectionStats',
    args: collectionAddress ? [collectionAddress as `0x${string}`] : undefined,
    query: {
      enabled: !!collectionAddress,
      refetchInterval: 30000, // Refetch every 30 seconds
    },
  });
}

/**
 * Get stats for all collections from the factory
 */
export function useAllCollectionStats() {
  return useReadContract({
    address: STATS_HELPER_ADDRESS,
    abi: STATS_HELPER_ABI,
    functionName: 'getAllCollectionStats',
    query: {
      refetchInterval: 60000, // Refetch every minute
    },
  });
}

/**
 * Get floor price for a specific collection
 */
export function useFloorPrice(collectionAddress: string | undefined) {
  return useReadContract({
    address: STATS_HELPER_ADDRESS,
    abi: STATS_HELPER_ABI,
    functionName: 'getFloorPrice',
    args: collectionAddress ? [collectionAddress as `0x${string}`] : undefined,
    query: {
      enabled: !!collectionAddress,
      refetchInterval: 15000, // Refetch every 15 seconds (floor price changes frequently)
    },
  });
}

/**
 * Get unique holders count for a collection
 */
export function useHoldersCount(collectionAddress: string | undefined) {
  return useReadContract({
    address: STATS_HELPER_ADDRESS,
    abi: STATS_HELPER_ABI,
    functionName: 'getUniqueHoldersCount',
    args: collectionAddress ? [collectionAddress as `0x${string}`, BigInt(0)] : undefined,
    query: {
      enabled: !!collectionAddress,
      refetchInterval: 60000, // Refetch every minute
    },
  });
}

/**
 * Get supply info (total supply and max supply) for a collection
 */
export function useSupplyInfo(collectionAddress: string | undefined) {
  return useReadContract({
    address: STATS_HELPER_ADDRESS,
    abi: STATS_HELPER_ABI,
    functionName: 'getSupplyInfo',
    args: collectionAddress ? [collectionAddress as `0x${string}`] : undefined,
    query: {
      enabled: !!collectionAddress,
      refetchInterval: 30000,
    },
  });
}

/**
 * Batch get floor prices for multiple collections
 */
export function useBatchFloorPrices(collectionAddresses: string[] | undefined) {
  return useReadContract({
    address: STATS_HELPER_ADDRESS,
    abi: STATS_HELPER_ABI,
    functionName: 'batchGetFloorPrices',
    args: collectionAddresses ? [collectionAddresses as `0x${string}`[]] : undefined,
    query: {
      enabled: !!collectionAddresses && collectionAddresses.length > 0,
      refetchInterval: 30000,
    },
  });
}

/**
 * Batch get holder counts for multiple collections
 */
export function useBatchHolderCounts(collectionAddresses: string[] | undefined) {
  return useReadContract({
    address: STATS_HELPER_ADDRESS,
    abi: STATS_HELPER_ABI,
    functionName: 'batchGetHolderCounts',
    args: collectionAddresses ? [collectionAddresses as `0x${string}`[]] : undefined,
    query: {
      enabled: !!collectionAddresses && collectionAddresses.length > 0,
      refetchInterval: 60000,
    },
  });
}

/**
 * Get all collections from the factory
 */
export function useAllCollections() {
  return useReadContract({
    address: STATS_HELPER_ADDRESS,
    abi: STATS_HELPER_ABI,
    functionName: 'getAllCollections',
    query: {
      refetchInterval: 120000, // Refetch every 2 minutes
    },
  });
}

/**
 * Get marketplace stats (floor price, listed count, auction count)
 */
export function useMarketplaceStats(collectionAddress: string | undefined) {
  return useReadContract({
    address: STATS_HELPER_ADDRESS,
    abi: STATS_HELPER_ABI,
    functionName: 'getMarketplaceStats',
    args: collectionAddress ? [collectionAddress as `0x${string}`] : undefined,
    query: {
      enabled: !!collectionAddress,
      refetchInterval: 30000,
    },
  });
}
