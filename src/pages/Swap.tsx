/**
 * Swap Page â€” Lumio DEX Aggregator
 *
 * Clean Uniswap-like UI with:
 *   - Auto-discovered tokens on both Gravity + Base
 *   - Token search modal with import-by-address
 *   - 1% platform fee (0.7% for NFT holders)
 *   - Uniswap Trading API routing on Base (deep liquidity)
 *   - On-chain DEX routing on Gravity (DegenSwap)
 *   - Slippage settings, route visualization, gas estimates
 */

import { useState, useEffect, useMemo, useCallback } from 'react';
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { parseUnits, formatUnits, zeroAddress } from 'viem';
import { Link, useSearchParams } from 'react-router-dom';
import { Navbar } from '@/components/layout/navbar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import {
  ArrowDownUp,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Zap,
  Shield,
  ArrowDown,
  Settings2,
  Globe,
  ChevronDown,
  Droplets,
  Info,
} from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import {
  SWAP_AGGREGATOR_ABI,
  V3_FEE_TIERS,
  getSwapAggregatorAddress,
} from '@/config/swap-aggregator';
import { gravityChain, baseChain } from '@/config/chains';
import { NetworkSwitcher } from '@/components/ui/network-switcher';
import {
  getSwapQuoteForAggregator,
  isUniswapApiAvailable,
} from '@/services/uniswapApi';
import { TokenSelectorModal } from '@/components/swap/TokenSelectorModal';
import { useTokenList, useTokenBalance } from '@/hooks/useTokenList';
import type { DiscoveredToken } from '@/services/tokenDiscovery';
import { BridgePanel } from '@/components/swap/BridgePanel';
import { EarnPanel } from '@/components/swap/EarnPanel';
import { VaultsPanel } from '@/components/swap/VaultsPanel';

// â”€â”€ Constants â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const SLIPPAGE_OPTIONS = [
  { label: '0.5%', value: 50 },
  { label: '1%', value: 100 },
  { label: '2%', value: 200 },
  { label: '5%', value: 500 },
];

const NATIVE_ADDRESS = '0x0000000000000000000000000000000000000000';

// â”€â”€ TokenButton (clickable token chip) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function TokenButton({
  token,
  onClick,
  placeholder = 'Select token',
}: {
  token: DiscoveredToken | null;
  onClick: () => void;
  placeholder?: string;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex items-center gap-2 px-3 py-2 rounded-2xl font-medium text-sm transition-all shrink-0',
        token
          ? 'bg-muted/60 hover:bg-muted border border-border/40 hover:border-border'
          : 'bg-lumio-primary text-white hover:bg-lumio-primary/90 shadow-md'
      )}
    >
      {token ? (
        <>
          {token.logoURI ? (
            <img src={token.logoURI} alt="" className="h-5 w-5 rounded-full" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
          ) : (
            <div className="h-5 w-5 rounded-full bg-muted flex items-center justify-center text-[10px] font-bold">
              {token.symbol.slice(0, 2)}
            </div>
          )}
          <span>{token.symbol}</span>
        </>
      ) : (
        <span>{placeholder}</span>
      )}
      <ChevronDown className="h-3.5 w-3.5 opacity-60" />
    </button>
  );
}

// â”€â”€ Main Swap Component â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export default function Swap() {
  const { address, isConnected, chain } = useAccount();
  const { toast } = useToast();
  const chainId = chain?.id ?? gravityChain.id;

  // â”€â”€ Token List â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const { allTokens, nativeToken, findToken } = useTokenList();

  // â”€â”€ State â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const [tokenIn, setTokenIn] = useState<DiscoveredToken | null>(null);
  const [tokenOut, setTokenOut] = useState<DiscoveredToken | null>(null);
  const [amountIn, setAmountIn] = useState('');
  const [slippageBps, setSlippageBps] = useState(100);
  const [showSettings, setShowSettings] = useState(false);
  const [selectedDexId, setSelectedDexId] = useState<number>(1);
  const [v3Fee, setV3Fee] = useState<number>(3000);

  // â”€â”€ Mode (Swap / Bridge) with flip animation â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState<'swap' | 'bridge'>(searchParams.get('mode') === 'bridge' ? 'bridge' : 'swap');
  const [visibleMode, setVisibleMode] = useState<'swap' | 'bridge'>(searchParams.get('mode') === 'bridge' ? 'bridge' : 'swap');
  const [isFlipping, setIsFlipping] = useState(false);

  const toggleMode = useCallback((newMode: 'swap' | 'bridge') => {
    if (newMode === mode || isFlipping) return;
    setMode(newMode);
    setIsFlipping(true);
    setTimeout(() => {
      setVisibleMode(newMode);
      setIsFlipping(false);
    }, 300);
  }, [mode, isFlipping]);

  // Token selector modal
  const [selectorOpen, setSelectorOpen] = useState(false);
  const [selectorSide, setSelectorSide] = useState<'in' | 'out'>('in');

  // Uniswap API state
  const [uniswapQuote, setUniswapQuote] = useState<{
    expectedOutput: bigint;
    feeAmount: bigint;
    swapAmount: bigint;
    routerAddress: string;
    routerCalldata: string;
    routerValue: string;
    route: string;
    routing: string;
    gasEstimateUSD: string;
  } | null>(null);
  const [isQuotingUniswap, setIsQuotingUniswap] = useState(false);
  const useUniswapApi = chainId === baseChain.id && isUniswapApiAvailable();

  const aggregatorAddress = getSwapAggregatorAddress(chainId);

  // Set defaults when chain/tokens change
  useEffect(() => {
    if (allTokens.length > 0) {
      const native = nativeToken;
      const secondToken = allTokens.find(t => !t.isNative && t.verified);
      setTokenIn(native ?? allTokens[0]);
      setTokenOut(secondToken ?? (allTokens.length > 1 ? allTokens[1] : null));
      setAmountIn('');
      setUniswapQuote(null);
    }
  }, [chainId, allTokens.length]);

  // â”€â”€ Balances â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const { formatted: balanceIn } = useTokenBalance(tokenIn, address);
  const { formatted: balanceOut } = useTokenBalance(tokenOut, address);

  // â”€â”€ Parsed Amount â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const parsedAmountIn = useMemo(() => {
    if (!amountIn || !tokenIn || isNaN(Number(amountIn))) return BigInt(0);
    try {
      return parseUnits(amountIn, tokenIn.decimals);
    } catch {
      return BigInt(0);
    }
  }, [amountIn, tokenIn]);

  // â”€â”€ On-Chain Quote (Gravity / fallback) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const tokenInAddr = tokenIn?.isNative ? zeroAddress : (tokenIn?.address ?? zeroAddress);
  const tokenOutAddr = tokenOut?.isNative ? zeroAddress : (tokenOut?.address ?? zeroAddress);

  const { data: quoteData } = useReadContract({
    address: aggregatorAddress as `0x${string}`,
    abi: SWAP_AGGREGATOR_ABI,
    functionName: 'getQuote',
    args: [
      tokenInAddr as `0x${string}`,
      tokenOutAddr as `0x${string}`,
      parsedAmountIn,
      BigInt(selectedDexId),
      v3Fee,
      (address ?? zeroAddress) as `0x${string}`,
    ],
    query: {
      enabled: !!aggregatorAddress && parsedAmountIn > BigInt(0) && !!tokenIn && !!tokenOut && !useUniswapApi,
      refetchInterval: 12000,
    },
  });

  const onChainQuoteOut = quoteData?.[0] ?? BigInt(0);
  const onChainFee = quoteData?.[1] ?? BigInt(0);

  // â”€â”€ User Fee Tier â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const { data: userFeeBps } = useReadContract({
    address: aggregatorAddress as `0x${string}`,
    abi: SWAP_AGGREGATOR_ABI,
    functionName: 'getUserFee',
    args: [(address ?? zeroAddress) as `0x${string}`],
    query: { enabled: !!aggregatorAddress && !!address },
  });

  const { data: isDiscountUser } = useReadContract({
    address: aggregatorAddress as `0x${string}`,
    abi: SWAP_AGGREGATOR_ABI,
    functionName: 'isDiscountEligible',
    args: [(address ?? zeroAddress) as `0x${string}`],
    query: { enabled: !!aggregatorAddress && !!address },
  });

  // â”€â”€ Uniswap API Quote (Base) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  useEffect(() => {
    if (!useUniswapApi || parsedAmountIn <= BigInt(0) || !tokenIn || !tokenOut || !aggregatorAddress) {
      setUniswapQuote(null);
      return;
    }

    let cancelled = false;

    const fetchQuote = async () => {
      setIsQuotingUniswap(true);
      try {
        const tIn = tokenIn.isNative ? null : tokenIn.address;
        const tOut = tokenOut.isNative ? null : tokenOut.address;

        const result = await getSwapQuoteForAggregator({
          tokenIn: tIn,
          tokenOut: tOut,
          amountIn: parsedAmountIn,
          chainId,
          userFeeBps: Number(userFeeBps ?? 100),
          aggregatorAddress,
          slippageBps,
        });

        if (cancelled) return;

        if (result) {
          setUniswapQuote({
            expectedOutput: result.expectedOutput,
            feeAmount: result.feeAmount,
            swapAmount: result.swapAmount,
            routerAddress: result.routerAddress,
            routerCalldata: result.routerCalldata,
            routerValue: result.routerValue,
            route: result.route,
            routing: result.quote.routing,
            gasEstimateUSD: result.quote.quote.gasUseEstimateUSD ?? '0',
          });
        } else {
          setUniswapQuote(null);
        }
      } catch (err) {
        if (!cancelled) {
          console.error('Uniswap quote error:', err);
          setUniswapQuote(null);
        }
      } finally {
        if (!cancelled) setIsQuotingUniswap(false);
      }
    };

    const timer = setTimeout(fetchQuote, 400);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [useUniswapApi, parsedAmountIn, tokenIn, tokenOut, chainId, userFeeBps, aggregatorAddress, slippageBps]);

  // â”€â”€ Effective Values â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const quoteOut = useUniswapApi && uniswapQuote ? uniswapQuote.expectedOutput : onChainQuoteOut;
  const feeAmount = useUniswapApi && uniswapQuote ? uniswapQuote.feeAmount : onChainFee;

  const minAmountOut = useMemo(() => {
    if (quoteOut === BigInt(0)) return BigInt(0);
    return quoteOut - (quoteOut * BigInt(slippageBps)) / BigInt(10000);
  }, [quoteOut, slippageBps]);

  // â”€â”€ Stats â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const { data: statsData } = useReadContract({
    address: aggregatorAddress as `0x${string}`,
    abi: SWAP_AGGREGATOR_ABI,
    functionName: 'getStats',
    query: { enabled: !!aggregatorAddress },
  });

  // â”€â”€ DEXes (for Gravity on-chain routing) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const { data: dexesData } = useReadContract({
    address: aggregatorAddress as `0x${string}`,
    abi: SWAP_AGGREGATOR_ABI,
    functionName: 'getAllDEXes',
    query: { enabled: !!aggregatorAddress && !useUniswapApi },
  });

  const registeredDexes = useMemo(() => {
    if (!dexesData) return [];
    const [configs, ids] = dexesData as [any[], bigint[]];
    return configs.map((c: any, i: number) => ({
      id: Number(ids[i]),
      name: c.name,
      router: c.router,
      dexType: c.dexType,
      active: c.active,
    }));
  }, [dexesData]);

  // â”€â”€ Swap Execution â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const { writeContract, data: swapHash, isPending: isSwapping } = useWriteContract();
  const { isLoading: isConfirming, isSuccess: isSwapSuccess } = useWaitForTransactionReceipt({ hash: swapHash });

  useEffect(() => {
    if (isSwapSuccess) {
      toast({ title: 'Swap Complete', description: `Swapped ${amountIn} ${tokenIn?.symbol} for ${tokenOut?.symbol}` });
      setAmountIn('');
      setUniswapQuote(null);
    }
  }, [isSwapSuccess]);

  const handleSwap = useCallback(() => {
    if (!aggregatorAddress || !tokenIn || !tokenOut || parsedAmountIn === BigInt(0)) return;
    const isNativeIn = tokenIn.isNative;

    // Uniswap API route (Base)
    if (useUniswapApi && uniswapQuote) {
      writeContract({
        address: aggregatorAddress as `0x${string}`,
        abi: SWAP_AGGREGATOR_ABI,
        functionName: 'swapViaRouter',
        args: [
          (tokenIn.isNative ? zeroAddress : tokenIn.address) as `0x${string}`,
          parsedAmountIn,
          (tokenOut.isNative ? zeroAddress : tokenOut.address) as `0x${string}`,
          minAmountOut,
          uniswapQuote.routerAddress as `0x${string}`,
          uniswapQuote.routerCalldata as `0x${string}`,
          BigInt(uniswapQuote.routerValue || '0'),
          zeroAddress,
        ],
        value: isNativeIn ? parsedAmountIn : BigInt(0),
      } as any);
      return;
    }

    // On-chain route (Gravity)
    writeContract({
      address: aggregatorAddress as `0x${string}`,
      abi: SWAP_AGGREGATOR_ABI,
      functionName: 'swap',
      args: [
        {
          tokenIn: (tokenIn.isNative ? zeroAddress : tokenIn.address) as `0x${string}`,
          tokenOut: (tokenOut.isNative ? zeroAddress : tokenOut.address) as `0x${string}`,
          amountIn: parsedAmountIn,
          minAmountOut,
          dexId: BigInt(selectedDexId),
          v3PoolFee: v3Fee,
        },
        zeroAddress,
      ],
      value: isNativeIn ? parsedAmountIn : BigInt(0),
    } as any);
  }, [aggregatorAddress, tokenIn, tokenOut, parsedAmountIn, minAmountOut, selectedDexId, v3Fee, writeContract, useUniswapApi, uniswapQuote]);

  // â”€â”€ Helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const handleFlip = () => {
    setTokenIn(tokenOut);
    setTokenOut(tokenIn);
    setAmountIn('');
    setUniswapQuote(null);
  };

  const openSelector = (side: 'in' | 'out') => {
    setSelectorSide(side);
    setSelectorOpen(true);
  };

  const handleTokenSelected = (token: DiscoveredToken) => {
    if (selectorSide === 'in') {
      if (tokenOut && token.address.toLowerCase() === tokenOut.address.toLowerCase()) handleFlip();
      else { setTokenIn(token); setAmountIn(''); setUniswapQuote(null); }
    } else {
      if (tokenIn && token.address.toLowerCase() === tokenIn.address.toLowerCase()) handleFlip();
      else { setTokenOut(token); setUniswapQuote(null); }
    }
  };

  const handleMaxBalance = () => {
    if (balanceIn) setAmountIn(balanceIn);
  };

  // â”€â”€ Chain Info â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const chainName = chainId === baseChain.id ? 'Base' : 'Gravity';
  const isDeployed = !!aggregatorAddress;
  const displayFee = userFeeBps ? `${Number(userFeeBps) / 100}%` : '1%';

  // â”€â”€ Rate â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const rate = useMemo(() => {
    if (!tokenIn || !tokenOut || quoteOut === BigInt(0) || parsedAmountIn === BigInt(0)) return null;
    const outNum = Number(formatUnits(quoteOut, tokenOut.decimals));
    const inNum = Number(formatUnits(parsedAmountIn, tokenIn.decimals));
    if (inNum === 0) return null;
    return outNum / inNum;
  }, [quoteOut, parsedAmountIn, tokenIn, tokenOut]);

  // â”€â”€ Render â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  // â"€â"€ Active Mode â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€
  const [activeMode, setActiveMode] = useState<'swap' | 'earn' | 'vaults'>('swap');

  const navItems = [
    { id: 'swap' as const, icon: ArrowDownUp, label: 'Swap / Bridge' },
    { id: 'earn' as const, icon: Droplets, label: 'Lumio Earn' },
    { id: 'vaults' as const, icon: Shield, label: 'Vaults' },
  ];

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <main className={cn("container mx-auto px-4 pt-6 pb-20", (activeMode === 'earn' || activeMode === 'vaults') ? 'max-w-[960px]' : 'max-w-[560px]')}>
        {/* Icon nav rail */}
        <div className="flex items-center justify-center gap-1 mb-5">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveMode(item.id)}
              className={cn(
                'group relative flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-200',
                activeMode === item.id
                  ? 'bg-primary/10 text-primary border border-primary/20'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/40'
              )}
            >
              <item.icon className={cn(
                'w-4 h-4 transition-colors',
                activeMode === item.id ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground'
              )} />
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        {/* Content */}
        {activeMode === 'swap' && <BridgePanel />}
        {activeMode === 'earn' && <EarnPanel />}
        {activeMode === 'vaults' && <VaultsPanel />}
      </main>
    </div>
  );
}
