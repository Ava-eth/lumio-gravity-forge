/**
 * EarnPanel — Lumio Earn Dashboard
 * Single view: Lumio Vault featured at top, external pools below.
 */

import { useState } from 'react';
import { useAccount } from 'wagmi';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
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
} from 'lucide-react';
import { useYieldPools, type YieldPool, type YieldSidebarPool } from '@/hooks/useYieldPools';
import { PoolDetailModal } from './PoolDetailModal';
import { useVaults } from '@/hooks/useVaults';

import usdcLogo from '@/assets/usdc-logo.png';
import ethLogo from '@/assets/eth-logo.png';
import gLogo from '@/assets/gravity-logo.png';

// ── Chain metadata ────────────────────────────────────────────────

const CHAIN_META: Record<string, { color: string; abbr: string }> = {
  Base: { color: 'bg-blue-500', abbr: 'BA' },
  Avalanche: { color: 'bg-red-500', abbr: 'AV' },
  Arbitrum: { color: 'bg-sky-500', abbr: 'AR' },
  Gravity: { color: 'bg-purple-500', abbr: 'GR' },
};

const CHAIN_FILTERS = [undefined, 'Base', 'Avalanche', 'Arbitrum', 'Gravity'] as const;

// ── Token logos registry ──────────────────────────────────────────

const TOKEN_LOGOS: Record<string, string> = {
  USDC: usdcLogo,
  WETH: ethLogo,
  ETH: ethLogo,
  '$G': gLogo,
  G: gLogo,
};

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

function TokenIcon({ symbol, size = 24 }: { symbol: string; size?: number }) {
  const src = TOKEN_LOGOS[symbol];
  if (src) {
    return (
      <img
        src={src}
        alt={symbol}
        className="rounded-full object-cover"
        style={{ width: size, height: size }}
        onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
      />
    );
  }
  return (
    <div
      className="rounded-full bg-muted flex items-center justify-center text-[8px] font-bold text-foreground"
      style={{ width: size, height: size }}
    >
      {symbol.slice(0, 2).toUpperCase()}
    </div>
  );
}

function TokenPairDisplay({ tokens, pair }: { tokens: string[]; pair: string }) {
  if (tokens.length >= 2) {
    return (
      <div className="flex items-center gap-1">
        <div className="flex -space-x-1.5">
          {tokens.slice(0, 2).map((t, i) => (
            <div key={i} className="border-2 border-card rounded-full">
              <TokenIcon symbol={t} size={24} />
            </div>
          ))}
        </div>
      </div>
    );
  }
  return <TokenIcon symbol={pair.split('-')[0] || pair} size={24} />;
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

// ── Vault Strategies ──────────────────────────────────────────────

const VAULT_STRATEGIES = [
  { name: 'USDC', symbol: 'USDC', apy: '8.2%', tvl: '$2.45M', allocation: '49%' },
  { name: 'WETH', symbol: 'WETH', apy: '5.1%', tvl: '$2.05M', allocation: '31%' },
  { name: '$G', symbol: '$G', apy: '12.4%', tvl: '5.0M $G', allocation: '20%' },
];

// ── Lumio Vault Card ──────────────────────────────────────────────

function LumioVaultCard({ isConnected, txPending }: { isConnected: boolean; txPending: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const [depositToken, setDepositToken] = useState<string>('USDC');

  const handleDeposit = () => {
    import('sonner').then(({ toast }) =>
      toast.info('Vault not deployed yet', {
        description: `Deposit ${depositToken} once the vault contract is live on-chain.`,
      })
    );
  };

  const handleWithdraw = () => {
    import('sonner').then(({ toast }) =>
      toast.info('Vault not deployed yet', {
        description: 'Withdraw will be available once the vault is live.',
      })
    );
  };

  return (
    <div className="rounded-2xl border border-border/30 bg-card overflow-hidden">
      {/* Header */}
      <div className="p-4 pb-3">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            {/* Stacked token logos */}
            <div className="flex -space-x-2">
              {VAULT_STRATEGIES.map((s) => (
                <div key={s.symbol} className="border-2 border-card rounded-full">
                  <TokenIcon symbol={s.symbol} size={28} />
                </div>
              ))}
            </div>
            <div>
              <h3 className="text-sm font-bold text-foreground">Lumio Vault</h3>
              <p className="text-[10px] text-muted-foreground">Multi-strategy • Auto-compound</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-base font-bold text-foreground">$9.5M</p>
            <p className="text-[10px] text-muted-foreground">TVL</p>
          </div>
        </div>

        {/* Strategy row */}
        <div className="flex items-center gap-1.5 mb-4 overflow-x-auto pb-1">
          {VAULT_STRATEGIES.map((s) => (
            <div
              key={s.name}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-muted/30 border border-border/10 shrink-0"
            >
              <TokenIcon symbol={s.symbol} size={16} />
              <span className="text-[11px] font-semibold text-foreground">{s.name}</span>
              <span className="text-[10px] font-bold text-primary">{s.apy}</span>
            </div>
          ))}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <div className="flex items-center flex-1 rounded-xl border border-border/30 overflow-hidden bg-muted/20">
            <select
              value={depositToken}
              onChange={(e) => setDepositToken(e.target.value)}
              className="h-9 bg-transparent px-2.5 text-xs font-semibold text-foreground focus:outline-none border-r border-border/20 cursor-pointer"
            >
              {VAULT_STRATEGIES.map((s) => (
                <option key={s.name} value={s.symbol === '$G' ? '$G' : s.symbol}>{s.name}</option>
              ))}
            </select>
            <Button
              size="sm"
              className="rounded-none rounded-r-xl gap-1.5 h-9 flex-1 border-0"
              disabled={!isConnected || txPending}
              onClick={handleDeposit}
            >
              <ArrowDownToLine className="w-3.5 h-3.5" /> Deposit
            </Button>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="rounded-xl gap-1.5 h-9 border-border/30"
            disabled={!isConnected || txPending}
            onClick={handleWithdraw}
          >
            <ArrowUpFromLine className="w-3.5 h-3.5" /> Withdraw
          </Button>
        </div>
      </div>

      {/* Expand toggle */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-center gap-1 py-2 text-[11px] text-muted-foreground hover:text-foreground transition-colors border-t border-border/10 bg-muted/5"
      >
        {expanded ? 'Hide' : 'View'} strategies
        {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
      </button>

      {expanded && (
        <div className="px-4 pb-4 space-y-1.5 pt-2">
          {VAULT_STRATEGIES.map((s) => (
            <div key={s.name} className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-muted/15 border border-border/10">
              <div className="flex items-center gap-2.5">
                <TokenIcon symbol={s.symbol} size={24} />
                <div>
                  <p className="text-xs font-semibold text-foreground">{s.name} Strategy</p>
                  <p className="text-[10px] text-muted-foreground">{s.allocation} allocation</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs font-bold text-foreground">{s.apy} <span className="text-[10px] font-normal text-muted-foreground">APY</span></p>
                <p className="text-[10px] text-muted-foreground">{s.tvl}</p>
              </div>
            </div>
          ))}
          <p className="text-[10px] text-muted-foreground text-center pt-1">
            Fees collected in $G • ERC4626 vault • Direct deposit
          </p>
        </div>
      )}
    </div>
  );
}

// ── Main EarnPanel ────────────────────────────────────────────────

export function EarnPanel() {
  const { isConnected, address } = useAccount();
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

  const { txPending } = useVaults();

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

  return (
    <div className="w-full max-w-[960px] mx-auto">
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-5">
        {/* LEFT COLUMN */}
        <div className="space-y-5">
          {/* Rewards Banner */}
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
                  Rewards earned <Info className="w-3.5 h-3.5 opacity-50" />
                </p>
              </div>
              <Button variant="outline" size="sm" className="rounded-xl text-sm font-medium shrink-0 border-border/60 hover:bg-muted/50">
                Collect
              </Button>
            </div>
          </div>

          {/* Lumio Vault */}
          <LumioVaultCard isConnected={isConnected} txPending={txPending} />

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
                  Connect your wallet to view positions.
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-border/30 bg-card p-10 flex flex-col items-center justify-center text-center">
                <div className="w-12 h-12 rounded-xl bg-muted/60 flex items-center justify-center mb-4">
                  <Layers className="w-6 h-6 text-muted-foreground" />
                </div>
                <h3 className="text-base font-semibold text-foreground mb-1">No positions yet</h3>
                <p className="text-sm text-muted-foreground max-w-xs">
                  Deposit into the Lumio Vault or explore pools below.
                </p>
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
                <span className="ml-2 text-sm text-muted-foreground">Loading pools...</span>
              </div>
            ) : error ? (
              <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-6 text-center">
                <p className="text-sm text-destructive font-medium">Failed to load pools</p>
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

      {/* Pool Detail Modal */}
      {selectedPool && (
        <PoolDetailModal pool={selectedPool} open={detailOpen} onOpenChange={setDetailOpen} />
      )}
    </div>
  );
}
