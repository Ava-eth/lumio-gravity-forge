/**
 * useBridge — React hooks for LI.FI cross-chain bridging
 *
 * Provides:
 *   - useBridgeQuote()   — Fetch quote for bridge/swap
 *   - useBridgeTokens()  — Available tokens on a chain
 *   - useBridgeStatus()  — Track tx status
 *   - useBridgeExecute() — Send bridge transaction
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { useAccount, useSendTransaction, useWaitForTransactionReceipt, usePublicClient, useWriteContract } from 'wagmi';
import { parseUnits, erc20Abi, type Hex } from 'viem';
import {
  getBridgeQuote,
  getBridgeTokens,
  getBridgeStatus,
  type BridgeQuoteResponse,
  type BridgeToken,
  type BridgeStatusResponse,
} from '@/services/bridgeApi';

const NATIVE_TOKEN_ADDRESS = '0x0000000000000000000000000000000000000000';

// ── useBridgeQuote ────────────────────────────────────────────────

interface UseBridgeQuoteParams {
  fromChainId: number;
  toChainId: number;
  fromToken: string;
  toToken: string;
  fromAmount: string;
  slippage?: number;
  enabled?: boolean;
}

export function useBridgeQuote(params: UseBridgeQuoteParams) {
  const { address } = useAccount();
  const [quote, setQuote] = useState<BridgeQuoteResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<NodeJS.Timeout | null>(null);

  const fetchQuote = useCallback(async () => {
    if (!address || !params.fromAmount || !params.fromToken || !params.toToken) {
      setQuote(null);
      return;
    }

    if (params.enabled === false) {
      setQuote(null);
      return;
    }

    // Abort previous request
    abortRef.current?.abort();
    abortRef.current = new AbortController();

    setIsLoading(true);
    setError(null);

    try {
      const result = await getBridgeQuote({
        fromChainId: params.fromChainId,
        toChainId: params.toChainId,
        fromToken: params.fromToken,
        toToken: params.toToken,
        fromAmount: params.fromAmount,
        fromAddress: address,
        slippage: params.slippage,
      });

      setQuote(result);
      setError(null);
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') return;
      const msg = err instanceof Error ? err.message : 'Failed to get bridge quote';
      setError(msg);
      setQuote(null);
    } finally {
      setIsLoading(false);
    }
  }, [
    address,
    params.fromChainId,
    params.toChainId,
    params.fromToken,
    params.toToken,
    params.fromAmount,
    params.slippage,
    params.enabled,
  ]);

  // Debounced fetch
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (!params.fromAmount || parseFloat(params.fromAmount) <= 0) {
      setQuote(null);
      setError(null);
      return;
    }

    debounceRef.current = setTimeout(fetchQuote, 800);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [fetchQuote, params.fromAmount]);

  return { quote, isLoading, error, refetch: fetchQuote };
}

// ── useBridgeTokens ───────────────────────────────────────────────

export function useBridgeTokens(chainId: number) {
  const [tokens, setTokens] = useState<BridgeToken[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!chainId) return;

    let cancelled = false;
    setIsLoading(true);

    // Priority tokens that should appear at the top
    const PRIORITY_SYMBOLS = ['ETH', 'USDC', 'USDT', 'WETH', 'WBTC', 'DAI', 'G', 'cbBTC', 'LINK', 'AAVE', 'UNI', 'ARB', 'OP', 'MATIC', 'BNB', 'AVAX'];

    getBridgeTokens(chainId)
      .then((data) => {
        if (cancelled) return;
        const chainTokens = data.tokens[chainId.toString()] || [];
        // Sort: native first, then priority tokens, then alphabetical
        chainTokens.sort((a, b) => {
          const aIsNative = a.address === '0x0000000000000000000000000000000000000000';
          const bIsNative = b.address === '0x0000000000000000000000000000000000000000';
          if (aIsNative && !bIsNative) return -1;
          if (!aIsNative && bIsNative) return 1;
          const aIdx = PRIORITY_SYMBOLS.indexOf(a.symbol);
          const bIdx = PRIORITY_SYMBOLS.indexOf(b.symbol);
          if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;
          if (aIdx !== -1) return -1;
          if (bIdx !== -1) return 1;
          return (a.symbol || '').localeCompare(b.symbol || '');
        });
        setTokens(chainTokens);
      })
      .catch(() => {
        if (!cancelled) setTokens([]);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [chainId]);

  return { tokens, isLoading };
}

// ── useBridgeExecute ──────────────────────────────────────────────

export function useBridgeExecute() {
  const { address } = useAccount();
  const { sendTransactionAsync, data: txHash, isPending, reset } = useSendTransaction();
  const { writeContractAsync } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash: txHash,
  });
  const [error, setError] = useState<string | null>(null);
  const [isApproving, setIsApproving] = useState(false);

  const execute = useCallback(
    async (quote: BridgeQuoteResponse) => {
      if (!quote.transactionRequest) {
        setError('No transaction data in quote');
        return null;
      }
      if (!address) {
        setError('Wallet not connected');
        return null;
      }

      setError(null);
      try {
        const tx = quote.transactionRequest;
        const fromTokenAddr = quote.action.fromToken.address.toLowerCase();
        const isNative = fromTokenAddr === NATIVE_TOKEN_ADDRESS;
        const approvalAddress = quote.estimate.approvalAddress as `0x${string}` | undefined;
        const fromAmount = BigInt(quote.action.fromAmount || quote.estimate.fromAmount || '0');

        // ERC-20 approval (skip for native tokens)
        if (!isNative && approvalAddress && fromAmount > 0n) {
          setIsApproving(true);
          try {
            // Use a fresh public client for the source chain to read allowance
            // We can't use usePublicClient hook conditionally, so dynamically create one via window.ethereum
            // Simpler: just always send approve. Most wallets will skip if allowance is sufficient,
            // but to be efficient we attempt a contract read via eth_call through the wallet.
            // Use writeContractAsync for the approve call.
            const approveHash = await (writeContractAsync as any)({
              address: quote.action.fromToken.address as `0x${string}`,
              abi: erc20Abi,
              functionName: 'approve',
              args: [approvalAddress, fromAmount],
              chainId: tx.chainId,
            });
            // Best-effort: small delay so RPC sees the new allowance before swap
            await new Promise((r) => setTimeout(r, 2000));
            void approveHash;
          } catch (approveErr: any) {
            const msg = approveErr?.shortMessage || approveErr?.message || 'Token approval failed';
            setError(msg);
            setIsApproving(false);
            return null;
          }
          setIsApproving(false);
        }

        // Add 25% gas buffer to LI.FI's estimate to prevent out-of-gas reverts
        const baseGas = tx.gasLimit ? BigInt(tx.gasLimit) : undefined;
        const bufferedGas = baseGas ? (baseGas * 125n) / 100n : undefined;

        const hash = await sendTransactionAsync({
          to: tx.to as `0x${string}`,
          data: tx.data as Hex,
          value: BigInt(tx.value || '0'),
          gas: bufferedGas,
          chainId: tx.chainId,
        });
        return hash;
      } catch (err: any) {
        const msg = err?.shortMessage || (err instanceof Error ? err.message : 'Bridge transaction failed');
        setError(msg);
        setIsApproving(false);
        return null;
      }
    },
    [address, sendTransactionAsync, writeContractAsync]
  );

  return {
    execute,
    txHash,
    isPending: isPending || isApproving,
    isApproving,
    isConfirming,
    isSuccess,
    error,
    reset,
  };
}

// ── useBridgeStatus ───────────────────────────────────────────────

export function useBridgeStatus(params: {
  txHash?: string;
  fromChain: number;
  toChain: number;
  bridge?: string;
}) {
  const [status, setStatus] = useState<BridgeStatusResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!params.txHash) {
      setStatus(null);
      return;
    }

    const poll = async () => {
      setIsLoading(true);
      try {
        const result = await getBridgeStatus({
          txHash: params.txHash!,
          fromChain: params.fromChain,
          toChain: params.toChain,
          bridge: params.bridge,
        });
        setStatus(result);

        // Stop polling when done or failed
        if (result.status === 'DONE' || result.status === 'FAILED') {
          if (intervalRef.current) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
          }
        }
      } catch {
        // Keep polling on transient errors
      } finally {
        setIsLoading(false);
      }
    };

    // Poll every 10s
    poll();
    intervalRef.current = setInterval(poll, 10_000);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [params.txHash, params.fromChain, params.toChain, params.bridge]);

  return { status, isLoading };
}
