import { useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { NFT_COLLECTION_ABI } from '@/config/contracts';

/**
 * Hook to check and manage NFT approval for marketplace
 * Uses setApprovalForAll instead of approve for better UX
 */
export const useNFTApproval = (
  collectionAddress: `0x${string}` | undefined,
  ownerAddress: `0x${string}` | undefined,
  operatorAddress: `0x${string}` | undefined
) => {
  // Check if operator is approved for all tokens
  const { data: isApprovedForAll, refetch: refetchApproval } = useReadContract({
    address: collectionAddress,
    abi: NFT_COLLECTION_ABI,
    functionName: 'isApprovedForAll',
    args: ownerAddress && operatorAddress ? [ownerAddress, operatorAddress] : undefined,
    query: {
      enabled: !!collectionAddress && !!ownerAddress && !!operatorAddress,
    },
  });

  const { writeContractAsync, data: hash, isPending } = useWriteContract();
  const { isLoading: isConfirming } = useWaitForTransactionReceipt({ hash });

  const approveAll = async () => {
    if (!collectionAddress || !operatorAddress) {
      throw new Error('Missing collection or operator address');
    }

    return await writeContractAsync({
      address: collectionAddress,
      abi: NFT_COLLECTION_ABI,
      functionName: 'setApprovalForAll',
      args: [operatorAddress, true],
    } as any);
  };

  return {
    isApprovedForAll: isApprovedForAll as boolean,
    approveAll,
    isPending: isPending || isConfirming,
    refetchApproval,
  };
};
