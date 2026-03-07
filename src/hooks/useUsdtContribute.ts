/**
 * useUsdtContribute — One-click USDT→G swap + presale contribution
 *
 * Flow:
 *   1. Get LI.FI quote for USDT → native G on Gravity Chain
 *   2. Approve USDT spend to LI.FI router (if needed)
 *   3. Execute swap via LI.FI
 *   4. Wait for swap tx confirmation
 *   5. Auto-contribute received G to presale
 */

import { useState, useCallback, useRef } from 'react';
import { useAccount, usePublicClient, useWriteContract, useSendTransaction, useWaitForTransactionReceipt } from 'wagmi';
import { parseUnits, formatUnits, type Hex, erc20Abi } from 'viem';
import { getBridgeQuote, type BridgeQuoteResponse } from '@/services/bridgeApi';
import { LAUNCHPAD_FACTORY_ADDRESS, LAUNCHPAD_FACTORY_ABI } from '@/hooks/useLaunchpadFactory';
import { gravityChain } from '@/config/chains';

// USDT on Gravity Chain
const USDT_ADDRESS_GRAVITY = '0x816e810f9f787d669fb71932deabf6c83781cd48' as const;
const USDT_DECIMALS = 6;
const NATIVE_G = '0x0000000000000000000000000000000000000000';

export type UsdtContributeStep = 'idle' | 'quoting' | 'approving' | 'swapping' | 'contributing' | 'done' | 'error';

export interface UsdtQuoteInfo {
  /** USDT amount user will spend (formatted) */
  usdtAmount: string;
  /** G amount user will receive from swap (formatted) */
  estimatedG: string;
  /** Estimated G contribution after platform fee (formatted) */
  netG: string;
  /** Estimated execution time in seconds */
  executionDuration: number;
  /** Gas cost in USD */
  gasCostUSD: string;
  /** Full quote response */
  raw: BridgeQuoteResponse;
}

export function useUsdtContribute() {
  const { address } = useAccount();
  const publicClient = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const { sendTransactionAsync } = useSendTransaction();

  const [step, setStep] = useState<UsdtContributeStep>('idle');
  const [error, setError] = useState<string | null>(null);
  const [quote, setQuote] = useState<UsdtQuoteInfo | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  const abortRef = useRef(false);

  /**
   * Fetch a LI.FI quote for swapping USDT → native G on Gravity
   * @param gAmount The desired G contribution amount (in ether units, e.g. "100")
   */
  const fetchQuote = useCallback(async (gAmount: string): Promise<UsdtQuoteInfo | null> => {
    if (!address || !gAmount || parseFloat(gAmount) <= 0) return null;

    setStep('quoting');
    setError(null);

    try {
      // We want to receive `gAmount` of native G. Use LI.FI same-chain swap.
      // LI.FI quote: USDT → native G on Gravity (1625 → 1625)
      // We need to estimate USDT needed. First get a reverse quote or use a price-based estimate.
      // LI.FI only supports EXACT_INPUT, so we'll quote a reasonable USDT amount
      // and let the user see the output.

      // For same-chain swap, get the G price in USDT terms
      // Strategy: quote a fixed USDT amount to get the rate, then scale
      const testAmount = parseUnits('100', USDT_DECIMALS).toString(); // 100 USDT test

      const testQuote = await getBridgeQuote({
        fromChainId: gravityChain.id,
        toChainId: gravityChain.id,
        fromToken: USDT_ADDRESS_GRAVITY,
        toToken: NATIVE_G,
        fromAmount: testAmount,
        fromAddress: address,
        slippage: 0.01,
      });

      // Calculate rate: how much G per USDT
      const testGOutput = parseFloat(formatUnits(BigInt(testQuote.estimate.toAmount), 18));
      const gPerUsdt = testGOutput / 100; // G per 1 USDT

      if (gPerUsdt <= 0) {
        throw new Error('Could not determine USDT/G exchange rate');
      }

      // Calculate USDT needed for desired G amount (with 3% buffer for slippage)
      const desiredG = parseFloat(gAmount);
      const usdtNeeded = (desiredG / gPerUsdt) * 1.01; // 1% buffer
      const usdtAmountRaw = parseUnits(usdtNeeded.toFixed(USDT_DECIMALS), USDT_DECIMALS);

      // Now get the actual quote for that USDT amount
      const actualQuote = await getBridgeQuote({
        fromChainId: gravityChain.id,
        toChainId: gravityChain.id,
        fromToken: USDT_ADDRESS_GRAVITY,
        toToken: NATIVE_G,
        fromAmount: usdtAmountRaw.toString(),
        fromAddress: address,
        slippage: 0.01,
      });

      const estimatedG = formatUnits(BigInt(actualQuote.estimate.toAmount), 18);
      const gasCosts = actualQuote.estimate.gasCosts || [];
      const totalGasCostUSD = gasCosts.reduce((sum, g) => sum + parseFloat(g.amountUSD || '0'), 0);

      const quoteInfo: UsdtQuoteInfo = {
        usdtAmount: usdtNeeded.toFixed(2),
        estimatedG: parseFloat(estimatedG).toFixed(4),
        netG: (parseFloat(estimatedG) * 0.9).toFixed(4), // 10% platform fee
        executionDuration: actualQuote.estimate.executionDuration,
        gasCostUSD: totalGasCostUSD.toFixed(2),
        raw: actualQuote,
      };

      setQuote(quoteInfo);
      setStep('idle');
      return quoteInfo;
    } catch (err: any) {
      const msg = err?.message || 'Failed to get USDT swap quote';
      setError(msg);
      setStep('error');
      return null;
    }
  }, [address]);

  /**
   * Execute the full USDT → G → Contribute flow
   * @param projectId On-chain project ID
   * @param quoteToUse The quote to execute (from fetchQuote)
   */
  const execute = useCallback(async (
    projectId: number,
    quoteToUse?: UsdtQuoteInfo | null
  ) => {
    const q = quoteToUse || quote;
    if (!q || !address || !publicClient || !writeContractAsync || !sendTransactionAsync) {
      setError('Missing required data');
      return null;
    }

    abortRef.current = false;
    setError(null);

    try {
      // Step 1: Check & approve USDT spend
      setStep('approving');
      const approvalAddress = q.raw.estimate.approvalAddress;
      if (approvalAddress) {
        const usdtAmountRaw = parseUnits(q.usdtAmount, USDT_DECIMALS);

        // Check current allowance
        const allowance = await publicClient.readContract({
          address: USDT_ADDRESS_GRAVITY,
          abi: erc20Abi,
          functionName: 'allowance',
          args: [address, approvalAddress as `0x${string}`],
        } as any) as bigint;

        if (allowance < usdtAmountRaw) {
          const approveTx = await (writeContractAsync as any)({
            address: USDT_ADDRESS_GRAVITY,
            abi: erc20Abi,
            functionName: 'approve',
            args: [approvalAddress as `0x${string}`, usdtAmountRaw],
          });
          await publicClient.waitForTransactionReceipt({ hash: approveTx });
        }
      }

      if (abortRef.current) return null;

      // Step 2: Execute LI.FI swap
      setStep('swapping');
      const txReq = q.raw.transactionRequest;
      if (!txReq) throw new Error('No transaction data in quote');

      const swapHash = await sendTransactionAsync({
        to: txReq.to as `0x${string}`,
        data: txReq.data as Hex,
        value: BigInt(txReq.value || '0'),
        gas: txReq.gasLimit ? BigInt(txReq.gasLimit) : undefined,
        chainId: txReq.chainId,
      });

      setTxHash(swapHash);
      
      // Wait for swap to confirm
      const swapReceipt = await publicClient.waitForTransactionReceipt({ hash: swapHash });
      if (swapReceipt.status !== 'success') throw new Error('Swap transaction failed');

      if (abortRef.current) return null;

      // Step 3: Contribute to presale with received G
      setStep('contributing');
      // Use the estimated G amount (minimum to account for slippage)
      const gToContribute = parseFloat(q.raw.estimate.toAmountMin || q.raw.estimate.toAmount);
      const gFormatted = formatUnits(BigInt(q.raw.estimate.toAmountMin || q.raw.estimate.toAmount), 18);

      const contributeHash = await (writeContractAsync as any)({
        address: LAUNCHPAD_FACTORY_ADDRESS,
        abi: LAUNCHPAD_FACTORY_ABI,
        functionName: 'contribute',
        args: [BigInt(projectId)],
        value: BigInt(q.raw.estimate.toAmountMin || q.raw.estimate.toAmount),
      });

      setTxHash(contributeHash);
      await publicClient.waitForTransactionReceipt({ hash: contributeHash });

      setStep('done');
      return contributeHash;
    } catch (err: any) {
      const msg = err?.shortMessage || err?.message || 'USDT contribution failed';
      setError(msg);
      setStep('error');
      return null;
    }
  }, [quote, address, publicClient, writeContractAsync, sendTransactionAsync]);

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
    isActive: step !== 'idle' && step !== 'done' && step !== 'error',
  };
}
