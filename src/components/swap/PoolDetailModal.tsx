import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ExternalLink, Shield, AlertTriangle, TrendingUp, BarChart3 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { YieldPool } from '@/hooks/useYieldPools';

function formatTvl(v: number) {
  if (v >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(2)}M`;
  if (v >= 1e3) return `$${(v / 1e3).toFixed(0)}K`;
  return `$${v.toFixed(0)}`;
}

function formatVolume(v: number | null) {
  if (!v) return '—';
  return formatTvl(v);
}

const IL_RISK_CONFIG: Record<string, { label: string; color: string; icon: typeof Shield }> = {
  no: { label: 'No IL Risk', color: 'text-green-500', icon: Shield },
  yes: { label: 'IL Risk', color: 'text-yellow-500', icon: AlertTriangle },
};

const CHAIN_COLORS: Record<string, string> = {
  Base: 'bg-blue-500',
  Avalanche: 'bg-red-500',
  Arbitrum: 'bg-sky-500',
  Gravity: 'bg-purple-500',
};

interface PoolDetailModalProps {
  pool: YieldPool | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PoolDetailModal({ pool, open, onOpenChange }: PoolDetailModalProps) {
  if (!pool) return null;

  const ilConfig = IL_RISK_CONFIG[pool.ilRisk] || IL_RISK_CONFIG.yes;
  const IlIcon = ilConfig.icon;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md bg-card border-border/40">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            {/* Token pair icons */}
            <div className="flex -space-x-2">
              {pool.tokens.slice(0, 2).map((t, i) => (
                <div
                  key={i}
                  className="w-8 h-8 rounded-full bg-muted border-2 border-card flex items-center justify-center text-xs font-bold text-foreground"
                >
                  {t.slice(0, 2).toUpperCase()}
                </div>
              ))}
            </div>
            <div>
              <p className="text-lg font-bold text-foreground">{pool.pair}</p>
              <div className="flex items-center gap-2 mt-0.5">
                <span className={cn('w-2 h-2 rounded-full', CHAIN_COLORS[pool.chain] || 'bg-muted-foreground')} />
                <span className="text-xs text-muted-foreground">{pool.chain}</span>
                <span className="text-xs px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-medium">{pool.protocol}</span>
              </div>
            </div>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          {/* APY Breakdown */}
          <div className="rounded-xl border border-border/30 bg-muted/10 p-4 space-y-3">
            <div className="flex items-center gap-2 mb-1">
              <TrendingUp className="w-4 h-4 text-primary" />
              <span className="text-sm font-semibold text-foreground">APY Breakdown</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-[10px] text-muted-foreground uppercase">Total APY</p>
                <p className="text-xl font-bold text-foreground">{pool.apy.toFixed(2)}%</p>
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground uppercase">Base APY</p>
                <p className="text-lg font-semibold text-foreground">{pool.apyBase.toFixed(2)}%</p>
              </div>
              {pool.apyReward > 0 && (
                <div>
                  <p className="text-[10px] text-muted-foreground uppercase">Reward APY</p>
                  <p className="text-lg font-semibold text-primary">+{pool.apyReward.toFixed(2)}%</p>
                </div>
              )}
              {pool.apyBase7d !== null && (
                <div>
                  <p className="text-[10px] text-muted-foreground uppercase">7d Base APY</p>
                  <p className="text-sm font-medium text-foreground">{pool.apyBase7d.toFixed(2)}%</p>
                </div>
              )}
              {pool.apyMean30d !== null && (
                <div>
                  <p className="text-[10px] text-muted-foreground uppercase">30d Avg APY</p>
                  <p className="text-sm font-medium text-foreground">{pool.apyMean30d.toFixed(2)}%</p>
                </div>
              )}
            </div>
          </div>

          {/* Pool Stats */}
          <div className="rounded-xl border border-border/30 bg-muted/10 p-4 space-y-3">
            <div className="flex items-center gap-2 mb-1">
              <BarChart3 className="w-4 h-4 text-primary" />
              <span className="text-sm font-semibold text-foreground">Pool Stats</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-[10px] text-muted-foreground uppercase">TVL</p>
                <p className="text-lg font-bold text-foreground">{formatTvl(pool.tvl)}</p>
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground uppercase">24h Volume</p>
                <p className="text-lg font-semibold text-foreground">{formatVolume(pool.volumeUsd1d)}</p>
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground uppercase">7d Volume</p>
                <p className="text-sm font-medium text-foreground">{formatVolume(pool.volumeUsd7d)}</p>
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground uppercase">Exposure</p>
                <p className="text-sm font-medium text-foreground capitalize">{pool.exposure}</p>
              </div>
            </div>
          </div>

          {/* Risk Info */}
          <div className="flex items-center gap-3 px-4 py-3 rounded-xl border border-border/30 bg-muted/10">
            <IlIcon className={cn('w-4 h-4', ilConfig.color)} />
            <div>
              <p className={cn('text-sm font-medium', ilConfig.color)}>{ilConfig.label}</p>
              <p className="text-[11px] text-muted-foreground">
                {pool.ilRisk === 'no' 
                  ? 'Single-asset or stable pair — no impermanent loss exposure'
                  : 'This pool has impermanent loss risk from volatile asset pairs'}
              </p>
            </div>
            {pool.stablecoin && (
              <span className="ml-auto text-[10px] px-2 py-1 rounded-full bg-primary/10 text-primary font-medium">
                Stablecoin
              </span>
            )}
          </div>

          {/* Reward Tokens */}
          {pool.rewardTokens.length > 0 && (
            <div className="px-4 py-3 rounded-xl border border-border/30 bg-muted/10">
              <p className="text-[10px] text-muted-foreground uppercase mb-1.5">Reward Tokens</p>
              <div className="flex flex-wrap gap-1.5">
                {pool.rewardTokens.map((t, i) => (
                  <span key={i} className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium">
                    {t.length > 10 ? `${t.slice(0, 6)}...${t.slice(-4)}` : t}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Pool Meta */}
          {pool.poolMeta && (
            <p className="text-xs text-muted-foreground px-1">
              Pool info: {pool.poolMeta}
            </p>
          )}

          {/* CTA */}
          {pool.protocolUrl ? (
            <Button
              className="w-full rounded-xl gap-2"
              onClick={() => window.open(pool.protocolUrl!, '_blank')}
            >
              Deposit on {pool.protocol}
              <ExternalLink className="w-4 h-4" />
            </Button>
          ) : (
            <Button
              variant="outline"
              className="w-full rounded-xl gap-2"
              disabled
            >
              Direct deposit not available
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
