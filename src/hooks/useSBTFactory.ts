import { useAccount, useWriteContract, useWaitForTransactionReceipt, useReadContract, useSwitchChain } from 'wagmi';
import { SBT_FACTORY_CONFIG } from '@/config/sbt-contracts';
import { gravityChain } from '@/config/wagmi';
import { useToast } from '@/hooks/use-toast';
import { parseEther } from 'viem';

interface CreateSBTParams {
  name: string;
  symbol: string;
  burnable: boolean;
  revocable: boolean;
}

export function useSBTFactory() {
  const { address, chain } = useAccount();
  const { switchChain } = useSwitchChain();
  const { toast } = useToast();

  const { writeContract, data: hash, isPending, error } = useWriteContract();

  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  // Read deployed SBTs
  const { data: deployedSBTs = [] } = useReadContract({
    address: SBT_FACTORY_CONFIG.address as `0x${string}`,
    abi: SBT_FACTORY_CONFIG.abi,
    functionName: 'getAllSBTs',
  });

  const createSBT = async (params: CreateSBTParams) => {
    if (!address) {
      toast({
        title: "Wallet not connected",
        description: "Please connect your wallet to create an SBT",
        variant: "destructive",
      });
      return;
    }

    // Check if user is on Gravity network
    if (chain?.id !== gravityChain.id) {
      toast({
        title: "Wrong Network",
        description: "Please switch to Gravity network to create an SBT",
        variant: "destructive",
      });
      
      try {
        await switchChain({ chainId: gravityChain.id });
      } catch (error) {
        console.error('Failed to switch network:', error);
        return;
      }
    }

    try {
      // Note: SBT Factory contract is currently nonpayable (no platform fee)
      // If the contract is upgraded to accept fees, add value: parseEther("X")
      
      writeContract({
        address: SBT_FACTORY_CONFIG.address as `0x${string}`,
        abi: SBT_FACTORY_CONFIG.abi,
        functionName: 'createSBT',
        args: [params.name, params.symbol, params.burnable, params.revocable],
      } as any);

      toast({
        title: "SBT creation initiated",
        description: "Please confirm the transaction in your wallet",
      });
    } catch (error: any) {
      console.error('Error creating SBT:', error);
      toast({
        title: "Failed to create SBT",
        description: error.message || "An unexpected error occurred",
        variant: "destructive",
      });
    }
  };

  const isLoading = isPending || isConfirming;

  return {
    createSBT,
    hash,
    isPending,
    isConfirming,
    isSuccess,
    isLoading,
    error,
    deployedSBTs
  };
}