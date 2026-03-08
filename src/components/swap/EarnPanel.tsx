/**
 * EarnPanel — Lumio Earn (Uniswap-style)
 *
 * - Rewards earned banner with collect button
 * - Your positions section with filters
 * - Pools with rewards sidebar
 * - Top pools by TVL sidebar
 */

import { useState } from 'react';
import { useAccount } from 'wagmi';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  ArrowRight,
  ChevronDown,
  Info,
  Layers,
  Plus,
  Search,
  Sparkles,
  TrendingUp,
  Wallet,
} from 'lucide-react';

// ── Types ─────────────────────────────────────────────────────────

interface Pool {
  id: string;
  token0: { symbol: string; logo: string };
  token1: { symbol: string; logo: string };
  version: string;
  fee: string;
  apr: number;
  aprChange?: number;
  tvl: number;
  hasRewards?: boolean;
}

// ── Mock Data ─────────────────────────────────────────────────────

const REWARDED_POOLS: Pool[] = [
  {
    id: 'usdc-usdt-v4',
    token0: { symbol: 'USDC', logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48/logo.png' },
    token1: { symbol: 'USDT', logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0xdAC17F958D2ee523a2206206994597C13D831ec7/logo.png' },
    version: 'v4',
    fee: '0.0008%',
    apr: 0.42,
    aprChange: 3.32,
    tvl: 12_400_000,
    hasRewards: true,
  },
  {
    id: 'usde-usdt-v4',
    token0: { symbol: 'G', logo: 'https://assets.gravity.xyz/token_logo.png' },
    token1: { symbol: 'USDT', logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0xdAC17F958D2ee523a2206206994597C13D831ec7/logo.png' },
    version: 'v4',
    fee: '0.0045%',
    apr: 0.79,
    aprChange: 2.82,
    tvl: 8_200_000,
    hasRewards: true,
  },
];

const TOP_TVL_POOLS: Pool[] = [
  {
    id: 'lumi-eth-v2',
    token0: { symbol: 'LUMI', logo: '/lumio-logo.png' },
    token1: { symbol: 'ETH', logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png' },
    version: 'v2',
    fee: '0.3%',
    apr: 0.01,
    tvl: 45_600_000,
  },
  {
    id: 'usdc-eth-v3',
    token0: { symbol: 'USDC', logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48/logo.png' },
    token1: { symbol: 'ETH', logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png' },
    version: 'v3',
    fee: '0.05%',
    apr: 29.01,
    tvl: 38_900_000,
  },
  {
    id: 'g-usdc-v3',
    token0: { symbol: 'G', logo: 'https://assets.gravity.xyz/token_logo.png' },
    token1: { symbol: 'USDC', logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48/logo.png' },
    version: 'v4',
    fee: '0.01%',
    apr: 14.56,
    tvl: 22_100_000,
  },
];

// ── Helpers ───────────────────────────────────────────────────────

function TokenIcon({ src, alt, size = 'w-8 h-8' }: { src: string; alt: string; size?: string }) {
  const [failed, setFailed] = useState(false);
  if (src && !failed) {
    return <img src={src} alt={alt} className={cn(size, 'rounded-full object-cover')} onError={() => setFailed(true)} />;
  }
  return (
    <div className={cn(size, 'rounded-full bg-muted flex items-center justify-center text-[10px] font-bold text-foreground border border-border/30')}>
      {alt.slice(0, 2).toUpperCase()}
    </div>
  );
}

function PairLogos({ token0, token1, size = 'w-8 h-8' }: { token0: { symbol: string; logo: string }; token1: { symbol: string; logo: string }; size?: string }) {
  return (
    <div className="relative flex items-center">
      <TokenIcon src={token0.logo} alt={token0.symbol} size={size} />
      <div className="-ml-2.5">
        <TokenIcon src={token1.logo} alt={token1.symbol} size={size} />
      </div>
    </div>
  );
}

function formatTvl(v: number) {
  if (v >= 1e9) return `$${(v / 1e9).toFixed(1)}B`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
  if (v >= 1e3) return `$${(v / 1e3).toFixed(0)}K`;
  return `$${v.toFixed(0)}`;
}

// ── PoolRow (compact for sidebar lists) ───────────────────────────

function PoolRow({ pool }: { pool: Pool }) {
  return (
    <div className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl border border-border/30 bg-card hover:bg-muted/30 transition-colors cursor-pointer group">
      <div className="flex items-center gap-3 min-w-0">
        <PairLogos token0={pool.token0} token1={pool.token1} size="w-7 h-7" />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground truncate">
            {pool.token0.symbol} / {pool.token1.symbol}
          </p>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-medium">{pool.version}</span>
            <span className="text-[10px] text-muted-foreground">{pool.fee}</span>
          </div>
        </div>
      </div>
      <div className="text-right shrink-0">
        <p className="text-sm font-semibold text-foreground">{pool.apr.toFixed(2)}% <span className="text-[10px] font-normal text-muted-foreground">APR</span></p>
        {pool.aprChange !== undefined && (
          <p className={cn('text-[11px] font-medium', pool.aprChange >= 0 ? 'text-emerald-400' : 'text-red-400')}>
            {pool.aprChange >= 0 ? '+' : ''}{pool.aprChange.toFixed(2)}%
          </p>
        )}
      </div>
    </div>
  );
}

// ── Main EarnPanel ────────────────────────────────────────────────

export function EarnPanel() {
  const { isConnected } = useAccount();

  return (
    <div className="w-full max-w-[900px] mx-auto">
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-5">

        {/* ── LEFT COLUMN ── */}
        <div className="space-y-5">

          {/* Rewards Earned Banner */}
          <div className="rounded-2xl border border-border/40 bg-card p-5 relative overflow-hidden">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_50%,hsl(var(--primary)/0.04),transparent_70%)]" />
            <div className="relative flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5 mb-1">
                  <span className="text-2xl font-bold text-foreground">0 LUMI</span>
                  <Sparkles className="w-5 h-5 text-primary" />
                </div>
                <p className="text-sm text-muted-foreground flex items-center gap-1">
                  Rewards earned <Info className="w-3.5 h-3.5 opacity-50" />
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="rounded-xl text-sm font-medium shrink-0 border-border/60 hover:bg-muted/50"
              >
                Collect rewards
              </Button>
            </div>

            <div className="relative mt-5 pt-4 border-t border-border/20">
              <button className="flex items-center gap-1.5 text-sm text-primary hover:text-primary/80 font-medium transition-colors group">
                Find pools with LUMI rewards
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </button>
              <p className="text-[12px] text-muted-foreground mt-0.5">
                Eligible pools have token rewards so you can earn more
              </p>
            </div>
          </div>

          {/* Your Positions */}
          <div>
            <h2 className="text-lg font-bold text-foreground mb-3">Your positions</h2>

            {/* Position Filters */}
            <div className="flex items-center gap-2 mb-4 flex-wrap">
              <Button
                size="sm"
                className="rounded-full gap-1.5 h-9 pl-3 pr-2 bg-foreground text-background hover:bg-foreground/90"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-60" />
              </Button>
              <Button variant="outline" size="sm" className="rounded-full h-9 gap-1 border-border/50 text-muted-foreground hover:text-foreground">
                Status <ChevronDown className="w-3.5 h-3.5 opacity-50" />
              </Button>
              <Button variant="outline" size="sm" className="rounded-full h-9 gap-1 border-border/50 text-muted-foreground hover:text-foreground">
                Protocol <ChevronDown className="w-3.5 h-3.5 opacity-50" />
              </Button>
            </div>

            {/* Empty State */}
            <div className="rounded-2xl border border-border/30 bg-card p-10 flex flex-col items-center justify-center text-center">
              <div className="w-12 h-12 rounded-xl bg-muted/60 flex items-center justify-center mb-4">
                <Layers className="w-6 h-6 text-muted-foreground" />
              </div>
              <h3 className="text-base font-semibold text-foreground mb-1">No positions</h3>
              <p className="text-sm text-muted-foreground max-w-xs">
                You don't have any liquidity positions. Create a new position to start earning.
              </p>
              <Button className="mt-4 rounded-xl gap-1.5" size="sm">
                <Plus className="w-4 h-4" />
                New Position
              </Button>
            </div>
          </div>
        </div>

        {/* ── RIGHT COLUMN (Sidebar) ── */}
        <div className="space-y-6">

          {/* Pools with rewards */}
          <div>
            <h3 className="text-base font-bold text-foreground mb-3">Pools with rewards</h3>
            <div className="space-y-2">
              {REWARDED_POOLS.map((pool) => (
                <PoolRow key={pool.id} pool={pool} />
              ))}
            </div>
            <button className="mt-3 flex items-center gap-1 text-sm text-primary hover:text-primary/80 font-medium transition-colors group">
              Explore Gravity pools
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>

          {/* Top pools by TVL */}
          <div>
            <h3 className="text-base font-bold text-foreground mb-3">Top pools by TVL</h3>
            <div className="space-y-2">
              {TOP_TVL_POOLS.map((pool) => (
                <PoolRow key={pool.id} pool={pool} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
