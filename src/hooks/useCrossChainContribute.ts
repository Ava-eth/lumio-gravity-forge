/**
 * useCrossChainContribute — Generalized cross-chain presale contribution.
 *
 * Supports any source chain (Gravity, Base, Monad) → any destination launchpad
 * chain (Gravity or Monad). Internally uses LI.FI for bridge+swap. The
 * external UX collapses every internal step into a single "bridging" phase so
 * callers can render a spiral loader without exposing intermediate states.
 *
 * Step semantics for the consumer:
 *   - 'idle'      : nothing in progress
 *   - 'quoting'   : fetching quote
 *   - 'bridging'  : approve + sign + wait + switch (all hidden)
 *   - 'finalizing': contributing on destination chain
 *   - 'done'      : success
 *   - 'error'     : failed
 */

import { useState, useCallback, useRef } from 'react';
import {
  useAccount,
  useWriteContract,
  useSendTransaction,
  useSwitchChain,
  usePublicClient,
} from 'wagmi';
import { parseUnits, formatUnits, type Hex, erc20Abi } from 'viem';
import { getBridgeQuote, getBridgeStatus, type BridgeQuoteResponse } from '@/services/bridgeApi';
import {
  getLaunchpadConfigForChain,
} from '@/config/contracts';
import { LAUNCHPAD_FACTORY_ABI } from '@/hooks/useLaunchpadFactory';
import { gravityChain, baseChain, monadChain, TOKEN_ADDRESSES } from '@/config/chains';
import gravityLogo from '@/assets/gravity-logo.png';
import monadLogo from '@/assets/monad-logo.png';

const NATIVE_ADDRESS = '0x0000000000000000000000000000000000000000';

export interface CCToken {
  symbol: string;
  name: string;
  address: string;
  decimals: number;
  icon?: string;
  chainId: number;
}

/** Tokens available per source chain for paying a cross-chain contribution. */
export function getSourceTokens(sourceChainId: number): CCToken[] {
  if (sourceChainId === baseChain.id) {
    return [
      { symbol: 'ETH', name: 'Ether', address: NATIVE_ADDRESS, decimals: 18, chainId: baseChain.id,
        icon: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png' },
      { symbol: 'USDC', name: 'USD Coin', address: TOKEN_ADDRESSES[baseChain.id].USDC!, decimals: 6,
        chainId: baseChain.id, icon: 'https://assets.coingecko.com/coins/images/6319/small/usdc.png' },
      { symbol: 'G', name: 'Gravity Token', address: TOKEN_ADDRESSES[baseChain.id].G_TOKEN!, decimals: 18,
        chainId: baseChain.id, icon: gravityLogo },
    ];
  }
  if (sourceChainId === gravityChain.id) {
    return [
      { symbol: 'G', name: 'Gravity', address: NATIVE_ADDRESS, decimals: 18, chainId: gravityChain.id, icon: gravityLogo },
    ];
  }
  if (sourceChainId === monadChain.id) {
    return [
      { symbol: 'MON', name: 'Monad', address: NATIVE_ADDRESS, decimals: 18, chainId: monadChain.id, icon: monadLogo },
    ];
  }
  return [];
}

export type CCStep = 'idle' | 'quoting' | 'bridging' | 'finalizing' | 'done' | 'error';

export interface CCQuote {
  fromAmount: string;
  fromSymbol: string;
  estimatedDest: string;
  minDest: string;
  destSymbol: string;
  executionDuration: number;
  gasCostUSD: string;
  raw: BridgeQuoteResponse;
}

const POLL_INTERVAL = 5000;
const MAX_POLL_TIME = 600_000; // 10 min

export function useCrossChainContribute(destChainId: number) {
  const { address } = useAccount();
  const { writeContractAsync } = useWriteContract();
  const { sendTransactionAsync } = useSendTransaction();
  const { switchChainAsync } = useSwitchChain();
  const destPublicClient = usePublicClient({ chainId: destChainId });

  const [step, setStep] = useState<CCStep>('idle');
  const [error, setError] = useState<string | null>(null);
  const [quote, setQuote] = useState<CCQuote | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  const abortRef = useRef(false);

  const destSymbol = destChainId === monadChain.id ? 'MON' : 'G';
  const launchpadConfig = getLaunchpadConfigForChain(destChainId);

  const fetchQuote = useCallback(
    async (tokenAmount: string, token: CCToken): Promise<CCQuote | null> => {
      if (!address || !tokenAmount || parseFloat(tokenAmount) <= 0) return null;
      if (token.chainId === destChainId) {
        setError('Same-chain contribution does not need bridging');
        setStep('error');
        return null;
      }

      setStep('quoting');
      setError(null);

      try {
        const fromAmountRaw = parseUnits(tokenAmount, token.decimals).toString();

        const quoteResponse = await getBridgeQuote({
          fromChainId: token.chainId,
          toChainId: destChainId,
          fromToken: token.address,
          toToken: NATIVE_ADDRESS, // always want native dest currency
          fromAmount: fromAmountRaw,
          fromAddress: address,
          slippage: 0.01,
        });

        const estimated = formatUnits(BigInt(quoteResponse.estimate.toAmount), 18);
        const minOut = formatUnits(
          BigInt(quoteResponse.estimate.toAmountMin || quoteResponse.estimate.toAmount),
          18,
        );
        const totalGasUSD = (quoteResponse.estimate.gasCosts || []).reduce(
          (s, g) => s + parseFloat(g.amountUSD || '0'),
          0,
        );

        const q: CCQuote = {
          fromAmount: tokenAmount,
          fromSymbol: token.symbol,
          estimatedDest: parseFloat(estimated).toFixed(4),
          minDest: parseFloat(minOut).toFixed(4),
          destSymbol,
          executionDuration: quoteResponse.estimate.executionDuration,
          gasCostUSD: totalGasUSD.toFixed(2),
          raw: quoteResponse,
        };

        setQuote(q);
        setStep('idle');
        return q;
      } catch (err: any) {
        setError(err?.message || 'Failed to get cross-chain quote');
        setStep('error');
        return null;
      }
    },
    [address, destChainId, destSymbol],
  );

  const pollBridge = useCallback(
    async (hash: string, fromChain: number): Promise<boolean> => {
      const start = Date.now();
      while (Date.now() - start < MAX_POLL_TIME) {
        if (abortRef.current) return false;
        try {
          const status = await getBridgeStatus({
            txHash: hash,
            fromChain,
            toChain: destChainId,
          });
          if (status.status === 'DONE') return true;
          if (status.status === 'FAILED') {
            throw new Error(status.substatusMessage || 'Bridge failed');
          }
        } catch (err: any) {
          if (err?.message?.toLowerCase?.().includes('failed')) throw err;
          // otherwise keep polling
        }
        await new Promise((r) => setTimeout(r, POLL_INTERVAL));
      }
      throw new Error('Bridge timed out after 10 minutes');
    },
    [destChainId],
  );

  const execute = useCallback(
    async (projectId: number, token: CCToken, quoteToUse?: CCQuote | null) => {
      const q = quoteToUse || quote;
      if (!q || !address || !sendTransactionAsync) {
        setError('Missing required data');
        return null;
      }

      abortRef.current = false;
      setError(null);

      try {
        // Single "bridging" phase covers approve → sign → wait → switch
        setStep('bridging');

        const isNative = token.address === NATIVE_ADDRESS;
        if (!isNative) {
          const approvalAddress = q.raw.estimate.approvalAddress;
          if (approvalAddress && writeContractAsync) {
            const amountRaw = parseUnits(q.fromAmount, token.decimals);
            await (writeContractAsync as any)({
              address: token.address as `0x${string}`,
              abi: erc20Abi,
              functionName: 'approve',
              args: [approvalAddress as `0x${string}`, amountRaw],
              chainId: token.chainId,
            });
            await new Promise((r) => setTimeout(r, 4000));
          }
        }

        if (abortRef.current) return null;

        const txReq = q.raw.transactionRequest;
        if (!txReq) throw new Error('No transaction data in quote');

        const bridgeHash = await sendTransactionAsync({
          to: txReq.to as `0x${string}`,
          data: txReq.data as Hex,
          value: BigInt(txReq.value || '0'),
          gas: txReq.gasLimit ? BigInt(txReq.gasLimit) : undefined,
          chainId: token.chainId,
        });
        setTxHash(bridgeHash);

        const ok = await pollBridge(bridgeHash, token.chainId);
        if (!ok || abortRef.current) return null;

        if (switchChainAsync) {
          await switchChainAsync({ chainId: destChainId });
          await new Promise((r) => setTimeout(r, 1500));
        }

        if (abortRef.current) return null;

        // Finalize: contribute the actual native received on destination, not
        // just `toAmountMin` — otherwise any positive slippage gets stranded.
        setStep('finalizing');
        const minDest = BigInt(q.raw.estimate.toAmountMin || q.raw.estimate.toAmount);
        let contributeValue = minDest;

        if (destPublicClient && address) {
          try {
            // Poll briefly for native balance to reflect bridge receipt
            let bal = 0n;
            for (let i = 0; i < 6; i++) {
              bal = await destPublicClient.getBalance({ address: address as `0x${string}` });
              if (bal >= minDest) break;
              await new Promise((r) => setTimeout(r, 2500));
            }
            // Reserve a small gas buffer (0.005 native) so the contribute tx can pay gas
            const GAS_BUFFER = parseUnits('0.005', 18);
            const usable = bal > GAS_BUFFER ? bal - GAS_BUFFER : 0n;
            // Contribute the larger of (usable balance) and (minDest), but never above usable
            if (usable > minDest) contributeValue = usable;
          } catch {
            // Fall back silently to minDest if balance read fails
          }
        }

        const contributeHash = await (writeContractAsync as any)({
          address: launchpadConfig.address,
          abi: LAUNCHPAD_FACTORY_ABI,
          functionName: 'contribute',
          args: [BigInt(projectId)],
          value: contributeValue,
          chainId: destChainId,
        });
        setTxHash(contributeHash);

        setStep('done');
        return contributeHash;
      } catch (err: any) {
        setError(err?.shortMessage || err?.message || 'Cross-chain contribution failed');
        setStep('error');
        return null;
      }
    },
    [
      quote,
      address,
      writeContractAsync,
      sendTransactionAsync,
      switchChainAsync,
      pollBridge,
      destChainId,
      destPublicClient,
      launchpadConfig.address,
    ],
  );

  const reset = useCallback(() => {
    abortRef.current = true;
    setStep('idle');
    setError(null);
    setQuote(null);
    setTxHash(null);
  }, []);

  return {
    step,
    error,
    quote,
    txHash,
    fetchQuote,
    execute,
    reset,
    destSymbol,
    isActive: step === 'bridging' || step === 'finalizing' || step === 'quoting',
  };
}
