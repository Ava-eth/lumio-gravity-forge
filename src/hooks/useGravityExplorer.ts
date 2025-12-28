import { useQuery } from '@tanstack/react-query';
import { 
  GravityExplorerAPI, 
  type GravityNFTInstance, 
  type GravityTokenInfo 
} from '@/services/gravityExplorerApi';

/**
 * Hook to fetch all NFTs owned by a wallet using Gravity Explorer API
 */
export function useGravityWalletNFTs(walletAddress: string | undefined) {
  return useQuery({
    queryKey: ['gravity-explorer', 'wallet-nfts', walletAddress?.toLowerCase()],
    queryFn: async () => {
      if (!walletAddress) return [];
      const nfts = await GravityExplorerAPI.getWalletNFTs(walletAddress);
      return nfts.map(GravityExplorerAPI.normalizeGravityNFT);
    },
    enabled: !!walletAddress,
    staleTime: Infinity, // Never auto-refetch - keep data stable
    gcTime: Infinity, // Keep in cache permanently
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    placeholderData: (previousData) => previousData,
  });
}

/**
 * Hook to fetch raw NFTs from Gravity Explorer (without normalization)
 */
export function useGravityWalletNFTsRaw(walletAddress: string | undefined) {
  return useQuery({
    queryKey: ['gravity-explorer', 'wallet-nfts-raw', walletAddress?.toLowerCase()],
    queryFn: async () => {
      if (!walletAddress) return [];
      return GravityExplorerAPI.getWalletNFTs(walletAddress);
    },
    enabled: !!walletAddress,
    staleTime: 30_000,
    gcTime: 5 * 60 * 1000,
  });
}

/**
 * Hook to fetch token/collection info
 */
export function useGravityTokenInfo(tokenAddress: string | undefined) {
  return useQuery({
    queryKey: ['gravity-explorer', 'token-info', tokenAddress?.toLowerCase()],
    queryFn: async () => {
      if (!tokenAddress) return null;
      return GravityExplorerAPI.getTokenInfo(tokenAddress);
    },
    enabled: !!tokenAddress,
    staleTime: 60_000, // 1 minute
    gcTime: 10 * 60 * 1000, // 10 minutes
  });
}

/**
 * Hook to fetch all NFTs in a collection
 */
export function useGravityCollectionNFTs(
  collectionAddress: string | undefined,
  options?: { maxItems?: number }
) {
  return useQuery({
    queryKey: ['gravity-explorer', 'collection-nfts', collectionAddress?.toLowerCase(), options?.maxItems],
    queryFn: async () => {
      if (!collectionAddress) return [];
      const nfts = await GravityExplorerAPI.getCollectionNFTs(collectionAddress, options);
      return nfts.map(GravityExplorerAPI.normalizeGravityNFT);
    },
    enabled: !!collectionAddress,
    staleTime: 60_000,
    gcTime: 10 * 60 * 1000,
  });
}

/**
 * Hook to fetch a specific NFT instance
 */
export function useGravityNFTInstance(
  collectionAddress: string | undefined,
  tokenId: string | undefined
) {
  return useQuery({
    queryKey: ['gravity-explorer', 'nft-instance', collectionAddress?.toLowerCase(), tokenId],
    queryFn: async () => {
      if (!collectionAddress || !tokenId) return null;
      const nft = await GravityExplorerAPI.getNFTInstance(collectionAddress, tokenId);
      return nft ? GravityExplorerAPI.normalizeGravityNFT(nft) : null;
    },
    enabled: !!collectionAddress && !!tokenId,
    staleTime: 60_000,
    gcTime: 10 * 60 * 1000,
  });
}

/**
 * Hook to fetch NFT transfer history
 */
export function useGravityNFTTransfers(
  collectionAddress: string | undefined,
  tokenId: string | undefined
) {
  return useQuery({
    queryKey: ['gravity-explorer', 'nft-transfers', collectionAddress?.toLowerCase(), tokenId],
    queryFn: async () => {
      if (!collectionAddress || !tokenId) return [];
      return GravityExplorerAPI.getNFTTransfers(collectionAddress, tokenId);
    },
    enabled: !!collectionAddress && !!tokenId,
    staleTime: 30_000,
    gcTime: 5 * 60 * 1000,
  });
}

/**
 * Hook to fetch collection holders
 */
export function useGravityTokenHolders(
  tokenAddress: string | undefined,
  options?: { maxItems?: number }
) {
  return useQuery({
    queryKey: ['gravity-explorer', 'token-holders', tokenAddress?.toLowerCase(), options?.maxItems],
    queryFn: async () => {
      if (!tokenAddress) return [];
      return GravityExplorerAPI.getTokenHolders(tokenAddress, options);
    },
    enabled: !!tokenAddress,
    staleTime: 60_000,
    gcTime: 10 * 60 * 1000,
  });
}

/**
 * Hook to fetch all NFT collections
 */
export function useGravityNFTCollections(
  options?: { maxItems?: number; type?: 'ERC-721' | 'ERC-1155' }
) {
  return useQuery({
    queryKey: ['gravity-explorer', 'nft-collections', options?.type, options?.maxItems],
    queryFn: async () => {
      return GravityExplorerAPI.getNFTCollections(options);
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 30 * 60 * 1000, // 30 minutes
  });
}

/**
 * Hook to search tokens
 */
export function useGravityTokenSearch(
  query: string,
  type?: 'ERC-721' | 'ERC-1155' | 'ERC-20'
) {
  return useQuery({
    queryKey: ['gravity-explorer', 'token-search', query, type],
    queryFn: async () => {
      if (!query || query.length < 2) return [];
      return GravityExplorerAPI.searchTokens(query, type);
    },
    enabled: query.length >= 2,
    staleTime: 30_000,
    gcTime: 5 * 60 * 1000,
  });
}

/**
 * Hook to fetch address info
 */
export function useGravityAddressInfo(address: string | undefined) {
  return useQuery({
    queryKey: ['gravity-explorer', 'address-info', address?.toLowerCase()],
    queryFn: async () => {
      if (!address) return null;
      return GravityExplorerAPI.getAddressInfo(address);
    },
    enabled: !!address,
    staleTime: 60_000,
    gcTime: 10 * 60 * 1000,
  });
}

/**
 * Hook to fetch contract info (for verified contracts)
 */
export function useGravityContractInfo(address: string | undefined) {
  return useQuery({
    queryKey: ['gravity-explorer', 'contract-info', address?.toLowerCase()],
    queryFn: async () => {
      if (!address) return null;
      return GravityExplorerAPI.getContractInfo(address);
    },
    enabled: !!address,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });
}

// Re-export types for convenience
export type { GravityNFTInstance, GravityTokenInfo };
