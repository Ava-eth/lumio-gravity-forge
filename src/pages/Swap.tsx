/**
 * Swap Page — Lumio DEX Aggregator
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

// ── Constants ─────────────────────────────────────────────────────

const SLIPPAGE_OPTIONS = [
  { label: '0.5%', value: 50 },
  { label: '1%', value: 100 },
  { label: '2%', value: 200 },
  { label: '5%', value: 500 },
];

const NATIVE_ADDRESS = '0x0000000000000000000000000000000000000000';

// ── TokenButton (clickable token chip) ────────────────────────────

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

// ── Main Swap Component ───────────────────────────────────────────

export default function Swap() {
  const { address, isConnected, chain } = useAccount();
  const { toast } = useToast();
  const chainId = chain?.id ?? gravityChain.id;

  // ── Token List ──────────────────────────────────────────────────
  const { allTokens, nativeToken, findToken } = useTokenList();

  // ── State ───────────────────────────────────────────────────────
  const [tokenIn, setTokenIn] = useState<DiscoveredToken | null>(null);
  const [tokenOut, setTokenOut] = useState<DiscoveredToken | null>(null);
  const [amountIn, setAmountIn] = useState('');
  const [slippageBps, setSlippageBps] = useState(100);
  const [showSettings, setShowSettings] = useState(false);
  const [selectedDexId, setSelectedDexId] = useState<number>(1);
  const [v3Fee, setV3Fee] = useState<number>(3000);

  // ── Mode (Swap / Bridge) with flip animation ───────────────────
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

  // ── Balances ────────────────────────────────────────────────────
  const { formatted: balanceIn } = useTokenBalance(tokenIn, address);
  const { formatted: balanceOut } = useTokenBalance(tokenOut, address);

  // ── Parsed Amount ───────────────────────────────────────────────
  const parsedAmountIn = useMemo(() => {
    if (!amountIn || !tokenIn || isNaN(Number(amountIn))) return BigInt(0);
    try {
      return parseUnits(amountIn, tokenIn.decimals);
    } catch {
      return BigInt(0);
    }
  }, [amountIn, tokenIn]);

  // ── On-Chain Quote (Gravity / fallback) ─────────────────────────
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

  // ── User Fee Tier ───────────────────────────────────────────────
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

  // ── Uniswap API Quote (Base) ───────────────────────────────────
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

  // ── Effective Values ────────────────────────────────────────────
  const quoteOut = useUniswapApi && uniswapQuote ? uniswapQuote.expectedOutput : onChainQuoteOut;
  const feeAmount = useUniswapApi && uniswapQuote ? uniswapQuote.feeAmount : onChainFee;

  const minAmountOut = useMemo(() => {
    if (quoteOut === BigInt(0)) return BigInt(0);
    return quoteOut - (quoteOut * BigInt(slippageBps)) / BigInt(10000);
  }, [quoteOut, slippageBps]);

  // ── Stats ───────────────────────────────────────────────────────
  const { data: statsData } = useReadContract({
    address: aggregatorAddress as `0x${string}`,
    abi: SWAP_AGGREGATOR_ABI,
    functionName: 'getStats',
    query: { enabled: !!aggregatorAddress },
  });

  // ── DEXes (for Gravity on-chain routing) ────────────────────────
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

  // ── Swap Execution ──────────────────────────────────────────────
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
      });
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
    });
  }, [aggregatorAddress, tokenIn, tokenOut, parsedAmountIn, minAmountOut, selectedDexId, v3Fee, writeContract, useUniswapApi, uniswapQuote]);

  // ── Helpers ─────────────────────────────────────────────────────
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

  // ── Chain Info ──────────────────────────────────────────────────
  const chainName = chainId === baseChain.id ? 'Base' : 'Gravity';
  const isDeployed = !!aggregatorAddress;
  const displayFee = userFeeBps ? `${Number(userFeeBps) / 100}%` : '1%';

  // ── Rate ────────────────────────────────────────────────────────
  const rate = useMemo(() => {
    if (!tokenIn || !tokenOut || quoteOut === BigInt(0) || parsedAmountIn === BigInt(0)) return null;
    const outNum = Number(formatUnits(quoteOut, tokenOut.decimals));
    const inNum = Number(formatUnits(parsedAmountIn, tokenIn.decimals));
    if (inNum === 0) return null;
    return outNum / inNum;
  }, [quoteOut, parsedAmountIn, tokenIn, tokenOut]);

  // ── Render ──────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* Token Selector Modal */}
      <TokenSelectorModal
        open={selectorOpen}
        onClose={() => setSelectorOpen(false)}
        onSelect={handleTokenSelected}
        selectedToken={selectorSide === 'in' ? tokenIn : tokenOut}
        excludeAddress={selectorSide === 'in' ? tokenOut?.address : tokenIn?.address}
        title={selectorSide === 'in' ? 'You pay' : 'You receive'}
      />

      <main className="container max-w-[480px] mx-auto px-4 pt-6 pb-20">
        {/* ── Header Row ───────────────────────────────────────── */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="flex items-center bg-muted/40 rounded-xl p-0.5">
              <button
                onClick={() => toggleMode('swap')}
                className={cn(
                  'px-3.5 py-1.5 rounded-lg text-sm font-semibold transition-all',
                  mode === 'swap' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                Swap
              </button>
              <button
                onClick={() => toggleMode('bridge')}
                className={cn(
                  'px-3.5 py-1.5 rounded-lg text-sm font-semibold transition-all',
                  mode === 'bridge' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                Bridge
              </button>
            </div>
            <Link
              to="/liquidity"
              className="text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
            >
              <Droplets className="h-3.5 w-3.5" />
              Liquidity
            </Link>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setShowSettings(!showSettings)}
              className={cn(
                'h-8 w-8 rounded-lg flex items-center justify-center transition-colors',
                showSettings ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
              )}
            >
              <Settings2 className="h-4 w-4" />
            </button>
            <NetworkSwitcher />
          </div>
        </div>

        {/* Not deployed notice */}
        {visibleMode === 'swap' && !isDeployed && (
          <div className="mb-4 rounded-xl border border-yellow-500/30 bg-yellow-500/5 p-3 flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 text-yellow-500 shrink-0" />
            <p className="text-xs text-yellow-500">Swap is not yet deployed on {chainName}. Switch networks or check back soon.</p>
          </div>
        )}

        {/* ── Settings Panel ───────────────────────────────────── */}
        {visibleMode === 'swap' && showSettings && (
          <div className="mb-3 rounded-xl bg-muted/30 border border-border/30 p-3 space-y-3 animate-in fade-in-0 slide-in-from-top-2 duration-200">
            <div>
              <label className="text-xs text-muted-foreground mb-1.5 block font-medium">Slippage Tolerance</label>
              <div className="flex gap-1.5">
                {SLIPPAGE_OPTIONS.map((opt) => (
                  <Button
                    key={opt.value}
                    variant={slippageBps === opt.value ? 'default' : 'outline'}
                    size="sm"
                    className="text-xs h-7 px-3 rounded-lg"
                    onClick={() => setSlippageBps(opt.value)}
                  >
                    {opt.label}
                  </Button>
                ))}
              </div>
            </div>
            {useUniswapApi && (
              <div className="flex items-center gap-2 text-xs text-blue-400">
                <Globe className="h-3.5 w-3.5" />
                <span>Uniswap Trading API active &mdash; auto-routing across V2/V3/V4 + UniswapX</span>
              </div>
            )}
          </div>
        )}

        {/* ── Main Card (Swap <-> Bridge flip) ──────────────────── */}
        <div className="[perspective:1200px]">
          <div
            className="transition-all duration-300 ease-in-out"
            style={{
              transformStyle: 'preserve-3d',
              transform: isFlipping ? 'rotateY(90deg)' : 'rotateY(0deg)',
            }}
          >
            {visibleMode === 'swap' ? (
        <Card className="border-border/40 shadow-xl bg-card/90 backdrop-blur-sm rounded-2xl overflow-hidden">
          <CardContent className="p-3 space-y-1">

            {/* ── Token In ─────────────────────────────────────── */}
            <div className="rounded-2xl bg-muted/25 p-4 border border-border/20 hover:border-border/40 transition-colors">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-muted-foreground font-medium">You pay</span>
                {Number(balanceIn) > 0 && (
                  <button
                    className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                    onClick={handleMaxBalance}
                  >
                    Balance: {Number(balanceIn).toFixed(4)}
                    <span className="ml-1 text-lumio-primary font-medium">MAX</span>
                  </button>
                )}
              </div>
              <div className="flex items-center gap-3">
                <Input
                  type="text"
                  inputMode="decimal"
                  placeholder="0"
                  value={amountIn}
                  onChange={(e) => {
                    const val = e.target.value.replace(/[^0-9.]/g, '');
                    if (val.split('.').length <= 2) setAmountIn(val);
                  }}
                  className="border-0 bg-transparent text-3xl font-semibold p-0 h-auto focus-visible:ring-0 placeholder:text-muted-foreground/30 flex-1 min-w-0"
                />
                <TokenButton token={tokenIn} onClick={() => openSelector('in')} />
              </div>
            </div>

            {/* ── Flip Button ──────────────────────────────────── */}
            <div className="flex justify-center -my-3 relative z-10">
              <button
                onClick={handleFlip}
                className="h-9 w-9 rounded-xl bg-card border-[3px] border-background hover:border-lumio-primary/30 transition-all duration-200 flex items-center justify-center hover:rotate-180 shadow-sm"
              >
                <ArrowDown className="h-4 w-4 text-muted-foreground" />
              </button>
            </div>

            {/* ── Token Out ────────────────────────────────────── */}
            <div className="rounded-2xl bg-muted/25 p-4 border border-border/20 hover:border-border/40 transition-colors">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-muted-foreground font-medium">You receive</span>
                {Number(balanceOut) > 0 && (
                  <span className="text-xs text-muted-foreground">
                    Balance: {Number(balanceOut).toFixed(4)}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3">
                <div className="text-3xl font-semibold flex-1 min-w-0 truncate">
                  {isQuotingUniswap ? (
                    <span className="flex items-center gap-2 text-muted-foreground/50 text-2xl">
                      <Loader2 className="h-5 w-5 animate-spin" />
                    </span>
                  ) : quoteOut > BigInt(0) && tokenOut ? (
                    <span className="text-foreground">
                      {Number(formatUnits(quoteOut, tokenOut.decimals)).toFixed(6)}
                    </span>
                  ) : (
                    <span className="text-muted-foreground/30">0</span>
                  )}
                </div>
                <TokenButton token={tokenOut} onClick={() => openSelector('out')} />
              </div>
            </div>

            {/* ── Rate + Details ────────────────────────────────── */}
            {parsedAmountIn > BigInt(0) && tokenIn && tokenOut && (quoteOut > BigInt(0) || isQuotingUniswap) && (
              <div className="rounded-xl bg-muted/15 p-3 space-y-1.5 text-xs">
                {/* Uniswap badge */}
                {useUniswapApi && uniswapQuote && (
                  <div className="flex items-center gap-1.5 text-blue-400 pb-1.5 border-b border-border/15">
                    <Globe className="h-3 w-3" />
                    <span className="font-medium">
                      via Uniswap {uniswapQuote.routing === 'DUTCH_LIMIT' || uniswapQuote.routing === 'DUTCH_V2' ? 'X' : uniswapQuote.routing}
                    </span>
                    {uniswapQuote.gasEstimateUSD && Number(uniswapQuote.gasEstimateUSD) > 0 && (
                      <span className="ml-auto text-muted-foreground">~${Number(uniswapQuote.gasEstimateUSD).toFixed(2)} gas</span>
                    )}
                  </div>
                )}

                {/* Rate */}
                {rate && (
                  <div className="flex justify-between text-muted-foreground">
                    <span>Rate</span>
                    <span>1 {tokenIn.symbol} = {rate.toFixed(6)} {tokenOut.symbol}</span>
                  </div>
                )}

                {/* Fee */}
                <div className="flex justify-between text-muted-foreground">
                  <span>Platform Fee</span>
                  <span className="flex items-center gap-1">
                    {isDiscountUser && <Shield className="h-3 w-3 text-green-500" />}
                    {displayFee}
                    {feeAmount > BigInt(0) && tokenIn && (
                      <span className="text-foreground/50 ml-1">
                        ({Number(formatUnits(feeAmount, tokenIn.decimals)).toFixed(4)} {tokenIn.symbol})
                      </span>
                    )}
                  </span>
                </div>

                {/* Slippage */}
                <div className="flex justify-between text-muted-foreground">
                  <span>Slippage</span>
                  <span>{slippageBps / 100}%</span>
                </div>

                {/* Min received */}
                <div className="flex justify-between text-muted-foreground">
                  <span>Min. Received</span>
                  <span>
                    {minAmountOut > BigInt(0) && tokenOut
                      ? `${Number(formatUnits(minAmountOut, tokenOut.decimals)).toFixed(6)} ${tokenOut.symbol}`
                      : '—'}
                  </span>
                </div>

                {/* Route */}
                {useUniswapApi && uniswapQuote ? (
                  <div className="flex justify-between text-muted-foreground">
                    <span>Route</span>
                    <span className="text-right max-w-[60%] truncate flex items-center gap-1">
                      <Zap className="h-3 w-3 text-blue-400 shrink-0" />
                      <span className="truncate">{uniswapQuote.route}</span>
                    </span>
                  </div>
                ) : !useUniswapApi && registeredDexes.find(d => d.id === selectedDexId) ? (
                  <div className="flex justify-between text-muted-foreground">
                    <span>Route</span>
                    <span className="flex items-center gap-1">
                      <Zap className="h-3 w-3" />
                      {registeredDexes.find(d => d.id === selectedDexId)?.name}
                    </span>
                  </div>
                ) : null}
              </div>
            )}

            {/* ── Swap Button ──────────────────────────────────── */}
            <Button
              className="w-full h-14 text-base font-semibold rounded-2xl mt-1"
              size="lg"
              disabled={
                !isConnected ||
                !isDeployed ||
                !tokenIn ||
                !tokenOut ||
                parsedAmountIn === BigInt(0) ||
                isSwapping ||
                isConfirming ||
                isQuotingUniswap
              }
              onClick={handleSwap}
            >
              {!isConnected ? (
                'Connect Wallet'
              ) : !isDeployed ? (
                'Not Available on This Chain'
              ) : !tokenIn || !tokenOut ? (
                'Select Tokens'
              ) : parsedAmountIn === BigInt(0) ? (
                'Enter Amount'
              ) : isQuotingUniswap ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Getting best price...
                </span>
              ) : isSwapping || isConfirming ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {isConfirming ? 'Confirming...' : 'Swapping...'}
                </span>
              ) : (
                `Swap`
              )}
            </Button>

            {/* Success */}
            {isSwapSuccess && (
              <div className="flex items-center justify-center gap-2 text-sm text-green-500 animate-in fade-in-0 py-1">
                <CheckCircle2 className="h-4 w-4" />
                Swap confirmed!
              </div>
            )}
          </CardContent>
        </Card>
            ) : (
              <Card className="border-border/40 shadow-xl bg-card/90 backdrop-blur-sm rounded-2xl">
                <CardContent className="p-3">
                  <BridgePanel />
                </CardContent>
              </Card>
            )}
          </div>
        </div>

        {visibleMode === 'swap' && (<>
        {/* ── NFT Discount Banner ──────────────────────────────── */}
        {isDiscountUser && (
          <div className="mt-3 rounded-xl border border-green-500/20 bg-green-500/5 p-2.5 flex items-center gap-2">
            <Shield className="h-4 w-4 text-green-500 shrink-0" />
            <span className="text-xs text-green-500 font-medium">
              NFT Holder Discount Active — 0.7% fee (save 30%)
            </span>
          </div>
        )}

        {/* ── Stats ────────────────────────────────────────────── */}
        {isDeployed && statsData && (
          <div className="mt-3 rounded-xl border border-border/30 bg-card/50 p-3">
            <div className="flex items-center gap-1.5 mb-2">
              <Info className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-xs font-medium text-muted-foreground">Protocol Stats</span>
            </div>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div>
                <p className="text-base font-bold">{Number(formatUnits((statsData as any)[0] ?? BigInt(0), 18)).toFixed(2)}</p>
                <p className="text-[10px] text-muted-foreground">Volume</p>
              </div>
              <div>
                <p className="text-base font-bold">{Number(formatUnits((statsData as any)[1] ?? BigInt(0), 18)).toFixed(4)}</p>
                <p className="text-[10px] text-muted-foreground">Fees</p>
              </div>
              <div>
                <p className="text-base font-bold">{Number((statsData as any)[2] ?? 0)}</p>
                <p className="text-[10px] text-muted-foreground">DEXes</p>
              </div>
            </div>
          </div>
        )}

        {/* ── How It Works ─────────────────────────────────────── */}
        <div className="mt-3 rounded-xl border border-border/30 bg-card/50 p-3 space-y-2">
          <h3 className="text-xs font-semibold text-muted-foreground">How Lumio Swap Works</h3>
          <div className="space-y-1.5 text-[11px] text-muted-foreground">
            <div className="flex items-start gap-2">
              <Zap className="h-3 w-3 mt-0.5 text-lumio-primary shrink-0" />
              <span>
                {chainId === baseChain.id
                  ? "Routes via Uniswap's deep liquidity (V2/V3/V4 + UniswapX) for best execution on Base."
                  : 'Routes through DegenSwap for best execution on Gravity.'}
              </span>
            </div>
            <div className="flex items-start gap-2">
              <Shield className="h-3 w-3 mt-0.5 text-green-500 shrink-0" />
              <span>NFT holders get a reduced 0.7% fee (vs 1% standard). Hold any Lumio collection NFT to qualify.</span>
            </div>
            <div className="flex items-start gap-2">
              <Droplets className="h-3 w-3 mt-0.5 text-blue-500 shrink-0" />
              <span>
                <Link to="/liquidity" className="text-blue-400 hover:underline">Add liquidity</Link> to earn fees from every swap routed through your pool.
              </span>
            </div>
          </div>
        </div>
        </>)}
      </main>
    </div>
  );
}
