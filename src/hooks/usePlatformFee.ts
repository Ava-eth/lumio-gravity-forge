import { useQuery } from '@tanstack/react-query';
import { usePublicClient } from 'wagmi';
import { parseEther } from 'viem';
import { NFT_COLLECTION_V3_ABI } from '@/config/contracts';

// Per-NFT platform fee read directly from the collection's factory.
// V3 collection has factory() accessor; factory has nftFee() view.
// This avoids hard-coding 50 (which is wrong for Monad/Base where the
// factory was deployed with a different fee).
const FACTORY_NFT_FEE_ABI = [
  {
    inputs: [],
    name: 'nftFee',
    outputs: [{ internalType: 'uint256', name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const;

const FALLBACK_FEE = parseEther('50');

export function usePlatformFee(
  collectionAddress: string | null | undefined,
  chainId?: number
) {
  // Bind to the collection's chain so Monad/Base reads hit the right RPC.
  const publicClient = usePublicClient({ chainId });

  const { data, isLoading } = useQuery({
    queryKey: ['v3-platform-fee', collectionAddress?.toLowerCase(), chainId],
    enabled: !!collectionAddress && !!publicClient,
    staleTime: 10 * 60 * 1000, // 10 min
    queryFn: async (): Promise<bigint> => {
      try {
        const factoryAddr = (await publicClient!.readContract({
          address: collectionAddress as `0x${string}`,
          abi: NFT_COLLECTION_V3_ABI,
          functionName: 'factory',
        } as any)) as `0x${string}`;

        const fee = (await publicClient!.readContract({
          address: factoryAddr,
          abi: FACTORY_NFT_FEE_ABI,
          functionName: 'nftFee',
        } as any)) as bigint;

        return fee;
      } catch (err) {
        console.warn('[usePlatformFee] read failed, using fallback', err);
        return FALLBACK_FEE;
      }
    },
  });

  return {
    platformFee: (data ?? FALLBACK_FEE) as bigint,
    isLoading,
  };
}
