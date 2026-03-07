/**
 * useLiquidityPositions — Manage LP positions on Uniswap V3 + V2
 *
 * Features:
 *   - Enumerate user's V3 positions
 *   - Add liquidity (V3 full-range or V2)
 *   - Remove liquidity
 *   - Collect fees
 *   - Token approval management
 */

import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  useAccount,
  useReadContract,
  useWriteContract,
  useWaitForTransactionReceipt,
  usePublicClient,
} from 'wagmi';
import { parseUnits, formatUnits, zeroAddress, maxUint128, type Address } from 'viem';
import {
  POSITION_MANAGER_ABI,
  V2_ROUTER_ABI,
  ERC20_ABI,
  UNISWAP_V3_ADDRESSES,
  V3_FACTORY_ABI,
  getFullRangeTicks,
  type LiquidityRouter,
} from '@/config/liquidity';
import { baseChain } from '@/config/chains';
import type { DiscoveredToken } from '@/services/tokenDiscovery';

// ── Types ─────────────────────────────────────────────────────────

export interface V3Position {
  tokenId: bigint;
  token0: Address;
  token1: Address;
  fee: number;
  tickLower: number;
  tickUpper: number;
  liquidity: bigint;
  tokensOwed0: bigint;
  tokensOwed1: bigint;
  // Enriched data (filled by UI)
  token0Symbol?: string;
  token1Symbol?: string;
  token0Decimals?: number;
  token1Decimals?: number;
}

// ── useV3Positions ────────────────────────────────────────────────

export function useV3Positions() {
  const { address, chain } = useAccount();
  const publicClient = usePublicClient();
  const [positions, setPositions] = useState<V3Position[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const isBase = chain?.id === baseChain.id;

  useEffect(() => {
    if (!address || !isBase || !publicClient) {
      setPositions([]);
      return;
    }

    let cancelled = false;

    const fetchPositions = async () => {
      setIsLoading(true);
      try {
        // Get number of positions
        const balance = await publicClient.readContract({
          address: UNISWAP_V3_ADDRESSES.positionManager,
          abi: POSITION_MANAGER_ABI,
          functionName: 'balanceOf',
          args: [address],
        } as any);

        const count = Number(balance);
        if (count === 0) {
          if (!cancelled) { setPositions([]); setIsLoading(false); }
          return;
        }

        // Enumerate position token IDs
        const tokenIds: bigint[] = [];
        for (let i = 0; i < Math.min(count, 50); i++) {
          const tokenId = await publicClient.readContract({
            address: UNISWAP_V3_ADDRESSES.positionManager,
            abi: POSITION_MANAGER_ABI,
            functionName: 'tokenOfOwnerByIndex',
            args: [address, BigInt(i)],
          } as any);
          tokenIds.push(tokenId as bigint);
        }

        // Fetch position details
        const positionDetails: V3Position[] = [];
        for (const tokenId of tokenIds) {
          const data = await publicClient.readContract({
            address: UNISWAP_V3_ADDRESSES.positionManager,
            abi: POSITION_MANAGER_ABI,
            functionName: 'positions',
            args: [tokenId],
          } as any) as any[];

          const pos: V3Position = {
            tokenId,
            token0: data[2] as Address,
            token1: data[3] as Address,
            fee: Number(data[4]),
            tickLower: Number(data[5]),
            tickUpper: Number(data[6]),
            liquidity: data[7] as bigint,
            tokensOwed0: data[10] as bigint,
            tokensOwed1: data[11] as bigint,
          };

          // Only include positions with liquidity or uncollected fees
          if (pos.liquidity > BigInt(0) || pos.tokensOwed0 > BigInt(0) || pos.tokensOwed1 > BigInt(0)) {
            positionDetails.push(pos);
          }
        }

        if (!cancelled) setPositions(positionDetails);
      } catch (err) {
        console.error('Failed to fetch V3 positions:', err);
        if (!cancelled) setPositions([]);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    fetchPositions();
    return () => { cancelled = true; };
  }, [address, isBase, publicClient]);

  return { positions, isLoading, isBase };
}

// ── useAddLiquidityV3 ─────────────────────────────────────────────

export function useAddLiquidityV3() {
  const { address } = useAccount();
  const { writeContract, data: hash, isPending } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const addLiquidity = useCallback(
    (params: {
      token0: Address;
      token1: Address;
      fee: number;
      amount0: bigint;
      amount1: bigint;
      slippageBps?: number;
    }) => {
      if (!address) return;

      const { token0, token1, fee, amount0, amount1, slippageBps = 100 } = params;
      const { minTick, maxTick } = getFullRangeTicks(fee);

      // Sort tokens (V3 requires token0 < token1)
      const [sortedToken0, sortedToken1, sortedAmt0, sortedAmt1] =
        token0.toLowerCase() < token1.toLowerCase()
          ? [token0, token1, amount0, amount1]
          : [token1, token0, amount1, amount0];

      const amount0Min = sortedAmt0 - (sortedAmt0 * BigInt(slippageBps)) / BigInt(10000);
      const amount1Min = sortedAmt1 - (sortedAmt1 * BigInt(slippageBps)) / BigInt(10000);
      const deadline = BigInt(Math.floor(Date.now() / 1000) + 1200); // 20 min

      writeContract({
        address: UNISWAP_V3_ADDRESSES.positionManager,
        abi: POSITION_MANAGER_ABI,
        functionName: 'mint',
        args: [
          {
            token0: sortedToken0,
            token1: sortedToken1,
            fee,
            tickLower: minTick,
            tickUpper: maxTick,
            amount0Desired: sortedAmt0,
            amount1Desired: sortedAmt1,
            amount0Min,
            amount1Min,
            recipient: address,
            deadline,
          },
        ],
      } as any);
    },
    [address, writeContract]
  );

  return { addLiquidity, isPending, isConfirming, isSuccess, hash };
}

// ── useAddLiquidityV2 ─────────────────────────────────────────────

export function useAddLiquidityV2() {
  const { address } = useAccount();
  const { writeContract, data: hash, isPending } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const addLiquidity = useCallback(
    (params: {
      router: Address;
      tokenA: DiscoveredToken;
      tokenB: DiscoveredToken;
      amountA: bigint;
      amountB: bigint;
      slippageBps?: number;
    }) => {
      if (!address) return;

      const { router, tokenA, tokenB, amountA, amountB, slippageBps = 100 } = params;
      const deadline = BigInt(Math.floor(Date.now() / 1000) + 1200);
      const amountAMin = amountA - (amountA * BigInt(slippageBps)) / BigInt(10000);
      const amountBMin = amountB - (amountB * BigInt(slippageBps)) / BigInt(10000);

      const hasNative = tokenA.isNative || tokenB.isNative;

      if (hasNative) {
        const token = tokenA.isNative ? tokenB : tokenA;
        const tokenAmount = tokenA.isNative ? amountB : amountA;
        const ethAmount = tokenA.isNative ? amountA : amountB;
        const tokenAmountMin = tokenA.isNative ? amountBMin : amountAMin;
        const ethAmountMin = tokenA.isNative ? amountAMin : amountBMin;

        writeContract({
          address: router,
          abi: V2_ROUTER_ABI,
          functionName: 'addLiquidityETH',
          args: [
            token.address as Address,
            tokenAmount,
            tokenAmountMin,
            ethAmountMin,
            address,
            deadline,
          ],
          value: ethAmount,
        } as any);
      } else {
        writeContract({
          address: router,
          abi: V2_ROUTER_ABI,
          functionName: 'addLiquidity',
          args: [
            tokenA.address as Address,
            tokenB.address as Address,
            amountA,
            amountB,
            amountAMin,
            amountBMin,
            address,
            deadline,
          ],
        } as any);
      }
    },
    [address, writeContract]
  );

  return { addLiquidity, isPending, isConfirming, isSuccess, hash };
}

// ── useTokenApproval ──────────────────────────────────────────────

export function useTokenApproval(token: DiscoveredToken | null, spender: Address | null) {
  const { address } = useAccount();

  const { data: allowance, refetch } = useReadContract({
    address: (token?.address && !token?.isNative ? token.address : undefined) as Address | undefined,
    abi: ERC20_ABI,
    functionName: 'allowance',
    args: [(address ?? zeroAddress) as Address, (spender ?? zeroAddress) as Address],
    query: {
      enabled: !!address && !!spender && !!token && !token.isNative,
    },
  });

  const { writeContract, data: approveTxHash, isPending: isApproving } = useWriteContract();
  const { isSuccess: isApproved } = useWaitForTransactionReceipt({ hash: approveTxHash });

  useEffect(() => {
    if (isApproved) refetch();
  }, [isApproved, refetch]);

  const approve = useCallback(
    (amount: bigint) => {
      if (!token || token.isNative || !spender) return;
      writeContract({
        address: token.address as Address,
        abi: ERC20_ABI,
        functionName: 'approve',
        args: [spender, amount],
      } as any
      });
    },
    [token, spender, writeContract]
  );

  const needsApproval = useCallback(
    (amount: bigint) => {
      if (!token || token.isNative) return false;
      return (allowance ?? BigInt(0)) < amount;
    },
    [token, allowance]
  );

  return { allowance: allowance ?? BigInt(0), approve, isApproving, isApproved, needsApproval };
}

// ── useCollectFees ────────────────────────────────────────────────

export function useCollectFees() {
  const { address } = useAccount();
  const { writeContract, data: hash, isPending } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const collect = useCallback(
    (tokenId: bigint) => {
      if (!address) return;
      writeContract({
        address: UNISWAP_V3_ADDRESSES.positionManager,
        abi: POSITION_MANAGER_ABI,
        functionName: 'collect',
        args: [
          {
            tokenId,
            recipient: address,
            amount0Max: maxUint128,
            amount1Max: maxUint128,
          },
        ],
      });
    },
    [address, writeContract]
  );

  return { collect, isPending, isConfirming, isSuccess };
}

// ── useCheckPoolExists ────────────────────────────────────────────

export function useCheckPoolExists(
  token0: Address | undefined,
  token1: Address | undefined,
  fee: number,
  chainId?: number
) {
  const { data: poolAddress } = useReadContract({
    address: UNISWAP_V3_ADDRESSES.factory,
    abi: V3_FACTORY_ABI,
    functionName: 'getPool',
    args: [
      (token0 ?? zeroAddress) as Address,
      (token1 ?? zeroAddress) as Address,
      fee,
    ],
    query: {
      enabled: !!token0 && !!token1 && chainId === baseChain.id,
    },
  });

  const exists = poolAddress && poolAddress !== zeroAddress;
  return { poolAddress: poolAddress as Address | undefined, exists: !!exists };
}
