/**
 * useBaseCrossChainContribute — Cross-chain presale contribution from Base
 *
 * Flow:
 *   1. User is on Base, picks token (ETH / USDC / G) and enters token amount
 *   2. Fetch LI.FI quote: Base token → native G on Gravity (single direct quote)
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
  /** Token amount user will spend (formatted) */
  fromAmount: string;
  fromSymbol: string;
  /** Estimated G received on Gravity (formatted) */
  estimatedG: string;
  /** Minimum G received (after slippage) */
  minG: string;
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
   * @param tokenAmount Amount of source token to spend (e.g. "0.01" ETH or "50" USDC)
   * @param token The selected Base token
   */
  const fetchQuote = useCallback(
    async (tokenAmount: string, token: BaseToken): Promise<BaseCrossChainQuote | null> => {
      if (!address || !tokenAmount || parseFloat(tokenAmount) <= 0) return null;

      setStep('quoting');
      setError(null);

      try {
        const fromAmountRaw = parseUnits(tokenAmount, token.decimals).toString();

        const quoteResponse = await getBridgeQuote({
          fromChainId: baseChain.id,
          toChainId: gravityChain.id,
          fromToken: token.address,
          toToken: NATIVE_G_GRAVITY,
          fromAmount: fromAmountRaw,
          fromAddress: address,
          slippage: 0.01,
        });

        const estimatedG = formatUnits(BigInt(quoteResponse.estimate.toAmount), 18);
        const minG = formatUnits(BigInt(quoteResponse.estimate.toAmountMin || quoteResponse.estimate.toAmount), 18);
        const gasCosts = quoteResponse.estimate.gasCosts || [];
        const totalGasCostUSD = gasCosts.reduce(
          (sum, g) => sum + parseFloat(g.amountUSD || '0'),
          0
        );

        const quoteInfo: BaseCrossChainQuote = {
          fromAmount: tokenAmount,
          fromSymbol: token.symbol,
          estimatedG: parseFloat(estimatedG).toFixed(4),
          minG: parseFloat(minG).toFixed(4),
          executionDuration: quoteResponse.estimate.executionDuration,
          gasCostUSD: totalGasCostUSD.toFixed(2),
          raw: quoteResponse,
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

            const approveTx = await (writeContractAsync as any)({
              address: token.address as `0x${string}`,
              abi: erc20Abi,
              functionName: 'approve',
              args: [approvalAddress as `0x${string}`, tokenAmountRaw],
              chainId: baseChain.id,
            });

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
