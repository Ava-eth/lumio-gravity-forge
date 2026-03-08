/**
 * useBaseCrossChainContribute — Cross-chain presale contribution from Base
 *
 * Flow:
 *   1. User is on Base, picks token (ETH / USDC / G)
 *   2. Fetch LI.FI quote: Base token → native G on Gravity (cross-chain)
 *   3. Approve ERC20 spend to LI.FI router (if not native ETH)
 *   4. Execute bridge+swap via LI.FI (user signs on Base)
 *   5. Poll LI.FI status until bridge is DONE → G arrives on Gravity
 *   6. Switch user to Gravity network
 *   7. Auto-contribute received G to presale
 */

import { useState, useCallback, useRef } from 'react';
import {
  useAccount,
  usePublicClient,
  useWriteContract,
  useSendTransaction,
  useSwitchChain,
  useBalance,
} from 'wagmi';
import { parseUnits, formatUnits, type Hex, erc20Abi } from 'viem';
import { getBridgeQuote, getBridgeStatus, type BridgeQuoteResponse } from '@/services/bridgeApi';
import { LAUNCHPAD_FACTORY_ADDRESS, LAUNCHPAD_FACTORY_ABI } from '@/hooks/useLaunchpadFactory';
import { gravityChain, baseChain, TOKEN_ADDRESSES } from '@/config/chains';

// Base tokens
const NATIVE_ADDRESS = '0x0000000000000000000000000000000000000000';
const NATIVE_G_GRAVITY = '0x0000000000000000000000000000000000000000';

export interface BaseToken {
  symbol: string;
  name: string;
  address: string;
  decimals: number;
  icon?: string;
}

export const BASE_CONTRIBUTE_TOKENS: BaseToken[] = [
  {
    symbol: 'ETH',
    name: 'Ether',
    address: NATIVE_ADDRESS,
    decimals: 18,
    icon: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png',
  },
  {
    symbol: 'USDC',
    name: 'USD Coin',
    address: TOKEN_ADDRESSES[baseChain.id].USDC!,
    decimals: 6,
    icon: 'https://assets.coingecko.com/coins/images/6319/small/usdc.png',
  },
  {
    symbol: 'G',
    name: 'Gravity Token',
    address: TOKEN_ADDRESSES[baseChain.id].G_TOKEN!,
    decimals: 18,
    icon: '', // Will use gravity-logo.png in the component
  },
];

export type BaseCrossChainStep =
  | 'idle'
  | 'quoting'
  | 'approving'
  | 'bridging'
  | 'waiting_bridge'
  | 'switching_chain'
  | 'contributing'
  | 'done'
  | 'error';

export interface BaseCrossChainQuote {
  /** Selected token amount user will spend (formatted) */
  fromAmount: string;
  fromSymbol: string;
  /** Estimated G received on Gravity (formatted) */
  estimatedG: string;
  /** Estimated execution time in seconds */
  executionDuration: number;
  /** Gas cost in USD */
  gasCostUSD: string;
  /** Full LI.FI quote */
  raw: BridgeQuoteResponse;
}

const POLL_INTERVAL = 5000; // 5s
const MAX_POLL_TIME = 600000; // 10 minutes max

export function useBaseCrossChainContribute() {
  const { address, chainId } = useAccount();
  const publicClient = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const { sendTransactionAsync } = useSendTransaction();
  const { switchChainAsync } = useSwitchChain();

  const [step, setStep] = useState<BaseCrossChainStep>('idle');
  const [error, setError] = useState<string | null>(null);
  const [quote, setQuote] = useState<BaseCrossChainQuote | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [bridgeStatus, setBridgeStatus] = useState<string>('');
  const abortRef = useRef(false);

  /**
   * Fetch a LI.FI cross-chain quote: Base token → native G on Gravity
   */
  const fetchQuote = useCallback(
    async (gAmount: string, token: BaseToken): Promise<BaseCrossChainQuote | null> => {
      if (!address || !gAmount || parseFloat(gAmount) <= 0) return null;

      setStep('quoting');
      setError(null);

      try {
        // First, get rate with a test quote to determine how much Base token is needed
        const isNative = token.address === NATIVE_ADDRESS;
        const testAmount = parseUnits(isNative ? '0.01' : '100', token.decimals).toString();

        const testQuote = await getBridgeQuote({
          fromChainId: baseChain.id,
          toChainId: gravityChain.id,
          fromToken: token.address,
          toToken: NATIVE_G_GRAVITY,
          fromAmount: testAmount,
          fromAddress: address,
          slippage: 0.01,
        });

        const testGOutput = parseFloat(formatUnits(BigInt(testQuote.estimate.toAmount), 18));
        const testInput = parseFloat(formatUnits(BigInt(testAmount), token.decimals));
        const gPerToken = testGOutput / testInput;

        if (gPerToken <= 0) {
          throw new Error(`Could not determine ${token.symbol}/G exchange rate`);
        }

        // Calculate token amount needed (with 2% buffer)
        const desiredG = parseFloat(gAmount);
        const tokenNeeded = (desiredG / gPerToken) * 1.02;
        const tokenAmountRaw = parseUnits(
          tokenNeeded.toFixed(token.decimals),
          token.decimals
        );

        // Get actual quote
        const actualQuote = await getBridgeQuote({
          fromChainId: baseChain.id,
          toChainId: gravityChain.id,
          fromToken: token.address,
          toToken: NATIVE_G_GRAVITY,
          fromAmount: tokenAmountRaw.toString(),
          fromAddress: address,
          slippage: 0.01,
        });

        const estimatedG = formatUnits(BigInt(actualQuote.estimate.toAmount), 18);
        const gasCosts = actualQuote.estimate.gasCosts || [];
        const totalGasCostUSD = gasCosts.reduce(
          (sum, g) => sum + parseFloat(g.amountUSD || '0'),
          0
        );

        const quoteInfo: BaseCrossChainQuote = {
          fromAmount: tokenNeeded.toFixed(token.decimals > 6 ? 6 : token.decimals),
          fromSymbol: token.symbol,
          estimatedG: parseFloat(estimatedG).toFixed(4),
          executionDuration: actualQuote.estimate.executionDuration,
          gasCostUSD: totalGasCostUSD.toFixed(2),
          raw: actualQuote,
        };

        setQuote(quoteInfo);
        setStep('idle');
        return quoteInfo;
      } catch (err: any) {
        const msg = err?.message || 'Failed to get cross-chain quote';
        setError(msg);
        setStep('error');
        return null;
      }
    },
    [address]
  );

  /**
   * Poll LI.FI for bridge status until DONE
   */
  const pollBridgeStatus = useCallback(
    async (txHash: string): Promise<boolean> => {
      const startTime = Date.now();

      while (Date.now() - startTime < MAX_POLL_TIME) {
        if (abortRef.current) return false;

        try {
          const status = await getBridgeStatus({
            txHash,
            fromChain: baseChain.id,
            toChain: gravityChain.id,
          });

          setBridgeStatus(status.substatusMessage || status.status);

          if (status.status === 'DONE') return true;
          if (status.status === 'FAILED') {
            throw new Error(status.substatusMessage || 'Bridge transaction failed');
          }
        } catch (err: any) {
          // Status endpoint may return NOT_FOUND initially, keep polling
          if (!err?.message?.includes('failed')) {
            setBridgeStatus('Waiting for bridge confirmation...');
          } else {
            throw err;
          }
        }

        await new Promise((r) => setTimeout(r, POLL_INTERVAL));
      }

      throw new Error('Bridge timed out after 10 minutes');
    },
    []
  );

  /**
   * Execute the full cross-chain flow: approve → bridge → wait → switch → contribute
   */
  const execute = useCallback(
    async (
      projectId: number,
      token: BaseToken,
      quoteToUse?: BaseCrossChainQuote | null
    ) => {
      const q = quoteToUse || quote;
      if (!q || !address || !sendTransactionAsync) {
        setError('Missing required data');
        return null;
      }

      abortRef.current = false;
      setError(null);

      try {
        // Step 1: Approve ERC20 (if not native ETH)
        const isNative = token.address === NATIVE_ADDRESS;
        if (!isNative) {
          setStep('approving');
          const approvalAddress = q.raw.estimate.approvalAddress;
          if (approvalAddress && writeContractAsync) {
            const tokenAmountRaw = parseUnits(q.fromAmount, token.decimals);

            // We need a public client on Base to check allowance
            // For now, just approve — wagmi handles chain context
            const approveTx = await (writeContractAsync as any)({
              address: token.address as `0x${string}`,
              abi: erc20Abi,
              functionName: 'approve',
              args: [approvalAddress as `0x${string}`, tokenAmountRaw],
              chainId: baseChain.id,
            });

            // Wait for approval confirmation on Base
            // We can't use publicClient here as it might be on wrong chain
            // Just wait a bit for the tx to propagate
            await new Promise((r) => setTimeout(r, 5000));
          }
        }

        if (abortRef.current) return null;

        // Step 2: Execute bridge transaction on Base
        setStep('bridging');
        const txReq = q.raw.transactionRequest;
        if (!txReq) throw new Error('No transaction data in quote');

        const bridgeTxHash = await sendTransactionAsync({
          to: txReq.to as `0x${string}`,
          data: txReq.data as Hex,
          value: BigInt(txReq.value || '0'),
          gas: txReq.gasLimit ? BigInt(txReq.gasLimit) : undefined,
          chainId: baseChain.id,
        });

        setTxHash(bridgeTxHash);

        // Step 3: Poll for bridge completion
        setStep('waiting_bridge');
        setBridgeStatus('Bridge initiated, waiting for confirmation...');
        const bridgeComplete = await pollBridgeStatus(bridgeTxHash);
        if (!bridgeComplete || abortRef.current) return null;

        // Step 4: Switch to Gravity chain
        setStep('switching_chain');
        if (switchChainAsync) {
          await switchChainAsync({ chainId: gravityChain.id });
          // Small delay for chain switch to settle
          await new Promise((r) => setTimeout(r, 2000));
        }

        if (abortRef.current) return null;

        // Step 5: Contribute to presale with received G
        setStep('contributing');
        const gAmount = BigInt(q.raw.estimate.toAmountMin || q.raw.estimate.toAmount);

        const contributeHash = await (writeContractAsync as any)({
          address: LAUNCHPAD_FACTORY_ADDRESS,
          abi: LAUNCHPAD_FACTORY_ABI,
          functionName: 'contribute',
          args: [BigInt(projectId)],
          value: gAmount,
          chainId: gravityChain.id,
        });

        setTxHash(contributeHash);

        setStep('done');
        return contributeHash;
      } catch (err: any) {
        const msg =
          err?.shortMessage || err?.message || 'Cross-chain contribution failed';
        setError(msg);
        setStep('error');
        return null;
      }
    },
    [quote, address, writeContractAsync, sendTransactionAsync, switchChainAsync, pollBridgeStatus]
  );

  const reset = useCallback(() => {
    abortRef.current = true;
    setStep('idle');
    setError(null);
    setQuote(null);
    setTxHash(null);
    setBridgeStatus('');
  }, []);

  return {
    step,
    error,
    quote,
    txHash,
    bridgeStatus,
    fetchQuote,
    execute,
    reset,
    isActive: !['idle', 'done', 'error'].includes(step),
  };
}
