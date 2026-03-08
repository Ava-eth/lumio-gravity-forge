/**
 * useUsdtContribute — One-click USDT→G swap + presale contribution
 *
 * Flow:
 *   1. User enters USDT amount to spend
 *   2. Get LI.FI quote for USDT → native G on Gravity Chain (single direct quote)
 *   3. Approve USDT spend to LI.FI router (if needed)
 *   4. Execute swap via LI.FI
 *   5. Wait for swap tx confirmation
 *   6. Auto-contribute received G to presale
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
  /** Minimum G after slippage */
  minG: string;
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
   * @param usdtAmount The USDT amount to spend (e.g. "50")
   */
  const fetchQuote = useCallback(async (usdtAmount: string): Promise<UsdtQuoteInfo | null> => {
    if (!address || !usdtAmount || parseFloat(usdtAmount) <= 0) return null;

    setStep('quoting');
    setError(null);

    try {
      const fromAmountRaw = parseUnits(usdtAmount, USDT_DECIMALS).toString();

      const quoteResponse = await getBridgeQuote({
        fromChainId: gravityChain.id,
        toChainId: gravityChain.id,
        fromToken: USDT_ADDRESS_GRAVITY,
        toToken: NATIVE_G,
        fromAmount: fromAmountRaw,
        fromAddress: address,
        slippage: 0.01,
      });

      const estimatedG = formatUnits(BigInt(quoteResponse.estimate.toAmount), 18);
      const minG = formatUnits(BigInt(quoteResponse.estimate.toAmountMin || quoteResponse.estimate.toAmount), 18);
      const gasCosts = quoteResponse.estimate.gasCosts || [];
      const totalGasCostUSD = gasCosts.reduce((sum, g) => sum + parseFloat(g.amountUSD || '0'), 0);

      const quoteInfo: UsdtQuoteInfo = {
        usdtAmount,
        estimatedG: parseFloat(estimatedG).toFixed(4),
        minG: parseFloat(minG).toFixed(4),
        netG: (parseFloat(estimatedG) * 0.9).toFixed(4), // 10% platform fee
        executionDuration: quoteResponse.estimate.executionDuration,
        gasCostUSD: totalGasCostUSD.toFixed(2),
        raw: quoteResponse,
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
      const gToContribute = BigInt(q.raw.estimate.toAmountMin || q.raw.estimate.toAmount);

      const contributeHash = await (writeContractAsync as any)({
        address: LAUNCHPAD_FACTORY_ADDRESS,
        abi: LAUNCHPAD_FACTORY_ABI,
        functionName: 'contribute',
        args: [BigInt(projectId)],
        value: gToContribute,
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
