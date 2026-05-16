import { useCallback, useMemo } from 'react';
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt, usePublicClient } from 'wagmi';
import { parseEther, formatEther, decodeEventLog, type Address } from 'viem';
import { useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { gravityChain, monadChain } from '@/config/chains';
import { getLaunchpadConfigForChain, GRAVITY_LAUNCHPAD_LEGACY, GRAVITY_LAUNCHPAD_V3 } from '@/config/contracts';

// LaunchpadFactory contract deployed on Gravity Chain (chainId: 1625)
export const LAUNCHPAD_FACTORY_ADDRESS: `0x${string}` = '0x32A4AD95C43b387709A9C7DdA5105a07d4Db1686';
export const DEFAULT_LEGACY_LAUNCHPAD_FACTORY_ADDRESS: `0x${string}` = '0xB112052cD8dFD98BC11beA0BF42f1edf1dA08225';
export const LEGACY_LAUNCHPAD_FACTORY_ADDRESS = GRAVITY_LAUNCHPAD_LEGACY;
const GRAVITY_CHAIN_ID = gravityChain.id;

/**
 * Get the launchpad address and chain ID for a given chain.
 * Used by hooks that need to dynamically route to the correct contract.
 */
function getLaunchpadForChain(chainId: number | undefined) {
  // Launchpad is only deployed on Gravity and Monad. Anything else (including
  // Base or an unsupported wallet chain) routes to Gravity by default to keep
  // reads safe — never silently use a non-supported chain id for tx routing.
  const resolvedChainId = chainId === monadChain.id ? monadChain.id : GRAVITY_CHAIN_ID;
  const config = getLaunchpadConfigForChain(resolvedChainId);
  return { address: config.address as `0x${string}`, chainId: resolvedChainId, currency: config.nativeCurrency };
}

function getLegacyLaunchpadForChain(chainId: number | undefined) {
  if (chainId !== GRAVITY_CHAIN_ID || !LEGACY_LAUNCHPAD_FACTORY_ADDRESS) {
    return null;
  }
  return {
    address: LEGACY_LAUNCHPAD_FACTORY_ADDRESS,
    chainId: GRAVITY_CHAIN_ID,
    currency: 'G' as const,
  };
}

/**
 * Resolve the launchpad routing for a project given its on-chain factory address.
 * If a factory address is provided we honor it exactly (so Legacy projects hit
 * the Legacy contract even on Gravity, and Monad projects hit Monad). Otherwise
 * we fall back to the chain-default (V3 on Gravity, Monad on Monad).
 */
export function resolveLaunchpad(
  factoryAddress?: string | null,
  chainId?: number,
): { address: `0x${string}`; chainId: number; currency: string } {
  if (factoryAddress) {
    const lower = factoryAddress.toLowerCase();
    if (lower === LEGACY_LAUNCHPAD_FACTORY_ADDRESS.toLowerCase()) {
      return { address: LEGACY_LAUNCHPAD_FACTORY_ADDRESS, chainId: GRAVITY_CHAIN_ID, currency: 'G' };
    }
    if (lower === GRAVITY_LAUNCHPAD_V3.toLowerCase()) {
      return { address: GRAVITY_LAUNCHPAD_V3, chainId: GRAVITY_CHAIN_ID, currency: 'G' };
    }
    // Monad / future chains: fall through to chain-default
  }
  return getLaunchpadForChain(chainId);
}

export function isLegacyLaunchpadFactory(factoryAddress?: string | null): boolean {
  return Boolean(factoryAddress && factoryAddress.toLowerCase() === LEGACY_LAUNCHPAD_FACTORY_ADDRESS.toLowerCase());
}

// ============================================================
// ABI — Generated from the flattened LaunchpadFactory.sol
// ============================================================
export const LAUNCHPAD_FACTORY_ABI = [
  // ── Read functions ──────────────────────────────────────────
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
    name: 'totalFeesCollected',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'deploymentFee',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'launchFee',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'platformFeePercent',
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
    name: 'owner',
    outputs: [{ name: '', type: 'address' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'projectId', type: 'uint256' }],
    name: 'projects',
    outputs: [
      { name: 'token', type: 'address' },
      { name: 'creator', type: 'address' },
      { name: 'mode', type: 'uint8' },
      { name: 'status', type: 'uint8' },
      { name: 'escrow', type: 'address' },
      { name: 'totalRaised', type: 'uint256' },
      { name: 'participants', type: 'uint256' },
      { name: 'createdAt', type: 'uint256' },
      { name: 'launchedAt', type: 'uint256' },
      { name: 'reputationScore', type: 'uint256' },
      { name: 'isExternalToken', type: 'bool' },
      { name: 'externalVerified', type: 'bool' },
      { name: 'externalMetaHash', type: 'bytes32' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: '', type: 'address' }],
    name: 'tokenToProject',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [
      { name: 'projectId', type: 'uint256' },
      { name: 'user', type: 'address' },
    ],
    name: 'contributions',
    outputs: [
      { name: 'amount', type: 'uint256' },
      { name: 'claimed', type: 'uint256' },
      { name: 'refunded', type: 'bool' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [
      { name: 'projectId', type: 'uint256' },
      { name: 'user', type: 'address' },
    ],
    name: 'whitelist',
    outputs: [{ name: '', type: 'bool' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'projectId', type: 'uint256' }],
    name: 'liquidityPositions',
    outputs: [
      { name: 'token', type: 'address' },
      { name: 'tokenAmount', type: 'uint256' },
      { name: 'gAmount', type: 'uint256' },
      { name: 'lpTokens', type: 'uint256' },
      { name: 'lockUntil', type: 'uint256' },
      { name: 'burned', type: 'bool' },
      { name: 'locker', type: 'address' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: '', type: 'address' }],
    name: 'userTier',
    outputs: [{ name: '', type: 'uint8' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: '', type: 'address' }],
    name: 'creatorReputation',
    outputs: [{ name: '', type: 'uint256' }],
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
    name: 'creatorWithdrawn',
    outputs: [{ name: '', type: 'bool' }],
    stateMutability: 'view',
    type: 'function',
  },
  // View helpers
  {
    inputs: [{ name: 'projectId', type: 'uint256' }],
    name: 'getProject',
    outputs: [
      {
        components: [
          { name: 'token', type: 'address' },
          { name: 'creator', type: 'address' },
          { name: 'mode', type: 'uint8' },
          { name: 'status', type: 'uint8' },
          { name: 'escrow', type: 'address' },
          { name: 'totalRaised', type: 'uint256' },
          { name: 'participants', type: 'uint256' },
          { name: 'createdAt', type: 'uint256' },
          { name: 'launchedAt', type: 'uint256' },
          { name: 'reputationScore', type: 'uint256' },
          { name: 'isExternalToken', type: 'bool' },
          { name: 'externalVerified', type: 'bool' },
          { name: 'externalMetaHash', type: 'bytes32' },
          {
            components: [
              { name: 'softCap', type: 'uint256' },
              { name: 'hardCap', type: 'uint256' },
              { name: 'minContribution', type: 'uint256' },
              { name: 'maxContribution', type: 'uint256' },
              { name: 'presaleRate', type: 'uint256' },
              { name: 'listingRate', type: 'uint256' },
              { name: 'startTime', type: 'uint256' },
              { name: 'endTime', type: 'uint256' },
              { name: 'liquidityPercent', type: 'uint256' },
              { name: 'liquidityLockDays', type: 'uint256' },
              { name: 'whitelistEnabled', type: 'bool' },
              { name: 'vestingCliff', type: 'uint256' },
              { name: 'vestingDuration', type: 'uint256' },
            ],
            name: 'presaleConfig',
            type: 'tuple',
          },
        ],
        name: '',
        type: 'tuple',
      },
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
    outputs: [
      {
        components: [
          { name: 'amount', type: 'uint256' },
          { name: 'claimed', type: 'uint256' },
          { name: 'refunded', type: 'bool' },
        ],
        name: '',
        type: 'tuple',
      },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'projectId', type: 'uint256' }],
    name: 'getLiquidityPosition',
    outputs: [
      {
        components: [
          { name: 'token', type: 'address' },
          { name: 'tokenAmount', type: 'uint256' },
          { name: 'gAmount', type: 'uint256' },
          { name: 'lpTokens', type: 'uint256' },
          { name: 'lockUntil', type: 'uint256' },
          { name: 'burned', type: 'bool' },
          { name: 'locker', type: 'address' },
        ],
        name: '',
        type: 'tuple',
      },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [
      { name: 'projectId', type: 'uint256' },
      { name: 'user', type: 'address' },
    ],
    name: 'isWhitelisted',
    outputs: [{ name: '', type: 'bool' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [
      { name: 'projectId', type: 'uint256' },
      { name: 'user', type: 'address' },
    ],
    name: 'getClaimableTokens',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'projectId', type: 'uint256' }],
    name: 'getCreatorWithdrawable',
    outputs: [
      { name: 'withdrawable', type: 'uint256' },
      { name: 'alreadyWithdrawn', type: 'bool' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'projectId', type: 'uint256' }],
    name: 'getEscrowInfo',
    outputs: [
      { name: 'escrowAddress', type: 'address' },
      { name: 'tokenBalance', type: 'uint256' },
      { name: 'gBalance', type: 'uint256' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'projectId', type: 'uint256' }],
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
      { name: 'offset', type: 'uint256' },
      { name: 'limit', type: 'uint256' },
    ],
    name: 'getEscrowsPaginated',
    outputs: [
      { name: 'ids', type: 'uint256[]' },
      { name: 'escrows', type: 'address[]' },
      { name: 'tokenBalances', type: 'uint256[]' },
      { name: 'gBalances', type: 'uint256[]' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'getAllEscrows',
    outputs: [
      { name: 'projectIds', type: 'uint256[]' },
      { name: 'escrows', type: 'address[]' },
      { name: 'tokenBalances', type: 'uint256[]' },
      { name: 'gBalances', type: 'uint256[]' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  
  { inputs: [], name: 'quickSwap', outputs: [{ name: '', type: 'address' }], stateMutability: 'view', type: 'function' },
  { inputs: [], name: 'minPresaleDuration', outputs: [{ name: '', type: 'uint256' }], stateMutability: 'view', type: 'function' },
  { inputs: [], name: 'maxPresaleDuration', outputs: [{ name: '', type: 'uint256' }], stateMutability: 'view', type: 'function' },
  { inputs: [], name: 'paused', outputs: [{ name: '', type: 'bool' }], stateMutability: 'view', type: 'function' },
  // ── V3 Admin write functions ───────────────────────────────
  { inputs: [{ name: '_quickSwap', type: 'address' }], name: 'setQuickSwap', outputs: [], stateMutability: 'nonpayable', type: 'function' },
  { inputs: [{ name: '_min', type: 'uint256' }, { name: '_max', type: 'uint256' }], name: 'setDurationLimits', outputs: [], stateMutability: 'nonpayable', type: 'function' },
  { inputs: [{ name: 'projectId', type: 'uint256' }], name: 'verifyExternalToken', outputs: [], stateMutability: 'nonpayable', type: 'function' },
  { inputs: [{ name: 'projectId', type: 'uint256' }, { name: 'reason', type: 'string' }], name: 'rejectExternalToken', outputs: [], stateMutability: 'nonpayable', type: 'function' },
  { inputs: [{ name: 'projectId', type: 'uint256' }], name: 'cancelProject', outputs: [], stateMutability: 'nonpayable', type: 'function' },
  // ── Write functions ─────────────────────────────────────────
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
          { name: 'burnOnTransferBps', type: 'uint256' },
          { name: 'taxOnTransferBps', type: 'uint256' },
          { name: 'taxReceiver', type: 'address' },
          { name: 'hasReflections', type: 'bool' },
          { name: 'reflectionBps', type: 'uint256' },
        ],
        name: 'config',
        type: 'tuple',
      },
    ],
    name: 'deployToken',
    outputs: [{ name: 'projectToken', type: 'address' }],
    stateMutability: 'payable',
    type: 'function',
  },
  {
    inputs: [
      { name: 'externalToken', type: 'address' },
      {
        components: [
          { name: 'softCap', type: 'uint256' },
          { name: 'hardCap', type: 'uint256' },
          { name: 'minContribution', type: 'uint256' },
          { name: 'maxContribution', type: 'uint256' },
          { name: 'presaleRate', type: 'uint256' },
          { name: 'listingRate', type: 'uint256' },
          { name: 'startTime', type: 'uint256' },
          { name: 'endTime', type: 'uint256' },
          { name: 'liquidityPercent', type: 'uint256' },
          { name: 'liquidityLockDays', type: 'uint256' },
          { name: 'whitelistEnabled', type: 'bool' },
          { name: 'vestingCliff', type: 'uint256' },
          { name: 'vestingDuration', type: 'uint256' },
        ],
        name: 'presaleConfig',
        type: 'tuple',
      },
    ],
    name: 'createPresaleExternal',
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
          { name: 'burnOnTransferBps', type: 'uint256' },
          { name: 'taxOnTransferBps', type: 'uint256' },
          { name: 'taxReceiver', type: 'address' },
          { name: 'hasReflections', type: 'bool' },
          { name: 'reflectionBps', type: 'uint256' },
        ],
        name: 'tokenConfig',
        type: 'tuple',
      },
      {
        components: [
          { name: 'softCap', type: 'uint256' },
          { name: 'hardCap', type: 'uint256' },
          { name: 'minContribution', type: 'uint256' },
          { name: 'maxContribution', type: 'uint256' },
          { name: 'presaleRate', type: 'uint256' },
          { name: 'listingRate', type: 'uint256' },
          { name: 'startTime', type: 'uint256' },
          { name: 'endTime', type: 'uint256' },
          { name: 'liquidityPercent', type: 'uint256' },
          { name: 'liquidityLockDays', type: 'uint256' },
          { name: 'whitelistEnabled', type: 'bool' },
          { name: 'vestingCliff', type: 'uint256' },
          { name: 'vestingDuration', type: 'uint256' },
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
    name: 'startPresale',
    outputs: [],
    stateMutability: 'nonpayable',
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
    name: 'finalizePresale',
    outputs: [],
    stateMutability: 'nonpayable',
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
    name: 'requestRefund',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [{ name: 'projectId', type: 'uint256' }],
    name: 'withdrawRaisedFunds',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [
      { name: 'projectId', type: 'uint256' },
      { name: 'amount', type: 'uint256' },
    ],
    name: 'depositTokensToEscrow',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [
      { name: 'projectId', type: 'uint256' },
      { name: 'initialPriceInG', type: 'uint256' },
    ],
    name: 'enableDegenMode',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [
      { name: 'tokenIn', type: 'address' },
      { name: 'tokenOut', type: 'address' },
      { name: 'amountIn', type: 'uint256' },
      { name: 'minAmountOut', type: 'uint256' },
    ],
    name: 'swap',
    outputs: [{ name: 'amountOut', type: 'uint256' }],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [
      { name: 'projectId', type: 'uint256' },
      { name: 'tokenAmount', type: 'uint256' },
      { name: 'lockDays', type: 'uint256' },
    ],
    name: 'addLiquidity',
    outputs: [],
    stateMutability: 'payable',
    type: 'function',
  },
  {
    inputs: [{ name: 'projectId', type: 'uint256' }],
    name: 'burnLiquidity',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [
      { name: 'projectId', type: 'uint256' },
      { name: 'addresses', type: 'address[]' },
    ],
    name: 'addToWhitelist',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [
      { name: 'projectId', type: 'uint256' },
      { name: 'addresses', type: 'address[]' },
    ],
    name: 'removeFromWhitelist',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  // Admin
  {
    inputs: [
      { name: '_deploymentFee', type: 'uint256' },
      { name: '_launchFee', type: 'uint256' },
    ],
    name: 'setFees',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [{ name: '_percent', type: 'uint256' }],
    name: 'setPlatformFeePercent',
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
      { name: 'tier', type: 'uint8' },
    ],
    name: 'setUserTier',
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
    inputs: [],
    name: 'withdrawTreasury',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [
      { name: 'projectId', type: 'uint256' },
      { name: 'withdrawTokens', type: 'bool' },
      { name: 'withdrawG', type: 'bool' },
    ],
    name: 'adminWithdrawEscrow',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  // ── Events ──────────────────────────────────────────────────
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'projectId', type: 'uint256' },
      { indexed: true, name: 'token', type: 'address' },
      { indexed: true, name: 'creator', type: 'address' },
      { indexed: false, name: 'name', type: 'string' },
      { indexed: false, name: 'symbol', type: 'string' },
      { indexed: false, name: 'totalSupply', type: 'uint256' },
    ],
    name: 'TokenDeployed',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'projectId', type: 'uint256' },
      { indexed: true, name: 'creator', type: 'address' },
      { indexed: false, name: 'mode', type: 'uint8' },
      { indexed: false, name: 'token', type: 'address' },
      { indexed: false, name: 'escrow', type: 'address' },
    ],
    name: 'ProjectCreated',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'projectId', type: 'uint256' },
      { indexed: false, name: 'softCap', type: 'uint256' },
      { indexed: false, name: 'hardCap', type: 'uint256' },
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
      { indexed: false, name: 'totalRaised', type: 'uint256' },
    ],
    name: 'ContributionMade',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'projectId', type: 'uint256' },
      { indexed: true, name: 'claimer', type: 'address' },
      { indexed: false, name: 'amount', type: 'uint256' },
    ],
    name: 'TokensClaimed',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'projectId', type: 'uint256' },
      { indexed: true, name: 'contributor', type: 'address' },
      { indexed: false, name: 'amount', type: 'uint256' },
    ],
    name: 'RefundProcessed',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'projectId', type: 'uint256' },
      { indexed: false, name: 'liquidityAdded', type: 'uint256' },
      { indexed: false, name: 'lockDuration', type: 'uint256' },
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
      { indexed: false, name: 'lpTokens', type: 'uint256' },
    ],
    name: 'LiquidityAdded',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'projectId', type: 'uint256' },
      { indexed: false, name: 'lpTokens', type: 'uint256' },
      { indexed: false, name: 'lockUntil', type: 'uint256' },
    ],
    name: 'LiquidityLocked',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'projectId', type: 'uint256' },
      { indexed: false, name: 'lpTokens', type: 'uint256' },
    ],
    name: 'LiquidityBurned',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'user', type: 'address' },
      { indexed: true, name: 'tokenIn', type: 'address' },
      { indexed: true, name: 'tokenOut', type: 'address' },
      { indexed: false, name: 'amountIn', type: 'uint256' },
      { indexed: false, name: 'amountOut', type: 'uint256' },
    ],
    name: 'SwapExecuted',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'creator', type: 'address' },
      { indexed: false, name: 'oldScore', type: 'uint256' },
      { indexed: false, name: 'newScore', type: 'uint256' },
    ],
    name: 'ReputationUpdated',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: false, name: 'deploymentFee', type: 'uint256' },
      { indexed: false, name: 'launchFee', type: 'uint256' },
    ],
    name: 'FeesUpdated',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [{ indexed: false, name: 'newPercent', type: 'uint256' }],
    name: 'PlatformFeeUpdated',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'projectId', type: 'uint256' },
      { indexed: true, name: 'depositor', type: 'address' },
      { indexed: false, name: 'amount', type: 'uint256' },
    ],
    name: 'TokensDeposited',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [{ indexed: true, name: 'newTreasury', type: 'address' }],
    name: 'TreasuryUpdated',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'user', type: 'address' },
      { indexed: false, name: 'tier', type: 'uint8' },
    ],
    name: 'UserTierUpdated',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [{ indexed: true, name: 'projectId', type: 'uint256' }],
    name: 'ProjectCancelled',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'projectId', type: 'uint256' },
      { indexed: false, name: 'initialPrice', type: 'uint256' },
    ],
    name: 'DegenModeEnabled',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'projectId', type: 'uint256' },
      { indexed: true, name: 'creator', type: 'address' },
      { indexed: false, name: 'amount', type: 'uint256' },
    ],
    name: 'RaisedFundsWithdrawn',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'projectId', type: 'uint256' },
      { indexed: true, name: 'escrow', type: 'address' },
      { indexed: false, name: 'tokenAmount', type: 'uint256' },
      { indexed: false, name: 'gAmount', type: 'uint256' },
    ],
    name: 'AdminEscrowWithdrawal',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: false, name: 'totalRewards', type: 'uint256' },
      { indexed: false, name: 'holders', type: 'uint256' },
    ],
    name: 'RewardsDistributed',
    type: 'event',
  },
] as const;

export const LEGACY_LAUNCHPAD_PROJECT_READ_ABI = [
  {
    inputs: [{ name: 'projectId', type: 'uint256' }],
    name: 'getProject',
    outputs: [
      {
        components: [
          { name: 'token', type: 'address' },
          { name: 'creator', type: 'address' },
          { name: 'mode', type: 'uint8' },
          { name: 'status', type: 'uint8' },
          { name: 'escrow', type: 'address' },
          { name: 'totalRaised', type: 'uint256' },
          { name: 'participants', type: 'uint256' },
          { name: 'createdAt', type: 'uint256' },
          { name: 'launchedAt', type: 'uint256' },
          { name: 'reputationScore', type: 'uint256' },
          {
            components: [
              { name: 'softCap', type: 'uint256' },
              { name: 'hardCap', type: 'uint256' },
              { name: 'minContribution', type: 'uint256' },
              { name: 'maxContribution', type: 'uint256' },
              { name: 'presaleRate', type: 'uint256' },
              { name: 'listingRate', type: 'uint256' },
              { name: 'startTime', type: 'uint256' },
              { name: 'endTime', type: 'uint256' },
              { name: 'liquidityPercent', type: 'uint256' },
              { name: 'liquidityLockDays', type: 'uint256' },
              { name: 'whitelistEnabled', type: 'bool' },
              { name: 'vestingCliff', type: 'uint256' },
              { name: 'vestingDuration', type: 'uint256' },
            ],
            name: 'presaleConfig',
            type: 'tuple',
          },
        ],
        name: '',
        type: 'tuple',
      },
    ],
    stateMutability: 'view',
    type: 'function',
  },
] as const;

export function getLaunchpadProjectReadAbi(factoryAddress?: string | null) {
  return isLegacyLaunchpadFactory(factoryAddress) ? LEGACY_LAUNCHPAD_PROJECT_READ_ABI : LAUNCHPAD_FACTORY_ABI;
}

// ============================================================
// TypeScript Interfaces
// ============================================================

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
  softCap: string;
  hardCap: string;
  minContribution: string;
  maxContribution: string;
  presaleRate: string;        // Tokens per G in presale
  listingRate: string;        // Tokens per G at listing
  startTime: number;
  endTime: number;
  liquidityPercent: number;   // 30-100
  liquidityLockDays: number;  // min 30
  whitelistEnabled: boolean;
  vestingCliff: number;       // seconds
  vestingDuration: number;    // seconds
}

export interface CreatePresaleOptions {
  route?: 'active' | 'legacy';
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

// ============================================================
// Read Hooks
// ============================================================

/**
 * Hook for reading launchpad factory stats
 * @param chainId - Optional chain ID. If provided, reads from that chain's launchpad. Defaults to Gravity.
 */
export function useLaunchpadStats(chainId?: number) {
  const launchpad = getLaunchpadForChain(chainId);

  const { data: projectCount } = useReadContract({
    address: launchpad.address,
    abi: LAUNCHPAD_FACTORY_ABI,
    chainId: launchpad.chainId,
    functionName: 'projectCount',
    query: {
      enabled: Boolean(launchpad.address),
      refetchInterval: 30000,
    },
  });

  const { data: totalVolume } = useReadContract({
    address: launchpad.address,
    abi: LAUNCHPAD_FACTORY_ABI,
    chainId: launchpad.chainId,
    functionName: 'totalVolume',
    query: {
      enabled: Boolean(launchpad.address),
      refetchInterval: 30000,
    },
  });

  const { data: deploymentFee } = useReadContract({
    address: launchpad.address,
    abi: LAUNCHPAD_FACTORY_ABI,
    chainId: launchpad.chainId,
    functionName: 'deploymentFee',
    query: {
      enabled: Boolean(launchpad.address),
    },
  });

  const { data: launchFeeData } = useReadContract({
    address: launchpad.address,
    abi: LAUNCHPAD_FACTORY_ABI,
    chainId: launchpad.chainId,
    functionName: 'launchFee',
    query: {
      enabled: Boolean(launchpad.address),
    },
  });

  const { data: platformFeePercent } = useReadContract({
    address: launchpad.address,
    abi: LAUNCHPAD_FACTORY_ABI,
    chainId: launchpad.chainId,
    functionName: 'platformFeePercent',
    query: {
      enabled: Boolean(launchpad.address),
    },
  });

  // deploymentFee is what you pay to deploy a token only
  // deploymentFee + launchFee is what you pay to createPresale
  const deployFeeRaw = deploymentFee as bigint | undefined;
  const launchFeeRaw = launchFeeData as bigint | undefined;

  return {
    projectCount: projectCount != null ? Number(projectCount) : 0,
    totalVolume: totalVolume != null ? formatEther(totalVolume as bigint) : '0',
    deployFee: deployFeeRaw != null ? formatEther(deployFeeRaw) : '0',
    launchFee: launchFeeRaw != null ? formatEther(launchFeeRaw) : '0',
    // Total presale fee = deploymentFee + launchFee
    presaleFee: deployFeeRaw != null && launchFeeRaw != null
      ? formatEther(deployFeeRaw + launchFeeRaw)
      : '0',
    deployFeeRaw: deployFeeRaw ?? 0n,
    launchFeeRaw: launchFeeRaw ?? 0n,
    platformFeePercent: platformFeePercent != null ? Number(platformFeePercent) : 10,
    currency: launchpad.currency,
  };
}

/**
 * Hook for reading a specific project's data
 */
export function useLaunchpadProject(projectId: number | undefined, chainId?: number, factoryAddress?: string | null) {
  const launchpad = resolveLaunchpad(factoryAddress, chainId);
  const projectReadAbi = getLaunchpadProjectReadAbi(factoryAddress);

  const { data, isLoading, refetch } = useReadContract({
    address: launchpad.address,
    abi: projectReadAbi,
    chainId: launchpad.chainId,
    functionName: 'getProject',
    args: projectId !== undefined ? [BigInt(projectId)] : undefined,
    query: {
      enabled: projectId !== undefined && Boolean(launchpad.address),
      refetchInterval: 15000,
    },
  });

  const project = data
    ? {
        token: (data as any).token as Address,
        creator: (data as any).creator as Address,
        mode: Number((data as any).mode) as LaunchMode,
        status: Number((data as any).status) as ProjectStatus,
        escrow: (data as any).escrow as Address,
        totalRaised: formatEther((data as any).totalRaised),
        participants: Number((data as any).participants),
        createdAt: Number((data as any).createdAt),
        launchedAt: Number((data as any).launchedAt),
        reputationScore: Number((data as any).reputationScore),
        isExternalToken: Boolean((data as any).isExternalToken),
        externalVerified: Boolean((data as any).externalVerified),
        // Off-chain enrichment placeholders (populated by callers from DB row)
        externalToken: ((data as any).token as Address) ?? undefined,
        externalTokenSymbol: undefined as string | undefined,
        presaleConfig: {
          softCap: formatEther((data as any).presaleConfig.softCap),
          hardCap: formatEther((data as any).presaleConfig.hardCap),
          minContribution: formatEther((data as any).presaleConfig.minContribution),
          maxContribution: formatEther((data as any).presaleConfig.maxContribution),
          presaleRate: formatEther((data as any).presaleConfig.presaleRate),
          listingRate: formatEther((data as any).presaleConfig.listingRate),
          startTime: Number((data as any).presaleConfig.startTime),
          endTime: Number((data as any).presaleConfig.endTime),
          liquidityPercent: Number((data as any).presaleConfig.liquidityPercent),
          liquidityLockDays: Number((data as any).presaleConfig.liquidityLockDays),
          whitelistEnabled: (data as any).presaleConfig.whitelistEnabled,
          vestingCliff: Number((data as any).presaleConfig.vestingCliff),
          vestingDuration: Number((data as any).presaleConfig.vestingDuration),
        },
      }
    : null;

  return { project, isLoading, refetch };
}

/**
 * Hook for reading user's contribution to a project
 */
export function useUserContribution(projectId: number | undefined, userAddress: Address | undefined, chainId?: number, factoryAddress?: string | null) {
  const launchpad = resolveLaunchpad(factoryAddress, chainId);

  const { data, isLoading, refetch } = useReadContract({
    address: launchpad.address,
    abi: LAUNCHPAD_FACTORY_ABI,
    chainId: launchpad.chainId,
    functionName: 'getContribution',
    args: projectId !== undefined && userAddress ? [BigInt(projectId), userAddress] : undefined,
    query: {
      enabled: projectId !== undefined && !!userAddress && Boolean(launchpad.address),
      refetchInterval: 15000,
    },
  });

  return {
    contribution: data ? formatEther((data as any).amount) : '0',
    claimed: data ? formatEther((data as any).claimed) : '0',
    refunded: data ? (data as any).refunded : false,
    isLoading,
    refetch,
  };
}

// ============================================================
// Write Hook
// ============================================================

/**
 * Main hook for launchpad write operations
 */
export function useLaunchpadFactory() {
  const { address, chain } = useAccount();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const publicClient = usePublicClient();

  // Resolve launchpad contract for the connected chain
  const launchpad = getLaunchpadForChain(chain?.id);
  const legacyLaunchpad = getLegacyLaunchpadForChain(chain?.id);
  const activeAddress = launchpad.address;
  const activeChainId = launchpad.chainId;
  const activeCurrency = launchpad.currency;
  const legacyAddress = legacyLaunchpad?.address;
  const legacyChainId = legacyLaunchpad?.chainId;

  const { writeContractAsync: _writeContract, data: hash, isPending, error } = useWriteContract();
  const writeContractAsync = _writeContract as (args: any) => Promise<`0x${string}`>;
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  // Read fees from the active chain's contract
  const { data: deploymentFeeData } = useReadContract({
    address: activeAddress,
    abi: LAUNCHPAD_FACTORY_ABI,
    chainId: activeChainId,
    functionName: 'deploymentFee',
    query: { enabled: Boolean(activeAddress) },
  });

  const { data: launchFeeData } = useReadContract({
    address: activeAddress,
    abi: LAUNCHPAD_FACTORY_ABI,
    chainId: activeChainId,
    functionName: 'launchFee',
    query: { enabled: Boolean(activeAddress) },
  });

  const { data: legacyDeploymentFeeData } = useReadContract({
    address: legacyAddress,
    abi: LAUNCHPAD_FACTORY_ABI,
    chainId: legacyChainId,
    functionName: 'deploymentFee',
    query: { enabled: Boolean(legacyAddress && legacyChainId) },
  });

  const { data: legacyLaunchFeeData } = useReadContract({
    address: legacyAddress,
    abi: LAUNCHPAD_FACTORY_ABI,
    chainId: legacyChainId,
    functionName: 'launchFee',
    query: { enabled: Boolean(legacyAddress && legacyChainId) },
  });

  const invalidateQueries = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['launchpad'] });
  }, [queryClient]);

  /**
   * Deploy a simple token (DEPLOY_ONLY mode)
   * Fee = deploymentFee
   */
  const deployToken = useCallback(
    async (config: TokenConfig) => {
      if (!address) {
        toast({ title: 'Wallet not connected', description: 'Please connect your wallet to deploy a token', variant: 'destructive' });
        return null;
      }

      try {
        const fee = deploymentFeeData != null ? (deploymentFeeData as bigint) : BigInt(0);

        const hash = await writeContractAsync({
          address: activeAddress,
          abi: LAUNCHPAD_FACTORY_ABI,
          chainId: activeChainId,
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
              burnOnTransferBps: BigInt(config.burnOnTransferBps),
              taxOnTransferBps: BigInt(config.taxOnTransferBps),
              taxReceiver: (config.taxReceiver || address) as Address,
              hasReflections: config.hasReflections,
              reflectionBps: BigInt(config.reflectionBps),
            },
          ],
          value: fee,
        });

        toast({ title: 'Transaction submitted', description: 'Waiting for confirmation...' });
        return hash;
      } catch (err: any) {
        toast({ title: 'Deployment failed', description: err.shortMessage || err.message || 'An error occurred', variant: 'destructive' });
        return null;
      }
    },
    [address, writeContractAsync, toast, deploymentFeeData]
  );

  /**
   * Create a presale with token
   * Fee = deploymentFee + launchFee
   */
  // Expose whether fees have loaded from contract
  const feesLoaded = deploymentFeeData != null && launchFeeData != null;

  const createPresale = useCallback(
    async (tokenConfig: TokenConfig, presaleConfig: PresaleConfig, options?: CreatePresaleOptions) => {
      if (!address) {
        toast({ title: 'Wallet not connected', description: 'Please connect your wallet to create a presale', variant: 'destructive' });
        return null;
      }

      const route = options?.route ?? 'active';
      const targetAddress = route === 'legacy' ? legacyAddress : activeAddress;
      const targetChainId = route === 'legacy' ? legacyChainId : activeChainId;
      const targetCurrency = route === 'legacy' ? 'G' : activeCurrency;
      const deployFeeSource = route === 'legacy' ? legacyDeploymentFeeData : deploymentFeeData;
      const launchFeeSource = route === 'legacy' ? legacyLaunchFeeData : launchFeeData;

      if (!targetAddress || !targetChainId) {
        toast({
          title: 'Launch route unavailable',
          description:
            route === 'legacy'
              ? 'Legacy launchpad is not configured for this chain. Set VITE_GRAVITY_LAUNCHPAD_LEGACY_ADDRESS and use Gravity network.'
              : 'No active launchpad contract is configured for this chain.',
          variant: 'destructive',
        });
        return null;
      }

      if (deployFeeSource == null || launchFeeSource == null) {
        toast({ title: 'Fees not loaded', description: 'Contract fees have not loaded yet. Please wait and try again.', variant: 'destructive' });
        return null;
      }

      try {
        const deployFee = deployFeeSource as bigint;
        const launchFee = launchFeeSource as bigint;
        const totalFee = deployFee + launchFee;

        const tokenConfigArgs = {
          name: tokenConfig.name,
          symbol: tokenConfig.symbol,
          decimals: tokenConfig.decimals,
          totalSupply: parseEther(tokenConfig.totalSupply),
          maxSupply: parseEther(tokenConfig.maxSupply || '0'),
          mintable: tokenConfig.mintable,
          burnable: tokenConfig.burnable,
          pausable: tokenConfig.pausable,
          burnOnTransferBps: BigInt(tokenConfig.burnOnTransferBps),
          taxOnTransferBps: BigInt(tokenConfig.taxOnTransferBps),
          taxReceiver: (tokenConfig.taxReceiver || address) as Address,
          hasReflections: tokenConfig.hasReflections,
          reflectionBps: BigInt(tokenConfig.reflectionBps),
        };

        const presaleConfigArgs = {
          softCap: parseEther(presaleConfig.softCap),
          hardCap: parseEther(presaleConfig.hardCap),
          minContribution: parseEther(presaleConfig.minContribution),
          maxContribution: parseEther(presaleConfig.maxContribution),
          presaleRate: parseEther(presaleConfig.presaleRate),
          listingRate: parseEther(presaleConfig.listingRate),
          startTime: BigInt(presaleConfig.startTime),
          endTime: BigInt(presaleConfig.endTime),
          liquidityPercent: BigInt(presaleConfig.liquidityPercent),
          liquidityLockDays: BigInt(presaleConfig.liquidityLockDays),
          whitelistEnabled: presaleConfig.whitelistEnabled,
          vestingCliff: BigInt(presaleConfig.vestingCliff),
          vestingDuration: BigInt(presaleConfig.vestingDuration),
        };

        console.log('[Launchpad] createPresale params:', {
          tokenConfig: {
            ...tokenConfigArgs,
            totalSupply: tokenConfigArgs.totalSupply.toString(),
            maxSupply: tokenConfigArgs.maxSupply.toString(),
            burnOnTransferBps: tokenConfigArgs.burnOnTransferBps.toString(),
            taxOnTransferBps: tokenConfigArgs.taxOnTransferBps.toString(),
            reflectionBps: tokenConfigArgs.reflectionBps.toString(),
          },
          presaleConfig: {
            softCap: presaleConfigArgs.softCap.toString(),
            hardCap: presaleConfigArgs.hardCap.toString(),
            minContribution: presaleConfigArgs.minContribution.toString(),
            maxContribution: presaleConfigArgs.maxContribution.toString(),
            presaleRate: presaleConfigArgs.presaleRate.toString(),
            listingRate: presaleConfigArgs.listingRate.toString(),
            startTime: presaleConfigArgs.startTime.toString(),
            endTime: presaleConfigArgs.endTime.toString(),
            liquidityPercent: presaleConfigArgs.liquidityPercent.toString(),
            liquidityLockDays: presaleConfigArgs.liquidityLockDays.toString(),
            whitelistEnabled: presaleConfigArgs.whitelistEnabled,
            vestingCliff: presaleConfigArgs.vestingCliff.toString(),
            vestingDuration: presaleConfigArgs.vestingDuration.toString(),
          },
          totalFee: totalFee.toString(),
          totalFeeFormatted: formatEther(totalFee),
          route,
          targetAddress,
          targetChainId,
          targetCurrency,
        });

        const hash = await writeContractAsync({
          address: targetAddress,
          abi: LAUNCHPAD_FACTORY_ABI,
          chainId: targetChainId,
          functionName: 'createPresale',
          args: [tokenConfigArgs, presaleConfigArgs],
          value: totalFee,
        });

        toast({ title: 'Transaction submitted', description: 'Creating presale...' });
        return hash;
      } catch (err: any) {
        console.error('[Launchpad] createPresale error:', err);
        toast({ title: 'Presale creation failed', description: err.shortMessage || err.message || 'An error occurred', variant: 'destructive' });
        return null;
      }
    },
    [
      address,
      writeContractAsync,
      toast,
      activeAddress,
      activeChainId,
      activeCurrency,
      deploymentFeeData,
      launchFeeData,
      legacyAddress,
      legacyChainId,
      legacyDeploymentFeeData,
      legacyLaunchFeeData,
    ]
  );

  const createPresaleExternal = useCallback(
    async (externalToken: Address, presaleConfig: PresaleConfig) => {
      if (!address) {
        toast({ title: 'Wallet not connected', description: 'Please connect your wallet to create an external presale', variant: 'destructive' });
        return null;
      }

      if (launchFeeData == null) {
        toast({ title: 'Fees not loaded', description: 'Launch fee has not loaded yet. Please wait and try again.', variant: 'destructive' });
        return null;
      }

      try {
        const launchFee = launchFeeData as bigint;
        const presaleConfigArgs = {
          softCap: parseEther(presaleConfig.softCap),
          hardCap: parseEther(presaleConfig.hardCap),
          minContribution: parseEther(presaleConfig.minContribution),
          maxContribution: parseEther(presaleConfig.maxContribution),
          presaleRate: parseEther(presaleConfig.presaleRate),
          listingRate: parseEther(presaleConfig.listingRate),
          startTime: BigInt(presaleConfig.startTime),
          endTime: BigInt(presaleConfig.endTime),
          liquidityPercent: BigInt(presaleConfig.liquidityPercent),
          liquidityLockDays: BigInt(presaleConfig.liquidityLockDays),
          whitelistEnabled: presaleConfig.whitelistEnabled,
          vestingCliff: BigInt(presaleConfig.vestingCliff),
          vestingDuration: BigInt(presaleConfig.vestingDuration),
        };

        const hash = await writeContractAsync({
          address: activeAddress,
          abi: LAUNCHPAD_FACTORY_ABI,
          chainId: activeChainId,
          functionName: 'createPresaleExternal',
          args: [externalToken, presaleConfigArgs],
          value: launchFee,
        });

        toast({ title: 'Transaction submitted', description: 'Creating external-token presale...' });
        return hash;
      } catch (err: any) {
        console.error('[Launchpad] createPresaleExternal error:', err);
        toast({ title: 'External presale creation failed', description: err.shortMessage || err.message || 'An error occurred', variant: 'destructive' });
        return null;
      }
    },
    [address, writeContractAsync, toast, activeAddress, activeChainId, launchFeeData]
  );

  /**
   * Contribute to a presale
   * @param projectId The project ID
   * @param amount The contribution amount (in tokens or native currency)
   * @param isExternalToken Whether this is an external token presale (don't send value, token is transferred via approval)
   */
  const contribute = useCallback(
    async (projectId: number, amount: string, isExternalToken: boolean = false, factoryAddress?: string | null) => {
      if (!address) {
        toast({ title: 'Wallet not connected', description: 'Please connect your wallet to contribute', variant: 'destructive' });
        return null;
      }

      try {
        const target = resolveLaunchpad(factoryAddress, activeChainId);
        const txConfig: any = {
          address: target.address,
          abi: LAUNCHPAD_FACTORY_ABI,
          chainId: target.chainId,
          functionName: 'contribute',
          args: [BigInt(projectId)],
        };

        // For native token presales, send the amount as value (msg.value)
        // For external token presales, don't send value; the contract pulls tokens via approval
        if (!isExternalToken) {
          txConfig.value = parseEther(amount);
        }

        const hash = await writeContractAsync(txConfig);

        toast({ title: 'Contribution submitted', description: `Contributing ${amount} ${target.currency} to project...` });
        return hash;
      } catch (err: any) {
        console.error('[Launchpad] Contribute error:', err);
        toast({ title: 'Contribution failed', description: err.shortMessage || err.message || 'An error occurred', variant: 'destructive' });
        return null;
      }
    },
    [address, writeContractAsync, toast, activeChainId]
  );

  /**
   * Claim tokens after presale ends
   */
  const claimTokens = useCallback(
    async (projectId: number, factoryAddress?: string | null) => {
      if (!address) return null;
      try {
        const target = resolveLaunchpad(factoryAddress, activeChainId);
        const hash = await writeContractAsync({
          address: target.address,
          abi: LAUNCHPAD_FACTORY_ABI,
          chainId: target.chainId,
          functionName: 'claimTokens',
          args: [BigInt(projectId)],
        });
        toast({ title: 'Claim submitted', description: 'Claiming your tokens...' });
        return hash;
      } catch (err: any) {
        toast({ title: 'Claim failed', description: err.shortMessage || err.message || 'An error occurred', variant: 'destructive' });
        return null;
      }
    },
    [address, writeContractAsync, toast, activeChainId]
  );

  /**
   * Request refund if presale failed (correct function name: requestRefund)
   */
  const requestRefund = useCallback(
    async (projectId: number, factoryAddress?: string | null) => {
      if (!address) return null;
      try {
        const target = resolveLaunchpad(factoryAddress, activeChainId);
        const hash = await writeContractAsync({
          address: target.address,
          abi: LAUNCHPAD_FACTORY_ABI,
          chainId: target.chainId,
          functionName: 'requestRefund',
          args: [BigInt(projectId)],
        });
        toast({ title: 'Refund submitted', description: 'Processing refund...' });
        return hash;
      } catch (err: any) {
        toast({ title: 'Refund failed', description: err.shortMessage || err.message || 'An error occurred', variant: 'destructive' });
        return null;
      }
    },
    [address, writeContractAsync, toast, activeChainId]
  );

  /**
   * Swap tokens (no projectId — uses tokenIn/tokenOut directly)
   */
  const swap = useCallback(
    async (tokenIn: Address, tokenOut: Address, amountIn: string, minAmountOut: string) => {
      if (!address) return null;
      try {
        const hash = await writeContractAsync({
          address: activeAddress,
          abi: LAUNCHPAD_FACTORY_ABI,
          chainId: activeChainId,
          functionName: 'swap',
          args: [tokenIn, tokenOut, parseEther(amountIn), parseEther(minAmountOut)],
        });
        toast({ title: 'Swap submitted', description: 'Executing swap...' });
        return hash;
      } catch (err: any) {
        toast({ title: 'Swap failed', description: err.shortMessage || err.message || 'An error occurred', variant: 'destructive' });
        return null;
      }
    },
    [address, writeContractAsync, toast, activeAddress, activeChainId]
  );

  /**
   * Creator withdraws raised funds after successful presale
   */
  const withdrawRaisedFunds = useCallback(
    async (projectId: number, factoryAddress?: string | null) => {
      if (!address) return null;
      try {
        const target = resolveLaunchpad(factoryAddress, activeChainId);
        const hash = await writeContractAsync({
          address: target.address,
          abi: LAUNCHPAD_FACTORY_ABI,
          chainId: target.chainId,
          functionName: 'withdrawRaisedFunds',
          args: [BigInt(projectId)],
        });
        toast({ title: 'Withdrawal submitted', description: `Withdrawing raised ${target.currency}...` });
        return hash;
      } catch (err: any) {
        toast({ title: 'Withdrawal failed', description: err.shortMessage || err.message || 'An error occurred', variant: 'destructive' });
        return null;
      }
    },
    [address, writeContractAsync, toast, activeChainId]
  );

  /**
   * Admin withdraws from a specific escrow
   */
  const adminWithdrawEscrow = useCallback(
    async (projectId: number, withdrawTokens: boolean, withdrawG: boolean, factoryAddress?: string | null) => {
      if (!address) return null;
      try {
        const target = resolveLaunchpad(factoryAddress, activeChainId);
        const hash = await writeContractAsync({
          address: target.address,
          abi: LAUNCHPAD_FACTORY_ABI,
          chainId: target.chainId,
          functionName: 'adminWithdrawEscrow',
          args: [BigInt(projectId), withdrawTokens, withdrawG],
        });
        toast({ title: 'Admin withdrawal submitted', description: 'Processing escrow withdrawal...' });
        return hash;
      } catch (err: any) {
        toast({ title: 'Admin withdrawal failed', description: err.shortMessage || err.message || 'An error occurred', variant: 'destructive' });
        return null;
      }
    },
    [address, writeContractAsync, toast, activeChainId]
  );

  /**
   * Start presale (when on-chain status is PENDING and tokens are deposited)
   */
  const startPresale = useCallback(
    async (projectId: number, factoryAddress?: string | null) => {
      if (!address) return null;
      try {
        const target = resolveLaunchpad(factoryAddress, activeChainId);
        const hash = await writeContractAsync({
          address: target.address,
          abi: LAUNCHPAD_FACTORY_ABI,
          chainId: target.chainId,
          functionName: 'startPresale',
          args: [BigInt(projectId)],
        });
        toast({ title: 'Start presale submitted', description: 'Activating presale on-chain...' });
        return hash;
      } catch (err: any) {
        toast({ title: 'Start presale failed', description: err.shortMessage || err.message || 'An error occurred', variant: 'destructive' });
        return null;
      }
    },
    [address, writeContractAsync, toast, activeChainId]
  );

  /**
   * Creator deposits tokens to escrow for presale
   */
  const depositTokensToEscrow = useCallback(
    async (projectId: number, amount: string, factoryAddress?: string | null) => {
      if (!address) return null;
      try {
        const target = resolveLaunchpad(factoryAddress, activeChainId);
        const hash = await writeContractAsync({
          address: target.address,
          abi: LAUNCHPAD_FACTORY_ABI,
          chainId: target.chainId,
          functionName: 'depositTokensToEscrow',
          args: [BigInt(projectId), parseEther(amount)],
        });
        toast({ title: 'Deposit submitted', description: 'Depositing tokens to escrow...' });
        return hash;
      } catch (err: any) {
        toast({ title: 'Deposit failed', description: err.shortMessage || err.message || 'An error occurred', variant: 'destructive' });
        return null;
      }
    },
    [address, writeContractAsync, toast, activeChainId]
  );

  /**
   * Enable degen mode on a project (creator only, after creation)
   */
  const enableDegenMode = useCallback(
    async (projectId: number, initialPriceInG: string) => {
      if (!address) return null;
      try {
        const hash = await writeContractAsync({
          address: activeAddress,
          abi: LAUNCHPAD_FACTORY_ABI,
          chainId: activeChainId,
          functionName: 'enableDegenMode',
          args: [BigInt(projectId), parseEther(initialPriceInG)],
        });
        toast({ title: 'Degen mode submitted', description: 'Enabling degen mode on-chain...' });
        return hash;
      } catch (err: any) {
        toast({ title: 'Degen mode failed', description: err.shortMessage || err.message || 'An error occurred', variant: 'destructive' });
        return null;
      }
    },
    [address, writeContractAsync, toast, activeAddress, activeChainId]
  );

  /**
   * Finalize presale after end time (triggers liquidity add or refund)
   */
  const finalizePresale = useCallback(
    async (projectId: number, factoryAddress?: string | null) => {
      if (!address) return null;
      try {
        const target = resolveLaunchpad(factoryAddress, activeChainId);
        const hash = await writeContractAsync({
          address: target.address,
          abi: LAUNCHPAD_FACTORY_ABI,
          chainId: target.chainId,
          functionName: 'finalizePresale',
          args: [BigInt(projectId)],
        });
        toast({ title: 'Finalization submitted', description: 'Finalizing presale...' });
        return hash;
      } catch (err: any) {
        toast({ title: 'Finalization failed', description: err.shortMessage || err.message || 'An error occurred', variant: 'destructive' });
        return null;
      }
    },
    [address, writeContractAsync, toast, activeChainId]
  );

  /**
   * Add liquidity for a project (payable — sends G tokens along with ERC20 tokens)
   */
  const addLiquidity = useCallback(
    async (projectId: number, tokenAmount: string, lockDays: number, gAmount: string) => {
      if (!address) return null;
      try {
        const hash = await writeContractAsync({
          address: activeAddress,
          abi: LAUNCHPAD_FACTORY_ABI,
          chainId: activeChainId,
          functionName: 'addLiquidity',
          args: [BigInt(projectId), parseEther(tokenAmount), BigInt(lockDays)],
          value: parseEther(gAmount),
        });
        toast({ title: 'Liquidity submitted', description: 'Adding liquidity...' });
        return hash;
      } catch (err: any) {
        toast({ title: 'Add liquidity failed', description: err.shortMessage || err.message || 'An error occurred', variant: 'destructive' });
        return null;
      }
    },
    [address, writeContractAsync, toast, activeAddress, activeChainId]
  );

  /**
   * Burn LP tokens (permanently locks liquidity)
   */
  const burnLiquidity = useCallback(
    async (projectId: number) => {
      if (!address) return null;
      try {
        const hash = await writeContractAsync({
          address: activeAddress,
          abi: LAUNCHPAD_FACTORY_ABI,
          chainId: activeChainId,
          functionName: 'burnLiquidity',
          args: [BigInt(projectId)],
        });
        toast({ title: 'Burn submitted', description: 'Burning LP tokens permanently...' });
        return hash;
      } catch (err: any) {
        toast({ title: 'Burn failed', description: err.shortMessage || err.message || 'An error occurred', variant: 'destructive' });
        return null;
      }
    },
    [address, writeContractAsync, toast, activeAddress, activeChainId]
  );

  /**
   * Add addresses to whitelist for a project
   */
  const addToWhitelist = useCallback(
    async (projectId: number, addresses: string[]) => {
      if (!address) return null;
      try {
        const hash = await writeContractAsync({
          address: activeAddress,
          abi: LAUNCHPAD_FACTORY_ABI,
          chainId: activeChainId,
          functionName: 'addToWhitelist',
          args: [BigInt(projectId), addresses as `0x${string}`[]],
        });
        toast({ title: 'Whitelist update submitted', description: `Adding ${addresses.length} addresses...` });
        return hash;
      } catch (err: any) {
        toast({ title: 'Whitelist failed', description: err.shortMessage || err.message || 'An error occurred', variant: 'destructive' });
        return null;
      }
    },
    [address, writeContractAsync, toast]
  );

  /**
   * Remove addresses from whitelist
   */
  const removeFromWhitelist = useCallback(
    async (projectId: number, addresses: string[]) => {
      if (!address) return null;
      try {
        const hash = await writeContractAsync({
          address: activeAddress,
          abi: LAUNCHPAD_FACTORY_ABI,
          chainId: activeChainId,
          functionName: 'removeFromWhitelist',
          args: [BigInt(projectId), addresses as `0x${string}`[]],
        });
        toast({ title: 'Whitelist removal submitted', description: `Removing ${addresses.length} addresses...` });
        return hash;
      } catch (err: any) {
        toast({ title: 'Whitelist removal failed', description: err.shortMessage || err.message || 'An error occurred', variant: 'destructive' });
        return null;
      }
    },
    [address, writeContractAsync, toast]
  );

  return {
    deployToken,
    createPresale,
    createPresaleExternal,
    contribute,
    claimTokens,
    requestRefund,
    swap,
    withdrawRaisedFunds,
    adminWithdrawEscrow,
    startPresale,
    depositTokensToEscrow,
    enableDegenMode,
    finalizePresale,
    addLiquidity,
    burnLiquidity,
    addToWhitelist,
    removeFromWhitelist,
    hash,
    isPending,
    isConfirming,
    isSuccess,
    error,
    invalidateQueries,
    feesLoaded,
    /** The resolved launchpad contract address for the connected chain */
    activeAddress,
    /** The native currency symbol for the connected chain (G or MON) */
    activeCurrency,
    /** The resolved chain ID for the connected chain's launchpad */
    activeChainId,
    /** Optional legacy launchpad address (Gravity only) for factory-token presales */
    legacyAddress,
  };
}

// ============================================================
// Additional Read Hooks
// ============================================================

/**
 * Hook for reading all escrows (admin use)
 */
export function useLaunchpadEscrows(chainId?: number, factoryAddress?: string | null) {
  const launchpad = resolveLaunchpad(factoryAddress, chainId);
  const legacyFactory = isLegacyLaunchpadFactory(factoryAddress);

  const { data, isLoading, refetch } = useReadContract({
    address: launchpad.address,
    abi: LAUNCHPAD_FACTORY_ABI,
    chainId: launchpad.chainId,
    functionName: legacyFactory ? 'getAllEscrows' : 'getEscrowsPaginated',
    args: legacyFactory ? undefined : [BigInt(0), BigInt(1000)],
    query: {
      enabled: Boolean(launchpad.address),
      refetchInterval: 30000,
    },
  });

  const escrows = data
    ? ((data as unknown) as [bigint[], `0x${string}`[], bigint[], bigint[]])[0]
        .map((_, index) => ({
          projectId: Number((data as any)[0][index]),
          escrowAddress: (data as any)[1][index] as `0x${string}`,
          tokenBalance: formatEther((data as any)[2][index]),
          gBalance: formatEther((data as any)[3][index]),
        }))
        .filter((e) => e.escrowAddress && e.escrowAddress !== '0x0000000000000000000000000000000000000000')
    : [];

  return { escrows, isLoading, refetch };
}

/**
 * Hook for reading escrow info for a specific project
 */
export function useEscrowInfo(projectId: number | undefined, chainId?: number, factoryAddress?: string | null) {
  const launchpad = resolveLaunchpad(factoryAddress, chainId);

  const { data, isLoading, refetch } = useReadContract({
    address: launchpad.address,
    abi: LAUNCHPAD_FACTORY_ABI,
    chainId: launchpad.chainId,
    functionName: 'getEscrowInfo',
    args: projectId !== undefined ? [BigInt(projectId)] : undefined,
    query: {
      enabled: projectId !== undefined && Boolean(launchpad.address),
      refetchInterval: 15000,
    },
  });

  const escrowInfo = data
    ? {
        escrowAddress: (data as any)[0] as `0x${string}`,
        tokenBalance: formatEther((data as any)[1]),
        gBalance: formatEther((data as any)[2]),
      }
    : null;

  return { escrowInfo, isLoading, refetch };
}

/**
 * Hook for reading creator withdrawable amount
 */
export function useCreatorWithdrawable(projectId: number | undefined, chainId?: number, factoryAddress?: string | null) {
  const launchpad = resolveLaunchpad(factoryAddress, chainId);

  const { data, isLoading, refetch } = useReadContract({
    address: launchpad.address,
    abi: LAUNCHPAD_FACTORY_ABI,
    chainId: launchpad.chainId,
    functionName: 'getCreatorWithdrawable',
    args: projectId !== undefined ? [BigInt(projectId)] : undefined,
    query: {
      enabled: projectId !== undefined && Boolean(launchpad.address),
      refetchInterval: 15000,
    },
  });

  return {
    withdrawable: data ? formatEther((data as any)[0]) : '0',
    alreadyWithdrawn: data ? (data as any)[1] : false,
    isLoading,
    refetch,
  };
}

/**
 * Hook for reading required tokens for escrow deposit
 */
export function useRequiredTokens(projectId: number | undefined, chainId?: number, factoryAddress?: string | null) {
  const launchpad = resolveLaunchpad(factoryAddress, chainId);

  const { data, isLoading, refetch } = useReadContract({
    address: launchpad.address,
    abi: LAUNCHPAD_FACTORY_ABI,
    chainId: launchpad.chainId,
    functionName: 'getRequiredTokens',
    args: projectId !== undefined ? [BigInt(projectId)] : undefined,
    query: {
      enabled: projectId !== undefined && Boolean(launchpad.address),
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
