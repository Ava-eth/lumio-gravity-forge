import { useBadgeTier, BadgeTier } from '@/hooks/useBadgeTier';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Award, Sparkles, Trophy, Crown } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PerksProps {
  walletAddress: string | undefined;
  className?: string;
}

const BADGE_CONFIG: Record<BadgeTier, {
  icon: React.ReactNode;
  color: string;
  bgColor: string;
  borderColor: string;
  description: string;
}> = {
  None: {
    icon: <Award className="w-8 h-8 text-gray-400" />,
    color: 'text-gray-600',
    bgColor: 'bg-gray-50',
    borderColor: 'border-gray-200',
    description: 'Collect NFTs from eligible collections to unlock honor badges and perks.',
  },
  Bronze: {
    icon: <Award className="w-8 h-8 text-amber-600" />,
    color: 'text-amber-600',
    bgColor: 'bg-amber-50',
    borderColor: 'border-amber-200',
    description: 'Bronze badge holder - Enhanced LP claim rewards!',
  },
  Silver: {
    icon: <Sparkles className="w-8 h-8 text-slate-500" />,
    color: 'text-slate-600',
    bgColor: 'bg-slate-50',
    borderColor: 'border-slate-300',
    description: 'Silver badge holder - Superior LP claim rewards!',
  },
  Gold: {
    icon: <Trophy className="w-8 h-8 text-yellow-500" />,
    color: 'text-yellow-600',
    bgColor: 'bg-yellow-50',
    borderColor: 'border-yellow-300',
    description: 'Gold badge holder - Premium LP claim rewards!',
  },
  Platinum: {
    icon: <Crown className="w-8 h-8 text-purple-600" />,
    color: 'text-purple-600',
    bgColor: 'bg-purple-50',
    borderColor: 'border-purple-300',
    description: 'Platinum badge holder - Maximum LP claim rewards!',
  },
};

export function Perks({ walletAddress, className }: PerksProps) {
  const { tier, lpMultiplier, loading } = useBadgeTier(walletAddress);
  
  const config = BADGE_CONFIG[tier];
  const hasPerks = tier !== 'None';

  if (loading) {
    return (
      <Card className={cn('animate-pulse', className)}>
        <CardHeader>
          <div className="h-6 bg-gray-200 rounded w-32 mb-2" />
          <div className="h-4 bg-gray-200 rounded w-48" />
        </CardHeader>
        <CardContent>
          <div className="h-20 bg-gray-200 rounded" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cn('border-2', config.borderColor, config.bgColor, className)}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            {config.icon}
            <span className={config.color}>
              {tier === 'None' ? 'No Badge' : `${tier} Badge`}
            </span>
          </CardTitle>
          {hasPerks && (
            <Badge variant="secondary" className={cn('font-semibold', config.color)}>
              {lpMultiplier}x LP
            </Badge>
          )}
        </div>
        <CardDescription className={config.color}>
          {config.description}
        </CardDescription>
      </CardHeader>
      
      {hasPerks && (
        <CardContent className="space-y-3">
          <div className="space-y-2">
            <h4 className="text-sm font-semibold">Active Perks:</h4>
            <ul className="space-y-1 text-sm">
              <li className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-green-500" />
                <span>
                  Daily LP Claim Multiplier: <strong>{lpMultiplier}x</strong>
                </span>
              </li>
              {tier === 'Platinum' && (
                <>
                  <li className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-green-500" />
                    <span>Exclusive Platinum Badge Display</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-green-500" />
                    <span>Priority Access to New Features</span>
                  </li>
                </>
              )}
            </ul>
          </div>

          <div className="pt-3 border-t">
            <p className="text-xs text-muted-foreground">
              Badge tier is automatically updated based on your NFT collection ownership.
            </p>
          </div>
        </CardContent>
      )}

      {!hasPerks && (
        <CardContent>
          <div className="space-y-2 text-sm text-muted-foreground">
            <p className="font-medium">How to earn badges:</p>
            <ul className="space-y-1 pl-4">
              <li>🥉 <strong>Bronze:</strong> Own NFTs from Collection A (2x LP)</li>
              <li>🥈 <strong>Silver:</strong> Own NFTs from Collection B (3x LP)</li>
              <li>🥇 <strong>Gold:</strong> Own NFTs from Collection C (4x LP)</li>
              <li>👑 <strong>Platinum:</strong> Own NFTs from all three collections (5x LP)</li>
            </ul>
          </div>
        </CardContent>
      )}
    </Card>
  );
}
