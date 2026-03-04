import { useCallback, useMemo } from "react";
import {
  useReadContract,
  useWriteContract,
  useWaitForTransactionReceipt,
  useAccount,
  useBalance,
} from "wagmi";
import { parseEther, formatEther, type Address } from "viem";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import {
  DEGEN_SWAP_ADDRESS,
  DEGEN_SWAP_ABI,
  isDegenSwapDeployed,
} from "@/config/degen-swap";

// Minimal ERC20 ABI for balance + approve
const ERC20_ABI = [
  {
    inputs: [{ name: "account", type: "address" }],
    name: "balanceOf",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { name: "spender", type: "address" },
      { name: "value", type: "uint256" },
    ],
    name: "approve",
    outputs: [{ name: "", type: "bool" }],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { name: "owner", type: "address" },
      { name: "spender", type: "address" },
    ],
    name: "allowance",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
] as const;

// ────────────────────────────────────────────────────────────────
//  READ HOOKS
// ────────────────────────────────────────────────────────────────

/**
 * Get pool info for a token
 */
export function useDegenPool(tokenAddress: string | undefined) {
  const enabled = !!tokenAddress && isDegenSwapDeployed();

  const { data, isLoading, refetch } = useReadContract({
    address: DEGEN_SWAP_ADDRESS,
    abi: DEGEN_SWAP_ABI,
    functionName: "getPool",
    args: tokenAddress ? [tokenAddress as Address] : undefined,
    query: {
      enabled,
      refetchInterval: 10000,
    },
  });

  return useMemo(() => {
    if (!data)
      return {
        pool: null,
        isLoading,
        refetch,
      };

    const [reserveToken, reserveG, creator, poolVolume, tradeCount, createdAt, active] =
      data as [bigint, bigint, string, bigint, bigint, bigint, boolean];

    return {
      pool: {
        reserveToken,
        reserveG,
        creator,
        totalVolume: poolVolume,
        tradeCount,
        createdAt,
        active,
        // Derived
        reserveTokenFormatted: Number(formatEther(reserveToken)),
        reserveGFormatted: Number(formatEther(reserveG)),
        volumeFormatted: Number(formatEther(poolVolume)),
        price:
          reserveToken > 0n
            ? Number(formatEther((reserveG * BigInt(1e18)) / reserveToken))
            : 0,
      },
      isLoading,
      refetch,
    };
  }, [data, isLoading, refetch]);
}

/**
 * Get token price in G
 */
export function useDegenPrice(tokenAddress: string | undefined) {
  const enabled = !!tokenAddress && isDegenSwapDeployed();

  const { data, isLoading } = useReadContract({
    address: DEGEN_SWAP_ADDRESS,
    abi: DEGEN_SWAP_ABI,
    functionName: "getPrice",
    args: tokenAddress ? [tokenAddress as Address] : undefined,
    query: {
      enabled,
      refetchInterval: 5000,
    },
  });

  return {
    price: data ? Number(formatEther(data as bigint)) : 0,
    priceRaw: (data as bigint) || 0n,
    isLoading,
  };
}

/**
 * Get expected output for a swap
 */
export function useDegenAmountOut(
  tokenAddress: string | undefined,
  buyingTokens: boolean,
  amountIn: string
) {
  const enabled =
    !!tokenAddress &&
    isDegenSwapDeployed() &&
    !!amountIn &&
    !isNaN(Number(amountIn)) &&
    Number(amountIn) > 0;

  const { data, isLoading } = useReadContract({
    address: DEGEN_SWAP_ADDRESS,
    abi: DEGEN_SWAP_ABI,
    functionName: "getAmountOut",
    args:
      tokenAddress && enabled
        ? [tokenAddress as Address, buyingTokens, parseEther(amountIn)]
        : undefined,
    query: {
      enabled,
      refetchInterval: 5000,
    },
  });

  return {
    amountOut: data ? Number(formatEther(data as bigint)) : 0,
    amountOutRaw: (data as bigint) || 0n,
    isLoading,
  };
}

/**
 * Get price impact for a trade
 */
export function useDegenPriceImpact(
  tokenAddress: string | undefined,
  buyingTokens: boolean,
  amountIn: string
) {
  const enabled =
    !!tokenAddress &&
    isDegenSwapDeployed() &&
    !!amountIn &&
    Number(amountIn) > 0;

  const { data } = useReadContract({
    address: DEGEN_SWAP_ADDRESS,
    abi: DEGEN_SWAP_ABI,
    functionName: "getPriceImpact",
    args:
      tokenAddress && enabled
        ? [tokenAddress as Address, buyingTokens, parseEther(amountIn)]
        : undefined,
    query: { enabled },
  });

  return {
    impactBps: data ? Number(data as bigint) : 0,
    impactPercent: data ? Number(data as bigint) / 100 : 0,
  };
}

/**
 * Get LP position
 */
export function useDegenLPPosition(
  tokenAddress: string | undefined,
  providerAddress: string | undefined
) {
  const enabled = !!tokenAddress && !!providerAddress && isDegenSwapDeployed();

  const { data, isLoading, refetch } = useReadContract({
    address: DEGEN_SWAP_ADDRESS,
    abi: DEGEN_SWAP_ABI,
    functionName: "getLPPosition",
    args:
      tokenAddress && providerAddress
        ? [tokenAddress as Address, providerAddress as Address]
        : undefined,
    query: { enabled, refetchInterval: 15000 },
  });

  const shares = data ? (data as [bigint, bigint, bigint])[0] : 0n;
  const tokenDeposited = data ? (data as [bigint, bigint, bigint])[1] : 0n;
  const gDeposited = data ? (data as [bigint, bigint, bigint])[2] : 0n;

  return {
    shares,
    tokenDeposited,
    gDeposited,
    sharesFormatted: Number(formatEther(shares)),
    tokenDepositedFormatted: Number(formatEther(tokenDeposited)),
    gDepositedFormatted: Number(formatEther(gDeposited)),
    hasPosition: shares > 0n,
    isLoading,
    refetch,
  };
}

/**
 * Get LP value in current reserves
 */
export function useDegenLPValue(
  tokenAddress: string | undefined,
  providerAddress: string | undefined
) {
  const enabled = !!tokenAddress && !!providerAddress && isDegenSwapDeployed();

  const { data } = useReadContract({
    address: DEGEN_SWAP_ADDRESS,
    abi: DEGEN_SWAP_ABI,
    functionName: "getLPValue",
    args:
      tokenAddress && providerAddress
        ? [tokenAddress as Address, providerAddress as Address]
        : undefined,
    query: { enabled, refetchInterval: 15000 },
  });

  const tokenValue = data ? (data as [bigint, bigint])[0] : 0n;
  const gValue = data ? (data as [bigint, bigint])[1] : 0n;

  return {
    tokenValue: Number(formatEther(tokenValue)),
    gValue: Number(formatEther(gValue)),
  };
}

/**
 * Get global pool count
 */
export function useDegenPoolCount() {
  const { data } = useReadContract({
    address: DEGEN_SWAP_ADDRESS,
    abi: DEGEN_SWAP_ABI,
    functionName: "getPoolCount",
    query: { enabled: isDegenSwapDeployed(), refetchInterval: 30000 },
  });

  return Number(data || 0n);
}

/**
 * Token ERC20 balance
 */
export function useTokenBalance(
  tokenAddress: string | undefined,
  walletAddress: string | undefined
) {
  const { data } = useReadContract({
    address: tokenAddress ? (tokenAddress as Address) : undefined,
    abi: ERC20_ABI,
    functionName: "balanceOf",
    args: walletAddress ? [walletAddress as Address] : undefined,
    query: {
      enabled: !!tokenAddress && !!walletAddress,
      refetchInterval: 10000,
    },
  });

  return {
    balance: (data as bigint) || 0n,
    balanceFormatted: data ? Number(formatEther(data as bigint)) : 0,
  };
}

/**
 * Token allowance for DegenSwapRouter
 */
export function useTokenAllowance(
  tokenAddress: string | undefined,
  walletAddress: string | undefined
) {
  const { data, refetch } = useReadContract({
    address: tokenAddress ? (tokenAddress as Address) : undefined,
    abi: ERC20_ABI,
    functionName: "allowance",
    args:
      walletAddress && isDegenSwapDeployed()
        ? [walletAddress as Address, DEGEN_SWAP_ADDRESS]
        : undefined,
    query: {
      enabled: !!tokenAddress && !!walletAddress && isDegenSwapDeployed(),
      refetchInterval: 10000,
    },
  });

  return {
    allowance: (data as bigint) || 0n,
    refetch,
  };
}

// ────────────────────────────────────────────────────────────────
//  LIMIT ORDER READ HOOKS
// ────────────────────────────────────────────────────────────────

/**
 * Get a single limit order by ID
 */
export function useLimitOrder(orderId: number | undefined) {
  const enabled = orderId !== undefined && isDegenSwapDeployed();

  const { data, isLoading, refetch } = useReadContract({
    address: DEGEN_SWAP_ADDRESS,
    abi: DEGEN_SWAP_ABI,
    functionName: "limitOrders",
    args: orderId !== undefined ? [BigInt(orderId)] : undefined,
    query: { enabled, refetchInterval: 10000 },
  });

  return useMemo(() => {
    if (!data)
      return { order: null, isLoading, refetch };

    const [id, token, maker, isBuyOrder, amountIn, triggerPrice, minAmountOut, createdAt, executed, cancelled] =
      data as [bigint, string, string, boolean, bigint, bigint, bigint, bigint, boolean, boolean];

    return {
      order: {
        id: Number(id),
        token,
        maker,
        isBuyOrder,
        amountIn,
        triggerPrice,
        minAmountOut,
        createdAt: Number(createdAt),
        executed,
        cancelled,
        amountInFormatted: Number(formatEther(amountIn)),
        triggerPriceFormatted: Number(formatEther(triggerPrice)),
        minAmountOutFormatted: Number(formatEther(minAmountOut)),
        isActive: !executed && !cancelled,
      },
      isLoading,
      refetch,
    };
  }, [data, isLoading, refetch]);
}

/**
 * Get all limit order IDs for a user, then batch-fetch order details
 */
export function useUserLimitOrders(userAddress: string | undefined) {
  const enabled = !!userAddress && isDegenSwapDeployed();

  const { data: orderIds, isLoading, refetch } = useReadContract({
    address: DEGEN_SWAP_ADDRESS,
    abi: DEGEN_SWAP_ABI,
    functionName: "getUserOrders",
    args: userAddress ? [userAddress as Address] : undefined,
    query: { enabled, refetchInterval: 15000 },
  });

  return {
    orderIds: (orderIds as bigint[]) || [],
    count: (orderIds as bigint[])?.length || 0,
    isLoading,
    refetch,
  };
}

/**
 * Get all limit order IDs for a token
 */
export function useTokenLimitOrders(tokenAddress: string | undefined) {
  const enabled = !!tokenAddress && isDegenSwapDeployed();

  const { data: orderIds, isLoading, refetch } = useReadContract({
    address: DEGEN_SWAP_ADDRESS,
    abi: DEGEN_SWAP_ABI,
    functionName: "getTokenOrders",
    args: tokenAddress ? [tokenAddress as Address] : undefined,
    query: { enabled, refetchInterval: 10000 },
  });

  return {
    orderIds: (orderIds as bigint[]) || [],
    count: (orderIds as bigint[])?.length || 0,
    isLoading,
    refetch,
  };
}

// ────────────────────────────────────────────────────────────────
//  WRITE HOOKS
// ────────────────────────────────────────────────────────────────

/**
 * Main write hook for all DegenSwap operations
 */
export function useDegenSwapWrite() {
  const { address } = useAccount();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { writeContractAsync, isPending, data: hash } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  const invalidatePool = useCallback(
    (tokenAddress: string) => {
      queryClient.invalidateQueries({ queryKey: ["readContract"] });
    },
    [queryClient]
  );

  // ── Create Pool ──────────────────────────────────────────────
  const createPool = useCallback(
    async (tokenAddress: string, tokenAmount: string, gAmount: string) => {
      if (!address) return null;
      try {
        const txHash = await writeContractAsync({
          address: DEGEN_SWAP_ADDRESS,
          abi: DEGEN_SWAP_ABI,
          functionName: "createPool",
          args: [tokenAddress as Address, parseEther(tokenAmount)],
          value: parseEther(gAmount),
        } as any);
        toast({
          title: "Pool creation submitted",
          description: "Creating liquidity pool on-chain...",
        });
        invalidatePool(tokenAddress);
        return txHash;
      } catch (err: any) {
        toast({
          title: "Pool creation failed",
          description: err.shortMessage || err.message,
          variant: "destructive",
        });
        return null;
      }
    },
    [address, writeContractAsync, toast, invalidatePool]
  );

  // ── Buy Tokens (send G, receive tokens) ─────────────────────
  const buyTokens = useCallback(
    async (tokenAddress: string, gAmount: string, minTokensOut: string) => {
      if (!address) return null;
      try {
        const txHash = await writeContractAsync({
          address: DEGEN_SWAP_ADDRESS,
          abi: DEGEN_SWAP_ABI,
          functionName: "buyTokens",
          args: [tokenAddress as Address, parseEther(minTokensOut)],
          value: parseEther(gAmount),
        } as any);
        toast({
          title: "Buy order submitted",
          description: `Buying tokens with ${gAmount} G...`,
        });
        invalidatePool(tokenAddress);
        return txHash;
      } catch (err: any) {
        toast({
          title: "Buy failed",
          description: err.shortMessage || err.message,
          variant: "destructive",
        });
        return null;
      }
    },
    [address, writeContractAsync, toast, invalidatePool]
  );

  // ── Sell Tokens (send tokens, receive G) ─────────────────────
  const sellTokens = useCallback(
    async (tokenAddress: string, tokenAmount: string, minGOut: string) => {
      if (!address) return null;
      try {
        const txHash = await writeContractAsync({
          address: DEGEN_SWAP_ADDRESS,
          abi: DEGEN_SWAP_ABI,
          functionName: "sellTokens",
          args: [
            tokenAddress as Address,
            parseEther(tokenAmount),
            parseEther(minGOut),
          ],
        } as any);
        toast({
          title: "Sell order submitted",
          description: `Selling ${tokenAmount} tokens...`,
        });
        invalidatePool(tokenAddress);
        return txHash;
      } catch (err: any) {
        toast({
          title: "Sell failed",
          description: err.shortMessage || err.message,
          variant: "destructive",
        });
        return null;
      }
    },
    [address, writeContractAsync, toast, invalidatePool]
  );

  // ── Add Liquidity ────────────────────────────────────────────
  const addLiquidity = useCallback(
    async (tokenAddress: string, tokenAmount: string, gAmount: string) => {
      if (!address) return null;
      try {
        const txHash = await writeContractAsync({
          address: DEGEN_SWAP_ADDRESS,
          abi: DEGEN_SWAP_ABI,
          functionName: "addLiquidity",
          args: [tokenAddress as Address, parseEther(tokenAmount)],
          value: parseEther(gAmount),
        } as any);
        toast({
          title: "Liquidity submitted",
          description: "Adding liquidity to pool...",
        });
        invalidatePool(tokenAddress);
        return txHash;
      } catch (err: any) {
        toast({
          title: "Add liquidity failed",
          description: err.shortMessage || err.message,
          variant: "destructive",
        });
        return null;
      }
    },
    [address, writeContractAsync, toast, invalidatePool]
  );

  // ── Remove Liquidity ─────────────────────────────────────────
  const removeLiquidity = useCallback(
    async (tokenAddress: string, shares: string) => {
      if (!address) return null;
      try {
        const txHash = await writeContractAsync({
          address: DEGEN_SWAP_ADDRESS,
          abi: DEGEN_SWAP_ABI,
          functionName: "removeLiquidity",
          args: [tokenAddress as Address, parseEther(shares)],
        } as any);
        toast({
          title: "Withdrawal submitted",
          description: "Removing liquidity from pool...",
        });
        invalidatePool(tokenAddress);
        return txHash;
      } catch (err: any) {
        toast({
          title: "Remove liquidity failed",
          description: err.shortMessage || err.message,
          variant: "destructive",
        });
        return null;
      }
    },
    [address, writeContractAsync, toast, invalidatePool]
  );

  // ── Approve Token ────────────────────────────────────────────
  const approveToken = useCallback(
    async (tokenAddress: string, amount: string) => {
      if (!address) return null;
      try {
        const txHash = await writeContractAsync({
          address: tokenAddress as Address,
          abi: ERC20_ABI,
          functionName: "approve",
          args: [DEGEN_SWAP_ADDRESS, parseEther(amount)],
        } as any);
        toast({
          title: "Approval submitted",
          description: "Waiting for confirmation...",
        });
        return txHash;
      } catch (err: any) {
        toast({
          title: "Approval failed",
          description: err.shortMessage || err.message,
          variant: "destructive",
        });
        return null;
      }
    },
    [address, writeContractAsync, toast]
  );

  // ── Place Buy Limit Order ────────────────────────────────────
  const placeBuyOrder = useCallback(
    async (
      tokenAddress: string,
      gAmount: string,
      triggerPrice: string,
      minAmountOut: string
    ) => {
      if (!address) return null;
      try {
        const txHash = await writeContractAsync({
          address: DEGEN_SWAP_ADDRESS,
          abi: DEGEN_SWAP_ABI,
          functionName: "placeBuyOrder",
          args: [
            tokenAddress as Address,
            parseEther(triggerPrice),
            parseEther(minAmountOut),
          ],
          value: parseEther(gAmount),
        } as any);
        toast({
          title: "Limit buy order placed",
          description: `Escrowed ${gAmount} G — will execute when price drops to ${triggerPrice}`,
        });
        invalidatePool(tokenAddress);
        return txHash;
      } catch (err: any) {
        toast({
          title: "Limit order failed",
          description: err.shortMessage || err.message,
          variant: "destructive",
        });
        return null;
      }
    },
    [address, writeContractAsync, toast, invalidatePool]
  );

  // ── Place Sell Limit Order ───────────────────────────────────
  const placeSellOrder = useCallback(
    async (
      tokenAddress: string,
      tokenAmount: string,
      triggerPrice: string,
      minGOut: string
    ) => {
      if (!address) return null;
      try {
        const txHash = await writeContractAsync({
          address: DEGEN_SWAP_ADDRESS,
          abi: DEGEN_SWAP_ABI,
          functionName: "placeSellOrder",
          args: [
            tokenAddress as Address,
            parseEther(tokenAmount),
            parseEther(triggerPrice),
            parseEther(minGOut),
          ],
        } as any);
        toast({
          title: "Limit sell order placed",
          description: `Escrowed ${tokenAmount} tokens — will execute when price rises to ${triggerPrice}`,
        });
        invalidatePool(tokenAddress);
        return txHash;
      } catch (err: any) {
        toast({
          title: "Limit order failed",
          description: err.shortMessage || err.message,
          variant: "destructive",
        });
        return null;
      }
    },
    [address, writeContractAsync, toast, invalidatePool]
  );

  // ── Cancel Limit Order ───────────────────────────────────────
  const cancelLimitOrder = useCallback(
    async (orderId: number) => {
      if (!address) return null;
      try {
        const txHash = await writeContractAsync({
          address: DEGEN_SWAP_ADDRESS,
          abi: DEGEN_SWAP_ABI,
          functionName: "cancelLimitOrder",
          args: [BigInt(orderId)],
        } as any);
        toast({
          title: "Order cancellation submitted",
          description: "Your escrowed assets will be returned.",
        });
        invalidatePool("");
        return txHash;
      } catch (err: any) {
        toast({
          title: "Cancel failed",
          description: err.shortMessage || err.message,
          variant: "destructive",
        });
        return null;
      }
    },
    [address, writeContractAsync, toast, invalidatePool]
  );

  // ── Execute Limit Order (keeper/bot) ─────────────────────────
  const executeLimitOrder = useCallback(
    async (orderId: number) => {
      if (!address) return null;
      try {
        const txHash = await writeContractAsync({
          address: DEGEN_SWAP_ADDRESS,
          abi: DEGEN_SWAP_ABI,
          functionName: "executeLimitOrder",
          args: [BigInt(orderId)],
        } as any);
        toast({
          title: "Order execution submitted",
          description: "Executing limit order on-chain...",
        });
        invalidatePool("");
        return txHash;
      } catch (err: any) {
        toast({
          title: "Execution failed",
          description: err.shortMessage || err.message,
          variant: "destructive",
        });
        return null;
      }
    },
    [address, writeContractAsync, toast, invalidatePool]
  );

  return {
    createPool,
    buyTokens,
    sellTokens,
    addLiquidity,
    removeLiquidity,
    approveToken,
    placeBuyOrder,
    placeSellOrder,
    cancelLimitOrder,
    executeLimitOrder,
    isPending,
    isConfirming,
    isSuccess,
    hash,
  };
}
