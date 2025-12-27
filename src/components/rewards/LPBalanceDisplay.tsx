import { useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Loader2, Coins, TrendingUp, TrendingDown, Wallet } from 'lucide-react';
import { useLPMint } from '@/hooks/useLPMint';
import { cn } from '@/lib/utils';

interface LPBalanceDisplayProps {
  walletAddress: string | null;
  className?: string;
  compact?: boolean;
}

export function LPBalanceDisplay({ walletAddress, className, compact = false }: LPBalanceDisplayProps) {
  const { lpBalance, isLoadingBalance, fetchLPBalance } = useLPMint();

  useEffect(() => {
    if (walletAddress) {
      fetchLPBalance(walletAddress);
    }
  }, [walletAddress, fetchLPBalance]);

  if (!walletAddress) return null;

  if (compact) {
    return (
      <div className={cn(
        "flex items-center gap-2 px-3 py-2 rounded-lg bg-lumio-primary/10 border border-lumio-primary/20",
        className
      )}>
        <Coins className="w-4 h-4 text-lumio-primary" />
        {isLoadingBalance ? (
          <Loader2 className="w-4 h-4 animate-spin text-lumio-primary" />
        ) : (
          <>
            <span className="font-bold text-lumio-primary">{lpBalance?.balance || 0}</span>
            <Badge variant="secondary" className="text-xs">LP</Badge>
            <Badge variant="outline" className="text-xs text-muted-foreground">Beta</Badge>
          </>
        )}
      </div>
    );
  }

  return (
    <Card className={cn("bg-card/50 backdrop-blur border-lumio-primary/30", className)}>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Wallet className="w-5 h-5 text-lumio-primary" />
          Your LP Balance
          <Badge variant="secondary" className="text-xs ml-auto">Beta</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoadingBalance ? (
          <div className="flex items-center justify-center py-4">
            <Loader2 className="w-8 h-8 animate-spin text-lumio-primary" />
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Coins className="w-8 h-8 text-lumio-primary" />
                <div>
                  <span className="text-3xl font-bold">{lpBalance?.balance || 0}</span>
                  <span className="text-lg text-muted-foreground ml-2">LP</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="flex items-center gap-2 p-3 bg-green-500/10 rounded-lg">
                <TrendingUp className="w-4 h-4 text-green-500" />
                <div>
                  <div className="text-xs text-muted-foreground">Campaigns</div>
                  <div className="font-semibold text-green-500">{lpBalance?.campaignsCompleted || 0} completed</div>
                </div>
              </div>
              <div className="flex items-center gap-2 p-3 bg-purple-500/10 rounded-lg">
                <Wallet className="w-4 h-4 text-purple-500" />
                <div>
                  <div className="text-xs text-muted-foreground">Discord</div>
                  <div className="font-semibold text-purple-500">{lpBalance?.displayName || 'Connected'}</div>
                </div>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
