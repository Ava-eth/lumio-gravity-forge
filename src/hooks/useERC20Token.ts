import { useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { ERC20_TOKEN_ABI } from '@/config/contracts';
import { parseEther, formatEther } from 'viem';
import { toast } from 'sonner';

export const useERC20Token = (tokenAddress: `0x${string}`) => {
  const { writeContract, data: hash, isPending } = useWriteContract();
  const { isLoading: isConfirming } = useWaitForTransactionReceipt({ hash });

  // Read token info
  const { data: name } = useReadContract({
    address: tokenAddress,
    abi: ERC20_TOKEN_ABI,
    functionName: 'name',
  });

  const { data: symbol } = useReadContract({
    address: tokenAddress,
    abi: ERC20_TOKEN_ABI,
    functionName: 'symbol',
  });

  const { data: decimals } = useReadContract({
    address: tokenAddress,
    abi: ERC20_TOKEN_ABI,
    functionName: 'decimals',
  });

  const { data: totalSupply } = useReadContract({
    address: tokenAddress,
    abi: ERC20_TOKEN_ABI,
    functionName: 'totalSupply',
  });

  // Vesting functions
  const createVestingSchedule = async (
    beneficiary: string,
    amount: string,
    cliffDays: number,
    durationDays: number
  ) => {
    try {
      const cliff = BigInt(cliffDays * 24 * 60 * 60); // Convert days to seconds
      const duration = BigInt(durationDays * 24 * 60 * 60);
      
      writeContract({
        address: tokenAddress,
        abi: ERC20_TOKEN_ABI,
        functionName: 'createVestingSchedule',
        args: [beneficiary as `0x${string}`, parseEther(amount), cliff, duration],
      });
    } catch (error) {
      console.error('Error creating vesting schedule:', error);
      toast.error('Failed to create vesting schedule');
    }
  };

  const releaseVestedTokens = async (scheduleIndex: number) => {
    try {
      writeContract({
        address: tokenAddress,
        abi: ERC20_TOKEN_ABI,
        functionName: 'releaseVestedTokens',
        args: [BigInt(scheduleIndex)],
      });
    } catch (error) {
      console.error('Error releasing vested tokens:', error);
      toast.error('Failed to release vested tokens');
    }
  };

  // Token locking functions
  const lockTokens = async (amount: string, durationDays: number) => {
    try {
      const duration = BigInt(durationDays * 24 * 60 * 60);
      
      writeContract({
        address: tokenAddress,
        abi: ERC20_TOKEN_ABI,
        functionName: 'lockTokens',
        args: [parseEther(amount), duration],
      });
    } catch (error) {
      console.error('Error locking tokens:', error);
      toast.error('Failed to lock tokens');
    }
  };

  const unlockTokens = async (lockId: number) => {
    try {
      writeContract({
        address: tokenAddress,
        abi: ERC20_TOKEN_ABI,
        functionName: 'unlockTokens',
        args: [BigInt(lockId)],
      });
    } catch (error) {
      console.error('Error unlocking tokens:', error);
      toast.error('Failed to unlock tokens');
    }
  };

  // Governance functions
  const createProposal = async (description: string) => {
    try {
      writeContract({
        address: tokenAddress,
        abi: ERC20_TOKEN_ABI,
        functionName: 'createProposal',
        args: [description],
      });
    } catch (error) {
      console.error('Error creating proposal:', error);
      toast.error('Failed to create proposal');
    }
  };

  const vote = async (proposalId: number, support: boolean) => {
    try {
      writeContract({
        address: tokenAddress,
        abi: ERC20_TOKEN_ABI,
        functionName: 'vote',
        args: [BigInt(proposalId), support],
      });
    } catch (error) {
      console.error('Error voting:', error);
      toast.error('Failed to cast vote');
    }
  };

  const executeProposal = async (proposalId: number) => {
    try {
      writeContract({
        address: tokenAddress,
        abi: ERC20_TOKEN_ABI,
        functionName: 'executeProposal',
        args: [BigInt(proposalId)],
      });
    } catch (error) {
      console.error('Error executing proposal:', error);
      toast.error('Failed to execute proposal');
    }
  };

  return {
    // Token info
    name: name as string,
    symbol: symbol as string,
    decimals: decimals as number,
    totalSupply: totalSupply ? formatEther(totalSupply as bigint) : '0',
    
    // Transaction states
    isPending,
    isConfirming,
    hash,
    
    // Functions
    createVestingSchedule,
    releaseVestedTokens,
    lockTokens,
    unlockTokens,
    createProposal,
    vote,
    executeProposal,
  };
};
