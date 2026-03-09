/**
 * EarnPanel — Lumio Earn Dashboard
 * Clean deposit/earn interface with real DeFiLlama pool data.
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
  Lock,
  RefreshCw,
  Shield,
  TrendingUp,
  Wallet,
  ArrowDownToLine,
  ArrowUpFromLine,
} from 'lucide-react';
import { useYieldPools, type YieldPool, type YieldSidebarPool } from '@/hooks/useYieldPools';
import { PoolDetailModal } from './PoolDetailModal';
import { useVaults } from '@/hooks/useVaults';

// Logos now use hardcoded CDN URLs in TOKEN_LOGOS / CHAIN_META for instant loading
const gLogo = 'https://assets.gravity.xyz/token_logo.png';

// ── Chain metadata ────────────────────────────────────────────────

const CHAIN_META: Record<string, { color: string; abbr: string; logo: string }> = {
  Base: { color: 'bg-blue-500', abbr: 'BA', logo: 'https://assets.coingecko.com/asset_platforms/images/131/small/base.jpeg' },
  Avalanche: { color: 'bg-red-500', abbr: 'AV', logo: 'https://assets.coingecko.com/coins/images/12559/small/Avalanche_Circle_RedWhite_Trans.png' },
  Arbitrum: { color: 'bg-sky-500', abbr: 'AR', logo: 'https://assets.coingecko.com/coins/images/16547/small/photo_2023-03-29_21.47.00.jpeg' },
  Gravity: { color: 'bg-purple-500', abbr: 'GR', logo: 'https://assets.gravity.xyz/token_logo.png' },
  Ethereum: { color: 'bg-slate-500', abbr: 'ET', logo: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png' },
  Optimism: { color: 'bg-red-400', abbr: 'OP', logo: 'https://assets.coingecko.com/coins/images/25244/small/Optimism.png' },
  Polygon: { color: 'bg-violet-500', abbr: 'PO', logo: 'https://assets.coingecko.com/coins/images/4713/small/polygon.png' },
  BSC: { color: 'bg-yellow-500', abbr: 'BS', logo: 'https://assets.coingecko.com/coins/images/825/small/bnb-icon2_2x.png' },
};

const CHAIN_FILTERS = [undefined, 'Base', 'Avalanche', 'Arbitrum', 'Gravity'] as const;

// ── Token logos registry (hardcoded CDN — instant load) ───────────

const TOKEN_LOGOS: Record<string, string> = {
  // Stablecoins
  USDC: 'https://assets.coingecko.com/coins/images/6319/small/usdc.png',
  'USDC.E': 'https://assets.coingecko.com/coins/images/6319/small/usdc.png',
  'USDC.e': 'https://assets.coingecko.com/coins/images/6319/small/usdc.png',
  USDbC: 'https://assets.coingecko.com/coins/images/6319/small/usdc.png',
  USDT: 'https://assets.coingecko.com/coins/images/325/small/Tether.png',
  'USDT.e': 'https://assets.coingecko.com/coins/images/325/small/Tether.png',
  DAI: 'https://assets.coingecko.com/coins/images/9956/small/Badge_Dai.png',
  FRAX: 'https://assets.coingecko.com/coins/images/13422/small/FRAX_icon.png',
  sUSD: 'https://assets.coingecko.com/coins/images/5013/small/sUSD.png',
  GHO: 'https://assets.coingecko.com/coins/images/30663/small/gho.png',
  MAI: 'https://assets.coingecko.com/coins/images/15264/small/mimatic-red.png',
  LUSD: 'https://assets.coingecko.com/coins/images/14666/small/Group_3.png',
  EURC: 'https://assets.coingecko.com/coins/images/26045/small/euro-coin.png',
  SUSDS: 'https://assets.coingecko.com/coins/images/39926/small/sUSDS.webp',
  SDAI: 'https://assets.coingecko.com/coins/images/32254/small/sdai.png',
  SUSDAI: 'https://assets.coingecko.com/coins/images/39926/small/sUSDS.webp',
  CRVUSD: 'https://assets.coingecko.com/coins/images/30118/small/crvusd.jpeg',

  // ETH & LSDs
  WETH: 'https://assets.coingecko.com/coins/images/2518/small/weth.png',
  ETH: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png',
  wstETH: 'https://assets.coingecko.com/coins/images/18834/small/wstETH.png',
  WSTETH: 'https://assets.coingecko.com/coins/images/18834/small/wstETH.png',
  stETH: 'https://assets.coingecko.com/coins/images/13442/small/steth_logo.png',
  rETH: 'https://assets.coingecko.com/coins/images/20764/small/reth.png',
  RETH: 'https://assets.coingecko.com/coins/images/20764/small/reth.png',
  cbETH: 'https://assets.coingecko.com/coins/images/27008/small/cbeth.png',
  CBETH: 'https://assets.coingecko.com/coins/images/27008/small/cbeth.png',
  WEETH: 'https://assets.coingecko.com/coins/images/33033/small/weETH.png',
  SUPEROETHB: 'https://assets.coingecko.com/coins/images/33723/small/super-oeth.png',

  // BTC variants
  WBTC: 'https://assets.coingecko.com/coins/images/7598/small/wrapped_bitcoin_wbtc.png',
  'WBTC.B': 'https://assets.coingecko.com/coins/images/7598/small/wrapped_bitcoin_wbtc.png',
  BTC: 'https://assets.coingecko.com/coins/images/1/small/bitcoin.png',
  cbBTC: 'https://assets.coingecko.com/coins/images/1/small/bitcoin.png',
  CBBTC: 'https://assets.coingecko.com/coins/images/1/small/bitcoin.png',
  'BTC.B': 'https://assets.coingecko.com/coins/images/1/small/bitcoin.png',
  'BTC.b': 'https://assets.coingecko.com/coins/images/1/small/bitcoin.png',
  tBTC: 'https://assets.coingecko.com/coins/images/11224/small/tBTC.png',

  // Avalanche ecosystem
  AVAX: 'https://assets.coingecko.com/coins/images/12559/small/Avalanche_Circle_RedWhite_Trans.png',
  WAVAX: 'https://assets.coingecko.com/coins/images/12559/small/Avalanche_Circle_RedWhite_Trans.png',
  sAVAX: 'https://assets.coingecko.com/coins/images/20737/small/savax.png',
  SAVAX: 'https://assets.coingecko.com/coins/images/20737/small/savax.png',
  ggAVAX: 'https://assets.coingecko.com/coins/images/28536/small/ggavax.png',
  JOE: 'https://assets.coingecko.com/coins/images/17569/small/traderjoe.png',
  QI: 'https://assets.coingecko.com/coins/images/18025/small/qi.png',

  // DeFi protocols
  AAVE: 'https://assets.coingecko.com/coins/images/12645/small/AAVE.png',
  COMP: 'https://assets.coingecko.com/coins/images/10775/small/COMP.png',
  CRV: 'https://assets.coingecko.com/coins/images/12124/small/Curve.png',
  MKR: 'https://assets.coingecko.com/coins/images/1364/small/Mark_Maker.png',
  UNI: 'https://assets.coingecko.com/coins/images/12504/small/uni.jpg',
  SNX: 'https://assets.coingecko.com/coins/images/3406/small/SNX.png',
  GMX: 'https://assets.coingecko.com/coins/images/18323/small/arbit.png',
  PENDLE: 'https://assets.coingecko.com/coins/images/15069/small/Pendle_Logo_Normal-03.png',
  AERO: 'https://assets.coingecko.com/coins/images/31745/small/token.png',
  BIFI: 'https://assets.coingecko.com/coins/images/12704/small/bifi.png',
  BAL: 'https://assets.coingecko.com/coins/images/11683/small/Balancer.png',
  SUSHI: 'https://assets.coingecko.com/coins/images/12271/small/512x512_Logo_no_chop.png',
  MORPHO: 'https://assets.coingecko.com/coins/images/38440/small/morpho.jpeg',

  // L2 / chain tokens
  ARB: 'https://assets.coingecko.com/coins/images/16547/small/photo_2023-03-29_21.47.00.jpeg',
  OP: 'https://assets.coingecko.com/coins/images/25244/small/Optimism.png',
  BNB: 'https://assets.coingecko.com/coins/images/825/small/bnb-icon2_2x.png',
  LINK: 'https://assets.coingecko.com/coins/images/877/small/chainlink-new-logo.png',

  // Gravity
  '$G': 'https://assets.gravity.xyz/token_logo.png',
  G: 'https://assets.gravity.xyz/token_logo.png',
  WG: 'https://assets.gravity.xyz/token_logo.png',

  // Morpho / Gauntlet vault tokens (map to underlying)
  STEAKUSDC: 'https://assets.coingecko.com/coins/images/6319/small/usdc.png',
  GTUSDCP: 'https://assets.coingecko.com/coins/images/6319/small/usdc.png',
  GTUSDA: 'https://assets.coingecko.com/coins/images/6319/small/usdc.png',
  RWAUSDI: 'https://assets.coingecko.com/coins/images/6319/small/usdc.png',

  // GLP / GMX LP
  GLP: 'https://assets.coingecko.com/coins/images/18323/small/arbit.png',
};

// ── Supported deposit assets ─────────────────────────────────────

const DEPOSIT_ASSETS = [
  { symbol: 'USDC', name: 'USDC', logo: TOKEN_LOGOS['USDC'] },
  { symbol: 'USDT', name: 'USDT', logo: TOKEN_LOGOS['USDT'] },
] as const;

// ── Helpers ───────────────────────────────────────────────────────

function formatTvl(v: number) {
  if (v >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(2)}M`;
  if (v >= 1e3) return `$${(v / 1e3).toFixed(0)}K`;
  return `$${v.toFixed(0)}`;
}

function ChainDot({ chain }: { chain: string }) {
  const meta = CHAIN_META[chain];
  if (meta?.logo) {
    return (
      <img
        src={meta.logo}
        alt={chain}
        className="inline-block w-3.5 h-3.5 rounded-full object-cover shrink-0"
        onError={(e) => {
          (e.target as HTMLImageElement).style.display = 'none';
        }}
        title={chain}
      />
    );
  }
  return (
    <span
      className={cn('inline-block w-2 h-2 rounded-full shrink-0', meta?.color || 'bg-muted-foreground')}
      title={chain}
    />
  );
}

function TokenIcon({ symbol, size = 24 }: { symbol: string; size?: number }) {
  // Try exact, uppercase, variations, and stripped versions
  const src = TOKEN_LOGOS[symbol] || TOKEN_LOGOS[symbol.toUpperCase()] || TOKEN_LOGOS[symbol.replace('.e', '.E')] || TOKEN_LOGOS[symbol.replace('.b', '.B')];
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
          {pool.apy.toFixed(2)}% <span className="text-[10px] font-normal text-muted-foreground">APY</span>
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

// ── Lumio Vault Card ──────────────────────────────────────────────

function LumioVaultCard({ isConnected, txPending }: { isConnected: boolean; txPending: boolean }) {
  const [depositAsset, setDepositAsset] = useState<string>('USDC');
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState<'deposit' | 'withdraw'>('deposit');

  const selectedAsset = DEPOSIT_ASSETS.find(a => a.symbol === depositAsset) || DEPOSIT_ASSETS[0];

  const handleAction = () => {
    import('sonner').then(({ toast }) =>
      toast.info('Vault not deployed yet', {
        description: `${mode === 'deposit' ? 'Deposit' : 'Withdraw'} will be available once the vault contract is live.`,
      })
    );
  };

  return (
    <div className="rounded-2xl border border-border/30 bg-card overflow-hidden">
      <div className="p-5">
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Shield className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h3 className="text-base font-bold text-foreground">Lumio Vault</h3>
              <p className="text-[11px] text-muted-foreground">Deposit stables • Earn $G & LUMI</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
            <Lock className="w-3 h-3" />
            <span>Audited</span>
          </div>
        </div>

        {/* Mode toggle */}
        <div className="flex rounded-xl bg-muted/30 p-0.5 mb-4">
          <button
            onClick={() => setMode('deposit')}
            className={cn(
              'flex-1 py-2 text-xs font-semibold rounded-[10px] transition-all',
              mode === 'deposit' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            Deposit
          </button>
          <button
            onClick={() => setMode('withdraw')}
            className={cn(
              'flex-1 py-2 text-xs font-semibold rounded-[10px] transition-all',
              mode === 'withdraw' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            Withdraw
          </button>
        </div>

        {/* Input area */}
        <div className="rounded-xl border border-border/20 bg-muted/10 p-3 mb-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] text-muted-foreground uppercase">
              {mode === 'deposit' ? 'You deposit' : 'You receive'}
            </span>
            <span className="text-[10px] text-muted-foreground">Balance: 0.00</span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))}
              placeholder="0.00"
              className="flex-1 bg-transparent text-xl font-bold text-foreground outline-none placeholder:text-muted-foreground/30"
            />
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-muted/40 border border-border/20 cursor-pointer shrink-0">
              <img src={selectedAsset.logo} alt={selectedAsset.symbol} className="w-5 h-5 rounded-full" />
              <select
                value={depositAsset}
                onChange={(e) => setDepositAsset(e.target.value)}
                className="bg-transparent text-sm font-semibold text-foreground outline-none cursor-pointer appearance-none pr-3"
              >
                {DEPOSIT_ASSETS.map((a) => (
                  <option key={a.symbol} value={a.symbol}>{a.symbol}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Earn info */}
        <div className="flex items-center justify-between px-1 mb-4">
          <span className="text-[11px] text-muted-foreground">You earn</span>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold text-foreground flex items-center gap-1">
              <img src={gLogo} alt="G" className="w-3.5 h-3.5 rounded-full" /> $G
            </span>
            <span className="text-[10px] text-muted-foreground">+</span>
            <span className="text-[11px] font-semibold text-primary">LUMI</span>
          </div>
        </div>

        {/* Action button */}
        <Button
          className="w-full rounded-xl h-11 text-sm font-semibold gap-2"
          disabled={!isConnected || txPending || !amount}
          onClick={handleAction}
        >
          {mode === 'deposit' ? (
            <><ArrowDownToLine className="w-4 h-4" /> Deposit {depositAsset}</>
          ) : (
            <><ArrowUpFromLine className="w-4 h-4" /> Withdraw {depositAsset}</>
          )}
        </Button>

        {!isConnected && (
          <p className="text-[10px] text-muted-foreground text-center mt-2">Connect wallet to deposit</p>
        )}
      </div>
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
          {/* Lumio Vault */}
          <LumioVaultCard isConnected={isConnected} txPending={txPending} />

          {/* Your Positions */}
          {isConnected && (
            <div>
              <h2 className="text-base font-bold text-foreground mb-3 flex items-center gap-2">
                Your positions
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary/10 text-primary font-medium">
                  {address?.slice(0, 6)}...{address?.slice(-4)}
                </span>
              </h2>
              <div className="rounded-2xl border border-border/30 bg-card p-8 flex flex-col items-center justify-center text-center">
                <Layers className="w-6 h-6 text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground">No active positions</p>
              </div>
            </div>
          )}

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
          {/* Live stats compact */}
          {stats && (
            <div className="rounded-xl border border-border/30 bg-card p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-muted-foreground uppercase">Total TVL</span>
                <span className="text-sm font-bold text-foreground">{formatTvl(stats.totalTvl)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-muted-foreground uppercase">Avg APY</span>
                <span className="text-sm font-bold text-foreground">{stats.avgApy.toFixed(1)}%</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-muted-foreground uppercase">Pools tracked</span>
                <span className="text-sm font-bold text-foreground">{stats.poolCount}</span>
              </div>
            </div>
          )}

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
            <span>• Live</span>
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
