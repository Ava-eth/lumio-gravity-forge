import { useBadgeTier, BadgeTier } from '@/hooks/useBadgeTier';
import { useBadgeLPClaimSystems } from '@/hooks/useBadgeLPClaims';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Medal, Trophy, Shield, Crown } from 'lucide-react';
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
  glowColor: string;
  description: string;
}> = {
  None: {
    icon: <Medal className="w-6 h-6 text-gray-400" />,
    color: 'text-gray-600',
    bgColor: 'bg-gray-50/50',
    borderColor: 'border-gray-200/50',
    glowColor: 'shadow-gray-200/0',
    description: 'Collect NFTs from eligible collections to unlock honor badges.',
  },
  Bronze: {
    icon: <Medal className="w-6 h-6 text-amber-600" />,
    color: 'text-amber-700',
    bgColor: 'bg-gradient-to-br from-amber-50 to-orange-50/50',
    borderColor: 'border-amber-300',
    glowColor: 'shadow-lg shadow-amber-200/50',
    description: 'Bronze Honor Badge - Enhanced rewards',
  },
  Silver: {
    icon: <Shield className="w-6 h-6 text-slate-400" />,
    color: 'text-slate-700',
    bgColor: 'bg-gradient-to-br from-slate-50 to-gray-50/50',
    borderColor: 'border-slate-300',
    glowColor: 'shadow-lg shadow-slate-200/50',
    description: 'Silver Honor Badge - Superior rewards',
  },
  Gold: {
    icon: <Trophy className="w-6 h-6 text-yellow-600" />,
    color: 'text-yellow-700',
    bgColor: 'bg-gradient-to-br from-yellow-50 to-amber-50/50',
    borderColor: 'border-yellow-400',
    glowColor: 'shadow-lg shadow-yellow-200/50',
    description: 'Gold Honor Badge - Premium rewards',
  },
  Platinum: {
    icon: <Crown className="w-6 h-6 text-purple-600" />,
    color: 'text-purple-700',
    bgColor: 'bg-gradient-to-br from-purple-50 to-pink-50/50',
    borderColor: 'border-purple-400',
    glowColor: 'shadow-xl shadow-purple-300/50',
    description: 'Platinum Honor Badge - Elite status',
  },
};

export function Perks({ walletAddress, className }: PerksProps) {
  const { tier, lpMultiplier, loading } = useBadgeTier(walletAddress);
  const { data: claimSystems, isLoading: systemsLoading } = useBadgeLPClaimSystems();
  
  // Check if this tier's LP claim system is enabled in admin
  const isTierEnabled = tier !== 'None' && claimSystems?.some(
    system => system.tier_name === tier && system.enabled
  );
  
  // Only show badge if user has tier AND it's enabled in admin
  const effectiveTier = isTierEnabled ? tier : 'None';
  const config = BADGE_CONFIG[effectiveTier];
  const hasPerks = effectiveTier !== 'None';

  if (loading || systemsLoading) {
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
    <Card className={cn(
      'border-2 transition-all duration-300',
      config.borderColor,
      config.bgColor,
      config.glowColor,
      className
    )}>
      <CardHeader className="pb-3">
        <div className="flex items-center gap-3">
          <div className={cn(
            'p-2.5 rounded-xl border-2 flex items-center justify-center',
            config.borderColor,
            config.bgColor
          )}>
            {config.icon}
          </div>
          <div className="flex-1 min-w-0">
            <CardTitle className="flex items-center gap-2 text-base">
              <span className={config.color}>
                {effectiveTier === 'None' ? 'Honor Badge' : `${effectiveTier} Honor`}
              </span>
              {hasPerks && (
                <Badge variant="secondary" className={cn('font-semibold text-xs', config.color, config.bgColor)}>
                  {lpMultiplier}x LP
                </Badge>
              )}
            </CardTitle>
            <CardDescription className={cn('text-xs', config.color)}>
              {config.description}
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      
      {hasPerks && (
        <CardContent className="pt-0 pb-3">
          <div className={cn(
            'flex items-center justify-between p-2 rounded-lg',
            config.bgColor,
            'border',
            config.borderColor
          )}>
            <div className="flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
              <span className="text-xs font-medium">Bonus LP Claims Active</span>
            </div>
            <span className={cn('text-xs font-bold', config.color)}>
              +{Math.round(lpMultiplier * 5) - 5} LP/day
            </span>
          </div>
        </CardContent>
      )}

      {!hasPerks && (
        <CardContent className="pt-0 pb-3">
          <div className="text-xs text-muted-foreground space-y-1.5">
            <p className="font-medium text-foreground/70">Earn badges by holding NFTs:</p>
            <div className="grid grid-cols-2 gap-1.5">
              <div className="flex items-center gap-1.5 text-[11px]">
                <Medal className="w-3 h-3 text-amber-600" />
                <span>Bronze: 2x LP</span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px]">
                <Shield className="w-3 h-3 text-slate-500" />
                <span>Silver: 3x LP</span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px]">
                <Trophy className="w-3 h-3 text-yellow-600" />
                <span>Gold: 4x LP</span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px]">
                <Crown className="w-3 h-3 text-purple-600" />
                <span>Platinum: 5x LP</span>
              </div>
            </div>
          </div>
        </CardContent>
      )}
    </Card>
  );
}
