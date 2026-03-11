import { useCallback } from 'react';
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt, usePublicClient } from 'wagmi';
import { parseEther, formatEther, type Address } from 'viem';
import { useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';

// ============================================================
// DEPLOYED ADDRESSES PER CHAIN
// ============================================================

export const EXTERNAL_LAUNCHPAD_ADDRESSES: Record<number, `0x${string}`> = {
  /** Base (chainId 8453) */
  8453: '0xF8d49F010D21cc6772f0C2C24285D0383E6De025',
  /** Gravity (chainId 1625) */
  1625: '0xBFDEF03671b8adf3257141434F6E976056659996',
};

/** Get the correct address for the connected chain */
export function getExternalLaunchpadAddress(chainId: number | undefined): `0x${string}` | undefined {
  if (!chainId) return undefined;
  return EXTERNAL_LAUNCHPAD_ADDRESSES[chainId];
}

// ============================================================
// ABI — ExternalTokenLaunchpad.sol
// ============================================================

export const EXTERNAL_LAUNCHPAD_ABI = [
  // ── Read ────────────────────────────────────────────────────
  {
    inputs: [],
    name: 'saleCount',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'treasury',
    outputs: [{ name: '', type: 'address' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'platformFeeBps',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'creationFee',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'MIN_SALE_DURATION',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'MAX_SALE_DURATION',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'MAX_PLATFORM_FEE_BPS',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'BPS_DENOMINATOR',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'saleId', type: 'uint256' }],
    name: 'getSale',
    outputs: [
      {
        name: '',
        type: 'tuple',
        components: [
          {
            name: 'config',
            type: 'tuple',
            components: [
              { name: 'token', type: 'address' },
              { name: 'mode', type: 'uint8' },
              { name: 'softCap', type: 'uint256' },
              { name: 'hardCap', type: 'uint256' },
              { name: 'minContribution', type: 'uint256' },
              { name: 'maxContribution', type: 'uint256' },
              { name: 'tokenPrice', type: 'uint256' },
              { name: 'startTime', type: 'uint256' },
              { name: 'endTime', type: 'uint256' },
              { name: 'whitelistEnabled', type: 'bool' },
              { name: 'vestingCliff', type: 'uint256' },
              { name: 'vestingDuration', type: 'uint256' },
              { name: 'tgeUnlockBps', type: 'uint256' },
            ],
          },
          { name: 'status', type: 'uint8' },
          { name: 'creator', type: 'address' },
          { name: 'totalRaised', type: 'uint256' },
          { name: 'participantCount', type: 'uint256' },
          { name: 'launchedAt', type: 'uint256' },
          { name: 'createdAt', type: 'uint256' },
          { name: 'creatorWithdrawn', type: 'bool' },
        ],
      },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [
      { name: 'saleId', type: 'uint256' },
      { name: 'user', type: 'address' },
    ],
    name: 'getContribution',
    outputs: [
      {
        name: '',
        type: 'tuple',
        components: [
          { name: 'amount', type: 'uint256' },
          { name: 'claimed', type: 'uint256' },
          { name: 'refunded', type: 'bool' },
        ],
      },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'saleId', type: 'uint256' }],
    name: 'getRequiredTokens',
    outputs: [
      { name: 'required', type: 'uint256' },
      { name: 'deposited', type: 'uint256' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [
      { name: 'saleId', type: 'uint256' },
      { name: 'user', type: 'address' },
    ],
    name: 'getClaimable',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [
      { name: 'saleId', type: 'uint256' },
      { name: 'user', type: 'address' },
    ],
    name: 'isWhitelisted',
    outputs: [{ name: '', type: 'bool' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: '', type: 'address' }],
    name: 'blacklisted',
    outputs: [{ name: '', type: 'bool' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: '', type: 'uint256' }],
    name: 'depositedTokens',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  // ── Write ───────────────────────────────────────────────────
  {
    inputs: [
      {
        name: 'cfg',
        type: 'tuple',
        components: [
          { name: 'token', type: 'address' },
          { name: 'mode', type: 'uint8' },
          { name: 'softCap', type: 'uint256' },
          { name: 'hardCap', type: 'uint256' },
          { name: 'minContribution', type: 'uint256' },
          { name: 'maxContribution', type: 'uint256' },
          { name: 'tokenPrice', type: 'uint256' },
          { name: 'startTime', type: 'uint256' },
          { name: 'endTime', type: 'uint256' },
          { name: 'whitelistEnabled', type: 'bool' },
          { name: 'vestingCliff', type: 'uint256' },
          { name: 'vestingDuration', type: 'uint256' },
          { name: 'tgeUnlockBps', type: 'uint256' },
        ],
      },
    ],
    name: 'createSale',
    outputs: [{ name: 'saleId', type: 'uint256' }],
    stateMutability: 'payable',
    type: 'function',
  },
  {
    inputs: [
      { name: 'saleId', type: 'uint256' },
      { name: 'amount', type: 'uint256' },
    ],
    name: 'depositTokens',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [{ name: 'saleId', type: 'uint256' }],
    name: 'startSale',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [{ name: 'saleId', type: 'uint256' }],
    name: 'contribute',
    outputs: [],
    stateMutability: 'payable',
    type: 'function',
  },
  {
    inputs: [{ name: 'saleId', type: 'uint256' }],
    name: 'finalizeSale',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [{ name: 'saleId', type: 'uint256' }],
    name: 'cancelSale',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [{ name: 'saleId', type: 'uint256' }],
    name: 'claimTokens',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [{ name: 'saleId', type: 'uint256' }],
    name: 'requestRefund',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [{ name: 'saleId', type: 'uint256' }],
    name: 'withdrawRaisedFunds',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [{ name: 'saleId', type: 'uint256' }],
    name: 'withdrawExcessTokens',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [{ name: 'saleId', type: 'uint256' }],
    name: 'withdrawFailedTokens',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [
      { name: 'saleId', type: 'uint256' },
      { name: 'addrs', type: 'address[]' },
    ],
    name: 'addToWhitelist',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [
      { name: 'saleId', type: 'uint256' },
      { name: 'addrs', type: 'address[]' },
    ],
    name: 'removeFromWhitelist',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  // ── Admin ───────────────────────────────────────────────────
  {
    inputs: [
      { name: '_creationFee', type: 'uint256' },
      { name: '_platformFeeBps', type: 'uint256' },
    ],
    name: 'setFees',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [{ name: '_treasury', type: 'address' }],
    name: 'setTreasury',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [
      { name: 'user', type: 'address' },
      { name: 'status', type: 'bool' },
    ],
    name: 'setBlacklist',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [],
    name: 'pause',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [],
    name: 'unpause',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [{ name: 'saleId', type: 'uint256' }],
    name: 'emergencyFailSale',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  // ── Events ──────────────────────────────────────────────────
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'saleId', type: 'uint256' },
      { indexed: true, name: 'creator', type: 'address' },
      { indexed: true, name: 'token', type: 'address' },
      { indexed: false, name: 'mode', type: 'uint8' },
      { indexed: false, name: 'softCap', type: 'uint256' },
      { indexed: false, name: 'hardCap', type: 'uint256' },
      { indexed: false, name: 'startTime', type: 'uint256' },
      { indexed: false, name: 'endTime', type: 'uint256' },
    ],
    name: 'SaleCreated',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'saleId', type: 'uint256' },
      { indexed: true, name: 'depositor', type: 'address' },
      { indexed: false, name: 'amount', type: 'uint256' },
    ],
    name: 'TokensDeposited',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [{ indexed: true, name: 'saleId', type: 'uint256' }],
    name: 'SaleStarted',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'saleId', type: 'uint256' },
      { indexed: true, name: 'contributor', type: 'address' },
      { indexed: false, name: 'netAmount', type: 'uint256' },
      { indexed: false, name: 'totalRaised', type: 'uint256' },
    ],
    name: 'ContributionMade',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'saleId', type: 'uint256' },
      { indexed: false, name: 'status', type: 'uint8' },
    ],
    name: 'SaleFinalized',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'saleId', type: 'uint256' },
      { indexed: true, name: 'claimer', type: 'address' },
      { indexed: false, name: 'amount', type: 'uint256' },
    ],
    name: 'TokensClaimed',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'saleId', type: 'uint256' },
      { indexed: true, name: 'contributor', type: 'address' },
      { indexed: false, name: 'amount', type: 'uint256' },
    ],
    name: 'RefundProcessed',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'saleId', type: 'uint256' },
      { indexed: true, name: 'creator', type: 'address' },
      { indexed: false, name: 'amount', type: 'uint256' },
    ],
    name: 'RaisedFundsWithdrawn',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [{ indexed: true, name: 'saleId', type: 'uint256' }],
    name: 'SaleCancelled',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'saleId', type: 'uint256' },
      { indexed: false, name: 'addresses', type: 'address[]' },
      { indexed: false, name: 'status', type: 'bool' },
    ],
    name: 'WhitelistUpdated',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: false, name: 'creationFee', type: 'uint256' },
      { indexed: false, name: 'platformFeeBps', type: 'uint256' },
    ],
    name: 'FeesUpdated',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [{ indexed: true, name: 'newTreasury', type: 'address' }],
    name: 'TreasuryUpdated',
    type: 'event',
  },
] as const;

// ============================================================
// ENUMS (mirror Solidity)
// ============================================================

export enum ExternalLaunchMode {
  PRESALE = 0,
  ICO = 1,
  IEO = 2,
}

export enum ExternalSaleStatus {
  PENDING = 0,
  ACTIVE = 1,
  SUCCESS = 2,
  FAILED = 3,
  CANCELLED = 4,
}

export const SALE_STATUS_LABELS: Record<ExternalSaleStatus, string> = {
  [ExternalSaleStatus.PENDING]: 'Pending',
  [ExternalSaleStatus.ACTIVE]: 'Active',
  [ExternalSaleStatus.SUCCESS]: 'Success',
  [ExternalSaleStatus.FAILED]: 'Failed',
  [ExternalSaleStatus.CANCELLED]: 'Cancelled',
};

export const LAUNCH_MODE_LABELS: Record<ExternalLaunchMode, string> = {
  [ExternalLaunchMode.PRESALE]: 'Presale',
  [ExternalLaunchMode.ICO]: 'ICO',
  [ExternalLaunchMode.IEO]: 'IEO',
};

// ============================================================
// READ HOOKS
// ============================================================

/** Read a single sale by ID */
export function useExternalSale(saleId: number | undefined) {
  const { chain } = useAccount();
  const contractAddress = getExternalLaunchpadAddress(chain?.id);

  const { data, isLoading, refetch } = useReadContract({
    address: contractAddress,
    abi: EXTERNAL_LAUNCHPAD_ABI,
    functionName: 'getSale',
    args: saleId !== undefined ? [BigInt(saleId)] : undefined,
    query: {
      enabled: saleId !== undefined && !!contractAddress,
      refetchInterval: 15000,
    },
  });

  return { sale: data as any, isLoading, refetch };
}

/** Read a user's contribution to a sale */
export function useExternalContribution(saleId: number | undefined, userAddress: Address | undefined) {
  const { chain } = useAccount();
  const contractAddress = getExternalLaunchpadAddress(chain?.id);

  const { data, isLoading, refetch } = useReadContract({
    address: contractAddress,
    abi: EXTERNAL_LAUNCHPAD_ABI,
    functionName: 'getContribution',
    args: saleId !== undefined && userAddress ? [BigInt(saleId), userAddress] : undefined,
    query: {
      enabled: saleId !== undefined && !!userAddress && !!contractAddress,
      refetchInterval: 15000,
    },
  });

  const contribution = data
    ? {
        amount: formatEther((data as any).amount),
        claimed: formatEther((data as any).claimed),
        refunded: (data as any).refunded,
      }
    : null;

  return { contribution, isLoading, refetch };
}

/** Read required/deposited tokens for a sale */
export function useExternalRequiredTokens(saleId: number | undefined) {
  const { chain } = useAccount();
  const contractAddress = getExternalLaunchpadAddress(chain?.id);

  const { data, isLoading, refetch } = useReadContract({
    address: contractAddress,
    abi: EXTERNAL_LAUNCHPAD_ABI,
    functionName: 'getRequiredTokens',
    args: saleId !== undefined ? [BigInt(saleId)] : undefined,
    query: {
      enabled: saleId !== undefined && !!contractAddress,
      refetchInterval: 15000,
    },
  });

  return {
    required: data ? formatEther((data as any)[0]) : '0',
    deposited: data ? formatEther((data as any)[1]) : '0',
    isLoading,
    refetch,
  };
}

/** Read claimable tokens for a user */
export function useExternalClaimable(saleId: number | undefined, userAddress: Address | undefined) {
  const { chain } = useAccount();
  const contractAddress = getExternalLaunchpadAddress(chain?.id);

  const { data, isLoading, refetch } = useReadContract({
    address: contractAddress,
    abi: EXTERNAL_LAUNCHPAD_ABI,
    functionName: 'getClaimable',
    args: saleId !== undefined && userAddress ? [BigInt(saleId), userAddress] : undefined,
    query: {
      enabled: saleId !== undefined && !!userAddress && !!contractAddress,
      refetchInterval: 15000,
    },
  });

  return {
    claimable: data ? formatEther(data as bigint) : '0',
    isLoading,
    refetch,
  };
}

/** Read sale count */
export function useExternalSaleCount() {
  const { chain } = useAccount();
  const contractAddress = getExternalLaunchpadAddress(chain?.id);

  const { data, isLoading, refetch } = useReadContract({
    address: contractAddress,
    abi: EXTERNAL_LAUNCHPAD_ABI,
    functionName: 'saleCount',
    query: {
      enabled: !!contractAddress,
      refetchInterval: 30000,
    },
  });

  return { saleCount: data ? Number(data) : 0, isLoading, refetch };
}

/** Read creation fee */
export function useExternalCreationFee() {
  const { chain } = useAccount();
  const contractAddress = getExternalLaunchpadAddress(chain?.id);

  const { data, isLoading } = useReadContract({
    address: contractAddress,
    abi: EXTERNAL_LAUNCHPAD_ABI,
    functionName: 'creationFee',
    query: { enabled: !!contractAddress },
  });

  return { creationFee: data ? formatEther(data as bigint) : '0', isLoading };
}

// ============================================================
// WRITE HOOK
// ============================================================

export function useExternalLaunchpad() {
  const { address, chain } = useAccount();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { writeContractAsync: _writeContract, data: hash, isPending, error } = useWriteContract();
  const writeContractAsync = _writeContract as (args: any) => Promise<`0x${string}`>;
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const contractAddress = getExternalLaunchpadAddress(chain?.id);

  const invalidateQueries = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['readContract'] });
  }, [queryClient]);

  // ── createSale ──────────────────────────────────────────────
  const createSale = useCallback(
    async (config: {
      token: `0x${string}`;
      mode: ExternalLaunchMode;
      softCap: string;
      hardCap: string;
      minContribution: string;
      maxContribution: string;
      tokenPrice: string;
      startTime: number;
      endTime: number;
      whitelistEnabled: boolean;
      vestingCliff: number;
      vestingDuration: number;
      tgeUnlockBps: number;
    }, feeOverride?: string) => {
      if (!address || !contractAddress) return null;
      try {
        const cfg = {
          token: config.token,
          mode: config.mode,
          softCap: parseEther(config.softCap),
          hardCap: parseEther(config.hardCap),
          minContribution: parseEther(config.minContribution),
          maxContribution: parseEther(config.maxContribution),
          tokenPrice: parseEther(config.tokenPrice),
          startTime: BigInt(config.startTime),
          endTime: BigInt(config.endTime),
          whitelistEnabled: config.whitelistEnabled,
          vestingCliff: BigInt(config.vestingCliff),
          vestingDuration: BigInt(config.vestingDuration),
          tgeUnlockBps: BigInt(config.tgeUnlockBps),
        };

        const hash = await writeContractAsync({
          address: contractAddress,
          abi: EXTERNAL_LAUNCHPAD_ABI,
          functionName: 'createSale',
          args: [cfg],
          value: parseEther(feeOverride || '2000'),
        });
        toast({ title: 'Sale creation submitted', description: 'Creating external token sale...' });
        return hash;
      } catch (err: any) {
        toast({ title: 'Sale creation failed', description: err.shortMessage || err.message, variant: 'destructive' });
        return null;
      }
    },
    [address, contractAddress, writeContractAsync, toast]
  );

  // ── depositTokens ──────────────────────────────────────────
  const depositTokens = useCallback(
    async (saleId: number, amount: string) => {
      if (!address || !contractAddress) return null;
      try {
        const hash = await writeContractAsync({
          address: contractAddress,
          abi: EXTERNAL_LAUNCHPAD_ABI,
          functionName: 'depositTokens',
          args: [BigInt(saleId), parseEther(amount)],
        });
        toast({ title: 'Deposit submitted', description: 'Depositing tokens to sale escrow...' });
        return hash;
      } catch (err: any) {
        toast({ title: 'Deposit failed', description: err.shortMessage || err.message, variant: 'destructive' });
        return null;
      }
    },
    [address, contractAddress, writeContractAsync, toast]
  );

  // ── startSale ──────────────────────────────────────────────
  const startSale = useCallback(
    async (saleId: number) => {
      if (!address || !contractAddress) return null;
      try {
        const hash = await writeContractAsync({
          address: contractAddress,
          abi: EXTERNAL_LAUNCHPAD_ABI,
          functionName: 'startSale',
          args: [BigInt(saleId)],
        });
        toast({ title: 'Start sale submitted', description: 'Activating sale...' });
        return hash;
      } catch (err: any) {
        toast({ title: 'Start sale failed', description: err.shortMessage || err.message, variant: 'destructive' });
        return null;
      }
    },
    [address, contractAddress, writeContractAsync, toast]
  );

  // ── contribute ─────────────────────────────────────────────
  const contribute = useCallback(
    async (saleId: number, amount: string) => {
      if (!address || !contractAddress) return null;
      try {
        const hash = await writeContractAsync({
          address: contractAddress,
          abi: EXTERNAL_LAUNCHPAD_ABI,
          functionName: 'contribute',
          args: [BigInt(saleId)],
          value: parseEther(amount),
        });
        toast({ title: 'Contribution submitted', description: 'Contributing to sale...' });
        return hash;
      } catch (err: any) {
        toast({ title: 'Contribution failed', description: err.shortMessage || err.message, variant: 'destructive' });
        return null;
      }
    },
    [address, contractAddress, writeContractAsync, toast]
  );

  // ── finalizeSale ───────────────────────────────────────────
  const finalizeSale = useCallback(
    async (saleId: number) => {
      if (!address || !contractAddress) return null;
      try {
        const hash = await writeContractAsync({
          address: contractAddress,
          abi: EXTERNAL_LAUNCHPAD_ABI,
          functionName: 'finalizeSale',
          args: [BigInt(saleId)],
        });
        toast({ title: 'Finalization submitted', description: 'Finalizing sale...' });
        return hash;
      } catch (err: any) {
        toast({ title: 'Finalization failed', description: err.shortMessage || err.message, variant: 'destructive' });
        return null;
      }
    },
    [address, contractAddress, writeContractAsync, toast]
  );

  // ── cancelSale ─────────────────────────────────────────────
  const cancelSale = useCallback(
    async (saleId: number) => {
      if (!address || !contractAddress) return null;
      try {
        const hash = await writeContractAsync({
          address: contractAddress,
          abi: EXTERNAL_LAUNCHPAD_ABI,
          functionName: 'cancelSale',
          args: [BigInt(saleId)],
        });
        toast({ title: 'Cancellation submitted', description: 'Cancelling sale...' });
        return hash;
      } catch (err: any) {
        toast({ title: 'Cancel failed', description: err.shortMessage || err.message, variant: 'destructive' });
        return null;
      }
    },
    [address, contractAddress, writeContractAsync, toast]
  );

  // ── claimTokens ────────────────────────────────────────────
  const claimTokens = useCallback(
    async (saleId: number) => {
      if (!address || !contractAddress) return null;
      try {
        const hash = await writeContractAsync({
          address: contractAddress,
          abi: EXTERNAL_LAUNCHPAD_ABI,
          functionName: 'claimTokens',
          args: [BigInt(saleId)],
        });
        toast({ title: 'Claim submitted', description: 'Claiming tokens...' });
        return hash;
      } catch (err: any) {
        toast({ title: 'Claim failed', description: err.shortMessage || err.message, variant: 'destructive' });
        return null;
      }
    },
    [address, contractAddress, writeContractAsync, toast]
  );

  // ── requestRefund ──────────────────────────────────────────
  const requestRefund = useCallback(
    async (saleId: number) => {
      if (!address || !contractAddress) return null;
      try {
        const hash = await writeContractAsync({
          address: contractAddress,
          abi: EXTERNAL_LAUNCHPAD_ABI,
          functionName: 'requestRefund',
          args: [BigInt(saleId)],
        });
        toast({ title: 'Refund requested', description: 'Processing refund...' });
        return hash;
      } catch (err: any) {
        toast({ title: 'Refund failed', description: err.shortMessage || err.message, variant: 'destructive' });
        return null;
      }
    },
    [address, contractAddress, writeContractAsync, toast]
  );

  // ── withdrawRaisedFunds ────────────────────────────────────
  const withdrawRaisedFunds = useCallback(
    async (saleId: number) => {
      if (!address || !contractAddress) return null;
      try {
        const hash = await writeContractAsync({
          address: contractAddress,
          abi: EXTERNAL_LAUNCHPAD_ABI,
          functionName: 'withdrawRaisedFunds',
          args: [BigInt(saleId)],
        });
        toast({ title: 'Withdrawal submitted', description: 'Withdrawing raised funds...' });
        return hash;
      } catch (err: any) {
        toast({ title: 'Withdrawal failed', description: err.shortMessage || err.message, variant: 'destructive' });
        return null;
      }
    },
    [address, contractAddress, writeContractAsync, toast]
  );

  // ── withdrawExcessTokens ───────────────────────────────────
  const withdrawExcessTokens = useCallback(
    async (saleId: number) => {
      if (!address || !contractAddress) return null;
      try {
        const hash = await writeContractAsync({
          address: contractAddress,
          abi: EXTERNAL_LAUNCHPAD_ABI,
          functionName: 'withdrawExcessTokens',
          args: [BigInt(saleId)],
        });
        toast({ title: 'Excess withdrawal submitted' });
        return hash;
      } catch (err: any) {
        toast({ title: 'Excess withdrawal failed', description: err.shortMessage || err.message, variant: 'destructive' });
        return null;
      }
    },
    [address, contractAddress, writeContractAsync, toast]
  );

  // ── withdrawFailedTokens ──────────────────────────────────
  const withdrawFailedTokens = useCallback(
    async (saleId: number) => {
      if (!address || !contractAddress) return null;
      try {
        const hash = await writeContractAsync({
          address: contractAddress,
          abi: EXTERNAL_LAUNCHPAD_ABI,
          functionName: 'withdrawFailedTokens',
          args: [BigInt(saleId)],
        });
        toast({ title: 'Token recovery submitted' });
        return hash;
      } catch (err: any) {
        toast({ title: 'Token recovery failed', description: err.shortMessage || err.message, variant: 'destructive' });
        return null;
      }
    },
    [address, contractAddress, writeContractAsync, toast]
  );

  // ── addToWhitelist ─────────────────────────────────────────
  const addToWhitelist = useCallback(
    async (saleId: number, addresses: string[]) => {
      if (!address || !contractAddress) return null;
      try {
        const hash = await writeContractAsync({
          address: contractAddress,
          abi: EXTERNAL_LAUNCHPAD_ABI,
          functionName: 'addToWhitelist',
          args: [BigInt(saleId), addresses as `0x${string}`[]],
        });
        toast({ title: 'Whitelist update submitted', description: `Adding ${addresses.length} addresses...` });
        return hash;
      } catch (err: any) {
        toast({ title: 'Whitelist failed', description: err.shortMessage || err.message, variant: 'destructive' });
        return null;
      }
    },
    [address, contractAddress, writeContractAsync, toast]
  );

  // ── removeFromWhitelist ────────────────────────────────────
  const removeFromWhitelist = useCallback(
    async (saleId: number, addresses: string[]) => {
      if (!address || !contractAddress) return null;
      try {
        const hash = await writeContractAsync({
          address: contractAddress,
          abi: EXTERNAL_LAUNCHPAD_ABI,
          functionName: 'removeFromWhitelist',
          args: [BigInt(saleId), addresses as `0x${string}`[]],
        });
        toast({ title: 'Whitelist removal submitted' });
        return hash;
      } catch (err: any) {
        toast({ title: 'Whitelist removal failed', description: err.shortMessage || err.message, variant: 'destructive' });
        return null;
      }
    },
    [address, contractAddress, writeContractAsync, toast]
  );

  return {
    // Write functions
    createSale,
    depositTokens,
    startSale,
    contribute,
    finalizeSale,
    cancelSale,
    claimTokens,
    requestRefund,
    withdrawRaisedFunds,
    withdrawExcessTokens,
    withdrawFailedTokens,
    addToWhitelist,
    removeFromWhitelist,
    // TX state
    hash,
    isPending,
    isConfirming,
    isSuccess,
    error,
    invalidateQueries,
    // Chain info
    contractAddress,
    chainId: chain?.id,
  };
}
