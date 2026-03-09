/**
 * EarnPanel — Lumio Earn (Pools + Vaults unified)
 *
 * Sub-tabs: "Explore Pools" (DeFiLlama aggregator) and "Lumio Vaults" (auto-compounding).
 */

import { useState } from 'react';
import { useAccount } from 'wagmi';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  ArrowRight,
  ChevronDown,
  ExternalLink,
  Info,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  TrendingUp,
  Wallet,
  ArrowDownToLine,
  ArrowUpFromLine,
  ChevronUp,
  HelpCircle,
  Lock,
  Shield,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useYieldPools, type YieldPool, type YieldSidebarPool } from '@/hooks/useYieldPools';
import { PoolDetailModal } from './PoolDetailModal';
import { useVaults, type VaultInfo } from '@/hooks/useVaults';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

// ── Chain metadata ────────────────────────────────────────────────

const CHAIN_META: Record<string, { color: string; abbr: string }> = {
  Base: { color: 'bg-blue-500', abbr: 'BA' },
  Avalanche: { color: 'bg-red-500', abbr: 'AV' },
  Arbitrum: { color: 'bg-sky-500', abbr: 'AR' },
  Gravity: { color: 'bg-purple-500', abbr: 'GR' },
};

const CHAIN_FILTERS = [undefined, 'Base', 'Avalanche', 'Arbitrum', 'Gravity'] as const;

// ── Helpers ───────────────────────────────────────────────────────

function formatTvl(v: number) {
  if (v >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(2)}M`;
  if (v >= 1e3) return `$${(v / 1e3).toFixed(0)}K`;
  return `$${v.toFixed(0)}`;
}

function ChainDot({ chain }: { chain: string }) {
  const meta = CHAIN_META[chain];
  return (
    <span
      className={cn('inline-block w-2 h-2 rounded-full shrink-0', meta?.color || 'bg-muted-foreground')}
      title={chain}
    />
  );
}

function TokenPairDisplay({ tokens, pair }: { tokens: string[]; pair: string }) {
  if (tokens.length >= 2) {
    return (
      <div className="flex items-center gap-1">
        <div className="flex -space-x-1.5">
          {tokens.slice(0, 2).map((t, i) => (
            <div
              key={i}
              className="w-6 h-6 rounded-full bg-muted border-2 border-card flex items-center justify-center text-[8px] font-bold text-foreground"
            >
              {t.slice(0, 2).toUpperCase()}
            </div>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center text-[8px] font-bold text-foreground">
      {pair.slice(0, 2).toUpperCase()}
    </div>
  );
}

function formatBps(bps: number): string {
  return `${(bps / 100).toFixed(bps % 100 === 0 ? 0 : 1)}%`;
}

function timeSince(ts: number): string {
  const diff = Math.floor(Date.now() / 1000) - ts;
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

// ── Pool Table Row ────────────────────────────────────────────────

function PoolTableRow({ pool, onClick }: { pool: YieldPool; onClick: () => void }) {
  return (
    <div
      onClick={onClick}
      className="flex items-center gap-3 px-3 py-2.5 rounded-xl border border-border/20 bg-card hover:bg-muted/20 transition-colors cursor-pointer group"
    >
      <TokenPairDisplay tokens={pool.tokens} pair={pool.pair} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-semibold text-foreground truncate">{pool.pair}</span>
          <ChainDot chain={pool.chain} />
        </div>
        <div className="flex items-center gap-1.5 mt-0.5">
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-medium">{pool.protocol}</span>
          {pool.poolMeta && (
            <span className="text-[10px] text-muted-foreground">{pool.poolMeta}</span>
          )}
          {pool.stablecoin && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary/10 text-primary font-medium">Stable</span>
          )}
        </div>
      </div>
      <div className="text-right shrink-0">
        <p className="text-sm font-bold text-foreground">{pool.apy.toFixed(2)}%</p>
        <p className="text-[10px] text-muted-foreground">APY</p>
      </div>
      <div className="text-right shrink-0 hidden sm:block">
        <p className="text-xs font-medium text-foreground">{formatTvl(pool.tvl)}</p>
        <p className="text-[10px] text-muted-foreground">TVL</p>
      </div>
      {pool.protocolUrl && (
        <ExternalLink className="w-3.5 h-3.5 text-muted-foreground opacity-0 group-hover:opacity-60 transition-opacity shrink-0" />
      )}
    </div>
  );
}

// ── Sidebar Pool Row ──────────────────────────────────────────────

function SidebarPoolRow({ pool, showReward, onClick }: { pool: YieldSidebarPool; showReward?: boolean; onClick?: () => void }) {
  return (
    <div
      onClick={onClick}
      className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl border border-border/30 bg-card hover:bg-muted/30 transition-colors cursor-pointer"
    >
      <div className="flex items-center gap-3 min-w-0">
        <TokenPairDisplay tokens={pool.tokens} pair={pool.pair} />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground truncate">{pool.pair}</p>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-medium">{pool.protocol}</span>
            <ChainDot chain={pool.chain} />
            <span className="text-[10px] text-muted-foreground">{pool.chain}</span>
          </div>
        </div>
      </div>
      <div className="text-right shrink-0">
        <p className="text-sm font-semibold text-foreground">
          {pool.apy.toFixed(2)}% <span className="text-[10px] font-normal text-muted-foreground">APR</span>
        </p>
        {showReward && pool.apyReward && pool.apyReward > 0 && (
          <p className="text-[11px] font-medium text-primary">
            +{pool.apyReward.toFixed(2)}% rewards
          </p>
        )}
      </div>
    </div>
  );
}

// ── Stats Card ────────────────────────────────────────────────────

function StatCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div>
      <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{label}</p>
      <p className="text-lg font-bold text-foreground leading-tight">{value}</p>
      {sub && <p className="text-[10px] text-muted-foreground">{sub}</p>}
    </div>
  );
}

// ── Vault helpers ─────────────────────────────────────────────

const WANT_TOKEN_ICONS: Record<string, string> = {
  USDC: '💲',
  WETH: 'Ξ',
  '$G': '🟣',
};

function StatMini({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="rounded-lg bg-muted/30 px-3 py-2">
      <div className="flex items-center gap-1 text-muted-foreground mb-0.5">
        {icon}
        <span className="text-[9px] uppercase tracking-wider">{label}</span>
      </div>
      <p className="text-sm font-bold text-foreground">{value}</p>
    </div>
  );
}

function FeeRow({ label, value, desc }: { label: string; value: string; desc: string }) {
  return (
    <div className="flex items-center justify-between">
      <div>
        <p className="text-xs font-medium text-foreground">{label}</p>
        <p className="text-[10px] text-muted-foreground">{desc}</p>
      </div>
      <span className="text-xs font-bold text-foreground">{value}</span>
    </div>
  );
}

// ── Vault Card ────────────────────────────────────────────────

function VaultCard({
  vault,
  isConnected,
  txPending,
  onDeposit,
  onWithdraw,
  onHarvest,
}: {
  vault: VaultInfo;
  isConnected: boolean;
  txPending: boolean;
  onDeposit: (vault: VaultInfo) => void;
  onWithdraw: (vault: VaultInfo) => void;
  onHarvest: (vault: VaultInfo) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const icon = WANT_TOKEN_ICONS[vault.wantSymbol] || '🪙';

  return (
    <div className="rounded-2xl border border-border/30 bg-card overflow-hidden transition-all">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-3 px-4 py-4 hover:bg-muted/20 transition-colors text-left"
      >
        <div className="w-10 h-10 rounded-xl bg-muted/60 flex items-center justify-center text-lg shrink-0">
          {icon}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-foreground truncate">{vault.name}</span>
            {vault.isPaused && (
              <span className="text-[9px] px-1.5 py-0.5 rounded bg-destructive/10 text-destructive font-semibold">PAUSED</span>
            )}
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-medium">{vault.wantSymbol}</span>
            <span className="text-[10px] text-muted-foreground">Auto-compound</span>
          </div>
        </div>
        <div className="text-right shrink-0">
          <p className="text-sm font-bold text-foreground">{vault.tvlFormatted}</p>
          <p className="text-[10px] text-muted-foreground">TVL</p>
        </div>
        <div className="text-right shrink-0 hidden sm:block">
          <p className="text-sm font-semibold text-foreground">{vault.pricePerShareFormatted}</p>
          <p className="text-[10px] text-muted-foreground">{vault.wantSymbol}/share</p>
        </div>
        {expanded ? <ChevronUp className="w-4 h-4 text-muted-foreground shrink-0" /> : <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />}
      </button>

      {expanded && (
        <div className="px-4 pb-4 space-y-4 border-t border-border/20">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4">
            <StatMini label="Performance Fee" value={formatBps(vault.performanceFeeBps)} icon={<Zap className="w-3 h-3" />} />
            <StatMini label="Management Fee" value={formatBps(vault.managementFeeBps)} icon={<Shield className="w-3 h-3" />} />
            <StatMini label="Deposit Fee" value={formatBps(vault.depositFeeBps)} icon={<ArrowDownToLine className="w-3 h-3" />} />
            <StatMini label="Last Harvest" value={timeSince(vault.lastHarvestTimestamp)} icon={<RefreshCw className="w-3 h-3" />} />
          </div>

          <div className="rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-primary" />
              <div>
                <p className="text-xs font-semibold text-foreground">Pending Yield</p>
                <p className="text-[10px] text-muted-foreground">Ready to harvest & compound</p>
              </div>
            </div>
            <span className="text-sm font-bold text-primary">{vault.pendingYieldFormatted}</span>
          </div>

          <div className="flex items-center gap-4 text-[11px] text-muted-foreground px-1">
            <span>
              Total $G Collected:{' '}
              <span className="text-foreground font-medium">
                {Number(vault.totalFeeCollectedInG / 10n ** 18n).toLocaleString()} $G
              </span>
            </span>
            <span>
              Total Harvested:{' '}
              <span className="text-foreground font-medium">
                {vault.wantSymbol === 'USDC'
                  ? `$${Number(vault.totalHarvested / 10n ** 6n).toLocaleString()}`
                  : `${Number(vault.totalHarvested / 10n ** 18n).toLocaleString()} ${vault.wantSymbol}`}
              </span>
            </span>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-muted-foreground px-1">
            <Lock className="w-3 h-3" />
            <span>Strategy: </span>
            {vault.strategyAddress === '0x0000000000000000000000000000000000000000' ? (
              <span className="text-amber-500 font-medium">Not set (vault idle)</span>
            ) : (
              <span className="text-foreground font-mono text-[10px]">
                {vault.strategyAddress.slice(0, 8)}...{vault.strategyAddress.slice(-6)}
              </span>
            )}
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger>
                  <HelpCircle className="w-3 h-3 opacity-50" />
                </TooltipTrigger>
                <TooltipContent className="max-w-[220px] text-xs">
                  Strategy migration requires a 48h timelock for safety.
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <Button size="sm" className="rounded-xl gap-1.5 flex-1" disabled={!isConnected || txPending || vault.isPaused} onClick={() => onDeposit(vault)}>
              <ArrowDownToLine className="w-3.5 h-3.5" /> Deposit
            </Button>
            <Button size="sm" variant="outline" className="rounded-xl gap-1.5 flex-1 border-border/50" disabled={!isConnected || txPending} onClick={() => onWithdraw(vault)}>
              <ArrowUpFromLine className="w-3.5 h-3.5" /> Withdraw
            </Button>
            <Button size="sm" variant="outline" className="rounded-xl gap-1.5 border-primary/30 text-primary hover:bg-primary/10" disabled={txPending} onClick={() => onHarvest(vault)}>
              <Sparkles className="w-3.5 h-3.5" /> Harvest
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main EarnPanel ────────────────────────────────────────────────

export function EarnPanel() {
  const { isConnected, address } = useAccount();
  const [subTab, setSubTab] = useState<'pools' | 'vaults'>('pools');
  const [chainFilter, setChainFilter] = useState<string | undefined>();
  const [category, setCategory] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'tvl' | 'apy'>('tvl');
  const [selectedPool, setSelectedPool] = useState<YieldPool | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const { data, isLoading, error, refetch } = useYieldPools({
    chain: chainFilter,
    category: category === 'all' ? undefined : category,
    sort: sortBy,
    limit: 30,
  });

  const {
    vaults,
    userPositions,
    isLoading: vaultsLoading,
    txPending,
    depositToVault,
    withdrawFromVault,
    harvestVault,
  } = useVaults();

  const pools = data?.pools || [];
  const rewardedPools = data?.rewardedPools || [];
  const topTvlPools = data?.topTvlPools || [];
  const stats = data?.stats;

  const handlePoolClick = (pool: YieldPool) => {
    setSelectedPool(pool);
    setDetailOpen(true);
  };

  const handleSidebarPoolClick = (pool: YieldSidebarPool) => {
    const fullPool = pools.find((p) => p.id === pool.id);
    if (fullPool) {
      handlePoolClick(fullPool);
    } else if (pool.protocolUrl) {
      window.open(pool.protocolUrl, '_blank');
    }
  };

  const handleVaultAction = (action: string) => (vault: VaultInfo) => {
    import('sonner').then(({ toast }) =>
      toast.info(`${action} coming soon`, {
        description: `Deploy the vault contract first, then connect to ${action.toLowerCase()} ${vault.wantSymbol}.`,
      })
    );
  };

  return (
    <div className="w-full max-w-[960px] mx-auto">
      {/* Sub-tab switcher */}
      <div className="flex items-center gap-1 mb-5 bg-muted/30 rounded-xl p-1 w-fit mx-auto">
        <button
          onClick={() => setSubTab('pools')}
          className={cn(
            'px-4 py-2 rounded-lg text-sm font-medium transition-all',
            subTab === 'pools'
              ? 'bg-card text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          Explore Pools
        </button>
        <button
          onClick={() => setSubTab('vaults')}
          className={cn(
            'px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-1.5',
            subTab === 'vaults'
              ? 'bg-card text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <Sparkles className="w-3.5 h-3.5" />
          Lumio Vaults
        </button>
      </div>

      {/* ── POOLS TAB ── */}
      {subTab === 'pools' && (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-5">
          {/* LEFT COLUMN */}
          <div className="space-y-5">
            {/* Rewards Earned Banner */}
            <div className="rounded-2xl border border-border/40 bg-card p-5 relative overflow-hidden">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_50%,hsl(var(--primary)/0.04),transparent_70%)]" />
              <div className="relative flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-3 mb-1">
                    <span className="text-2xl font-bold text-foreground">0 LUMI</span>
                    <span className="text-lg text-muted-foreground/40 font-light">|</span>
                    <span className="text-2xl font-bold text-foreground">0 $G</span>
                  </div>
                  <p className="text-sm text-muted-foreground flex items-center gap-1">
                    Rewards earned in LUMI &amp; $G <Info className="w-3.5 h-3.5 opacity-50" />
                  </p>
                </div>
                <Button variant="outline" size="sm" className="rounded-xl text-sm font-medium shrink-0 border-border/60 hover:bg-muted/50">
                  Collect rewards
                </Button>
              </div>
              <div className="relative mt-5 pt-4 border-t border-border/20">
                <button
                  onClick={() => setSubTab('vaults')}
                  className="flex items-center gap-1.5 text-sm text-primary hover:text-primary/80 font-medium transition-colors group"
                >
                  Explore Lumio Vaults for auto-compounding
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </button>
                <p className="text-[12px] text-muted-foreground mt-0.5">
                  Auto-compound yield with $G fee collection
                </p>
              </div>
            </div>

            {/* Live Stats */}
            {stats && (
              <div className="grid grid-cols-3 gap-3 px-1">
                <StatCard label="Total TVL" value={formatTvl(stats.totalTvl)} sub={`${stats.chains.length} chains`} />
                <StatCard label="Avg APY" value={`${stats.avgApy.toFixed(1)}%`} sub="across pools" />
                <StatCard label="Pools" value={stats.poolCount.toString()} sub="tracked live" />
              </div>
            )}

            {/* Your Positions */}
            <div>
              <h2 className="text-lg font-bold text-foreground mb-3 flex items-center gap-2">
                Your positions
                {isConnected && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary/10 text-primary font-medium">
                    {address?.slice(0, 6)}...{address?.slice(-4)}
                  </span>
                )}
              </h2>
              <div className="flex items-center gap-2 mb-4 flex-wrap">
                <Button size="sm" className="rounded-full gap-1.5 h-9 pl-3 pr-2 bg-foreground text-background hover:bg-foreground/90">
                  <Plus className="w-3.5 h-3.5" /> <span>New</span> <ChevronDown className="w-3.5 h-3.5 opacity-60" />
                </Button>
                <Button variant="outline" size="sm" className="rounded-full h-9 gap-1 border-border/50 text-muted-foreground hover:text-foreground">
                  Status <ChevronDown className="w-3.5 h-3.5 opacity-50" />
                </Button>
                <Button variant="outline" size="sm" className="rounded-full h-9 gap-1 border-border/50 text-muted-foreground hover:text-foreground">
                  Protocol <ChevronDown className="w-3.5 h-3.5 opacity-50" />
                </Button>
              </div>

              {!isConnected ? (
                <div className="rounded-2xl border border-border/30 bg-card p-10 flex flex-col items-center justify-center text-center">
                  <div className="w-12 h-12 rounded-xl bg-muted/60 flex items-center justify-center mb-4">
                    <Wallet className="w-6 h-6 text-muted-foreground" />
                  </div>
                  <h3 className="text-base font-semibold text-foreground mb-1">Connect wallet</h3>
                  <p className="text-sm text-muted-foreground max-w-xs">
                    Connect your wallet to view your DeFi positions across all supported chains.
                  </p>
                </div>
              ) : (
                <div className="rounded-2xl border border-border/30 bg-card p-10 flex flex-col items-center justify-center text-center">
                  <div className="w-12 h-12 rounded-xl bg-muted/60 flex items-center justify-center mb-4">
                    <Layers className="w-6 h-6 text-muted-foreground" />
                  </div>
                  <h3 className="text-base font-semibold text-foreground mb-1">No positions found</h3>
                  <p className="text-sm text-muted-foreground max-w-xs">
                    Browse pools below and deposit into a protocol to start earning yield.
                  </p>
                  <Button className="mt-4 rounded-xl gap-1.5" size="sm">
                    <Plus className="w-4 h-4" /> Explore Pools
                  </Button>
                </div>
              )}
            </div>

            {/* All Pools */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-lg font-bold text-foreground">All Pools</h2>
                <button onClick={() => refetch()} className="text-muted-foreground hover:text-foreground transition-colors" title="Refresh">
                  <RefreshCw className={cn('w-4 h-4', isLoading && 'animate-spin')} />
                </button>
              </div>

              <div className="flex items-center gap-2 mb-3 flex-wrap">
                {CHAIN_FILTERS.map((c) => (
                  <button
                    key={c || 'all'}
                    onClick={() => setChainFilter(c)}
                    className={cn(
                      'px-3 py-1.5 rounded-lg text-[11px] font-medium transition-all flex items-center gap-1.5',
                      chainFilter === c ? 'bg-primary text-primary-foreground' : 'bg-muted/40 text-muted-foreground hover:bg-muted/60'
                    )}
                  >
                    {c && <ChainDot chain={c} />}
                    {c || 'All Chains'}
                  </button>
                ))}
                <div className="flex-1" />
                {['all', 'stablecoin', 'bluechip'].map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setCategory(cat)}
                    className={cn(
                      'px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-all',
                      category === cat ? 'bg-primary/10 text-primary border border-primary/20' : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {cat === 'all' ? 'All' : cat === 'stablecoin' ? 'Stables' : 'Blue Chip'}
                  </button>
                ))}
                <button
                  onClick={() => setSortBy(sortBy === 'apy' ? 'tvl' : 'apy')}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
                >
                  <TrendingUp className="w-3 h-3" />
                  {sortBy === 'apy' ? 'APY ↓' : 'TVL ↓'}
                </button>
              </div>

              {isLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                  <span className="ml-2 text-sm text-muted-foreground">Loading live pool data...</span>
                </div>
              ) : error ? (
                <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-6 text-center">
                  <p className="text-sm text-destructive font-medium">Failed to load pool data</p>
                  <p className="text-xs text-muted-foreground mt-1">Please try again later</p>
                  <Button variant="outline" size="sm" className="mt-3" onClick={() => refetch()}>Retry</Button>
                </div>
              ) : pools.length === 0 ? (
                <div className="rounded-2xl border border-border/30 bg-card p-8 text-center">
                  <p className="text-sm text-muted-foreground">No pools found matching your filters</p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {pools.map((pool) => (
                    <PoolTableRow key={pool.id} pool={pool} onClick={() => handlePoolClick(pool)} />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN (Sidebar) */}
          <div className="space-y-6">
            <div>
              <h3 className="text-base font-bold text-foreground mb-3">Pools with rewards</h3>
              {isLoading ? (
                <div className="space-y-2">{[1, 2].map((i) => <div key={i} className="h-16 rounded-xl bg-muted/30 animate-pulse" />)}</div>
              ) : (
                <div className="space-y-2">
                  {rewardedPools.map((pool) => (
                    <SidebarPoolRow key={pool.id} pool={pool} showReward onClick={() => handleSidebarPoolClick(pool)} />
                  ))}
                  {rewardedPools.length === 0 && <p className="text-sm text-muted-foreground py-4 text-center">No reward pools found</p>}
                </div>
              )}
              <button className="mt-3 flex items-center gap-1 text-sm text-primary hover:text-primary/80 font-medium transition-colors group">
                Explore all reward pools <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </div>

            <div>
              <h3 className="text-base font-bold text-foreground mb-3">Top pools by TVL</h3>
              {isLoading ? (
                <div className="space-y-2">{[1, 2, 3].map((i) => <div key={i} className="h-16 rounded-xl bg-muted/30 animate-pulse" />)}</div>
              ) : (
                <div className="space-y-2">
                  {topTvlPools.map((pool) => (
                    <SidebarPoolRow key={pool.id} pool={pool} onClick={() => handleSidebarPoolClick(pool)} />
                  ))}
                  {topTvlPools.length === 0 && <p className="text-sm text-muted-foreground py-4 text-center">No pools found</p>}
                </div>
              )}
            </div>

            <div className="flex items-center justify-center gap-1.5 text-[10px] text-muted-foreground pt-2">
              <span>Data from</span>
              <span className="font-semibold text-foreground">DeFiLlama</span>
              <ExternalLink className="w-2.5 h-2.5" />
              <span>• Updates every 5m</span>
            </div>
          </div>
        </div>
      )}

      {/* ── VAULTS TAB ── */}
      {subTab === 'vaults' && (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-5">
          {/* LEFT COLUMN */}
          <div className="space-y-5">
            {/* Hero Banner */}
            <div className="rounded-2xl border border-border/40 bg-card p-5 relative overflow-hidden">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_30%,hsl(var(--primary)/0.06),transparent_60%)]" />
              <div className="relative">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                    <TrendingUp className="w-4 h-4 text-primary" />
                  </div>
                  <div>
                    <h1 className="text-lg font-bold text-foreground">Lumio Vaults</h1>
                    <p className="text-[11px] text-muted-foreground">Auto-compounding yield • $G fee collection</p>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground mt-2">
                  Deposit assets into vaults that auto-compound yield from DeFi strategies.
                  All performance fees are collected in <span className="text-primary font-semibold">$G</span> to support the ecosystem.
                </p>
              </div>
            </div>

            {/* Your Vault Positions */}
            {isConnected && (
              <div className="rounded-2xl border border-border/30 bg-card p-4">
                <h2 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-muted-foreground" /> Your Vault Positions
                </h2>
                {userPositions.every((p) => p.shares === 0n) ? (
                  <p className="text-sm text-muted-foreground text-center py-4">No active positions. Deposit into a vault below to start earning.</p>
                ) : (
                  <div className="space-y-2">
                    {userPositions.filter((p) => p.shares > 0n).map((p) => {
                      const vault = vaults.find((v) => v.address === p.vaultAddress);
                      return (
                        <div key={p.vaultAddress} className="flex items-center justify-between px-3 py-2 rounded-lg bg-muted/20">
                          <span className="text-sm font-medium text-foreground">{vault?.name || 'Vault'}</span>
                          <span className="text-sm text-foreground font-semibold">{p.assetsFormatted} {vault?.wantSymbol}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Vault List */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-lg font-bold text-foreground">Available Vaults</h2>
                <span className="text-[10px] px-2 py-1 rounded-lg bg-muted/40 text-muted-foreground font-medium">{vaults.length} vaults</span>
              </div>

              {vaultsLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                  <span className="ml-2 text-sm text-muted-foreground">Loading vaults...</span>
                </div>
              ) : vaults.length === 0 ? (
                <div className="rounded-2xl border border-border/30 bg-card p-10 text-center">
                  <p className="text-sm text-muted-foreground">No vaults deployed yet</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {vaults.map((vault) => (
                    <VaultCard
                      key={vault.address}
                      vault={vault}
                      isConnected={isConnected}
                      txPending={txPending}
                      onDeposit={handleVaultAction('Deposit')}
                      onWithdraw={handleVaultAction('Withdraw')}
                      onHarvest={handleVaultAction('Harvest')}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN (Sidebar) */}
          <div className="space-y-5">
            <div className="rounded-2xl border border-border/30 bg-card p-4">
              <h3 className="text-sm font-bold text-foreground mb-3">How Vaults Work</h3>
              <div className="space-y-3">
                {[
                  { step: '1', title: 'Deposit', desc: 'Deposit your tokens (USDC, WETH, $G) into a vault.' },
                  { step: '2', title: 'Auto-Compound', desc: 'Strategies deploy capital to DeFi protocols and auto-compound yield.' },
                  { step: '3', title: 'Harvest', desc: 'Anyone can call harvest. Yield is compounded, fees collected in $G.' },
                  { step: '4', title: 'Withdraw', desc: 'Withdraw anytime. Your shares represent a growing claim on vault assets.' },
                ].map((item) => (
                  <div key={item.step} className="flex items-start gap-2.5">
                    <div className="w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                      <span className="text-[10px] font-bold text-primary">{item.step}</span>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-foreground">{item.title}</p>
                      <p className="text-[11px] text-muted-foreground leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-border/30 bg-card p-4">
              <h3 className="text-sm font-bold text-foreground mb-3">$G Fee Structure</h3>
              <div className="space-y-2">
                <FeeRow label="Performance Fee" value="Up to 20%" desc="% of harvested yield" />
                <FeeRow label="Management Fee" value="Up to 2%" desc="Annualized on TVL" />
                <FeeRow label="Deposit Fee" value="Up to 0.5%" desc="On deposit (optional)" />
              </div>
              <div className="mt-3 pt-3 border-t border-border/20">
                <p className="text-[10px] text-muted-foreground leading-relaxed">
                  All fees are converted to <span className="text-primary font-semibold">$G</span> via DEX swap and sent to the ecosystem treasury.
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-border/30 bg-card p-4">
              <h3 className="text-sm font-bold text-foreground mb-3 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-primary" /> Security
              </h3>
              <ul className="space-y-1.5 text-[11px] text-muted-foreground">
                {['48h timelock on strategy migrations', 'Ownable2Step ownership (2-step transfer)', 'ReentrancyGuard on all state-changing calls', 'Emergency withdraw function', 'Fee caps enforced in contract'].map((item) => (
                  <li key={item} className="flex items-center gap-1.5">
                    <span className="w-1 h-1 rounded-full bg-emerald-500 shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4 text-center">
              <p className="text-xs font-semibold text-foreground mb-1">Want to create a vault?</p>
              <p className="text-[10px] text-muted-foreground mb-3">
                Deploy the VaultFactory via Remix IDE, then create vaults for any ERC20 token.
              </p>
              <Button
                size="sm"
                variant="outline"
                className="rounded-xl gap-1.5 border-primary/30 text-primary hover:bg-primary/10"
                onClick={() => window.open('https://remix.ethereum.org/', '_blank')}
              >
                <ExternalLink className="w-3.5 h-3.5" /> Open Remix IDE
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Pool Detail Modal */}
      <PoolDetailModal pool={selectedPool} open={detailOpen} onOpenChange={setDetailOpen} />
    </div>
  );
}
