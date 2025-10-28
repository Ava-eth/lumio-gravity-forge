import { useState } from 'react';
import { useAccount, useReadContract, usePublicClient, useWalletClient } from 'wagmi';
import { parseEther } from 'viem';
import { NFT_STAKING_CONFIG } from '@/config/contracts';
import { toast } from 'sonner';
import { useSwitchChain } from 'wagmi';

export interface StakeParams {
  collectionAddress: string;
  tokenId: number;
  lockPeriod: number; // in seconds
  enableAutoUnlock: boolean;
}

export function useNFTStaking() {
  const { address, chain } = useAccount();
  const { switchChain } = useSwitchChain();
  const publicClient = usePublicClient();
  const { data: walletClient } = useWalletClient();
  const [isStaking, setIsStaking] = useState(false);
  const [isUnstaking, setIsUnstaking] = useState(false);

  // Read auto-unlock fee
  const { data: autoUnlockFee } = useReadContract({
    address: NFT_STAKING_CONFIG.address as `0x${string}`,
    abi: NFT_STAKING_CONFIG.abi as any,
    functionName: 'AUTO_UNLOCK_FEE',
  });

  // Read user's stake count
  const { data: userStakeCount, refetch: refetchStakeCount } = useReadContract({
    address: NFT_STAKING_CONFIG.address as `0x${string}`,
    abi: NFT_STAKING_CONFIG.abi as any,
    functionName: 'userStakeCount',
    args: address ? [address] : undefined,
    query: {
      enabled: !!address,
    },
  });

  // Stake NFT
  const stakeNFT = async (params: StakeParams) => {
    if (!address) {
      toast.error('Please connect your wallet');
      return;
    }

    if (chain?.id !== 1625) {
      toast.error('Please switch to Gravity network');
      await switchChain?.({ chainId: 1625 });
      return;
    }

    if (!walletClient || !publicClient) {
      toast.error('Wallet not connected');
      return;
    }

    try {
      setIsStaking(true);
      toast.info('Preparing to stake NFT...');

      const value = params.enableAutoUnlock ? parseEther('2') : parseEther('0');

      const hash = await walletClient.writeContract({
        account: address,
        chain: walletClient.chain,
        address: NFT_STAKING_CONFIG.address as `0x${string}`,
        abi: NFT_STAKING_CONFIG.abi as any,
        functionName: 'stake',
        args: [
          params.collectionAddress as `0x${string}`,
          BigInt(params.tokenId),
          BigInt(params.lockPeriod),
          params.enableAutoUnlock,
        ],
        value,
      });

      toast.info('Transaction submitted. Waiting for confirmation...');

      const receipt = await publicClient.waitForTransactionReceipt({ hash });
      if (receipt.status === 'success') {
        toast.success('NFT staked successfully!');
        await refetchStakeCount();
        return hash;
      } else {
        throw new Error('Transaction failed');
      }
    } catch (error: any) {
      console.error('Staking error:', error);
      toast.error(error.message || 'Failed to stake NFT');
      throw error;
    } finally {
      setIsStaking(false);
    }
  };

  // Unstake NFT
  const unstakeNFT = async (collectionAddress: string, tokenId: number) => {
    if (!address) {
      toast.error('Please connect your wallet');
      return;
    }

    if (chain?.id !== 1625) {
      toast.error('Please switch to Gravity network');
      await switchChain?.({ chainId: 1625 });
      return;
    }

    if (!walletClient || !publicClient) {
      toast.error('Wallet not connected');
      return;
    }

    try {
      setIsUnstaking(true);
      toast.info('Preparing to unstake NFT...');

      const hash = await walletClient.writeContract({
        account: address,
        chain: walletClient.chain,
        address: NFT_STAKING_CONFIG.address as `0x${string}`,
        abi: NFT_STAKING_CONFIG.abi as any,
        functionName: 'unstake',
        args: [collectionAddress as `0x${string}`, BigInt(tokenId)],
      });

      toast.info('Transaction submitted. Waiting for confirmation...');

      const receipt = await publicClient.waitForTransactionReceipt({ hash });
      if (receipt.status === 'success') {
        toast.success('NFT unstaked successfully!');
        await refetchStakeCount();
        return hash;
      } else {
        throw new Error('Transaction failed');
      }
    } catch (error: any) {
      console.error('Unstaking error:', error);
      toast.error(error.message || 'Failed to unstake NFT');
      throw error;
    } finally {
      setIsUnstaking(false);
    }
  };

  // Get stake info for a specific NFT
  const getStakeInfo = async (collectionAddress: string, tokenId: number) => {
    if (!address || !publicClient) return null;

    try {
      // @ts-ignore - viem type issue with authorizationList
      const stakeInfo: any = await publicClient.readContract({
        address: NFT_STAKING_CONFIG.address as `0x${string}`,
        abi: NFT_STAKING_CONFIG.abi,
        functionName: 'stakes',
        args: [address, collectionAddress as `0x${string}`, BigInt(tokenId)],
      });

      return {
        collection: stakeInfo[0],
        tokenId: Number(stakeInfo[1]),
        staker: stakeInfo[2],
        startTime: stakeInfo[3],
        unlockTime: stakeInfo[4],
        autoUnlock: stakeInfo[5],
        active: stakeInfo[6],
      };
    } catch (error) {
      console.error('Error fetching stake info:', error);
      return null;
    }
  };

  return {
    stakeNFT,
    unstakeNFT,
    getStakeInfo,
    isStaking,
    isUnstaking,
    autoUnlockFee: autoUnlockFee ? Number(autoUnlockFee) / 1e18 : 2,
    userStakeCount: userStakeCount ? Number(userStakeCount) : 0,
  };
}
