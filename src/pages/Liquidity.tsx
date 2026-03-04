/**
 * Liquidity Page — Add/remove liquidity to DEX pools
 *
 * Features:
 *   - View existing V3 positions (Base)
 *   - Add liquidity via Uniswap V3 (full-range) or V2 routers
 *   - Select router: Uniswap V3, Aerodrome, DegenSwap
 *   - Token pair selector using TokenSelectorModal
 *   - Collect unclaimed fees from V3 positions
 */

import { useState, useMemo, useEffect } from 'react';
import { useAccount } from 'wagmi';
import { parseUnits, formatUnits, zeroAddress, type Address } from 'viem';
import { Link } from 'react-router-dom';
import { Navbar } from '@/components/layout/navbar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import {
  Droplets,
  Plus,
  ArrowLeft,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Settings2,
  Coins,
  ChevronDown,
  ArrowDown,
  Zap,
} from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { NetworkSwitcher } from '@/components/ui/network-switcher';
import { TokenSelectorModal } from '@/components/swap/TokenSelectorModal';
import { useTokenList, useTokenBalance } from '@/hooks/useTokenList';
import type { DiscoveredToken } from '@/services/tokenDiscovery';
import {
  getLiquidityRouters,
  UNISWAP_V3_ADDRESSES,
  V3_FEE_TIERS,
  type LiquidityRouter,
} from '@/config/liquidity';
import { WRAPPED_NATIVE } from '@/config/swap-aggregator';
import {
  useV3Positions,
  useAddLiquidityV3,
  useAddLiquidityV2,
  useTokenApproval,
  useCollectFees,
  useCheckPoolExists,
  type V3Position,
} from '@/hooks/useLiquidityPositions';
import { gravityChain, baseChain } from '@/config/chains';

// ── Token Button (shared chip) ────────────────────────────────────

function TokenButton({
  token,
  onClick,
  placeholder = 'Select',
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

// ── Position Card ─────────────────────────────────────────────────

function PositionCard({
  position,
  findToken,
  onCollect,
  isCollecting,
}: {
  position: V3Position;
  findToken: (address: string) => DiscoveredToken | undefined;
  onCollect: (tokenId: bigint) => void;
  isCollecting: boolean;
}) {
  const t0 = findToken(position.token0);
  const t1 = findToken(position.token1);
  const feeTier = V3_FEE_TIERS.find(f => f.fee === position.fee);
  const hasUnclaimed = position.tokensOwed0 > BigInt(0) || position.tokensOwed1 > BigInt(0);

  return (
    <div className="rounded-xl border border-border/30 bg-card/50 p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex -space-x-1">
            {t0?.logoURI ? (
              <img src={t0.logoURI} alt="" className="h-6 w-6 rounded-full border-2 border-background" />
            ) : (
              <div className="h-6 w-6 rounded-full bg-muted border-2 border-background flex items-center justify-center text-[8px] font-bold">
                {t0?.symbol?.slice(0, 2) ?? '??'}
              </div>
            )}
            {t1?.logoURI ? (
              <img src={t1.logoURI} alt="" className="h-6 w-6 rounded-full border-2 border-background" />
            ) : (
              <div className="h-6 w-6 rounded-full bg-muted border-2 border-background flex items-center justify-center text-[8px] font-bold">
                {t1?.symbol?.slice(0, 2) ?? '??'}
              </div>
            )}
          </div>
          <span className="font-semibold text-sm">
            {t0?.symbol ?? position.token0.slice(0, 6)}/{t1?.symbol ?? position.token1.slice(0, 6)}
          </span>
          {feeTier && (
            <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
              {feeTier.label}
            </Badge>
          )}
        </div>
        <Badge
          variant={position.liquidity > BigInt(0) ? 'default' : 'secondary'}
          className="text-[10px]"
        >
          {position.liquidity > BigInt(0) ? 'Active' : 'Closed'}
        </Badge>
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs">
        <div>
          <span className="text-muted-foreground">Liquidity</span>
          <p className="font-medium">{position.liquidity.toString()}</p>
        </div>
        <div>
          <span className="text-muted-foreground">ID</span>
          <p className="font-medium">#{position.tokenId.toString()}</p>
        </div>
      </div>

      {hasUnclaimed && (
        <div className="flex items-center justify-between pt-2 border-t border-border/20">
          <div className="text-xs">
            <span className="text-muted-foreground">Unclaimed fees: </span>
            <span className="text-green-500 font-medium">
              {t0 ? formatUnits(position.tokensOwed0, t0.decimals) : position.tokensOwed0.toString()} {t0?.symbol}
              {' + '}
              {t1 ? formatUnits(position.tokensOwed1, t1.decimals) : position.tokensOwed1.toString()} {t1?.symbol}
            </span>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="text-xs h-7"
            onClick={() => onCollect(position.tokenId)}
            disabled={isCollecting}
          >
            {isCollecting ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Collect'}
          </Button>
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════
// ── Main Liquidity Page ─────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════

export default function Liquidity() {
  const { address, isConnected, chain } = useAccount();
  const { toast } = useToast();
  const chainId = chain?.id ?? gravityChain.id;

  // ── Views ───────────────────────────────────────────────────────
  const [view, setView] = useState<'positions' | 'add'>('positions');

  // ── Token List ──────────────────────────────────────────────────
  const { allTokens, nativeToken, findToken } = useTokenList();

  // ── Positions ───────────────────────────────────────────────────
  const { positions, isLoading: positionsLoading, isBase } = useV3Positions();
  const { collect, isPending: isCollecting } = useCollectFees();

  // ── Add Liquidity State ─────────────────────────────────────────
  const [tokenA, setTokenA] = useState<DiscoveredToken | null>(null);
  const [tokenB, setTokenB] = useState<DiscoveredToken | null>(null);
  const [amountA, setAmountA] = useState('');
  const [amountB, setAmountB] = useState('');
  const [selectedRouter, setSelectedRouter] = useState<LiquidityRouter | null>(null);
  const [selectedFeeTier, setSelectedFeeTier] = useState(3000);
  const [selectorOpen, setSelectorOpen] = useState(false);
  const [selectorSide, setSelectorSide] = useState<'A' | 'B'>('A');

  // Available routers for current chain
  const routers = useMemo(() => getLiquidityRouters(chainId), [chainId]);

  // Set default router when chain changes
  useEffect(() => {
    if (routers.length > 0 && !selectedRouter) {
      setSelectedRouter(routers[0]);
    }
  }, [routers, selectedRouter]);

  // Reset tokens when chain changes
  useEffect(() => {
    setTokenA(nativeToken);
    setTokenB(null);
    setAmountA('');
    setAmountB('');
  }, [chainId]);

  // ── Parsed Amounts ──────────────────────────────────────────────
  const parsedAmountA = useMemo(() => {
    if (!amountA || !tokenA || isNaN(Number(amountA))) return BigInt(0);
    try { return parseUnits(amountA, tokenA.decimals); } catch { return BigInt(0); }
  }, [amountA, tokenA]);

  const parsedAmountB = useMemo(() => {
    if (!amountB || !tokenB || isNaN(Number(amountB))) return BigInt(0);
    try { return parseUnits(amountB, tokenB.decimals); } catch { return BigInt(0); }
  }, [amountB, tokenB]);

  // ── Balances ────────────────────────────────────────────────────
  const { formatted: balanceA } = useTokenBalance(tokenA, address);
  const { formatted: balanceB } = useTokenBalance(tokenB, address);

  // ── Token Approvals ─────────────────────────────────────────────
  const spenderAddress = selectedRouter?.router ?? null;

  const approvalA = useTokenApproval(tokenA, spenderAddress);
  const approvalB = useTokenApproval(tokenB, spenderAddress);

  const needsApprovalA = tokenA && !tokenA.isNative && parsedAmountA > BigInt(0) && approvalA.needsApproval(parsedAmountA);
  const needsApprovalB = tokenB && !tokenB.isNative && parsedAmountB > BigInt(0) && approvalB.needsApproval(parsedAmountB);

  // ── Pool Check (V3) ─────────────────────────────────────────────
  const token0Addr = tokenA && !tokenA.isNative ? tokenA.address as Address : undefined;
  const token1Addr = tokenB && !tokenB.isNative ? tokenB.address as Address : undefined;
  const { exists: poolExists } = useCheckPoolExists(token0Addr, token1Addr, selectedFeeTier, chainId);

  // ── Add Liquidity Execution ─────────────────────────────────────
  const v3Add = useAddLiquidityV3();
  const v2Add = useAddLiquidityV2();

  const isV3 = selectedRouter?.type === 'v3';
  const addResult = isV3 ? v3Add : v2Add;

  useEffect(() => {
    if (addResult.isSuccess) {
      toast({ title: 'Liquidity Added', description: `Successfully added liquidity for ${tokenA?.symbol}/${tokenB?.symbol}` });
      setAmountA('');
      setAmountB('');
      setView('positions');
    }
  }, [addResult.isSuccess]);

  const handleAddLiquidity = () => {
    if (!tokenA || !tokenB || !selectedRouter || parsedAmountA === BigInt(0) || parsedAmountB === BigInt(0)) return;

    if (isV3) {
      // For V3 (Base only), we need wrapped token addresses (not native)
      const wrappedNative = WRAPPED_NATIVE[chainId];
      if (!wrappedNative) return;
      const t0 = tokenA.isNative ? (wrappedNative as Address) : (tokenA.address as Address);
      const t1 = tokenB.isNative ? (wrappedNative as Address) : (tokenB.address as Address);

      v3Add.addLiquidity({
        token0: t0,
        token1: t1,
        fee: selectedFeeTier,
        amount0: parsedAmountA,
        amount1: parsedAmountB,
      });
    } else {
      v2Add.addLiquidity({
        router: selectedRouter.router,
        tokenA: tokenA,
        tokenB: tokenB,
        amountA: parsedAmountA,
        amountB: parsedAmountB,
      });
    }
  };

  // ── Token Selector ──────────────────────────────────────────────
  const openSelector = (side: 'A' | 'B') => {
    setSelectorSide(side);
    setSelectorOpen(true);
  };

  const handleTokenSelected = (token: DiscoveredToken) => {
    if (selectorSide === 'A') {
      if (tokenB && token.address.toLowerCase() === tokenB.address.toLowerCase()) {
        setTokenA(tokenB);
        setTokenB(tokenA);
      } else {
        setTokenA(token);
      }
    } else {
      if (tokenA && token.address.toLowerCase() === tokenA.address.toLowerCase()) {
        setTokenB(tokenA);
        setTokenA(tokenB);
      } else {
        setTokenB(token);
      }
    }
  };

  // ══════════════════════════════════════════════════════════════
  // ── Render ──────────────────────────────────────────────────
  // ══════════════════════════════════════════════════════════════

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <TokenSelectorModal
        open={selectorOpen}
        onClose={() => setSelectorOpen(false)}
        onSelect={handleTokenSelected}
        selectedToken={selectorSide === 'A' ? tokenA : tokenB}
        excludeAddress={selectorSide === 'A' ? tokenB?.address : tokenA?.address}
        title={selectorSide === 'A' ? 'Token A' : 'Token B'}
      />

      <main className="container max-w-[520px] mx-auto px-4 pt-6 pb-20">
        {/* ── Header ─────────────────────────────────────────── */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            {view === 'add' && (
              <button
                onClick={() => setView('positions')}
                className="h-8 w-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <h1 className="text-xl font-bold flex items-center gap-2">
              <Droplets className="h-5 w-5 text-blue-500" />
              {view === 'add' ? 'Add Liquidity' : 'Liquidity'}
            </h1>
            <Link
              to="/swap"
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              Swap
            </Link>
          </div>
          <div className="flex items-center gap-1.5">
            <NetworkSwitcher />
          </div>
        </div>

        {/* ══════════════════════════════════════════════════════ */}
        {/* ── Positions View ─────────────────────────────────── */}
        {/* ══════════════════════════════════════════════════════ */}
        {view === 'positions' && (
          <div className="space-y-3">
            <Button
              className="w-full h-12 rounded-2xl font-semibold"
              onClick={() => setView('add')}
            >
              <Plus className="h-4 w-4 mr-2" />
              New Position
            </Button>

            {/* V3 Positions */}
            {isBase && (
              <>
                {positionsLoading ? (
                  <div className="flex items-center justify-center py-12 text-muted-foreground">
                    <Loader2 className="h-5 w-5 animate-spin mr-2" />
                    Loading positions...
                  </div>
                ) : positions.length === 0 ? (
                  <Card className="border-border/30">
                    <CardContent className="p-8 text-center space-y-3">
                      <Droplets className="h-10 w-10 mx-auto text-muted-foreground/30" />
                      <p className="text-sm text-muted-foreground">No liquidity positions found</p>
                      <p className="text-xs text-muted-foreground/60">
                        Add liquidity to earn fees from every swap routed through your pool.
                      </p>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="space-y-2">
                    {positions.map((pos) => (
                      <PositionCard
                        key={pos.tokenId.toString()}
                        position={pos}
                        findToken={(addr) => allTokens.find(t => t.address.toLowerCase() === addr.toLowerCase())}
                        onCollect={collect}
                        isCollecting={isCollecting}
                      />
                    ))}
                  </div>
                )}
              </>
            )}

            {!isBase && (
              <Card className="border-border/30">
                <CardContent className="p-8 text-center space-y-3">
                  <Coins className="h-10 w-10 mx-auto text-muted-foreground/30" />
                  <p className="text-sm text-muted-foreground">
                    Liquidity provisioning coming soon on {chainId === gravityChain.id ? 'Gravity' : 'this chain'}.
                  </p>
                  <p className="text-xs text-muted-foreground/60">
                    DegenSwap uses a bonding curve model — liquidity is managed by the protocol.
                    Standard LP pools will be available when a V2/V3 DEX launches on Gravity.
                  </p>
                  <p className="text-xs text-muted-foreground/60">
                    You can still <Link to="/swap" className="text-lumio-primary hover:underline">swap</Link> tokens
                    or <Link to="/bridge" className="text-lumio-primary hover:underline">bridge</Link> assets across chains.
                  </p>
                </CardContent>
              </Card>
            )}

            {/* How It Works */}
            <div className="rounded-xl border border-border/30 bg-card/50 p-3 space-y-2">
              <h3 className="text-xs font-semibold text-muted-foreground">How Liquidity Works</h3>
              <div className="space-y-1.5 text-[11px] text-muted-foreground">
                <div className="flex items-start gap-2">
                  <Zap className="h-3 w-3 mt-0.5 text-blue-500 shrink-0" />
                  <span>Provide two tokens to a pool and earn a share of all trading fees.</span>
                </div>
                <div className="flex items-start gap-2">
                  <Droplets className="h-3 w-3 mt-0.5 text-blue-500 shrink-0" />
                  <span>
                    On Base, positions use Uniswap V3 full-range for simplicity.
                    On Gravity, standard LP provisioning will be available when a V2/V3 DEX launches.
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-3 w-3 mt-0.5 text-yellow-500 shrink-0" />
                  <span>
                    Impermanent loss can occur when token prices change.
                    Best for pairs you expect to stay correlated.
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════ */}
        {/* ── Add Liquidity View ─────────────────────────────── */}
        {/* ══════════════════════════════════════════════════════ */}
        {view === 'add' && (
          <div className="space-y-3">
            {/* Router Selector */}
            <Card className="border-border/40 shadow-lg rounded-2xl overflow-hidden">
              <CardContent className="p-3 space-y-3">
                {/* Router Pills */}
                <div>
                  <label className="text-xs text-muted-foreground mb-1.5 block font-medium">
                    Select DEX
                  </label>
                  <div className="flex gap-1.5 flex-wrap">
                    {routers.map((r) => (
                      <Button
                        key={r.id}
                        variant={selectedRouter?.id === r.id ? 'default' : 'outline'}
                        size="sm"
                        className="text-xs h-8 rounded-xl"
                        onClick={() => setSelectedRouter(r)}
                      >
                        {r.name}
                        <Badge variant="secondary" className="ml-1.5 text-[9px] px-1 py-0">
                          {r.type.toUpperCase()}
                        </Badge>
                      </Button>
                    ))}
                    {routers.length === 0 && (
                      <span className="text-xs text-muted-foreground">No routers available on this chain.</span>
                    )}
                  </div>
                </div>

                {/* Fee Tier (V3 only) */}
                {isV3 && (
                  <div>
                    <label className="text-xs text-muted-foreground mb-1.5 block font-medium">Fee Tier</label>
                    <div className="grid grid-cols-4 gap-1.5">
                      {V3_FEE_TIERS.map((tier) => (
                        <button
                          key={tier.fee}
                          onClick={() => setSelectedFeeTier(tier.fee)}
                          className={cn(
                            'rounded-lg border p-2 text-center transition-all',
                            selectedFeeTier === tier.fee
                              ? 'border-lumio-primary bg-lumio-primary/10 text-foreground'
                              : 'border-border/30 text-muted-foreground hover:border-border'
                          )}
                        >
                          <div className="text-xs font-semibold">{tier.label}</div>
                          <div className="text-[9px] text-muted-foreground">{tier.description}</div>
                        </button>
                      ))}
                    </div>
                    {tokenA && tokenB && !tokenA.isNative && !tokenB.isNative && (
                      <div className="mt-1.5 flex items-center gap-1.5 text-[11px]">
                        {poolExists ? (
                          <span className="text-green-500 flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3" />
                            Pool exists
                          </span>
                        ) : (
                          <span className="text-yellow-500 flex items-center gap-1">
                            <AlertCircle className="h-3 w-3" />
                            Pool will be created
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Token Pair + Amounts */}
            <Card className="border-border/40 shadow-xl bg-card/90 backdrop-blur-sm rounded-2xl overflow-hidden">
              <CardContent className="p-3 space-y-1">
                {/* Token A */}
                <div className="rounded-2xl bg-muted/25 p-4 border border-border/20 hover:border-border/40 transition-colors">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-muted-foreground font-medium">Token A</span>
                    {Number(balanceA) > 0 && (
                      <button
                        className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                        onClick={() => setAmountA(balanceA)}
                      >
                        Balance: {Number(balanceA).toFixed(4)}
                        <span className="ml-1 text-lumio-primary font-medium">MAX</span>
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <Input
                      type="text"
                      inputMode="decimal"
                      placeholder="0"
                      value={amountA}
                      onChange={(e) => {
                        const val = e.target.value.replace(/[^0-9.]/g, '');
                        if (val.split('.').length <= 2) setAmountA(val);
                      }}
                      className="border-0 bg-transparent text-2xl font-semibold p-0 h-auto focus-visible:ring-0 placeholder:text-muted-foreground/30 flex-1 min-w-0"
                    />
                    <TokenButton token={tokenA} onClick={() => openSelector('A')} />
                  </div>
                </div>

                {/* Plus Icon */}
                <div className="flex justify-center -my-3 relative z-10">
                  <div className="h-9 w-9 rounded-xl bg-card border-[3px] border-background flex items-center justify-center shadow-sm">
                    <Plus className="h-4 w-4 text-muted-foreground" />
                  </div>
                </div>

                {/* Token B */}
                <div className="rounded-2xl bg-muted/25 p-4 border border-border/20 hover:border-border/40 transition-colors">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-muted-foreground font-medium">Token B</span>
                    {Number(balanceB) > 0 && (
                      <button
                        className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                        onClick={() => setAmountB(balanceB)}
                      >
                        Balance: {Number(balanceB).toFixed(4)}
                        <span className="ml-1 text-lumio-primary font-medium">MAX</span>
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <Input
                      type="text"
                      inputMode="decimal"
                      placeholder="0"
                      value={amountB}
                      onChange={(e) => {
                        const val = e.target.value.replace(/[^0-9.]/g, '');
                        if (val.split('.').length <= 2) setAmountB(val);
                      }}
                      className="border-0 bg-transparent text-2xl font-semibold p-0 h-auto focus-visible:ring-0 placeholder:text-muted-foreground/30 flex-1 min-w-0"
                    />
                    <TokenButton token={tokenB} onClick={() => openSelector('B')} />
                  </div>
                </div>

                {/* ── Action Buttons ─────────────────────────────── */}
                <div className="space-y-2 pt-1">
                  {/* Approve Token A */}
                  {needsApprovalA && (
                    <Button
                      className="w-full h-12 rounded-2xl font-semibold"
                      variant="outline"
                      onClick={() => approvalA.approve(parsedAmountA)}
                      disabled={approvalA.isApproving}
                    >
                      {approvalA.isApproving ? (
                        <span className="flex items-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Approving {tokenA?.symbol}...
                        </span>
                      ) : (
                        `Approve ${tokenA?.symbol}`
                      )}
                    </Button>
                  )}

                  {/* Approve Token B */}
                  {needsApprovalB && (
                    <Button
                      className="w-full h-12 rounded-2xl font-semibold"
                      variant="outline"
                      onClick={() => approvalB.approve(parsedAmountB)}
                      disabled={approvalB.isApproving}
                    >
                      {approvalB.isApproving ? (
                        <span className="flex items-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Approving {tokenB?.symbol}...
                        </span>
                      ) : (
                        `Approve ${tokenB?.symbol}`
                      )}
                    </Button>
                  )}

                  {/* Add Liquidity Button */}
                  <Button
                    className="w-full h-14 text-base font-semibold rounded-2xl"
                    size="lg"
                    disabled={
                      !isConnected ||
                      !tokenA ||
                      !tokenB ||
                      !selectedRouter ||
                      parsedAmountA === BigInt(0) ||
                      parsedAmountB === BigInt(0) ||
                      addResult.isPending ||
                      addResult.isConfirming ||
                      !!needsApprovalA ||
                      !!needsApprovalB
                    }
                    onClick={handleAddLiquidity}
                  >
                    {!isConnected ? (
                      'Connect Wallet'
                    ) : !tokenA || !tokenB ? (
                      'Select Both Tokens'
                    ) : !selectedRouter ? (
                      'Select a DEX'
                    ) : parsedAmountA === BigInt(0) || parsedAmountB === BigInt(0) ? (
                      'Enter Amounts'
                    ) : addResult.isPending || addResult.isConfirming ? (
                      <span className="flex items-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        {addResult.isConfirming ? 'Confirming...' : 'Adding Liquidity...'}
                      </span>
                    ) : (
                      `Add Liquidity via ${selectedRouter.name}`
                    )}
                  </Button>
                </div>

                {/* Success */}
                {addResult.isSuccess && (
                  <div className="flex items-center justify-center gap-2 text-sm text-green-500 animate-in fade-in-0 py-1">
                    <CheckCircle2 className="h-4 w-4" />
                    Liquidity added successfully!
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </main>
    </div>
  );
}
