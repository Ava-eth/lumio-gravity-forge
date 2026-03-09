/**
 * useVaults — Hook for interacting with LumioVault contracts
 * 
 * Provides:
 *  - List of deployed vaults from VaultFactory
 *  - Per-vault info (TVL, price/share, fees, strategy)
 *  - User positions (shares, assets, %)
 *  - Deposit / Withdraw / Harvest / Approve actions
 */

import { useState, useCallback } from 'react';
import { useAccount, useChainId, usePublicClient, useWalletClient } from 'wagmi';
import { formatUnits, parseUnits, type Address, maxUint256 } from 'viem';
import { LUMIO_VAULT_ABI, ERC20_APPROVE_ABI } from '@/config/vault-contracts';
import { toast } from 'sonner';

// ── Types ─────────────────────────────────────────────────────

export interface VaultInfo {
  address: Address;
  name: string;
  symbol: string;
  wantToken: Address;
  wantSymbol: string;
  wantDecimals: number;
  totalAssets: bigint;
  totalShares: bigint;
  pricePerShare: bigint;
  performanceFeeBps: number;
  managementFeeBps: number;
  depositFeeBps: number;
  totalFeeCollectedInG: bigint;
  totalHarvested: bigint;
  strategyAddress: Address;
  isPaused: boolean;
  pendingYield: bigint;
  lastHarvestTimestamp: number;
  // Formatted
  tvlFormatted: string;
  pricePerShareFormatted: string;
  pendingYieldFormatted: string;
}

export interface UserVaultPosition {
  vaultAddress: Address;
  shares: bigint;
  assets: bigint;
  sharePercent: number; // basis points
  assetsFormatted: string;
  sharesFormatted: string;
}

// ── Demo / Mock Data (pre-deployment) ─────────────────────────

const DEMO_VAULTS: VaultInfo[] = [
  {
    address: '0x0000000000000000000000000000000000000001' as Address,
    name: 'Lumio Auto-USDC',
    symbol: 'lumUSDC',
    wantToken: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913' as Address,
    wantSymbol: 'USDC',
    wantDecimals: 6,
    totalAssets: 2450000n * 10n ** 6n,
    totalShares: 2380000n * 10n ** 18n,
    pricePerShare: 1029411n, // ~1.029 USDC
    performanceFeeBps: 1000,
    managementFeeBps: 100,
    depositFeeBps: 0,
    totalFeeCollectedInG: 15200n * 10n ** 18n,
    totalHarvested: 152000n * 10n ** 6n,
    strategyAddress: '0x0000000000000000000000000000000000000000' as Address,
    isPaused: false,
    pendingYield: 3200n * 10n ** 6n,
    lastHarvestTimestamp: Math.floor(Date.now() / 1000) - 7200,
    tvlFormatted: '$2.45M',
    pricePerShareFormatted: '1.0294',
    pendingYieldFormatted: '$3,200',
  },
  {
    address: '0x0000000000000000000000000000000000000002' as Address,
    name: 'Lumio Auto-WETH',
    symbol: 'lumWETH',
    wantToken: '0x4200000000000000000000000000000000000006' as Address,
    wantSymbol: 'WETH',
    wantDecimals: 18,
    totalAssets: 820n * 10n ** 18n,
    totalShares: 800n * 10n ** 18n,
    pricePerShare: 1025n * 10n ** 15n, // ~1.025 ETH
    performanceFeeBps: 1000,
    managementFeeBps: 100,
    depositFeeBps: 0,
    totalFeeCollectedInG: 8400n * 10n ** 18n,
    totalHarvested: 20n * 10n ** 18n,
    strategyAddress: '0x0000000000000000000000000000000000000000' as Address,
    isPaused: false,
    pendingYield: 1n * 10n ** 17n,
    lastHarvestTimestamp: Math.floor(Date.now() / 1000) - 3600,
    tvlFormatted: '$2.05M',
    pricePerShareFormatted: '1.0250',
    pendingYieldFormatted: '0.1 WETH',
  },
  {
    address: '0x0000000000000000000000000000000000000003' as Address,
    name: 'Lumio Auto-G',
    symbol: 'lumG',
    wantToken: '0x9C7BEBa8F6eF6643aBd725e45a4E8387eF260649' as Address,
    wantSymbol: '$G',
    wantDecimals: 18,
    totalAssets: 5000000n * 10n ** 18n,
    totalShares: 4850000n * 10n ** 18n,
    pricePerShare: 1030927n * 10n ** 12n,
    performanceFeeBps: 800,
    managementFeeBps: 50,
    depositFeeBps: 10,
    totalFeeCollectedInG: 42000n * 10n ** 18n,
    totalHarvested: 420000n * 10n ** 18n,
    strategyAddress: '0x0000000000000000000000000000000000000000' as Address,
    isPaused: false,
    pendingYield: 12000n * 10n ** 18n,
    lastHarvestTimestamp: Math.floor(Date.now() / 1000) - 1800,
    tvlFormatted: '5.0M $G',
    pricePerShareFormatted: '1.0309',
    pendingYieldFormatted: '12,000 $G',
  },
];

// ── Hook ──────────────────────────────────────────────────────

export function useVaults() {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const publicClient = usePublicClient();
  const { data: walletClient } = useWalletClient();

  const [isLoading, setIsLoading] = useState(false);
  const [txPending, setTxPending] = useState(false);

  // For now return demo data since contracts aren't deployed yet
  const vaults = DEMO_VAULTS;

  const userPositions: UserVaultPosition[] = isConnected
    ? DEMO_VAULTS.map((v) => ({
        vaultAddress: v.address,
        shares: 0n,
        assets: 0n,
        sharePercent: 0,
        assetsFormatted: '0',
        sharesFormatted: '0',
      }))
    : [];

  // ── Actions ─────────────────────────────────────────────────

  const approveWant = useCallback(
    async (wantToken: Address, vaultAddress: Address, amount: bigint) => {
      if (!walletClient || !address) {
        toast.error('Connect wallet first');
        return;
      }
      try {
        setTxPending(true);
        const hash = await walletClient.writeContract({
          address: wantToken,
          abi: ERC20_APPROVE_ABI,
          functionName: 'approve',
          args: [vaultAddress, amount],
        } as any);
        toast.success('Approval submitted', { description: hash.slice(0, 12) + '...' });
        if (publicClient) await publicClient.waitForTransactionReceipt({ hash });
        toast.success('Approved!');
      } catch (err: any) {
        toast.error('Approval failed', { description: err?.shortMessage || err?.message });
      } finally {
        setTxPending(false);
      }
    },
    [walletClient, address, publicClient]
  );

  const depositToVault = useCallback(
    async (vaultAddress: Address, amount: bigint) => {
      if (!walletClient || !address) {
        toast.error('Connect wallet first');
        return;
      }
      try {
        setTxPending(true);
        const hash = await walletClient.writeContract({
          address: vaultAddress,
          abi: LUMIO_VAULT_ABI,
          functionName: 'deposit',
          args: [amount, address],
        } as any);
        toast.success('Deposit submitted', { description: hash.slice(0, 12) + '...' });
        if (publicClient) await publicClient.waitForTransactionReceipt({ hash });
        toast.success('Deposited!');
      } catch (err: any) {
        toast.error('Deposit failed', { description: err?.shortMessage || err?.message });
      } finally {
        setTxPending(false);
      }
    },
    [walletClient, address, publicClient]
  );

  const withdrawFromVault = useCallback(
    async (vaultAddress: Address, shares: bigint) => {
      if (!walletClient || !address) {
        toast.error('Connect wallet first');
        return;
      }
      try {
        setTxPending(true);
        const hash = await walletClient.writeContract({
          address: vaultAddress,
          abi: LUMIO_VAULT_ABI,
          functionName: 'withdraw',
          args: [shares, address],
        } as any);
        toast.success('Withdrawal submitted', { description: hash.slice(0, 12) + '...' });
        if (publicClient) await publicClient.waitForTransactionReceipt({ hash });
        toast.success('Withdrawn!');
      } catch (err: any) {
        toast.error('Withdrawal failed', { description: err?.shortMessage || err?.message });
      } finally {
        setTxPending(false);
      }
    },
    [walletClient, address, publicClient]
  );

  const harvestVault = useCallback(
    async (vaultAddress: Address, minGOut: bigint = 0n) => {
      if (!walletClient || !address) {
        toast.error('Connect wallet first');
        return;
      }
      try {
        setTxPending(true);
        const hash = await walletClient.writeContract({
          address: vaultAddress,
          abi: LUMIO_VAULT_ABI,
          functionName: 'harvest',
          args: [minGOut],
        } as any);
        toast.success('Harvest submitted', { description: hash.slice(0, 12) + '...' });
        if (publicClient) await publicClient.waitForTransactionReceipt({ hash });
        toast.success('Harvested & compounded!');
      } catch (err: any) {
        toast.error('Harvest failed', { description: err?.shortMessage || err?.message });
      } finally {
        setTxPending(false);
      }
    },
    [walletClient, address, publicClient]
  );

  return {
    vaults,
    userPositions,
    isLoading,
    txPending,
    isConnected,
    approveWant,
    depositToVault,
    withdrawFromVault,
    harvestVault,
  };
}
