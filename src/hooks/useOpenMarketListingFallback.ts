// Hook to query Open Market listing directly from the contract as a fallback
// Used when database doesn't have list_id or listing data is missing/stale

import { useQuery } from '@tanstack/react-query';
import { usePublicClient } from 'wagmi';
import { formatEther } from 'viem';
import { OPEN_MARKET_CONFIG } from '@/config/contracts';

interface ContractListing {
  listId: bigint;
  seller: string;
  token: string;
  tokenId: bigint;
  payToken: string;
  pricePerUnit: bigint;
  amount: bigint;
  expiresAt: bigint;
  createdAt: bigint;
  isERC1155: boolean;
  isPrivate: boolean;
  allowedBuyer: string;
  isActive: boolean;
}

/**
 * Query the Open Market contract directly to find listing for an NFT
 * This is a fallback when database list_id is null or listing data is stale
 */
export function useOpenMarketListingFallback(
  collectionAddress: string,
  tokenId: string,
  enabled: boolean = true
) {
  const publicClient = usePublicClient();

  return useQuery({
    queryKey: ['open-market-listing-fallback', collectionAddress, tokenId],
    queryFn: async (): Promise<ContractListing | null> => {
      if (!publicClient || !collectionAddress || !tokenId) return null;

      try {
        // Get the next list ID to know the range we need to search
        const nextListId = await (publicClient.readContract as any)({
          address: OPEN_MARKET_CONFIG.address as `0x${string}`,
          abi: OPEN_MARKET_CONFIG.abi,
          functionName: 'nextListId',
        }) as bigint;

        console.log(`🔍 [FALLBACK] Searching for listing ${collectionAddress}/${tokenId}, nextListId: ${nextListId}`);

        // Search backwards from the most recent listings (more likely to find active ones first)
        // Limit search to last 500 listings for performance
        const searchStart = nextListId > 1n ? nextListId - 1n : 0n;
        const searchLimit = searchStart > 500n ? searchStart - 500n : 0n;

        for (let listId = searchStart; listId >= searchLimit; listId--) {
          try {
            const listing = await (publicClient.readContract as any)({
              address: OPEN_MARKET_CONFIG.address as `0x${string}`,
              abi: OPEN_MARKET_CONFIG.abi,
              functionName: 'listings',
              args: [listId],
            }) as any;

            // Check if this listing matches our NFT
            if (
              listing.token?.toLowerCase() === collectionAddress.toLowerCase() &&
              listing.tokenId?.toString() === tokenId &&
              listing.amount > 0n && // Has remaining amount (not fully sold)
              listing.expiresAt > BigInt(Math.floor(Date.now() / 1000)) // Not expired
            ) {
              console.log(`✅ [FALLBACK] Found active listing! listId: ${listId}`);
              
              return {
                listId,
                seller: listing.seller,
                token: listing.token,
                tokenId: listing.tokenId,
                payToken: listing.payToken,
                pricePerUnit: listing.pricePerUnit,
                amount: listing.amount,
                expiresAt: listing.expiresAt,
                createdAt: listing.createdAt,
                isERC1155: listing.isERC1155,
                isPrivate: listing.isPrivate,
                allowedBuyer: listing.allowedBuyer,
                isActive: true,
              };
            }
          } catch (e) {
            // Listing doesn't exist or error reading, continue
            continue;
          }
        }

        console.log(`❌ [FALLBACK] No active listing found for ${collectionAddress}/${tokenId}`);
        return null;
      } catch (error) {
        console.error('Error querying contract for listing:', error);
        return null;
      }
    },
    enabled: enabled && !!publicClient && !!collectionAddress && !!tokenId,
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 5 * 60 * 1000, // 5 minutes cache
    refetchOnWindowFocus: false,
  });
}

/**
 * Verify if a specific listId is still active on the contract
 */
export function useVerifyOpenMarketListing(listId: bigint | undefined) {
  const publicClient = usePublicClient();

  return useQuery({
    queryKey: ['verify-open-market-listing', listId?.toString()],
    queryFn: async (): Promise<ContractListing | null> => {
      if (!publicClient || listId === undefined || listId === 0n) return null;

      try {
        const listing = await (publicClient.readContract as any)({
          address: OPEN_MARKET_CONFIG.address as `0x${string}`,
          abi: OPEN_MARKET_CONFIG.abi,
          functionName: 'listings',
          args: [listId],
        }) as any;

        const isActive = 
          listing.amount > 0n && 
          listing.expiresAt > BigInt(Math.floor(Date.now() / 1000));

        if (!isActive) {
          console.log(`⚠️ Listing ${listId} is no longer active on chain`);
          return null;
        }

        return {
          listId,
          seller: listing.seller,
          token: listing.token,
          tokenId: listing.tokenId,
          payToken: listing.payToken,
          pricePerUnit: listing.pricePerUnit,
          amount: listing.amount,
          expiresAt: listing.expiresAt,
          createdAt: listing.createdAt,
          isERC1155: listing.isERC1155,
          isPrivate: listing.isPrivate,
          allowedBuyer: listing.allowedBuyer,
          isActive: true,
        };
      } catch (error) {
        console.error('Error verifying listing on chain:', error);
        return null;
      }
    },
    enabled: !!publicClient && listId !== undefined && listId > 0n,
    staleTime: 30 * 1000,
    gcTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}
