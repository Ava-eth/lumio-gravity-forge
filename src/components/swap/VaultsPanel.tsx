/**
 * VaultsPanel — Lumio Auto-Compounding Vaults UI
 * 
 * Displays deployed vaults with TVL, APY estimates, fee info,
 * user positions, and deposit/withdraw/harvest actions.
 */

import { useState } from 'react';
import { useAccount } from 'wagmi';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  HelpCircle,
  Loader2,
  Lock,
  RefreshCw,
  Shield,
  Sparkles,
  TrendingUp,
  Wallet,
  Zap,
} from 'lucide-react';
import { useVaults, type VaultInfo } from '@/hooks/useVaults';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

// ── Helpers ───────────────────────────────────────────────────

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

const WANT_TOKEN_ICONS: Record<string, string> = {
  USDC: '💲',
  WETH: 'Ξ',
  '$G': '🟣',
};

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
      {/* Header Row */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-3 px-4 py-4 hover:bg-muted/20 transition-colors text-left"
      >
        {/* Token icon */}
        <div className="w-10 h-10 rounded-xl bg-muted/60 flex items-center justify-center text-lg shrink-0">
          {icon}
        </div>

        {/* Name & meta */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-foreground truncate">{vault.name}</span>
            {vault.isPaused && (
              <span className="text-[9px] px-1.5 py-0.5 rounded bg-destructive/10 text-destructive font-semibold">
                PAUSED
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-medium">
              {vault.wantSymbol}
            </span>
            <span className="text-[10px] text-muted-foreground">Auto-compound</span>
          </div>
        </div>

        {/* TVL */}
        <div className="text-right shrink-0">
          <p className="text-sm font-bold text-foreground">{vault.tvlFormatted}</p>
          <p className="text-[10px] text-muted-foreground">TVL</p>
        </div>

        {/* Price per share */}
        <div className="text-right shrink-0 hidden sm:block">
          <p className="text-sm font-semibold text-foreground">{vault.pricePerShareFormatted}</p>
          <p className="text-[10px] text-muted-foreground">{vault.wantSymbol}/share</p>
        </div>

        {/* Expand */}
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-muted-foreground shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />
        )}
      </button>

      {/* Expanded Detail */}
      {expanded && (
        <div className="px-4 pb-4 space-y-4 border-t border-border/20">
          {/* Stats Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4">
            <StatMini label="Performance Fee" value={formatBps(vault.performanceFeeBps)} icon={<Zap className="w-3 h-3" />} />
            <StatMini label="Management Fee" value={formatBps(vault.managementFeeBps)} icon={<Shield className="w-3 h-3" />} />
            <StatMini label="Deposit Fee" value={formatBps(vault.depositFeeBps)} icon={<ArrowDownToLine className="w-3 h-3" />} />
            <StatMini label="Last Harvest" value={timeSince(vault.lastHarvestTimestamp)} icon={<RefreshCw className="w-3 h-3" />} />
          </div>

          {/* Pending Yield */}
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

          {/* Fee Collection Stats */}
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

          {/* Strategy */}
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

          {/* Action Buttons */}
          <div className="flex items-center gap-2 pt-1">
            <Button
              size="sm"
              className="rounded-xl gap-1.5 flex-1"
              disabled={!isConnected || txPending || vault.isPaused}
              onClick={() => onDeposit(vault)}
            >
              <ArrowDownToLine className="w-3.5 h-3.5" />
              Deposit
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="rounded-xl gap-1.5 flex-1 border-border/50"
              disabled={!isConnected || txPending}
              onClick={() => onWithdraw(vault)}
            >
              <ArrowUpFromLine className="w-3.5 h-3.5" />
              Withdraw
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="rounded-xl gap-1.5 border-primary/30 text-primary hover:bg-primary/10"
              disabled={txPending}
              onClick={() => onHarvest(vault)}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Harvest
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Mini Stat ─────────────────────────────────────────────────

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

// ── Main Panel ────────────────────────────────────────────────

export function VaultsPanel() {
  const { isConnected } = useAccount();
  const {
    vaults,
    userPositions,
    isLoading,
    txPending,
    depositToVault,
    withdrawFromVault,
    harvestVault,
  } = useVaults();

  const handleDeposit = (vault: VaultInfo) => {
    // In production, open a deposit modal with amount input
    // For now, show toast
    import('sonner').then(({ toast }) =>
      toast.info('Deposit modal coming soon', {
        description: `Deploy the vault contract first, then connect to deposit ${vault.wantSymbol}.`,
      })
    );
  };

  const handleWithdraw = (vault: VaultInfo) => {
    import('sonner').then(({ toast }) =>
      toast.info('Withdraw modal coming soon', {
        description: `Deploy the vault contract first, then connect to withdraw.`,
      })
    );
  };

  const handleHarvest = (vault: VaultInfo) => {
    import('sonner').then(({ toast }) =>
      toast.info('Harvest', {
        description: `Auto-compound yield and collect $G fees. Deploy contract first.`,
      })
    );
  };

  return (
    <div className="w-full max-w-[960px] mx-auto">
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-5">

        {/* ── LEFT COLUMN ── */}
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

          {/* Your Positions Summary */}
          {isConnected && (
            <div className="rounded-2xl border border-border/30 bg-card p-4">
              <h2 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
                <Wallet className="w-4 h-4 text-muted-foreground" />
                Your Vault Positions
              </h2>
              {userPositions.every((p) => p.shares === 0n) ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No active positions. Deposit into a vault below to start earning.
                </p>
              ) : (
                <div className="space-y-2">
                  {userPositions
                    .filter((p) => p.shares > 0n)
                    .map((p) => {
                      const vault = vaults.find((v) => v.address === p.vaultAddress);
                      return (
                        <div
                          key={p.vaultAddress}
                          className="flex items-center justify-between px-3 py-2 rounded-lg bg-muted/20"
                        >
                          <span className="text-sm font-medium text-foreground">{vault?.name || 'Vault'}</span>
                          <span className="text-sm text-foreground font-semibold">
                            {p.assetsFormatted} {vault?.wantSymbol}
                          </span>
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
              <span className="text-[10px] px-2 py-1 rounded-lg bg-muted/40 text-muted-foreground font-medium">
                {vaults.length} vaults
              </span>
            </div>

            {isLoading ? (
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
                    onDeposit={handleDeposit}
                    onWithdraw={handleWithdraw}
                    onHarvest={handleHarvest}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ── RIGHT COLUMN (Sidebar) ── */}
        <div className="space-y-5">

          {/* How it works */}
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

          {/* Fee Structure */}
          <div className="rounded-2xl border border-border/30 bg-card p-4">
            <h3 className="text-sm font-bold text-foreground mb-3">$G Fee Structure</h3>
            <div className="space-y-2">
              <FeeRow label="Performance Fee" value="Up to 20%" desc="% of harvested yield" />
              <FeeRow label="Management Fee" value="Up to 2%" desc="Annualized on TVL" />
              <FeeRow label="Deposit Fee" value="Up to 0.5%" desc="On deposit (optional)" />
            </div>
            <div className="mt-3 pt-3 border-t border-border/20">
              <p className="text-[10px] text-muted-foreground leading-relaxed">
                All fees are converted to <span className="text-primary font-semibold">$G</span> via DEX swap and sent to the ecosystem treasury. This creates constant buy pressure on $G.
              </p>
            </div>
          </div>

          {/* Security */}
          <div className="rounded-2xl border border-border/30 bg-card p-4">
            <h3 className="text-sm font-bold text-foreground mb-3 flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-primary" />
              Security
            </h3>
            <ul className="space-y-1.5 text-[11px] text-muted-foreground">
              <li className="flex items-center gap-1.5">
                <span className="w-1 h-1 rounded-full bg-emerald-500 shrink-0" />
                48h timelock on strategy migrations
              </li>
              <li className="flex items-center gap-1.5">
                <span className="w-1 h-1 rounded-full bg-emerald-500 shrink-0" />
                Ownable2Step ownership (2-step transfer)
              </li>
              <li className="flex items-center gap-1.5">
                <span className="w-1 h-1 rounded-full bg-emerald-500 shrink-0" />
                ReentrancyGuard on all state-changing calls
              </li>
              <li className="flex items-center gap-1.5">
                <span className="w-1 h-1 rounded-full bg-emerald-500 shrink-0" />
                Emergency withdraw function
              </li>
              <li className="flex items-center gap-1.5">
                <span className="w-1 h-1 rounded-full bg-emerald-500 shrink-0" />
                Fee caps enforced in contract
              </li>
            </ul>
          </div>

          {/* Deploy CTA */}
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
              <ExternalLink className="w-3.5 h-3.5" />
              Open Remix IDE
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Fee Row ───────────────────────────────────────────────────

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
