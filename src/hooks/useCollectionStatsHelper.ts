import { useReadContract, useWatchContractEvent } from 'wagmi';
import { STATS_HELPER_ADDRESS, STATS_HELPER_ABI } from '@/config/stats-helper';
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI } from '@/config/contracts';
import { OPEN_MARKET_CONFIG } from '@/config/contracts';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { gravityChain } from '@/config/chains';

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
    chainId: gravityChain.id,
    query: {
      enabled: !!collectionAddress,
      refetchInterval: 3600000,
      staleTime: 3500000,
    },
  });
}

/**
 * Get stats for all collections from the factory
 * Now includes event listeners to auto-refresh when listings/sales occur
 */
export function useAllCollectionStats() {
  const queryClient = useQueryClient();
  
  const result = useReadContract({
    address: STATS_HELPER_ADDRESS,
    abi: STATS_HELPER_ABI,
    functionName: 'getAllCollectionStats',
    chainId: gravityChain.id,
    query: {
      refetchInterval: 3600000,
      staleTime: 3500000,
    },
  });

  // Watch Lumio Marketplace events
  useWatchContractEvent({
    address: MARKETPLACE_CONTRACT_ADDRESS,
    abi: MARKETPLACE_ABI,
    eventName: 'NFTListed',
    onLogs() {
      // Invalidate and refetch stats when a new listing is created
      queryClient.invalidateQueries({ queryKey: ['readContract', { address: STATS_HELPER_ADDRESS }] });
    },
  });

  useWatchContractEvent({
    address: MARKETPLACE_CONTRACT_ADDRESS,
    abi: MARKETPLACE_ABI,
    eventName: 'NFTSold',
    onLogs() {
      // Invalidate and refetch stats when NFT is sold
      queryClient.invalidateQueries({ queryKey: ['readContract', { address: STATS_HELPER_ADDRESS }] });
    },
  });

  useWatchContractEvent({
    address: MARKETPLACE_CONTRACT_ADDRESS,
    abi: MARKETPLACE_ABI,
    eventName: 'NFTDelisted',
    onLogs() {
      // Invalidate and refetch stats when NFT is delisted
      queryClient.invalidateQueries({ queryKey: ['readContract', { address: STATS_HELPER_ADDRESS }] });
    },
  });

  // Watch Open Marketplace events
  useWatchContractEvent({
    address: OPEN_MARKET_CONFIG.address as `0x${string}`,
    abi: OPEN_MARKET_CONFIG.abi,
    eventName: 'Listed',
    onLogs() {
      queryClient.invalidateQueries({ queryKey: ['readContract', { address: STATS_HELPER_ADDRESS }] });
    },
  });

  useWatchContractEvent({
    address: OPEN_MARKET_CONFIG.address as `0x${string}`,
    abi: OPEN_MARKET_CONFIG.abi,
    eventName: 'Bought',
    onLogs() {
      queryClient.invalidateQueries({ queryKey: ['readContract', { address: STATS_HELPER_ADDRESS }] });
    },
  });

  useWatchContractEvent({
    address: OPEN_MARKET_CONFIG.address as `0x${string}`,
    abi: OPEN_MARKET_CONFIG.abi,
    eventName: 'Canceled',
    onLogs() {
      queryClient.invalidateQueries({ queryKey: ['readContract', { address: STATS_HELPER_ADDRESS }] });
    },
  });

  return result;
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
    chainId: gravityChain.id,
    query: {
      enabled: !!collectionAddress,
      refetchInterval: 3600000,
      staleTime: 3500000,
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
    chainId: gravityChain.id,
    query: {
      enabled: !!collectionAddress,
      refetchInterval: 3600000,
      staleTime: 3500000,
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
    chainId: gravityChain.id,
    query: {
      enabled: !!collectionAddress,
      refetchInterval: 3600000,
      staleTime: 3500000,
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
    chainId: gravityChain.id,
    query: {
      enabled: !!collectionAddresses && collectionAddresses.length > 0,
      refetchInterval: 3600000,
      staleTime: 3500000,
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
    chainId: gravityChain.id,
    query: {
      enabled: !!collectionAddresses && collectionAddresses.length > 0,
      refetchInterval: 3600000,
      staleTime: 3500000,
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
    chainId: gravityChain.id,
    query: {
      refetchInterval: 3600000,
      staleTime: 3500000,
    },
  });
}

/**
 * Get marketplace stats (floor price, listed count, auction count)
 * Includes real-time event listeners for both marketplaces
 */
export function useMarketplaceStats(collectionAddress: string | undefined) {
  const queryClient = useQueryClient();
  
  const result = useReadContract({
    address: STATS_HELPER_ADDRESS,
    abi: STATS_HELPER_ABI,
    functionName: 'getMarketplaceStats',
    args: collectionAddress ? [collectionAddress as `0x${string}`] : undefined,
    chainId: gravityChain.id,
    query: {
      enabled: !!collectionAddress,
      refetchInterval: 3600000,
      staleTime: 3500000,
    },
  });

  // Watch for marketplace events that affect this collection
  useWatchContractEvent({
    address: MARKETPLACE_CONTRACT_ADDRESS,
    abi: MARKETPLACE_ABI,
    eventName: 'NFTListed',
    onLogs(logs) {
      // Check if any log is for the collection we're tracking
      const affectsCollection = logs.some((log: any) => 
        log.args?.collection?.toLowerCase() === collectionAddress?.toLowerCase()
      );
      if (affectsCollection) {
        queryClient.invalidateQueries({ 
          queryKey: ['readContract', { 
            address: STATS_HELPER_ADDRESS,
            functionName: 'getMarketplaceStats',
            args: collectionAddress ? [collectionAddress] : undefined
          }] 
        });
      }
    },
  });

  useWatchContractEvent({
    address: OPEN_MARKET_CONFIG.address as `0x${string}`,
    abi: OPEN_MARKET_CONFIG.abi,
    eventName: 'Listed',
    onLogs(logs) {
      const affectsCollection = logs.some((log: any) => 
        log.args?.token?.toLowerCase() === collectionAddress?.toLowerCase()
      );
      if (affectsCollection) {
        queryClient.invalidateQueries({ 
          queryKey: ['readContract', { 
            address: STATS_HELPER_ADDRESS,
            functionName: 'getMarketplaceStats',
            args: collectionAddress ? [collectionAddress] : undefined
          }] 
        });
      }
    },
  });

  return result;
}
