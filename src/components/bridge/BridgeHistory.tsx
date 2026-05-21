/**
 * BridgeHistory — Shows the connected wallet's previous bridges and the LP
 * rewards earned from them. Reads from the LP award history endpoint and
 * filters to `bridge` and `oft_bridge` reward types.
 */
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowRightLeft, History, Loader2, Sparkles, Zap } from 'lucide-react';
import { getLPAwardHistory } from '@/services/lpPurchaseApi';
import { cn } from '@/lib/utils';

interface BridgeHistoryProps {
  walletAddress?: string | null;
  /** If set, only entries of this kind are shown. Default: both. */
  kind?: 'bridge' | 'oft_bridge';
  className?: string;
  maxItems?: number;
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

export function BridgeHistory({
  walletAddress,
  kind,
  className,
  maxItems = 20,
}: BridgeHistoryProps) {
  const { data, isLoading, error } = useQuery({
    queryKey: ['bridge-history', walletAddress?.toLowerCase(), kind],
    queryFn: () => getLPAwardHistory(walletAddress as string, 100),
    enabled: !!walletAddress,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  // Debug logging
  if (error) {
    console.error('[BridgeHistory] Error fetching awards:', error);
  }
  if (data) {
    console.log('[BridgeHistory] Data received:', { walletAddress, data });
  }

  const items = (data?.awards || [])
    .filter((a) =>
      kind
        ? a.reward_type === kind
        : a.reward_type === 'bridge' || a.reward_type === 'oft_bridge'
    )
    .slice(0, maxItems);

  const totalLP = items.reduce((sum, a) => sum + (a.amount || 0), 0);

  return (
    <Card className={cn('border-lumio-border/40 bg-lumio-surface/30 backdrop-blur', className)}>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between text-base">
          <span className="flex items-center gap-2">
            <History className="w-4 h-4 text-lumio-primary" />
            Bridge history
          </span>
          {items.length > 0 && (
            <Badge variant="secondary" className="gap-1">
              <Sparkles className="w-3 h-3" />
              +{totalLP} LP
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {!walletAddress && (
          <p className="text-sm text-muted-foreground text-center py-6">
            Connect your wallet to see your bridge history.
          </p>
        )}

        {walletAddress && isLoading && (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        )}

        {walletAddress && error && (
          <p className="text-sm text-destructive text-center py-4">
            Failed to load history.
          </p>
        )}

        {walletAddress && !isLoading && !error && items.length === 0 && (
          <div className="flex flex-col items-center gap-2 py-6 text-center">
            <ArrowRightLeft className="w-6 h-6 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              No bridges yet. Your past bridges and earned LP will appear here.
            </p>
          </div>
        )}

        {items.map((a) => {
          const isOft = a.reward_type === 'oft_bridge';
          return (
            <div
              key={a.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-lumio-border/30 bg-background/40 px-3 py-2"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={cn(
                    'w-8 h-8 rounded-full flex items-center justify-center shrink-0',
                    isOft ? 'bg-purple-500/15 text-purple-400' : 'bg-lumio-primary/15 text-lumio-primary'
                  )}
                >
                  {isOft ? <Zap className="w-4 h-4" /> : <ArrowRightLeft className="w-4 h-4" />}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">
                    {a.reward_card_title || (isOft ? 'OFT Bridge' : 'Bridge')}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {timeAgo(a.created_at)}
                  </p>
                </div>
              </div>
              <Badge
                variant="outline"
                className="border-lumio-primary/40 text-lumio-primary shrink-0"
              >
                +{a.amount} LP
              </Badge>
            </div>
          );
        })}

        {walletAddress && items.length > 0 && (
          <p className="text-[11px] text-muted-foreground text-center pt-1">
            Tiers: $1–$50 → 5 LP · $50–$500 → 25 LP · $500+ → 100 LP
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export default BridgeHistory;
