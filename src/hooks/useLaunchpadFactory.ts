import { useCallback, useMemo } from 'react';
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt, usePublicClient } from 'wagmi';
import { parseEther, formatEther, decodeEventLog, type Address } from 'viem';
import { useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';

// TODO: Replace with actual deployed address and ABI after deployment
export const LAUNCHPAD_FACTORY_ADDRESS = '0x0000000000000000000000000000000000000000' as const;

// Placeholder ABI - will be replaced with actual ABI after contract compilation
export const LAUNCHPAD_FACTORY_ABI = [
  // Read functions
  {
    inputs: [{ name: 'projectId', type: 'uint256' }],
    name: 'projects',
    outputs: [
      { name: 'token', type: 'address' },
      { name: 'escrow', type: 'address' },
      { name: 'creator', type: 'address' },
      { name: 'mode', type: 'uint8' },
      { name: 'status', type: 'uint8' },
      { name: 'totalRaised', type: 'uint256' },
      { name: 'participantCount', type: 'uint256' },
      { name: 'reputationScore', type: 'uint256' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'projectCount',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'totalVolume',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'deployFee',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'presaleFee',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'projectId', type: 'uint256' }],
    name: 'getPresaleConfig',
    outputs: [
      { name: 'softCap', type: 'uint256' },
      { name: 'hardCap', type: 'uint256' },
      { name: 'minContribution', type: 'uint256' },
      { name: 'maxContribution', type: 'uint256' },
      { name: 'tokenPrice', type: 'uint256' },
      { name: 'startTime', type: 'uint256' },
      { name: 'endTime', type: 'uint256' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [
      { name: 'projectId', type: 'uint256' },
      { name: 'user', type: 'address' },
    ],
    name: 'getContribution',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  // Write functions
  {
    inputs: [
      {
        components: [
          { name: 'name', type: 'string' },
          { name: 'symbol', type: 'string' },
          { name: 'decimals', type: 'uint8' },
          { name: 'totalSupply', type: 'uint256' },
          { name: 'maxSupply', type: 'uint256' },
          { name: 'mintable', type: 'bool' },
          { name: 'burnable', type: 'bool' },
          { name: 'pausable', type: 'bool' },
          { name: 'burnOnTransferBps', type: 'uint16' },
          { name: 'taxOnTransferBps', type: 'uint16' },
          { name: 'taxReceiver', type: 'address' },
          { name: 'hasReflections', type: 'bool' },
          { name: 'reflectionBps', type: 'uint16' },
        ],
        name: 'config',
        type: 'tuple',
      },
    ],
    name: 'deployToken',
    outputs: [{ name: 'projectId', type: 'uint256' }],
    stateMutability: 'payable',
    type: 'function',
  },
  {
    inputs: [
      {
        components: [
          { name: 'name', type: 'string' },
          { name: 'symbol', type: 'string' },
          { name: 'decimals', type: 'uint8' },
          { name: 'totalSupply', type: 'uint256' },
          { name: 'maxSupply', type: 'uint256' },
          { name: 'mintable', type: 'bool' },
          { name: 'burnable', type: 'bool' },
          { name: 'pausable', type: 'bool' },
          { name: 'burnOnTransferBps', type: 'uint16' },
          { name: 'taxOnTransferBps', type: 'uint16' },
          { name: 'taxReceiver', type: 'address' },
          { name: 'hasReflections', type: 'bool' },
          { name: 'reflectionBps', type: 'uint16' },
        ],
        name: 'tokenConfig',
        type: 'tuple',
      },
      {
        components: [
          { name: 'mode', type: 'uint8' },
          { name: 'softCap', type: 'uint256' },
          { name: 'hardCap', type: 'uint256' },
          { name: 'minContribution', type: 'uint256' },
          { name: 'maxContribution', type: 'uint256' },
          { name: 'tokenPrice', type: 'uint256' },
          { name: 'presaleSupply', type: 'uint256' },
          { name: 'startTime', type: 'uint256' },
          { name: 'endTime', type: 'uint256' },
          { name: 'whitelistEnabled', type: 'bool' },
          { name: 'vestingCliff', type: 'uint256' },
          { name: 'vestingDuration', type: 'uint256' },
          { name: 'instantReleaseBps', type: 'uint16' },
          { name: 'degenMultiplier', type: 'uint8' },
          { name: 'burnUnsold', type: 'bool' },
        ],
        name: 'presaleConfig',
        type: 'tuple',
      },
    ],
    name: 'createPresale',
    outputs: [{ name: 'projectId', type: 'uint256' }],
    stateMutability: 'payable',
    type: 'function',
  },
  {
    inputs: [{ name: 'projectId', type: 'uint256' }],
    name: 'contribute',
    outputs: [],
    stateMutability: 'payable',
    type: 'function',
  },
  {
    inputs: [{ name: 'projectId', type: 'uint256' }],
    name: 'claimTokens',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [{ name: 'projectId', type: 'uint256' }],
    name: 'refund',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [{ name: 'projectId', type: 'uint256' }],
    name: 'finalizePresale',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [
      { name: 'projectId', type: 'uint256' },
      { name: 'tokenIn', type: 'address' },
      { name: 'amountIn', type: 'uint256' },
      { name: 'minAmountOut', type: 'uint256' },
    ],
    name: 'swap',
    outputs: [{ name: 'amountOut', type: 'uint256' }],
    stateMutability: 'payable',
    type: 'function',
  },
  // Events
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'projectId', type: 'uint256' },
      { indexed: true, name: 'creator', type: 'address' },
      { indexed: false, name: 'token', type: 'address' },
    ],
    name: 'TokenDeployed',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'projectId', type: 'uint256' },
      { indexed: true, name: 'creator', type: 'address' },
      { indexed: false, name: 'token', type: 'address' },
      { indexed: false, name: 'mode', type: 'uint8' },
    ],
    name: 'ProjectCreated',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'projectId', type: 'uint256' },
      { indexed: false, name: 'startTime', type: 'uint256' },
      { indexed: false, name: 'endTime', type: 'uint256' },
    ],
    name: 'PresaleStarted',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'projectId', type: 'uint256' },
      { indexed: true, name: 'contributor', type: 'address' },
      { indexed: false, name: 'amount', type: 'uint256' },
      { indexed: false, name: 'totalContributed', type: 'uint256' },
    ],
    name: 'ContributionMade',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'projectId', type: 'uint256' },
      { indexed: true, name: 'user', type: 'address' },
      { indexed: false, name: 'amount', type: 'uint256' },
    ],
    name: 'TokensClaimed',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'projectId', type: 'uint256' },
      { indexed: true, name: 'user', type: 'address' },
      { indexed: false, name: 'amount', type: 'uint256' },
    ],
    name: 'RefundProcessed',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'projectId', type: 'uint256' },
      { indexed: false, name: 'totalRaised', type: 'uint256' },
      { indexed: false, name: 'liquidity', type: 'uint256' },
    ],
    name: 'ProjectLaunched',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'projectId', type: 'uint256' },
      { indexed: false, name: 'tokenAmount', type: 'uint256' },
      { indexed: false, name: 'gAmount', type: 'uint256' },
      { indexed: false, name: 'lpAmount', type: 'uint256' },
    ],
    name: 'LiquidityAdded',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'projectId', type: 'uint256' },
      { indexed: false, name: 'lpAmount', type: 'uint256' },
      { indexed: false, name: 'unlockTime', type: 'uint256' },
    ],
    name: 'LiquidityLocked',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'projectId', type: 'uint256' },
      { indexed: false, name: 'lpAmount', type: 'uint256' },
    ],
    name: 'LiquidityBurned',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'projectId', type: 'uint256' },
      { indexed: true, name: 'trader', type: 'address' },
      { indexed: false, name: 'tokenIn', type: 'address' },
      { indexed: false, name: 'amountIn', type: 'uint256' },
      { indexed: false, name: 'amountOut', type: 'uint256' },
    ],
    name: 'SwapExecuted',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'projectId', type: 'uint256' },
      { indexed: false, name: 'multiplier', type: 'uint8' },
    ],
    name: 'DegenModeEnabled',
    type: 'event',
  },
] as const;

export interface TokenConfig {
  name: string;
  symbol: string;
  decimals: number;
  totalSupply: string;
  maxSupply: string;
  mintable: boolean;
  burnable: boolean;
  pausable: boolean;
  burnOnTransferBps: number;
  taxOnTransferBps: number;
  taxReceiver: string;
  hasReflections: boolean;
  reflectionBps: number;
}

export interface PresaleConfig {
  mode: number;
  softCap: string;
  hardCap: string;
  minContribution: string;
  maxContribution: string;
  tokenPrice: string;
  presaleSupply: string;
  startTime: number;
  endTime: number;
  whitelistEnabled: boolean;
  vestingCliff: number;
  vestingDuration: number;
  instantReleaseBps: number;
  degenMultiplier: number;
  burnUnsold: boolean;
}

export enum LaunchMode {
  DEPLOY_ONLY = 0,
  PRESALE = 1,
  DEGEN = 2,
  ICO = 3,
  IDO = 4,
  TGE = 5,
  FAIR_LAUNCH = 6,
}

export enum ProjectStatus {
  PENDING = 0,
  PRESALE_ACTIVE = 1,
  PRESALE_ENDED = 2,
  LAUNCHED = 3,
  FAILED = 4,
  CANCELLED = 5,
}

/**
 * Hook for reading launchpad factory stats
 */
export function useLaunchpadStats() {
  const { data: projectCount } = useReadContract({
    address: LAUNCHPAD_FACTORY_ADDRESS,
    abi: LAUNCHPAD_FACTORY_ABI,
    functionName: 'projectCount',
    query: {
      enabled: LAUNCHPAD_FACTORY_ADDRESS !== '0x0000000000000000000000000000000000000000',
      refetchInterval: 30000,
    },
  });

  const { data: totalVolume } = useReadContract({
    address: LAUNCHPAD_FACTORY_ADDRESS,
    abi: LAUNCHPAD_FACTORY_ABI,
    functionName: 'totalVolume',
    query: {
      enabled: LAUNCHPAD_FACTORY_ADDRESS !== '0x0000000000000000000000000000000000000000',
      refetchInterval: 30000,
    },
  });

  const { data: deployFee } = useReadContract({
    address: LAUNCHPAD_FACTORY_ADDRESS,
    abi: LAUNCHPAD_FACTORY_ABI,
    functionName: 'deployFee',
    query: {
      enabled: LAUNCHPAD_FACTORY_ADDRESS !== '0x0000000000000000000000000000000000000000',
    },
  });

  const { data: presaleFee } = useReadContract({
    address: LAUNCHPAD_FACTORY_ADDRESS,
    abi: LAUNCHPAD_FACTORY_ABI,
    functionName: 'presaleFee',
    query: {
      enabled: LAUNCHPAD_FACTORY_ADDRESS !== '0x0000000000000000000000000000000000000000',
    },
  });

  return {
    projectCount: projectCount ? Number(projectCount) : 0,
    totalVolume: totalVolume ? formatEther(totalVolume) : '0',
    deployFee: deployFee ? formatEther(deployFee) : '2000',
    presaleFee: presaleFee ? formatEther(presaleFee) : '2000',
  };
}

/**
 * Hook for reading a specific project's data
 */
export function useLaunchpadProject(projectId: number | undefined) {
  const { data, isLoading, refetch } = useReadContract({
    address: LAUNCHPAD_FACTORY_ADDRESS,
    abi: LAUNCHPAD_FACTORY_ABI,
    functionName: 'projects',
    args: projectId !== undefined ? [BigInt(projectId)] : undefined,
    query: {
      enabled: projectId !== undefined && LAUNCHPAD_FACTORY_ADDRESS !== '0x0000000000000000000000000000000000000000',
      refetchInterval: 15000,
    },
  });

  const project = data
    ? {
        token: data[0] as Address,
        escrow: data[1] as Address,
        creator: data[2] as Address,
        mode: Number(data[3]) as LaunchMode,
        status: Number(data[4]) as ProjectStatus,
        totalRaised: formatEther(data[5]),
        participantCount: Number(data[6]),
        reputationScore: Number(data[7]),
      }
    : null;

  return { project, isLoading, refetch };
}

/**
 * Hook for reading user's contribution to a project
 */
export function useUserContribution(projectId: number | undefined, userAddress: Address | undefined) {
  const { data, isLoading, refetch } = useReadContract({
    address: LAUNCHPAD_FACTORY_ADDRESS,
    abi: LAUNCHPAD_FACTORY_ABI,
    functionName: 'getContribution',
    args: projectId !== undefined && userAddress ? [BigInt(projectId), userAddress] : undefined,
    query: {
      enabled: projectId !== undefined && !!userAddress && LAUNCHPAD_FACTORY_ADDRESS !== '0x0000000000000000000000000000000000000000',
      refetchInterval: 15000,
    },
  });

  return {
    contribution: data ? formatEther(data) : '0',
    isLoading,
    refetch,
  };
}

/**
 * Main hook for launchpad write operations
 */
export function useLaunchpadFactory() {
  const { address } = useAccount();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const publicClient = usePublicClient();

  const { writeContractAsync, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const invalidateQueries = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['launchpad'] });
  }, [queryClient]);

  /**
   * Deploy a simple token (DEPLOY_ONLY mode)
   */
  const deployToken = useCallback(
    async (config: TokenConfig) => {
      if (!address) {
        toast({
          title: 'Wallet not connected',
          description: 'Please connect your wallet to deploy a token',
          variant: 'destructive',
        });
        return null;
      }

      try {
        const hash = await writeContractAsync({
          address: LAUNCHPAD_FACTORY_ADDRESS,
          abi: LAUNCHPAD_FACTORY_ABI,
          functionName: 'deployToken',
          args: [
            {
              name: config.name,
              symbol: config.symbol,
              decimals: config.decimals,
              totalSupply: parseEther(config.totalSupply),
              maxSupply: parseEther(config.maxSupply || '0'),
              mintable: config.mintable,
              burnable: config.burnable,
              pausable: config.pausable,
              burnOnTransferBps: config.burnOnTransferBps,
              taxOnTransferBps: config.taxOnTransferBps,
              taxReceiver: (config.taxReceiver || address) as Address,
              hasReflections: config.hasReflections,
              reflectionBps: config.reflectionBps,
            },
          ],
          value: parseEther('2000'), // Deploy fee (2000 G)
        });

        toast({
          title: 'Transaction submitted',
          description: 'Waiting for confirmation...',
        });

        return hash;
      } catch (err: any) {
        toast({
          title: 'Deployment failed',
          description: err.message || 'An error occurred',
          variant: 'destructive',
        });
        return null;
      }
    },
    [address, writeContractAsync, toast]
  );

  /**
   * Create a presale with token
   */
  const createPresale = useCallback(
    async (tokenConfig: TokenConfig, presaleConfig: PresaleConfig) => {
      if (!address) {
        toast({
          title: 'Wallet not connected',
          description: 'Please connect your wallet to create a presale',
          variant: 'destructive',
        });
        return null;
      }

      try {
        const hash = await writeContractAsync({
          address: LAUNCHPAD_FACTORY_ADDRESS,
          abi: LAUNCHPAD_FACTORY_ABI,
          functionName: 'createPresale',
          args: [
            {
              name: tokenConfig.name,
              symbol: tokenConfig.symbol,
              decimals: tokenConfig.decimals,
              totalSupply: parseEther(tokenConfig.totalSupply),
              maxSupply: parseEther(tokenConfig.maxSupply || '0'),
              mintable: tokenConfig.mintable,
              burnable: tokenConfig.burnable,
              pausable: tokenConfig.pausable,
              burnOnTransferBps: tokenConfig.burnOnTransferBps,
              taxOnTransferBps: tokenConfig.taxOnTransferBps,
              taxReceiver: (tokenConfig.taxReceiver || address) as Address,
              hasReflections: tokenConfig.hasReflections,
              reflectionBps: tokenConfig.reflectionBps,
            },
            {
              mode: presaleConfig.mode,
              softCap: parseEther(presaleConfig.softCap),
              hardCap: parseEther(presaleConfig.hardCap),
              minContribution: parseEther(presaleConfig.minContribution),
              maxContribution: parseEther(presaleConfig.maxContribution),
              tokenPrice: parseEther(presaleConfig.tokenPrice),
              presaleSupply: parseEther(presaleConfig.presaleSupply),
              startTime: BigInt(presaleConfig.startTime),
              endTime: BigInt(presaleConfig.endTime),
              whitelistEnabled: presaleConfig.whitelistEnabled,
              vestingCliff: BigInt(presaleConfig.vestingCliff * 86400), // Convert days to seconds
              vestingDuration: BigInt(presaleConfig.vestingDuration * 86400),
              instantReleaseBps: presaleConfig.instantReleaseBps * 100, // Convert % to bps
              degenMultiplier: presaleConfig.degenMultiplier,
              burnUnsold: presaleConfig.burnUnsold,
            },
          ],
          value: parseEther('2000'), // Launch fee (2000 G)
        });

        toast({
          title: 'Transaction submitted',
          description: 'Creating presale...',
        });

        return hash;
      } catch (err: any) {
        toast({
          title: 'Presale creation failed',
          description: err.message || 'An error occurred',
          variant: 'destructive',
        });
        return null;
      }
    },
    [address, writeContractAsync, toast]
  );

  /**
   * Contribute to a presale
   */
  const contribute = useCallback(
    async (projectId: number, amount: string) => {
      if (!address) {
        toast({
          title: 'Wallet not connected',
          description: 'Please connect your wallet to contribute',
          variant: 'destructive',
        });
        return null;
      }

      try {
        const hash = await writeContractAsync({
          address: LAUNCHPAD_FACTORY_ADDRESS,
          abi: LAUNCHPAD_FACTORY_ABI,
          functionName: 'contribute',
          args: [BigInt(projectId)],
          value: parseEther(amount),
        });

        toast({
          title: 'Contribution submitted',
          description: `Contributing ${amount} G to project...`,
        });

        return hash;
      } catch (err: any) {
        toast({
          title: 'Contribution failed',
          description: err.message || 'An error occurred',
          variant: 'destructive',
        });
        return null;
      }
    },
    [address, writeContractAsync, toast]
  );

  /**
   * Claim tokens after presale ends
   */
  const claimTokens = useCallback(
    async (projectId: number) => {
      if (!address) return null;

      try {
        const hash = await writeContractAsync({
          address: LAUNCHPAD_FACTORY_ADDRESS,
          abi: LAUNCHPAD_FACTORY_ABI,
          functionName: 'claimTokens',
          args: [BigInt(projectId)],
        });

        toast({
          title: 'Claim submitted',
          description: 'Claiming your tokens...',
        });

        return hash;
      } catch (err: any) {
        toast({
          title: 'Claim failed',
          description: err.message || 'An error occurred',
          variant: 'destructive',
        });
        return null;
      }
    },
    [address, writeContractAsync, toast]
  );

  /**
   * Refund if presale failed
   */
  const refund = useCallback(
    async (projectId: number) => {
      if (!address) return null;

      try {
        const hash = await writeContractAsync({
          address: LAUNCHPAD_FACTORY_ADDRESS,
          abi: LAUNCHPAD_FACTORY_ABI,
          functionName: 'refund',
          args: [BigInt(projectId)],
        });

        toast({
          title: 'Refund submitted',
          description: 'Processing refund...',
        });

        return hash;
      } catch (err: any) {
        toast({
          title: 'Refund failed',
          description: err.message || 'An error occurred',
          variant: 'destructive',
        });
        return null;
      }
    },
    [address, writeContractAsync, toast]
  );

  /**
   * Swap tokens
   */
  const swap = useCallback(
    async (
      projectId: number,
      tokenIn: Address,
      amountIn: string,
      minAmountOut: string
    ) => {
      if (!address) return null;

      try {
        const isNativeIn = tokenIn === '0x0000000000000000000000000000000000000000';
        
        const hash = await writeContractAsync({
          address: LAUNCHPAD_FACTORY_ADDRESS,
          abi: LAUNCHPAD_FACTORY_ABI,
          functionName: 'swap',
          args: [
            BigInt(projectId),
            tokenIn,
            parseEther(amountIn),
            parseEther(minAmountOut),
          ],
          value: isNativeIn ? parseEther(amountIn) : 0n,
        });

        toast({
          title: 'Swap submitted',
          description: 'Executing swap...',
        });

        return hash;
      } catch (err: any) {
        toast({
          title: 'Swap failed',
          description: err.message || 'An error occurred',
          variant: 'destructive',
        });
        return null;
      }
    },
    [address, writeContractAsync, toast]
  );

  return {
    // Write functions
    deployToken,
    createPresale,
    contribute,
    claimTokens,
    refund,
    swap,
    // Transaction state
    hash,
    isPending,
    isConfirming,
    isSuccess,
    error,
    // Utility
    invalidateQueries,
  };
}

export default useLaunchpadFactory;
