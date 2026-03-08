/**
 * EarnPanel — Lumio Yield Aggregator
 *
 * Leverage-looping vaults for stablecoin yield.
 * Users deposit stables, earn $G + $LUMI rewards.
 * Displays TVL, pool size, APY, strategy details.
 */

import { useState, useEffect, useMemo } from 'react';
import { useAccount } from 'wagmi';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  TrendingUp,
  Shield,
  Zap,
  Lock,
  ChevronDown,
  ChevronUp,
  Info,
  Layers,
  RefreshCw,
  Sparkles,
  ArrowRight,
  ExternalLink,
  BarChart3,
  Wallet,
  Clock,
} from 'lucide-react';

// ── Types ─────────────────────────────────────────────────────────

interface Vault {
  id: string;
  name: string;
  asset: string;
  assetLogo: string;
  chain: string;
  chainLogo: string;
  strategy: 'leverage-loop' | 'lp-farm' | 'lending';
  baseApy: number;
  boostApy: number;
  totalApy: number;
  tvl: number;
  poolSize: number;
  leverage: number;
  maxLeverage: number;
  healthFactor: number;
  rewardTokens: { symbol: string; logo: string; apy: number }[];
  protocol: string;
  protocolLogo: string;
  riskLevel: 'low' | 'medium' | 'high';
  depositMin: number;
  userDeposited: number;
  userEarned: number;
  autoCompound: boolean;
  lockDays: number;
  featured: boolean;
}

// ── Mock Vault Data (would be fetched from API) ───────────────────

const MOCK_VAULTS: Vault[] = [
  {
    id: 'usdt-gravity-loop',
    name: 'USDT Leverage Vault',
    asset: 'USDT',
    assetLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0xdAC17F958D2ee523a2206206994597C13D831ec7/logo.png',
    chain: 'Gravity',
    chainLogo: 'https://assets.gravity.xyz/token_logo.png',
    strategy: 'leverage-loop',
    baseApy: 4.2,
    boostApy: 18.7,
    totalApy: 22.9,
    tvl: 2_847_320,
    poolSize: 5_000_000,
    leverage: 2.5,
    maxLeverage: 3.0,
    healthFactor: 1.82,
    rewardTokens: [
      { symbol: 'G', logo: 'https://assets.gravity.xyz/token_logo.png', apy: 12.5 },
      { symbol: 'LUMI', logo: '/lumio-logo.png', apy: 6.2 },
    ],
    protocol: 'DegenSwap',
    protocolLogo: '',
    riskLevel: 'medium',
    depositMin: 10,
    userDeposited: 0,
    userEarned: 0,
    autoCompound: true,
    lockDays: 0,
    featured: true,
  },
  {
    id: 'usdc-base-loop',
    name: 'USDC Leverage Vault',
    asset: 'USDC',
    assetLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48/logo.png',
    chain: 'Base',
    chainLogo: 'https://raw.githubusercontent.com/lifinance/types/main/src/assets/icons/chains/base.svg',
    strategy: 'leverage-loop',
    baseApy: 3.8,
    boostApy: 24.1,
    totalApy: 27.9,
    tvl: 4_129_500,
    poolSize: 10_000_000,
    leverage: 3.0,
    maxLeverage: 3.5,
    healthFactor: 1.65,
    rewardTokens: [
      { symbol: 'G', logo: 'https://assets.gravity.xyz/token_logo.png', apy: 15.3 },
      { symbol: 'LUMI', logo: '/lumio-logo.png', apy: 8.8 },
    ],
    protocol: 'Aave V3',
    protocolLogo: '',
    riskLevel: 'medium',
    depositMin: 5,
    userDeposited: 0,
    userEarned: 0,
    autoCompound: true,
    lockDays: 0,
    featured: true,
  },
  {
    id: 'usdt-base-stable',
    name: 'USDT Stable Yield',
    asset: 'USDT',
    assetLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0xdAC17F958D2ee523a2206206994597C13D831ec7/logo.png',
    chain: 'Base',
    chainLogo: 'https://raw.githubusercontent.com/lifinance/types/main/src/assets/icons/chains/base.svg',
    strategy: 'lending',
    baseApy: 5.1,
    boostApy: 3.2,
    totalApy: 8.3,
    tvl: 1_523_000,
    poolSize: 3_000_000,
    leverage: 1.0,
    maxLeverage: 1.0,
    healthFactor: 999,
    rewardTokens: [
      { symbol: 'LUMI', logo: '/lumio-logo.png', apy: 3.2 },
    ],
    protocol: 'Compound',
    protocolLogo: '',
    riskLevel: 'low',
    depositMin: 1,
    userDeposited: 0,
    userEarned: 0,
    autoCompound: true,
    lockDays: 0,
    featured: false,
  },
  {
    id: 'g-gravity-staking',
    name: 'G Staking Vault',
    asset: 'G',
    assetLogo: 'https://assets.gravity.xyz/token_logo.png',
    chain: 'Gravity',
    chainLogo: 'https://assets.gravity.xyz/token_logo.png',
    strategy: 'lp-farm',
    baseApy: 8.5,
    boostApy: 14.2,
    totalApy: 22.7,
    tvl: 6_891_000,
    poolSize: 15_000_000,
    leverage: 1.0,
    maxLeverage: 1.0,
    healthFactor: 999,
    rewardTokens: [
      { symbol: 'G', logo: 'https://assets.gravity.xyz/token_logo.png', apy: 8.5 },
      { symbol: 'LUMI', logo: '/lumio-logo.png', apy: 5.7 },
    ],
    protocol: 'DegenSwap',
    protocolLogo: '',
    riskLevel: 'low',
    depositMin: 100,
    userDeposited: 0,
    userEarned: 0,
    autoCompound: true,
    lockDays: 7,
    featured: false,
  },
];

// ── Helpers ───────────────────────────────────────────────────────

function formatUSD(value: number): string {
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(1)}K`;
  return `$${value.toFixed(2)}`;
}

function getRiskColor(risk: string) {
  switch (risk) {
    case 'low': return 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20';
    case 'medium': return 'text-amber-400 bg-amber-400/10 border-amber-400/20';
    case 'high': return 'text-red-400 bg-red-400/10 border-red-400/20';
    default: return 'text-muted-foreground bg-muted/50';
  }
}

function TokenIcon({ src, alt, size = 'w-5 h-5' }: { src: string; alt: string; size?: string }) {
  const [failed, setFailed] = useState(false);
  if (src && !failed) return <img src={src} alt={alt} className={`${size} rounded-full`} onError={() => setFailed(true)} />;
  return (
    <div className={`${size} rounded-full bg-muted flex items-center justify-center text-[9px] font-bold text-foreground`}>
      {alt.slice(0, 2).toUpperCase()}
    </div>
  );
}

// ── Animated Counter ──────────────────────────────────────────────

function AnimatedNumber({ value, prefix = '', suffix = '', decimals = 2 }: { value: number; prefix?: string; suffix?: string; decimals?: number }) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    const duration = 1200;
    const start = display;
    const diff = value - start;
    const startTime = Date.now();
    const animate = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(start + diff * eased);
      if (progress < 1) requestAnimationFrame(animate);
    };
    requestAnimationFrame(animate);
  }, [value]);
  return <span>{prefix}{display.toFixed(decimals)}{suffix}</span>;
}

// ── Strategy Flow Diagram ─────────────────────────────────────────

function StrategyFlow({ vault }: { vault: Vault }) {
  if (vault.strategy === 'leverage-loop') {
    return (
      <div className="relative p-3 rounded-xl bg-muted/30 border border-border/30">
        <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">Leverage Loop Strategy</p>
        <div className="flex items-center gap-1.5 text-[11px]">
          <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-primary/10 border border-primary/20 text-primary">
            <Wallet className="w-3 h-3" /> Deposit
          </div>
          <ArrowRight className="w-3 h-3 text-muted-foreground" />
          <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-accent/10 border border-accent/20 text-accent">
            <Layers className="w-3 h-3" /> Supply
          </div>
          <ArrowRight className="w-3 h-3 text-muted-foreground" />
          <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-secondary/10 border border-secondary/20 text-secondary-foreground">
            <RefreshCw className="w-3 h-3" /> Borrow
          </div>
          <ArrowRight className="w-3 h-3 text-muted-foreground" />
          <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-primary/10 border border-primary/20 text-primary">
            <Zap className="w-3 h-3" /> ×{vault.leverage.toFixed(1)}
          </div>
        </div>
        <div className="flex items-center gap-2 mt-2 text-[10px] text-muted-foreground">
          <Shield className="w-3 h-3 text-emerald-400" />
          <span>Health Factor: <span className={vault.healthFactor > 1.5 ? 'text-emerald-400' : 'text-amber-400'}>{vault.healthFactor.toFixed(2)}</span></span>
          <span className="text-border">•</span>
          <span>Auto-deleverage if HF &lt; 1.3</span>
        </div>
      </div>
    );
  }
  return null;
}

// ── Vault Card ────────────────────────────────────────────────────

function VaultCard({ vault, onDeposit }: { vault: Vault; onDeposit: (v: Vault) => void }) {
  const [expanded, setExpanded] = useState(false);
  const [amount, setAmount] = useState('');
  const utilization = (vault.tvl / vault.poolSize) * 100;

  return (
    <motion.div
      layout
      className={cn(
        'rounded-2xl border transition-all duration-300 overflow-hidden',
        vault.featured
          ? 'border-primary/30 bg-gradient-to-br from-card via-card to-primary/5'
          : 'border-border/40 bg-card',
        expanded && 'ring-1 ring-primary/20'
      )}
    >
      {/* Header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full p-4 text-left"
      >
        <div className="flex items-start justify-between gap-3">
          {/* Left: token + info */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative">
              <TokenIcon src={vault.assetLogo} alt={vault.asset} size="w-10 h-10" />
              <div className="absolute -bottom-1 -right-1">
                <TokenIcon src={vault.chainLogo} alt={vault.chain} size="w-4 h-4" />
              </div>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-sm text-foreground truncate">{vault.name}</h3>
                {vault.featured && (
                  <Sparkles className="w-3.5 h-3.5 text-primary shrink-0" />
                )}
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-[11px] text-muted-foreground">{vault.chain}</span>
                <span className="text-border text-[10px]">•</span>
                <span className="text-[11px] text-muted-foreground">{vault.protocol}</span>
                {vault.autoCompound && (
                  <>
                    <span className="text-border text-[10px]">•</span>
                    <span className="text-[10px] text-emerald-400 flex items-center gap-0.5">
                      <RefreshCw className="w-2.5 h-2.5" /> Auto
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right: APY */}
          <div className="text-right shrink-0">
            <div className="text-lg font-bold text-primary leading-tight">
              {vault.totalApy.toFixed(1)}%
            </div>
            <p className="text-[10px] text-muted-foreground">APY</p>
          </div>
        </div>

        {/* Stats row */}
        <div className="flex items-center gap-3 mt-3">
          <div className="flex-1">
            <p className="text-[10px] text-muted-foreground mb-1">TVL</p>
            <p className="text-xs font-medium text-foreground">{formatUSD(vault.tvl)}</p>
          </div>
          <div className="flex-1">
            <p className="text-[10px] text-muted-foreground mb-1">Pool Size</p>
            <p className="text-xs font-medium text-foreground">{formatUSD(vault.poolSize)}</p>
          </div>
          <div className="flex-1">
            <p className="text-[10px] text-muted-foreground mb-1">Leverage</p>
            <p className="text-xs font-medium text-foreground">×{vault.leverage.toFixed(1)}</p>
          </div>
          <Badge variant="outline" className={cn('text-[10px] px-2 py-0.5 border', getRiskColor(vault.riskLevel))}>
            {vault.riskLevel}
          </Badge>
          {expanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
        </div>

        {/* Pool utilization bar */}
        <div className="mt-3">
          <div className="flex items-center justify-between text-[10px] text-muted-foreground mb-1">
            <span>Pool Utilization</span>
            <span>{utilization.toFixed(1)}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-muted/50 overflow-hidden">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-primary to-accent"
              initial={{ width: 0 }}
              animate={{ width: `${utilization}%` }}
              transition={{ duration: 1, ease: 'easeOut' }}
            />
          </div>
        </div>
      </button>

      {/* Expanded details */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: 'easeInOut' }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 space-y-3">
              {/* Reward breakdown */}
              <div className="p-3 rounded-xl bg-muted/20 border border-border/20">
                <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">Reward Breakdown</p>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Base Supply APY</span>
                    <span className="text-foreground font-medium">{vault.baseApy}%</span>
                  </div>
                  {vault.rewardTokens.map((rt) => (
                    <div key={rt.symbol} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5 text-muted-foreground">
                        <TokenIcon src={rt.logo} alt={rt.symbol} size="w-3.5 h-3.5" />
                        <span>{rt.symbol} Rewards</span>
                      </div>
                      <span className="text-primary font-medium">+{rt.apy}%</span>
                    </div>
                  ))}
                  <div className="h-px bg-border/30 my-1" />
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-foreground">Total APY</span>
                    <span className="text-primary">{vault.totalApy}%</span>
                  </div>
                </div>
              </div>

              {/* Strategy visualization */}
              <StrategyFlow vault={vault} />

              {/* Deposit input */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-muted-foreground">Deposit {vault.asset}</span>
                  <span className="text-muted-foreground">Min: {vault.depositMin} {vault.asset}</span>
                </div>
                <div className="relative">
                  <Input
                    type="number"
                    placeholder="0.00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="h-12 text-lg font-medium pr-20 rounded-xl bg-muted/30 border-border/30 focus:border-primary/50 focus:ring-primary/20"
                  />
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                    <TokenIcon src={vault.assetLogo} alt={vault.asset} size="w-4 h-4" />
                    <span className="text-sm font-medium text-muted-foreground">{vault.asset}</span>
                  </div>
                </div>

                {amount && parseFloat(amount) > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: -5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-2.5 rounded-lg bg-primary/5 border border-primary/10 text-[11px]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Estimated Daily Earn</span>
                      <span className="text-primary font-medium">
                        ~${((parseFloat(amount) * vault.totalApy / 100) / 365).toFixed(4)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-muted-foreground">Estimated Monthly</span>
                      <span className="text-primary font-medium">
                        ~${((parseFloat(amount) * vault.totalApy / 100) / 12).toFixed(2)}
                      </span>
                    </div>
                  </motion.div>
                )}

                <Button
                  className="w-full h-12 text-sm font-semibold rounded-xl"
                  onClick={() => onDeposit(vault)}
                  disabled={!amount || parseFloat(amount) <= 0}
                >
                  <Zap className="w-4 h-4 mr-2" />
                  Deposit & Earn
                </Button>

                {vault.lockDays > 0 && (
                  <p className="text-[10px] text-muted-foreground flex items-center gap-1 justify-center">
                    <Lock className="w-3 h-3" /> {vault.lockDays}-day lock period
                  </p>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ── Main EarnPanel ────────────────────────────────────────────────

export function EarnPanel() {
  const { isConnected } = useAccount();
  const [filter, setFilter] = useState<'all' | 'stables' | 'native'>('all');
  const [sortBy, setSortBy] = useState<'apy' | 'tvl'>('apy');

  // Simulated live TVL
  const [totalTvl, setTotalTvl] = useState(15_391_820);
  useEffect(() => {
    const interval = setInterval(() => {
      setTotalTvl(prev => prev + Math.random() * 500 - 200);
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  const filteredVaults = useMemo(() => {
    let vaults = [...MOCK_VAULTS];
    if (filter === 'stables') vaults = vaults.filter(v => ['USDT', 'USDC', 'USDC.e'].includes(v.asset));
    if (filter === 'native') vaults = vaults.filter(v => ['G', 'ETH'].includes(v.asset));
    vaults.sort((a, b) => sortBy === 'apy' ? b.totalApy - a.totalApy : b.tvl - a.tvl);
    return vaults;
  }, [filter, sortBy]);

  const totalDailyYield = useMemo(() => {
    return MOCK_VAULTS.reduce((sum, v) => sum + (v.tvl * v.totalApy / 100 / 365), 0);
  }, []);

  const handleDeposit = (vault: Vault) => {
    // TODO: integrate with smart contracts
    console.log('Deposit to vault:', vault.id);
  };

  return (
    <div className="space-y-4">
      {/* Hero stats */}
      <div className="rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/5 via-card to-card p-4 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
        <div className="relative">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-primary" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-foreground">Lumio Earn</h2>
              <p className="text-[10px] text-muted-foreground">Automated yield strategies</p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <p className="text-[10px] text-muted-foreground">Total TVL</p>
              <p className="text-base font-bold text-foreground">
                <AnimatedNumber value={totalTvl / 1_000_000} prefix="$" suffix="M" />
              </p>
            </div>
            <div>
              <p className="text-[10px] text-muted-foreground">Daily Yield</p>
              <p className="text-base font-bold text-emerald-400">
                {formatUSD(totalDailyYield)}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-muted-foreground">Vaults</p>
              <p className="text-base font-bold text-foreground">{MOCK_VAULTS.length}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2">
        {(['all', 'stables', 'native'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={cn(
              'px-3 py-1.5 rounded-lg text-[11px] font-medium transition-all',
              filter === f
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted/40 text-muted-foreground hover:bg-muted/60'
            )}
          >
            {f === 'all' ? 'All Vaults' : f === 'stables' ? 'Stablecoins' : 'Native'}
          </button>
        ))}
        <div className="flex-1" />
        <button
          onClick={() => setSortBy(sortBy === 'apy' ? 'tvl' : 'apy')}
          className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] text-muted-foreground hover:text-foreground transition-colors"
        >
          <BarChart3 className="w-3 h-3" />
          {sortBy === 'apy' ? 'APY' : 'TVL'}
        </button>
      </div>

      {/* Vault list */}
      <div className="space-y-3">
        {filteredVaults.map((vault) => (
          <VaultCard key={vault.id} vault={vault} onDeposit={handleDeposit} />
        ))}
      </div>

      {/* Footer */}
      <div className="text-center space-y-1">
        <p className="text-[10px] text-muted-foreground flex items-center justify-center gap-1">
          <Shield className="w-3 h-3" /> Strategies audited • Auto-compound enabled
        </p>
        <p className="text-[10px] text-muted-foreground flex items-center justify-center gap-1">
          <Clock className="w-3 h-3" /> Yields update every 60s • Rates are variable
        </p>
      </div>
    </div>
  );
}
