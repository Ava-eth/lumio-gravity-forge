/**
 * NFT Ownership Verification Hook
 * Checks if a wallet owns NFTs from a specific collection
 * Uses Gravity Explorer API for reliable on-chain verification
 */

import { useQuery } from '@tanstack/react-query';
import { getWalletNFTs, getTokenInfo, GravityNFTInstance } from '@/services/gravityExplorerApi';
import { supabase } from '@/integrations/supabase/client';

interface NFTOwnershipResult {
  /** Whether the user owns any NFTs from the collection */
  ownsNFT: boolean;
  /** Number of NFTs owned from the collection */
  ownedCount: number;
  /** Whether the ownership meets the minimum requirement */
  meetsRequirement: boolean;
  /** The NFTs owned (if any) */
  ownedNFTs: GravityNFTInstance[];
  /** Collection info */
  collectionInfo?: {
    name: string;
    symbol: string;
    totalSupply: number;
    holdersCount: number;
  };
}

/**
 * Verify if a wallet owns NFTs from a specific collection
 */
export function useNFTOwnershipCheck(
  walletAddress: string | undefined | null,
  collectionAddress: string | undefined | null,
  minAmount: number = 1
) {
  return useQuery<NFTOwnershipResult>({
    queryKey: ['nft-ownership', walletAddress, collectionAddress, minAmount],
    queryFn: async () => {
      if (!walletAddress || !collectionAddress) {
        return {
          ownsNFT: false,
          ownedCount: 0,
          meetsRequirement: false,
          ownedNFTs: [],
        };
      }

      const normalizedWallet = walletAddress.toLowerCase();
      const normalizedCollection = collectionAddress.toLowerCase();

      // Fetch all NFTs owned by the wallet
      const walletNFTs = await getWalletNFTs(normalizedWallet);

      // Filter NFTs from the target collection
      const ownedFromCollection = walletNFTs.filter(
        (nft) => nft.token.address_hash.toLowerCase() === normalizedCollection
      );

      const ownedCount = ownedFromCollection.length;

      // Fetch collection info
      const tokenInfo = await getTokenInfo(normalizedCollection);
      const collectionInfo = tokenInfo ? {
        name: tokenInfo.name,
        symbol: tokenInfo.symbol,
        totalSupply: parseInt(tokenInfo.total_supply) || 0,
        holdersCount: parseInt(tokenInfo.holders_count) || 0,
      } : undefined;

      return {
        ownsNFT: ownedCount > 0,
        ownedCount,
        meetsRequirement: ownedCount >= minAmount,
        ownedNFTs: ownedFromCollection,
        collectionInfo,
      };
    },
    enabled: !!walletAddress && !!collectionAddress,
    staleTime: 30 * 1000, // 30 seconds
    refetchOnWindowFocus: true,
  });
}

/**
 * Quick check if a wallet owns at least one NFT from a collection
 * Returns a simple boolean result
 */
export function useHasNFT(
  walletAddress: string | undefined | null,
  collectionAddress: string | undefined | null,
  minAmount: number = 1
) {
  const { data, isLoading, error } = useNFTOwnershipCheck(
    walletAddress,
    collectionAddress,
    minAmount
  );

  return {
    hasNFT: data?.meetsRequirement ?? false,
    ownedCount: data?.ownedCount ?? 0,
    isLoading,
    error,
  };
}

/**
 * Batch check NFT ownership for multiple collections
 * Useful for checking eligibility for multiple rewards at once
 */
export function useMultipleNFTOwnershipCheck(
  walletAddress: string | undefined | null,
  collections: Array<{ address: string; minAmount?: number }>
) {
  return useQuery({
    queryKey: ['multi-nft-ownership', walletAddress, collections.map(c => c.address).join(',')],
    queryFn: async () => {
      if (!walletAddress || collections.length === 0) {
        return {};
      }

      const normalizedWallet = walletAddress.toLowerCase();

      // Fetch all NFTs owned by the wallet (single API call)
      const walletNFTs = await getWalletNFTs(normalizedWallet);

      // Group by collection address
      const nftsByCollection = new Map<string, GravityNFTInstance[]>();
      for (const nft of walletNFTs) {
        const collAddr = nft.token.address_hash.toLowerCase();
        if (!nftsByCollection.has(collAddr)) {
          nftsByCollection.set(collAddr, []);
        }
        nftsByCollection.get(collAddr)!.push(nft);
      }

      // Check each collection
      const results: Record<string, {
        meetsRequirement: boolean;
        ownedCount: number;
        minRequired: number;
      }> = {};

      for (const collection of collections) {
        const normalizedAddress = collection.address.toLowerCase();
        const minAmount = collection.minAmount || 1;
        const ownedNFTs = nftsByCollection.get(normalizedAddress) || [];
        const ownedCount = ownedNFTs.length;

        results[normalizedAddress] = {
          meetsRequirement: ownedCount >= minAmount,
          ownedCount,
          minRequired: minAmount,
        };
      }

      return results;
    },
    enabled: !!walletAddress && collections.length > 0,
    staleTime: 30 * 1000,
  });
}

/**
 * Server-side verification helper (for use in Supabase functions)
 * This is the logic that would run in process_reward_claim
 */
export async function verifyNFTOwnership(
  walletAddress: string,
  collectionAddress: string,
  minAmount: number = 1
): Promise<{ verified: boolean; ownedCount: number }> {
  const normalizedWallet = walletAddress.toLowerCase();
  const normalizedCollection = collectionAddress.toLowerCase();

  // Fetch NFTs from Gravity Explorer
  const walletNFTs = await getWalletNFTs(normalizedWallet);

  // Count NFTs from target collection
  const ownedCount = walletNFTs.filter(
    (nft) => nft.token.address_hash.toLowerCase() === normalizedCollection
  ).length;

  return {
    verified: ownedCount >= minAmount,
    ownedCount,
  };
}

export default {
  useNFTOwnershipCheck,
  useHasNFT,
  useMultipleNFTOwnershipCheck,
  verifyNFTOwnership,
};
