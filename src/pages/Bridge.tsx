/**
 * Bridge Page — Cross-Chain Token Bridge
 *
 * Powered by LI.FI aggregator. Supports:
 *   - Gravity ↔ Base bridging (primary)
 *   - Additional chains: Ethereum, Arbitrum, Optimism, BSC
 *   - Real-time quotes with route visualization
 *   - Transaction status tracking with polling
 *   - Token approval handling
 */

import { useState, useMemo, useEffect, useCallback } from 'react';
import { useAccount, useBalance, useSwitchChain } from 'wagmi';
import { parseUnits, formatUnits } from 'viem';
import { Link } from 'react-router-dom';
import { Navbar } from '@/components/layout/navbar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import {
  ArrowDownUp,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Zap,
  Shield,
  ArrowDown,
  Globe,
  ChevronDown,
  Clock,
  ExternalLink,
  RefreshCw,
  ArrowRightLeft,
} from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { rewardSwapBridge } from '@/lib/swapBridgeRewards';
import {
  BRIDGE_CHAINS,
  getBridgeChain,
  formatDuration,
  isBridgeSupported,
  type BridgeToken,
} from '@/services/bridgeApi';
import {
  useBridgeQuote,
  useBridgeTokens,
  useBridgeExecute,
  useBridgeStatus,
} from '@/hooks/useBridge';
import { BridgeHistory } from '@/components/bridge/BridgeHistory';

// ── Constants ─────────────────────────────────────────────────────

const NATIVE_ADDRESS = '0x0000000000000000000000000000000000000000';

const SLIPPAGE_OPTIONS = [
  { label: '1%', value: 0.01 },
  { label: '3%', value: 0.03 },
  { label: '5%', value: 0.05 },
];

// ── Chain Selector ────────────────────────────────────────────────

function ChainSelector({
  selectedChainId,
  onSelect,
  label,
  excludeChainId,
}: {
  selectedChainId: number;
  onSelect: (chainId: number) => void;
  label: string;
  excludeChainId?: number;
}) {
  const [open, setOpen] = useState(false);
  const chain = getBridgeChain(selectedChainId);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 px-3 py-2 rounded-xl bg-muted/60 hover:bg-muted border border-border/40 hover:border-border transition-all text-sm font-medium"
      >
        {chain?.logoURI && (
          <img src={chain.logoURI} alt={chain.name} className="w-5 h-5 rounded-full" />
        )}
        <span>{chain?.name || 'Select Chain'}</span>
        <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute top-full mt-1 left-0 z-50 w-52 bg-background border border-border rounded-xl shadow-xl p-1.5">
            <p className="text-xs text-muted-foreground px-2 py-1">{label}</p>
            {BRIDGE_CHAINS.filter((c) => c.id !== excludeChainId).map((c) => (
              <button
                key={c.id}
                onClick={() => {
                  onSelect(c.id);
                  setOpen(false);
                }}
                className={cn(
                  'flex items-center gap-2.5 w-full px-2.5 py-2 rounded-lg text-sm transition-all',
                  c.id === selectedChainId
                    ? 'bg-lumio-primary/10 text-lumio-primary'
                    : 'hover:bg-muted/80'
                )}
              >
                {c.logoURI && (
                  <img src={c.logoURI} alt={c.name} className="w-5 h-5 rounded-full" />
                )}
                <span className="font-medium">{c.name}</span>
                <span className="text-xs text-muted-foreground ml-auto">{c.coin}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ── Token Selector for Bridge ─────────────────────────────────────

function BridgeTokenSelector({
  chainId,
  selectedToken,
  onSelect,
}: {
  chainId: number;
  selectedToken: BridgeToken | null;
  onSelect: (token: BridgeToken) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const { tokens, isLoading } = useBridgeTokens(chainId);

  const filteredTokens = useMemo(() => {
    if (!search) return tokens.slice(0, 50);
    const q = search.toLowerCase();
    return tokens
      .filter(
        (t) =>
          t.symbol.toLowerCase().includes(q) ||
          t.name.toLowerCase().includes(q) ||
          t.address.toLowerCase().includes(q)
      )
      .slice(0, 50);
  }, [tokens, search]);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className={cn(
          'flex items-center gap-2 px-3 py-2 rounded-2xl font-medium text-sm transition-all shrink-0',
          selectedToken
            ? 'bg-muted/60 hover:bg-muted border border-border/40 hover:border-border'
            : 'bg-lumio-primary text-white hover:bg-lumio-primary/90 shadow-md'
        )}
      >
        {selectedToken ? (
          <>
            {selectedToken.logoURI && (
              <img
                src={selectedToken.logoURI}
                alt={selectedToken.symbol}
                className="w-5 h-5 rounded-full"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = 'none';
                }}
              />
            )}
            <span>{selectedToken.symbol}</span>
          </>
        ) : (
          <span>Select Token</span>
        )}
        <ChevronDown className="w-3.5 h-3.5" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute top-full mt-1 right-0 z-50 w-72 bg-background border border-border rounded-xl shadow-xl overflow-hidden">
            <div className="p-2">
              <Input
                placeholder="Search tokens..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-9 text-sm"
                autoFocus
              />
            </div>
            <div className="max-h-64 overflow-y-auto px-1 pb-1">
              {isLoading ? (
                <div className="flex items-center justify-center py-6">
                  <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                </div>
              ) : filteredTokens.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">No tokens found</p>
              ) : (
                filteredTokens.map((token) => (
                  <button
                    key={token.address}
                    onClick={() => {
                      onSelect(token);
                      setOpen(false);
                      setSearch('');
                    }}
                    className={cn(
                      'flex items-center gap-2.5 w-full px-2.5 py-2 rounded-lg text-sm transition-all',
                      selectedToken?.address === token.address
                        ? 'bg-lumio-primary/10'
                        : 'hover:bg-muted/80'
                    )}
                  >
                    {token.logoURI ? (
                      <img
                        src={token.logoURI}
                        alt={token.symbol}
                        className="w-6 h-6 rounded-full"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = '';
                          (e.target as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center text-[10px] font-bold">
                        {token.symbol.slice(0, 2)}
                      </div>
                    )}
                    <div className="text-left flex-1 min-w-0">
                      <div className="font-medium truncate">{token.symbol}</div>
                      <div className="text-xs text-muted-foreground truncate">{token.name}</div>
                    </div>
                    {token.priceUSD && (
                      <span className="text-xs text-muted-foreground">
                        ${parseFloat(token.priceUSD).toFixed(4)}
                      </span>
                    )}
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ── Main Bridge Page ──────────────────────────────────────────────

export default function Bridge() {
  const { address, chainId: connectedChainId } = useAccount();
  const { switchChainAsync } = useSwitchChain();
  const { toast } = useToast();

  // Bridge state
  const [fromChainId, setFromChainId] = useState(1625);
  const [toChainId, setToChainId] = useState(8453);
  const [fromToken, setFromToken] = useState<BridgeToken | null>(null);
  const [toToken, setToToken] = useState<BridgeToken | null>(null);
  const [fromAmount, setFromAmount] = useState('');
  const [slippage, setSlippage] = useState(0.03);
  const [showSlippage, setShowSlippage] = useState(false);

  // Transaction tracking
  const [bridgeTxHash, setBridgeTxHash] = useState<string | undefined>();
  const [bridgeTool, setBridgeTool] = useState<string | undefined>();

  // Get native balance for "from" chain
  const { data: nativeBalance } = useBalance({
    address,
    chainId: fromChainId,
  });

  // Set default tokens when chain changes
  const { tokens: fromTokens } = useBridgeTokens(fromChainId);
  const { tokens: toTokens } = useBridgeTokens(toChainId);

  useEffect(() => {
    if (fromTokens.length > 0 && !fromToken) {
      const native = fromTokens.find((t) => t.address === NATIVE_ADDRESS);
      if (native) setFromToken(native);
    }
  }, [fromTokens, fromToken]);

  useEffect(() => {
    if (toTokens.length > 0 && !toToken) {
      const native = toTokens.find((t) => t.address === NATIVE_ADDRESS);
      if (native) setToToken(native);
    }
  }, [toTokens, toToken]);

  // Get bridge quote
  const parsedAmount = useMemo(() => {
    if (!fromToken || !fromAmount || parseFloat(fromAmount) <= 0) return '';
    try {
      return parseUnits(fromAmount, fromToken.decimals).toString();
    } catch {
      return '';
    }
  }, [fromAmount, fromToken]);

  const {
    quote,
    isLoading: isQuoting,
    error: quoteError,
    refetch: refetchQuote,
  } = useBridgeQuote({
    fromChainId,
    toChainId,
    fromToken: fromToken?.address || '',
    toToken: toToken?.address || '',
    fromAmount: parsedAmount,
    slippage,
    enabled: !!fromToken && !!toToken && !!parsedAmount,
  });

  // Bridge execution
  const {
    execute: executeBridge,
    txHash,
    isPending: isSending,
    isConfirming,
    isSuccess: txConfirmed,
    error: txError,
    reset: resetTx,
  } = useBridgeExecute();

  // Bridge status tracking
  const { status: bridgeStatusData } = useBridgeStatus({
    txHash: bridgeTxHash,
    fromChain: fromChainId,
    toChain: toChainId,
    bridge: bridgeTool,
  });

  // Set txHash for status tracking when confirmed + award LP
  useEffect(() => {
    if (txHash && txConfirmed) {
      setBridgeTxHash(txHash);

      // Award LP — fire-and-forget, tier by USD volume from LI.FI quote
      (async () => {
        if (!address) return;
        const usd = parseFloat(quote?.estimate?.fromAmountUSD || '0');
        const lp = await rewardSwapBridge({
          kind: 'bridge',
          walletAddress: address,
          txHash,
          usdValue: usd,
          label: `Bridge ${fromToken?.symbol || ''} ${getBridgeChain(fromChainId)?.name || ''} → ${getBridgeChain(toChainId)?.name || ''}`,
        });
        if (lp > 0) {
          toast({ title: `+${lp} LP`, description: 'Earned for your bridge transfer.' });
        }
      })();
    }
  }, [txHash, txConfirmed]);

  // Swap chains
  const handleSwapChains = useCallback(() => {
    const prevFrom = fromChainId;
    const prevTo = toChainId;
    const prevFromToken = fromToken;
    const prevToToken = toToken;
    setFromChainId(prevTo);
    setToChainId(prevFrom);
    setFromToken(prevToToken);
    setToToken(prevFromToken);
    setFromAmount('');
  }, [fromChainId, toChainId, fromToken, toToken]);

  // Reset tokens when chain changes
  const handleFromChainChange = useCallback(
    (newChainId: number) => {
      if (newChainId === toChainId) {
        // Swap chains
        setToChainId(fromChainId);
      }
      setFromChainId(newChainId);
      setFromToken(null);
      setFromAmount('');
    },
    [fromChainId, toChainId]
  );

  const handleToChainChange = useCallback(
    (newChainId: number) => {
      if (newChainId === fromChainId) {
        // Swap chains
        setFromChainId(toChainId);
      }
      setToChainId(newChainId);
      setToToken(null);
    },
    [fromChainId, toChainId]
  );

  // Execute bridge
  const handleBridge = useCallback(async () => {
    if (!quote || !address) return;

    // Switch chain if needed
    if (connectedChainId !== fromChainId) {
      try {
        await switchChainAsync({ chainId: fromChainId });
      } catch {
        toast({
          title: 'Chain Switch Failed',
          description: `Please switch to ${getBridgeChain(fromChainId)?.name || 'the source chain'} manually.`,
          variant: 'destructive',
        });
        return;
      }
    }

    const hash = await executeBridge(quote);
    if (hash) {
      setBridgeTool(quote.tool);
      toast({
        title: 'Bridge Transaction Sent',
        description: 'Your cross-chain transfer is being processed...',
      });
    }
  }, [quote, address, connectedChainId, fromChainId, switchChainAsync, executeBridge, toast]);

  // Reset state for new bridge
  const handleNewBridge = useCallback(() => {
    setBridgeTxHash(undefined);
    setBridgeTool(undefined);
    setFromAmount('');
    resetTx();
  }, [resetTx]);

  // Computed values
  const toAmountDisplay = useMemo(() => {
    if (!quote?.estimate?.toAmount || !toToken) return '';
    return formatUnits(BigInt(quote.estimate.toAmount), toToken.decimals);
  }, [quote, toToken]);

  const toAmountMinDisplay = useMemo(() => {
    if (!quote?.estimate?.toAmountMin || !toToken) return '';
    return formatUnits(BigInt(quote.estimate.toAmountMin), toToken.decimals);
  }, [quote, toToken]);

  const estimatedDuration = useMemo(() => {
    if (!quote?.estimate?.executionDuration) return null;
    return formatDuration(quote.estimate.executionDuration);
  }, [quote]);

  const totalGasCostUSD = useMemo(() => {
    if (!quote?.estimate?.gasCosts) return null;
    const total = quote.estimate.gasCosts.reduce(
      (sum, gc) => sum + parseFloat(gc.amountUSD || '0'),
      0
    );
    return total > 0 ? `$${total.toFixed(2)}` : null;
  }, [quote]);

  const totalFeeCostUSD = useMemo(() => {
    if (!quote?.estimate?.feeCosts) return null;
    const total = quote.estimate.feeCosts.reduce(
      (sum, fc) => sum + parseFloat(fc.amountUSD || '0'),
      0
    );
    return total > 0 ? `$${total.toFixed(2)}` : null;
  }, [quote]);

  const needsChainSwitch = connectedChainId !== fromChainId;

  // Bridge in progress (tx sent, waiting for cross-chain completion)
  const isBridgeInProgress = !!bridgeTxHash && bridgeStatusData?.status !== 'DONE' && bridgeStatusData?.status !== 'FAILED';
  const isBridgeComplete = bridgeStatusData?.status === 'DONE';
  const isBridgeFailed = bridgeStatusData?.status === 'FAILED';

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-background to-lumio-surface/5">
      <Navbar />

      <div className="container max-w-lg mx-auto px-4 pt-24 pb-16">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="flex items-center justify-center gap-2 mb-2">
            <ArrowRightLeft className="w-6 h-6 text-lumio-primary" />
            <h1 className="text-2xl font-bold">Bridge</h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Transfer tokens across chains via{' '}
            <a
              href="https://li.fi"
              target="_blank"
              rel="noopener noreferrer"
              className="text-lumio-primary hover:underline"
            >
              LI.FI
            </a>
          </p>
        </div>

        {/* Bridge Card */}
        <Card className="border-border/60 shadow-xl bg-background/95 backdrop-blur-sm">
          <CardContent className="p-5">
            {/* ── Status View (tx in progress or completed) ── */}
            {bridgeTxHash ? (
              <div className="space-y-4">
                <div className="text-center py-4">
                  {isBridgeInProgress && (
                    <>
                      <Loader2 className="w-10 h-10 animate-spin text-lumio-primary mx-auto mb-3" />
                      <h3 className="font-semibold text-lg">Bridge in Progress</h3>
                      <p className="text-sm text-muted-foreground mt-1">
                        {bridgeStatusData?.substatus
                          ? bridgeStatusData.substatusMessage || bridgeStatusData.substatus
                          : 'Waiting for cross-chain confirmation...'}
                      </p>
                    </>
                  )}
                  {isBridgeComplete && (
                    <>
                      <CheckCircle2 className="w-10 h-10 text-green-500 mx-auto mb-3" />
                      <h3 className="font-semibold text-lg text-green-600">Bridge Complete!</h3>
                      <p className="text-sm text-muted-foreground mt-1">
                        Your tokens have arrived on {getBridgeChain(toChainId)?.name}.
                      </p>
                    </>
                  )}
                  {isBridgeFailed && (
                    <>
                      <AlertCircle className="w-10 h-10 text-red-500 mx-auto mb-3" />
                      <h3 className="font-semibold text-lg text-red-600">Bridge Failed</h3>
                      <p className="text-sm text-muted-foreground mt-1">
                        {bridgeStatusData?.substatusMessage || 'The bridge transaction failed. Please try again.'}
                      </p>
                    </>
                  )}
                </div>

                {/* Tx Links */}
                <div className="space-y-2 text-sm">
                  {bridgeStatusData?.sending?.txLink && (
                    <a
                      href={bridgeStatusData.sending.txLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 text-lumio-primary hover:underline"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Source transaction
                    </a>
                  )}
                  {bridgeStatusData?.receiving?.txLink && (
                    <a
                      href={bridgeStatusData.receiving.txLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 text-lumio-primary hover:underline"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Destination transaction
                    </a>
                  )}
                  {bridgeStatusData?.lifiExplorerLink && (
                    <a
                      href={bridgeStatusData.lifiExplorerLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      View on LI.FI Explorer
                    </a>
                  )}
                </div>

                <Button onClick={handleNewBridge} className="w-full mt-4" variant="outline">
                  New Bridge
                </Button>
              </div>
            ) : (
              <>
                {/* ── Slippage Toggle ── */}
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm font-medium text-muted-foreground">Slippage: {(slippage * 100).toFixed(0)}%</span>
                  <button
                    onClick={() => setShowSlippage(!showSlippage)}
                    className="p-1.5 rounded-lg hover:bg-muted/80 transition-colors"
                  >
                    <Zap className="w-4 h-4 text-muted-foreground" />
                  </button>
                </div>

                {showSlippage && (
                  <div className="flex gap-2 mb-4">
                    {SLIPPAGE_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        onClick={() => setSlippage(opt.value)}
                        className={cn(
                          'px-3 py-1.5 rounded-lg text-sm font-medium transition-all',
                          slippage === opt.value
                            ? 'bg-lumio-primary text-white'
                            : 'bg-muted/60 hover:bg-muted text-foreground'
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* ── FROM Panel ── */}
                <div className="rounded-2xl bg-muted/30 border border-border/30 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">From</span>
                    <ChainSelector
                      selectedChainId={fromChainId}
                      onSelect={handleFromChainChange}
                      label="Source chain"
                      excludeChainId={toChainId}
                    />
                  </div>
                  <div className="flex items-center gap-3">
                    <Input
                      type="text"
                      inputMode="decimal"
                      placeholder="0.0"
                      value={fromAmount}
                      onChange={(e) => {
                        const v = e.target.value.replace(/[^0-9.]/g, '');
                        if (v.split('.').length <= 2) setFromAmount(v);
                      }}
                      className="flex-1 text-2xl font-semibold bg-transparent border-none p-0 h-auto focus-visible:ring-0 shadow-none placeholder:text-muted-foreground/40"
                    />
                    <BridgeTokenSelector
                      chainId={fromChainId}
                      selectedToken={fromToken}
                      onSelect={setFromToken}
                    />
                  </div>
                  {fromToken?.address === NATIVE_ADDRESS && nativeBalance && (
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Balance: {parseFloat(formatUnits(nativeBalance.value, nativeBalance.decimals)).toFixed(4)} {nativeBalance.symbol}</span>
                      <button
                        className="text-lumio-primary hover:underline font-medium"
                        onClick={() => {
                          const bal = formatUnits(nativeBalance.value, nativeBalance.decimals);
                          // Leave small amount for gas
                          const maxVal = Math.max(0, parseFloat(bal) - 0.01);
                          setFromAmount(maxVal > 0 ? maxVal.toFixed(6) : '');
                        }}
                      >
                        MAX
                      </button>
                    </div>
                  )}
                  {quote?.estimate?.fromAmountUSD && fromAmount && (
                    <p className="text-xs text-muted-foreground">
                      ~${parseFloat(quote.estimate.fromAmountUSD).toFixed(2)}
                    </p>
                  )}
                </div>

                {/* ── Swap Chains Button ── */}
                <div className="flex justify-center -my-2.5 relative z-10">
                  <button
                    onClick={handleSwapChains}
                    className="p-2 rounded-xl bg-background border border-border shadow-sm hover:bg-muted/80 hover:shadow-md transition-all"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                </div>

                {/* ── TO Panel ── */}
                <div className="rounded-2xl bg-muted/30 border border-border/30 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">To</span>
                    <ChainSelector
                      selectedChainId={toChainId}
                      onSelect={handleToChainChange}
                      label="Destination chain"
                      excludeChainId={fromChainId}
                    />
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex-1 text-2xl font-semibold text-muted-foreground/60 h-auto">
                      {isQuoting ? (
                        <span className="flex items-center gap-2 text-base">
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Getting quote...
                        </span>
                      ) : toAmountDisplay ? (
                        <span className="text-foreground">
                          {parseFloat(toAmountDisplay).toFixed(6)}
                        </span>
                      ) : (
                        '0.0'
                      )}
                    </div>
                    <BridgeTokenSelector
                      chainId={toChainId}
                      selectedToken={toToken}
                      onSelect={setToToken}
                    />
                  </div>
                  {quote?.estimate?.toAmountUSD && toAmountDisplay && (
                    <p className="text-xs text-muted-foreground">
                      ~${parseFloat(quote.estimate.toAmountUSD).toFixed(2)}
                    </p>
                  )}
                </div>

                {/* ── Route Details ── */}
                {quote && (
                  <div className="mt-4 rounded-xl bg-muted/20 border border-border/30 p-3 space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Route</span>
                      <div className="flex items-center gap-1.5">
                        {quote.toolDetails.logoURI && (
                          <img
                            src={quote.toolDetails.logoURI}
                            alt={quote.toolDetails.name}
                            className="w-4 h-4 rounded-full"
                          />
                        )}
                        <span className="font-medium">{quote.toolDetails.name}</span>
                      </div>
                    </div>

                    {estimatedDuration && (
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" /> Est. Time
                        </span>
                        <span>{estimatedDuration}</span>
                      </div>
                    )}

                    {totalGasCostUSD && (
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Gas Cost</span>
                        <span>{totalGasCostUSD}</span>
                      </div>
                    )}

                    {totalFeeCostUSD && (
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Bridge Fee</span>
                        <span>{totalFeeCostUSD}</span>
                      </div>
                    )}

                    {toAmountMinDisplay && (
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Min. Received</span>
                        <span>
                          {parseFloat(toAmountMinDisplay).toFixed(6)} {toToken?.symbol}
                        </span>
                      </div>
                    )}

                    {/* Steps visualization */}
                    {quote.includedSteps && quote.includedSteps.length > 1 && (
                      <div className="pt-2 border-t border-border/30">
                        <p className="text-xs text-muted-foreground mb-1.5">Steps:</p>
                        <div className="flex items-center gap-1 flex-wrap">
                          {quote.includedSteps.map((step, i) => (
                            <div key={step.id} className="flex items-center gap-1">
                              <Badge variant="secondary" className="text-[10px] py-0 px-1.5">
                                {step.toolDetails.name}
                              </Badge>
                              {i < quote.includedSteps.length - 1 && (
                                <ArrowDown className="w-3 h-3 text-muted-foreground rotate-[-90deg]" />
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* ── Errors ── */}
                {quoteError && (
                  <div className="mt-3 flex items-start gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-600 text-sm">
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                    <span>{quoteError}</span>
                  </div>
                )}

                {txError && (
                  <div className="mt-3 flex items-start gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-600 text-sm">
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                    <span>{txError.length > 120 ? txError.slice(0, 120) + '...' : txError}</span>
                  </div>
                )}

                {/* ── Action Button ── */}
                <div className="mt-4">
                  {!address ? (
                    <Button disabled className="w-full h-12 text-base font-semibold rounded-xl">
                      Connect Wallet
                    </Button>
                  ) : needsChainSwitch ? (
                    <Button
                      onClick={async () => {
                        try {
                          await switchChainAsync({ chainId: fromChainId });
                        } catch {
                          toast({
                            title: 'Chain switch failed',
                            description: `Please switch to ${getBridgeChain(fromChainId)?.name} manually.`,
                            variant: 'destructive',
                          });
                        }
                      }}
                      className="w-full h-12 text-base font-semibold rounded-xl bg-yellow-500 hover:bg-yellow-600 text-white"
                    >
                      Switch to {getBridgeChain(fromChainId)?.name}
                    </Button>
                  ) : !fromToken || !toToken ? (
                    <Button disabled className="w-full h-12 text-base font-semibold rounded-xl">
                      Select Tokens
                    </Button>
                  ) : !fromAmount || parseFloat(fromAmount) <= 0 ? (
                    <Button disabled className="w-full h-12 text-base font-semibold rounded-xl">
                      Enter Amount
                    </Button>
                  ) : isQuoting ? (
                    <Button disabled className="w-full h-12 text-base font-semibold rounded-xl">
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Getting Quote...
                    </Button>
                  ) : !quote ? (
                    <Button disabled className="w-full h-12 text-base font-semibold rounded-xl">
                      No Route Available
                    </Button>
                  ) : isSending || isConfirming ? (
                    <Button disabled className="w-full h-12 text-base font-semibold rounded-xl">
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      {isSending ? 'Confirm in Wallet...' : 'Confirming...'}
                    </Button>
                  ) : (
                    <Button
                      onClick={handleBridge}
                      className="w-full h-12 text-base font-semibold rounded-xl bg-gradient-to-r from-lumio-primary to-lumio-secondary hover:opacity-90 text-white"
                    >
                      <ArrowRightLeft className="w-4 h-4 mr-2" />
                      Bridge {fromToken.symbol} to {getBridgeChain(toChainId)?.name}
                    </Button>
                  )}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Bridge history with earned LP */}
        <div className="mt-6">
          <BridgeHistory walletAddress={address} />
        </div>

        {/* Info footer */}
        <div className="mt-4 text-center space-y-2">
          <p className="text-xs text-muted-foreground flex items-center justify-center gap-1">
            <Shield className="w-3 h-3" />
            Routes aggregated via LI.FI — best rates across multiple bridges
          </p>
          <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground">
            <Link to="/swap" className="hover:text-lumio-primary transition-colors">
              Swap
            </Link>
            <Link to="/liquidity" className="hover:text-lumio-primary transition-colors">
              Liquidity
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
