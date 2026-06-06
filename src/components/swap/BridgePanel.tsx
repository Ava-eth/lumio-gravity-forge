/**
 * BridgePanel — Cross-chain bridge UI (embedded in Swap page)
 *
 * Self-contained LI.FI bridge panel with chain selectors, token pickers,
 * route visualization, and transaction status tracking.
 * Designed to be rendered inside the Swap page flip container.
 */

import { useState, useMemo, useEffect, useCallback } from 'react';
import { useAccount, useBalance, useSwitchChain } from 'wagmi';
import { parseUnits, formatUnits } from 'viem';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import {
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
  ArrowRightLeft,
} from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { getRelayBridgeUrl, isNoRouteError } from '@/lib/relayFallback';
import {
  getBridgeChain,
  formatDuration,
  type BridgeToken,
  type BridgeChainInfo,
} from '@/services/bridgeApi';
import {
  useBridgeQuote,
  useBridgeTokens,
  useBridgeExecute,
  useBridgeStatus,
} from '@/hooks/useBridge';
import { useBridgeChains } from '@/hooks/useBridgeChains';

// ── Constants ─────────────────────────────────────────────────────

const NATIVE_ADDRESS = '0x0000000000000000000000000000000000000000';

import { ChainLogo, TokenLogo } from '@/components/ui/token-logo';

/** Known chain logo fallbacks (reliable CDN) */
const CHAIN_LOGO_FALLBACKS: Record<number, string> = {
  1: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png',
  56: 'https://assets.coingecko.com/coins/images/825/small/bnb-icon2_2x.png',
  137: 'https://assets.coingecko.com/coins/images/4713/small/polygon.png',
  42161: 'https://assets.coingecko.com/coins/images/16547/small/photo_2023-03-29_21.47.00.jpeg',
  10: 'https://assets.coingecko.com/coins/images/25244/small/Optimism.png',
  8453: 'https://assets.coingecko.com/asset_platforms/images/131/small/base.jpeg',
  43114: 'https://assets.coingecko.com/coins/images/12559/small/Avalanche_Circle_RedWhite_Trans.png',
  250: 'https://assets.coingecko.com/coins/images/4001/small/Fantom_round.png',
  1625: 'https://assets.gravity.xyz/token_logo.png',
  100: 'https://assets.coingecko.com/coins/images/11062/small/Identity-Primary-DarkBG.png',
  324: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png',
  59144: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png',
  534352: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png',
  5000: 'https://assets.coingecko.com/coins/images/30980/small/token-logo.png',
  42220: 'https://assets.coingecko.com/coins/images/11090/small/InjssVmx_400x400.jpg',
  81457: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png',
  34443: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png',
  1101: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png',
  169: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png',
  1284: 'https://assets.coingecko.com/coins/images/22459/small/glmr.png',
  1285: 'https://assets.coingecko.com/coins/images/17984/small/9285.png',
  25: 'https://assets.coingecko.com/coins/images/7310/small/cro_token_logo.png',
  2222: 'https://assets.coingecko.com/coins/images/28446/small/kava.png',
  1088: 'https://assets.coingecko.com/coins/images/15595/small/metis.jpeg',
  1313161554: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png',
};

/** Well-known token logo fallbacks by symbol */
const TOKEN_LOGO_FALLBACKS: Record<string, string> = {
  ETH: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png',
  WETH: 'https://assets.coingecko.com/coins/images/2518/small/weth.png',
  USDC: 'https://assets.coingecko.com/coins/images/6319/small/usdc.png',
  'USDC.e': 'https://assets.coingecko.com/coins/images/6319/small/usdc.png',
  USDT: 'https://assets.coingecko.com/coins/images/325/small/Tether.png',
  DAI: 'https://assets.coingecko.com/coins/images/9956/small/Badge_Dai.png',
  WBTC: 'https://assets.coingecko.com/coins/images/7598/small/wrapped_bitcoin_wbtc.png',
  BNB: 'https://assets.coingecko.com/coins/images/825/small/bnb-icon2_2x.png',
  G: 'https://assets.gravity.xyz/token_logo.png',
  WG: 'https://assets.gravity.xyz/token_logo.png',
};

/** Alias wrappers — prefer hardcoded CDN logos (instant) with LI.FI logoURI as fallback */
function ChainImg({ src, alt, fallback, size = 'w-5 h-5', chainId }: { src?: string; alt: string; fallback: string; size?: string; chainId?: number }) {
  const hardcoded = chainId ? CHAIN_LOGO_FALLBACKS[chainId] : undefined;
  return <ChainLogo src={hardcoded || src} fallbackSrc={hardcoded ? src : undefined} alt={alt} fallback={fallback} size={size} />;
}

function TokenImg({ src, alt, fallback, size = 'w-6 h-6' }: { src?: string; alt: string; fallback: string; size?: string }) {
  const hardcoded = TOKEN_LOGO_FALLBACKS[fallback];
  return <TokenLogo src={hardcoded || src} fallbackSrc={hardcoded ? src : undefined} alt={alt} fallback={fallback} size={size} />;
}
const SLIPPAGE_OPTIONS = [
  { label: '0.5%', value: 0.005 },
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
  chains,
}: {
  selectedChainId: number;
  onSelect: (chainId: number) => void;
  label: string;
  excludeChainId?: number;
  chains: BridgeChainInfo[];
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const chain = chains.find((c) => c.id === selectedChainId);

  const filteredChains = useMemo(() => {
    const available = chains.filter((c) => c.id !== excludeChainId);
    if (!search) return available;
    const q = search.toLowerCase();
    return available.filter(
      (c) => c.name.toLowerCase().includes(q) || c.coin.toLowerCase().includes(q)
    );
  }, [chains, excludeChainId, search]);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 px-3 py-2 rounded-xl bg-muted/60 hover:bg-muted border border-border/40 hover:border-border transition-all text-sm font-medium"
      >
        {chain ? (
          <ChainImg src={chain.logoURI} alt={chain.name} fallback={chain.coin} chainId={chain.id} />
        ) : null}
        <span>{chain?.name || 'Select Chain'}</span>
        <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute top-full mt-1 left-0 z-50 w-60 bg-background border border-border rounded-xl shadow-xl overflow-hidden">
            <div className="p-2">
              <Input
                placeholder="Search chains..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-8 text-xs"
                autoFocus
              />
            </div>
            <div className="max-h-64 overflow-y-auto px-1 pb-1">
              {filteredChains.map((c) => (
                <button
                  key={c.id}
                  onClick={() => { onSelect(c.id); setOpen(false); setSearch(''); }}
                  className={cn(
                    'flex items-center gap-2.5 w-full px-2.5 py-2 rounded-lg text-sm transition-all',
                    c.id === selectedChainId
                      ? 'bg-lumio-primary/10 text-lumio-primary'
                      : 'hover:bg-muted/80'
                  )}
                >
                  <ChainImg src={c.logoURI} alt={c.name} fallback={c.coin} chainId={c.id} />
                  <span className="font-medium">{c.name}</span>
                  <span className="text-xs text-muted-foreground ml-auto">{c.coin}</span>
                </button>
              ))}
              {filteredChains.length === 0 && (
                <p className="text-xs text-muted-foreground text-center py-3">No chains found</p>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ── Bridge Token Selector ─────────────────────────────────────────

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
            <TokenImg src={selectedToken.logoURI} alt={selectedToken.symbol} fallback={selectedToken.symbol} size="w-5 h-5" />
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
                    onClick={() => { onSelect(token); setOpen(false); setSearch(''); }}
                    className={cn(
                      'flex items-center gap-2.5 w-full px-2.5 py-2 rounded-lg text-sm transition-all',
                      selectedToken?.address === token.address ? 'bg-lumio-primary/10' : 'hover:bg-muted/80'
                    )}
                  >
                    <TokenImg src={token.logoURI} alt={token.symbol} fallback={token.symbol} />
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

// ── Main Bridge Panel ─────────────────────────────────────────────

export function BridgePanel() {
  const { address, chainId: connectedChainId } = useAccount();
  const { switchChainAsync } = useSwitchChain();
  const { toast } = useToast();
  const { chains: bridgeChains } = useBridgeChains();

  // ── State ───────────────────────────────────────────────────────
  const [fromChainId, setFromChainId] = useState(1625);
  const [toChainId, setToChainId] = useState(8453);
  const [fromToken, setFromToken] = useState<BridgeToken | null>(null);
  const [toToken, setToToken] = useState<BridgeToken | null>(null);
  const [fromAmount, setFromAmount] = useState('');
  const [slippage, setSlippage] = useState(0.01);
  const [showSlippage, setShowSlippage] = useState(false);

  // Transaction tracking
  const [bridgeTxHash, setBridgeTxHash] = useState<string | undefined>();
  const [bridgeTool, setBridgeTool] = useState<string | undefined>();

  // ── Balance + Tokens ────────────────────────────────────────────
  const { data: nativeBalance } = useBalance({ address, chainId: fromChainId });
  const isFromNative = fromToken?.address === NATIVE_ADDRESS;
  const { data: erc20Balance } = useBalance({
    address,
    chainId: fromChainId,
    token: (!isFromNative && fromToken?.address ? fromToken.address : undefined) as `0x${string}` | undefined,
    query: { enabled: !!address && !!fromToken?.address && !isFromNative },
  });
  const fromTokenBalance = isFromNative ? nativeBalance : erc20Balance;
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

  // ── Parsed Amount ───────────────────────────────────────────────
  const parsedAmount = useMemo(() => {
    if (!fromToken || !fromAmount || parseFloat(fromAmount) <= 0) return '';
    try { return parseUnits(fromAmount, fromToken.decimals).toString(); }
    catch { return ''; }
  }, [fromAmount, fromToken]);

  // ── Quote ───────────────────────────────────────────────────────
  const { quote, isLoading: isQuoting, error: quoteError } = useBridgeQuote({
    fromChainId,
    toChainId,
    fromToken: fromToken?.address || '',
    toToken: toToken?.address || '',
    fromAmount: parsedAmount,
    slippage,
    enabled: !!fromToken && !!toToken && !!parsedAmount,
  });

  // ── Execution ───────────────────────────────────────────────────
  const {
    execute: executeBridge,
    txHash,
    isPending: isSending,
    isConfirming,
    isSuccess: txConfirmed,
    error: txError,
    reset: resetTx,
  } = useBridgeExecute();

  // ── Status Tracking ─────────────────────────────────────────────
  const { status: bridgeStatusData } = useBridgeStatus({
    txHash: bridgeTxHash,
    fromChain: fromChainId,
    toChain: toChainId,
    bridge: bridgeTool,
  });

  useEffect(() => {
    if (txHash && txConfirmed) setBridgeTxHash(txHash);
  }, [txHash, txConfirmed]);

  // ── Handlers ────────────────────────────────────────────────────
  const handleSwapChains = useCallback(() => {
    const pFrom = fromChainId, pTo = toChainId;
    const pFromTk = fromToken, pToTk = toToken;
    setFromChainId(pTo);
    setToChainId(pFrom);
    setFromToken(pToTk);
    setToToken(pFromTk);
    setFromAmount('');
  }, [fromChainId, toChainId, fromToken, toToken]);

  const handleFromChainChange = useCallback((id: number) => {
    if (id === toChainId) setToChainId(fromChainId);
    setFromChainId(id);
    setFromToken(null);
    setFromAmount('');
  }, [fromChainId, toChainId]);

  const handleToChainChange = useCallback((id: number) => {
    if (id === fromChainId) setFromChainId(toChainId);
    setToChainId(id);
    setToToken(null);
  }, [fromChainId, toChainId]);

  const handleBridge = useCallback(async () => {
    if (!quote || !address) return;
    if (connectedChainId !== fromChainId) {
      try { await switchChainAsync({ chainId: fromChainId }); }
      catch {
        toast({ title: 'Chain Switch Failed', description: `Please switch to ${getBridgeChain(fromChainId)?.name} manually.`, variant: 'destructive' });
        return;
      }
    }
    const hash = await executeBridge(quote);
    if (hash) {
      setBridgeTool(quote.tool);
      toast({ title: 'Bridge Transaction Sent', description: 'Your cross-chain transfer is being processed...' });
    }
  }, [quote, address, connectedChainId, fromChainId, switchChainAsync, executeBridge, toast]);

  const handleNewBridge = useCallback(() => {
    setBridgeTxHash(undefined);
    setBridgeTool(undefined);
    setFromAmount('');
    resetTx();
  }, [resetTx]);

  // ── Computed ────────────────────────────────────────────────────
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
    const total = quote.estimate.gasCosts.reduce((s, gc) => s + parseFloat(gc.amountUSD || '0'), 0);
    return total > 0 ? `$${total.toFixed(2)}` : null;
  }, [quote]);

  const totalFeeCostUSD = useMemo(() => {
    if (!quote?.estimate?.feeCosts) return null;
    const total = quote.estimate.feeCosts.reduce((s, fc) => s + parseFloat(fc.amountUSD || '0'), 0);
    return total > 0 ? `$${total.toFixed(2)}` : null;
  }, [quote]);

  const needsChainSwitch = connectedChainId !== fromChainId;
  const isSameChain = fromChainId === toChainId;
  const actionLabel = isSameChain ? 'Swap' : 'Bridge';
  const isBridgeInProgress = !!bridgeTxHash && bridgeStatusData?.status !== 'DONE' && bridgeStatusData?.status !== 'FAILED';
  const isBridgeComplete = bridgeStatusData?.status === 'DONE';
  const isBridgeFailed = bridgeStatusData?.status === 'FAILED';

  // ── Status View (bridge in progress) ────────────────────────────
  if (bridgeTxHash) {
    return (
      <div className="space-y-4 py-2">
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

        <div className="space-y-2 text-sm">
          {bridgeStatusData?.sending?.txLink && (
            <a href={bridgeStatusData.sending.txLink} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-lumio-primary hover:underline">
              <ExternalLink className="w-3.5 h-3.5" /> Source transaction
            </a>
          )}
          {bridgeStatusData?.receiving?.txLink && (
            <a href={bridgeStatusData.receiving.txLink} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-lumio-primary hover:underline">
              <ExternalLink className="w-3.5 h-3.5" /> Destination transaction
            </a>
          )}
          {bridgeStatusData?.lifiExplorerLink && (
            <a href={bridgeStatusData.lifiExplorerLink} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-muted-foreground hover:text-foreground">
              <Globe className="w-3.5 h-3.5" /> View on LI.FI Explorer
            </a>
          )}
        </div>

        <Button onClick={handleNewBridge} className="w-full mt-2" variant="outline">
          New {isSameChain ? 'Swap' : 'Bridge'}
        </Button>
      </div>
    );
  }

  // ── Normal Form View ────────────────────────────────────────────
  return (
    <div className="space-y-3">
      {/* ── Settings Bar ───────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Badge variant={isSameChain ? 'secondary' : 'default'} className="text-[10px] px-2.5 py-0.5 font-semibold">
            {actionLabel}
          </Badge>
        </div>
        <button
          onClick={() => setShowSlippage(!showSlippage)}
          className={cn(
            'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-all',
            showSlippage
              ? 'bg-primary/10 text-primary border border-primary/20'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted/40'
          )}
        >
          <Zap className="w-3 h-3" />
          {(slippage * 100).toFixed(slippage < 0.01 ? 1 : 0)}%
        </button>
      </div>

      {/* Slippage settings panel */}
      {showSlippage && (
        <div className="rounded-xl bg-muted/20 border border-border/30 p-3 space-y-2">
          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Slippage Tolerance</p>
          <div className="flex gap-1.5">
            {SLIPPAGE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => { setSlippage(opt.value); setShowSlippage(false); }}
                className={cn(
                  'flex-1 px-2 py-2 rounded-lg text-xs font-semibold transition-all',
                  slippage === opt.value
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'bg-muted/50 hover:bg-muted text-foreground border border-border/30'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── FROM ───────────────────────────────────────────────── */}
      <div className="rounded-2xl bg-muted/20 p-4 border border-border/20 hover:border-border/40 transition-colors space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">From</span>
          <ChainSelector
            selectedChainId={fromChainId}
            onSelect={handleFromChainChange}
            label="Source chain"
            excludeChainId={isSameChain ? undefined : toChainId}
            chains={bridgeChains}
          />
        </div>
        <div className="flex items-center gap-3">
          <Input
            type="text"
            inputMode="decimal"
            placeholder="0.00"
            value={fromAmount}
            onChange={(e) => {
              const v = e.target.value.replace(/[^0-9.]/g, '');
              if (v.split('.').length <= 2) setFromAmount(v);
            }}
            className="border-0 bg-transparent text-2xl font-bold p-0 h-auto focus-visible:ring-0 placeholder:text-muted-foreground/20 flex-1 min-w-0"
          />
          <BridgeTokenSelector chainId={fromChainId} selectedToken={fromToken} onSelect={setFromToken} />
        </div>
        <div className="flex items-center justify-between">
          {quote?.estimate?.fromAmountUSD && fromAmount ? (
            <p className="text-[11px] text-muted-foreground">≈ ${parseFloat(quote.estimate.fromAmountUSD).toFixed(2)}</p>
          ) : <span />}
          {fromTokenBalance ? (
            <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
              <span>{parseFloat(formatUnits(fromTokenBalance.value, fromTokenBalance.decimals)).toFixed(4)} {fromToken?.symbol || fromTokenBalance.symbol}</span>
              <button
                className="text-primary hover:text-primary/80 font-semibold transition-colors"
                onClick={() => {
                  const bal = formatUnits(fromTokenBalance.value, fromTokenBalance.decimals);
                  const balNum = parseFloat(bal);
                  // Reserve a small amount for gas on native tokens, but never more than 10% of balance
                  const gasReserve = isFromNative ? Math.min(0.005, balNum * 0.1) : 0;
                  const maxVal = Math.max(0, balNum - gasReserve);
                  setFromAmount(maxVal > 0 ? maxVal.toString() : '');
                }}
              >
                MAX
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {/* ── Swap Chains Button ─────────────────────────────────── */}
      <div className="flex justify-center -my-5 relative z-10">
        <button
          onClick={handleSwapChains}
          className="h-10 w-10 rounded-xl bg-card border-2 border-border/40 hover:border-primary/40 hover:bg-primary/5 transition-all duration-200 flex items-center justify-center shadow-sm group"
        >
          <ArrowDown className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
        </button>
      </div>

      {/* ── TO ─────────────────────────────────────────────────── */}
      <div className="rounded-2xl bg-muted/20 p-4 border border-border/20 hover:border-border/40 transition-colors space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">To</span>
          <ChainSelector
            selectedChainId={toChainId}
            onSelect={handleToChainChange}
            label="Destination chain"
            excludeChainId={isSameChain ? undefined : fromChainId}
            chains={bridgeChains}
          />
        </div>
        <div className="flex items-center gap-3">
          <div className="text-2xl font-bold flex-1 min-w-0 truncate">
            {isQuoting ? (
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground/40" />
            ) : toAmountDisplay ? (
              <span className="text-foreground">{parseFloat(toAmountDisplay).toFixed(6)}</span>
            ) : (
              <span className="text-muted-foreground/20">0.00</span>
            )}
          </div>
          <BridgeTokenSelector chainId={toChainId} selectedToken={toToken} onSelect={setToToken} />
        </div>
        {quote?.estimate?.toAmountUSD && toAmountDisplay && (
          <p className="text-[11px] text-muted-foreground">≈ ${parseFloat(quote.estimate.toAmountUSD).toFixed(2)}</p>
        )}
      </div>

      {/* ── Route Details ──────────────────────────────────────── */}
      {quote && (
        <div className="rounded-xl bg-muted/10 border border-border/20 overflow-hidden">
          <div className="p-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Route</span>
              <div className="flex items-center gap-1.5">
                {quote.toolDetails.logoURI && (
                  <img src={quote.toolDetails.logoURI} alt={quote.toolDetails.name} className="w-4 h-4 rounded-full" />
                )}
                <span className="font-semibold text-foreground">{quote.toolDetails.name}</span>
              </div>
            </div>

            {estimatedDuration && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground flex items-center gap-1"><Clock className="w-3 h-3" /> Est. Time</span>
                <span className="text-foreground">{estimatedDuration}</span>
              </div>
            )}

            {totalGasCostUSD && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Gas Cost</span>
                <span className="text-foreground">{totalGasCostUSD}</span>
              </div>
            )}

            {totalFeeCostUSD && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Bridge Fee</span>
                <span className="text-foreground">{totalFeeCostUSD}</span>
              </div>
            )}

            {toAmountMinDisplay && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Min. Received</span>
                <span className="text-foreground font-medium">{parseFloat(toAmountMinDisplay).toFixed(6)} {toToken?.symbol}</span>
              </div>
            )}
          </div>

          {quote.includedSteps && quote.includedSteps.length > 1 && (
            <div className="px-3 pb-3 pt-1 border-t border-border/20">
              <p className="text-[10px] text-muted-foreground mb-1.5">Route Steps</p>
              <div className="flex items-center gap-1 flex-wrap">
                {quote.includedSteps.map((step, i) => (
                  <div key={step.id} className="flex items-center gap-1">
                    <Badge variant="secondary" className="text-[10px] py-0 px-1.5 font-medium">
                      {/integrator/i.test(step.toolDetails.name) ? 'Lumio' : step.toolDetails.name}
                    </Badge>
                    {i < quote.includedSteps.length - 1 && (
                      <ArrowDown className="w-2.5 h-2.5 text-muted-foreground rotate-[-90deg]" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Errors ─────────────────────────────────────────────── */}
      {quoteError && (
        <div className="space-y-2">
          <div className="flex items-start gap-2 p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs">
            <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <span>{quoteError}</span>
          </div>
          {isNoRouteError(quoteError) && (
            <a
              href={getRelayBridgeUrl(fromChainId, toChainId)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-start gap-2 p-3 rounded-xl bg-primary/10 border border-primary/30 hover:bg-primary/15 transition-colors text-xs group"
            >
              <ExternalLink className="w-3.5 h-3.5 mt-0.5 shrink-0 text-primary" />
              <div className="flex-1">
                <p className="font-semibold text-foreground">
                  Try Relay for {getBridgeChain(fromChainId)?.name} → {getBridgeChain(toChainId)?.name}
                </p>
                <p className="text-muted-foreground mt-0.5">
                  This pair isn't routable on LI.FI right now. Relay supports more chains including Somnia, ZetaChain & Berachain.
                </p>
              </div>
            </a>
          )}
        </div>
      )}
      {txError && (
        <div className="flex items-start gap-2 p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs">
          <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <span>{txError.length > 120 ? txError.slice(0, 120) + '...' : txError}</span>
        </div>
      )}

      {/* ── Action Button ──────────────────────────────────────── */}
      {!address ? (
        <Button disabled className="w-full h-12 text-sm font-semibold rounded-xl" size="lg">
          Connect Wallet
        </Button>
      ) : needsChainSwitch ? (
        <Button
          className="w-full h-12 text-sm font-semibold rounded-xl bg-amber-500 hover:bg-amber-600 text-white"
          size="lg"
          onClick={async () => {
            try { await switchChainAsync({ chainId: fromChainId }); }
            catch { toast({ title: 'Chain switch failed', description: `Please switch to ${getBridgeChain(fromChainId)?.name} manually.`, variant: 'destructive' }); }
          }}
        >
          Switch to {getBridgeChain(fromChainId)?.name}
        </Button>
      ) : !fromToken || !toToken ? (
        <Button disabled className="w-full h-12 text-sm font-semibold rounded-xl" size="lg">
          Select Tokens
        </Button>
      ) : !fromAmount || parseFloat(fromAmount || '0') <= 0 ? (
        <Button disabled className="w-full h-12 text-sm font-semibold rounded-xl" size="lg">
          Enter Amount
        </Button>
      ) : isQuoting ? (
        <Button disabled className="w-full h-12 text-sm font-semibold rounded-xl" size="lg">
          <Loader2 className="h-4 w-4 animate-spin mr-2" /> Getting Quote...
        </Button>
      ) : !quote ? (
        <Button disabled className="w-full h-12 text-sm font-semibold rounded-xl" size="lg">
          No Route Available
        </Button>
      ) : isSending || isConfirming ? (
        <Button disabled className="w-full h-12 text-sm font-semibold rounded-xl" size="lg">
          <Loader2 className="h-4 w-4 animate-spin mr-2" /> {isSending ? 'Confirm in Wallet...' : 'Confirming...'}
        </Button>
      ) : (
        <Button onClick={handleBridge} className="w-full h-12 text-sm font-semibold rounded-xl" size="lg">
          <ArrowRightLeft className="h-4 w-4 mr-2" />
          {isSameChain
            ? `Swap ${fromToken.symbol} → ${toToken.symbol}`
            : `Bridge ${fromToken.symbol} to ${getBridgeChain(toChainId)?.name}`}
        </Button>
      )}

      {/* ── Attribution ────────────────────────────────────────── */}
      <div className="flex items-center justify-center gap-2 pt-1">
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-muted/20 border border-border/20">
          <Shield className="w-3 h-3 text-primary" />
          <span className="text-[10px] text-muted-foreground font-medium">
            Powered by <span className="text-foreground font-semibold">Lumio</span> × <span className="text-foreground font-semibold">LI.FI</span>
          </span>
        </div>
      </div>
    </div>
  );
}
