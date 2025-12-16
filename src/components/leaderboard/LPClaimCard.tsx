import { useState, useEffect } from 'react';
import { Diamond, Clock, CheckCircle2, Loader2, AlertCircle, ExternalLink, Medal, Shield, Trophy, Crown } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useToast } from '@/hooks/use-toast';
import { 
  useLPClaimsForUser, 
  useLPClaim, 
  useCountdown,
  LPClaimSystem, 
  LPClaimStatus 
} from '@/hooks/useLPClaims';
import { useBadgeTier } from '@/hooks/useBadgeTier';
import { useBadgeLPClaim, useBadgeLPClaimStatus, formatTimeRemaining } from '@/hooks/useBadgeLPClaims';
import { cn } from '@/lib/utils';

interface LPClaimCardProps {
  discordId: string | null;
  discordUsername?: string | null;
  walletAddress?: string | null;
  className?: string;
}

// Individual claim button for a system (regular LP claims, no multiplier)
function ClaimSystemButton({
  system,
  status,
  discordId,
  onClaimSuccess,
}: {
  system: LPClaimSystem;
  status: LPClaimStatus | undefined;
  discordId: string;
  onClaimSuccess: () => void;
}) {
  const { claim, claiming } = useLPClaim();
  const { toast } = useToast();
  const { timeLeft, isExpired } = useCountdown(status?.cooldown?.next_claim_at || null);

  const canClaim = status?.can_claim ?? false;
  const basePoints = system.points_amount;

  const handleClaim = async () => {
    try {
      const result = await claim(system.id, discordId);
      
      if (result.success) {
        toast({
          title: '🎉 LP Claimed!',
          description: result.message || `You've claimed ${basePoints} LP!`,
        });
        onClaimSuccess();
      } else {
        toast({
          title: 'Claim Failed',
          description: result.message || 'Unable to claim LP at this time.',
          variant: 'destructive',
        });
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to process claim. Please try again.',
        variant: 'destructive',
      });
    }
  };

  // Format interval for display
  const intervalText = system.interval_value === 1 
    ? `every ${system.interval_type.slice(0, -1)}` 
    : `every ${system.interval_value} ${system.interval_type}`;

  return (
    <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border/50">
      <div className="flex items-center gap-3">
        <div className="flex items-center justify-center w-10 h-10 rounded-full bg-cyan-500/10">
          <Diamond className="w-5 h-5 text-cyan-500" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="font-semibold text-foreground">{basePoints} LP</span>
            <Badge variant="outline" className="text-xs">
              {intervalText}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">{system.button_text}</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {!canClaim && status?.cooldown?.active && (
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Clock className="w-3 h-3" />
            <span>{timeLeft}</span>
          </div>
        )}
        
        <Button
          size="sm"
          onClick={handleClaim}
          disabled={!canClaim || claiming}
          className={cn(
            'min-w-[100px]',
            canClaim
              ? 'bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600'
              : ''
          )}
        >
          {claiming ? (
            <>
              <Loader2 className="w-4 h-4 mr-1 animate-spin" />
              Claiming...
            </>
          ) : canClaim ? (
            <>
              <Diamond className="w-4 h-4 mr-1" />
              Claim
            </>
          ) : (
            <>
              <CheckCircle2 className="w-4 h-4 mr-1" />
              Claimed
            </>
          )}
        </Button>
      </div>
    </div>
  );
}

// Badge-specific bonus LP claim button
function BadgeBonusClaimButton({
  walletAddress,
  discordId,
  tier,
  onClaimSuccess,
}: {
  walletAddress: string;
  discordId: string;
  tier: 'Bronze' | 'Silver' | 'Gold' | 'Platinum';
  onClaimSuccess: () => void;
}) {
  const { claim, claiming } = useBadgeLPClaim();
  const { data: status } = useBadgeLPClaimStatus(walletAddress, tier);
  const { toast } = useToast();
  const [timeLeft, setTimeLeft] = useState('');

  // Countdown timer
  useEffect(() => {
    if (!status?.next_claim_at || status.can_claim) {
      setTimeLeft('');
      return;
    }

    const updateCountdown = () => {
      const now = Date.now();
      const target = new Date(status.next_claim_at!).getTime();
      const diff = target - now;
      if (diff <= 0) {
        setTimeLeft('');
      } else {
        setTimeLeft(formatTimeRemaining(diff));
      }
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [status]);

  const canClaim = status?.can_claim ?? false;
  
  // Bonus LP amounts per tier
  const bonusLP = {
    Bronze: 5,
    Silver: 10,
    Gold: 15,
    Platinum: 20,
  }[tier];

  // Badge icons and colors
  const badgeConfig = {
    Bronze: { icon: Medal, color: 'text-amber-600', bgColor: 'bg-amber-500/10', borderColor: 'border-amber-500/30' },
    Silver: { icon: Shield, color: 'text-slate-500', bgColor: 'bg-slate-500/10', borderColor: 'border-slate-500/30' },
    Gold: { icon: Trophy, color: 'text-yellow-600', bgColor: 'bg-yellow-500/10', borderColor: 'border-yellow-500/30' },
    Platinum: { icon: Crown, color: 'text-purple-600', bgColor: 'bg-purple-500/10', borderColor: 'border-purple-500/30' },
  }[tier];

  const Icon = badgeConfig.icon;

  const handleClaim = async () => {
    try {
      const result = await claim(walletAddress, discordId, tier);
      
      if (result.success) {
        toast({
          title: `🎉 ${tier} Bonus Claimed!`,
          description: `You've claimed ${result.points_awarded} bonus LP!`,
        });
        onClaimSuccess();
      } else {
        toast({
          title: 'Claim Failed',
          description: result.message,
          variant: 'destructive',
        });
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to process badge bonus claim.',
        variant: 'destructive',
      });
    }
  };

  return (
    <div className={cn(
      'flex items-center justify-between p-3 rounded-lg border',
      badgeConfig.bgColor,
      badgeConfig.borderColor
    )}>
      <div className="flex items-center gap-3">
        <div className={cn(
          'flex items-center justify-center w-10 h-10 rounded-full',
          badgeConfig.bgColor
        )}>
          <Icon className={cn('w-5 h-5', badgeConfig.color)} />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="font-semibold text-foreground">{bonusLP} LP</span>
            <Badge variant="outline" className={cn('text-xs', badgeConfig.color, badgeConfig.bgColor, badgeConfig.borderColor)}>
              {tier} Bonus
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">Daily badge holder reward</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {!canClaim && status?.cooldown_active && timeLeft && (
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Clock className="w-3 h-3" />
            <span>{timeLeft}</span>
          </div>
        )}
        
        <Button
          size="sm"
          onClick={handleClaim}
          disabled={!canClaim || claiming}
          className={cn(
            'min-w-[100px]',
            canClaim && `bg-gradient-to-r ${
              tier === 'Bronze' ? 'from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600' :
              tier === 'Silver' ? 'from-slate-400 to-gray-500 hover:from-slate-500 hover:to-gray-600' :
              tier === 'Gold' ? 'from-yellow-500 to-amber-600 hover:from-yellow-600 hover:to-amber-700' :
              'from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600'
            }`
          )}
        >
          {claiming ? (
            <>
              <Loader2 className="w-4 h-4 mr-1 animate-spin" />
              Claiming...
            </>
          ) : canClaim ? (
            <>
              <Icon className="w-4 h-4 mr-1" />
              Claim
            </>
          ) : (
            <>
              <CheckCircle2 className="w-4 h-4 mr-1" />
              Claimed
            </>
          )}
        </Button>
      </div>
    </div>
  );
}

export function LPClaimCard({ discordId, discordUsername, walletAddress, className }: LPClaimCardProps) {
  const { systems, statuses, isLoading, error, hasDiscord } = useLPClaimsForUser(discordId);
  const { lpMultiplier, tier, loading: badgeLoading } = useBadgeTier(walletAddress || undefined);
  const [refreshKey, setRefreshKey] = useState(0);

  const handleClaimSuccess = () => {
    // Trigger refresh after successful claim
    setRefreshKey(prev => prev + 1);
  };

  // Don't show card if user doesn't have Discord linked
  if (!hasDiscord) {
    return (
      <Card className={cn('bg-card/50 backdrop-blur border-border/50', className)}>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Diamond className="w-5 h-5 text-cyan-500" />
            Daily LP Rewards
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Alert className="bg-amber-500/10 border-amber-500/30">
            <AlertCircle className="h-4 w-4 text-amber-500" />
            <AlertDescription className="text-amber-200">
              <p className="font-medium mb-1">Connect Discord to claim LP rewards!</p>
              <p className="text-sm text-amber-200/80">
                Link your Discord account to claim daily LP rewards that sync with our Discord server.
              </p>
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  if (isLoading || badgeLoading) {
    return (
      <Card className={cn('bg-card/50 backdrop-blur border-border/50', className)}>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Diamond className="w-5 h-5 text-cyan-500" />
            Daily LP Rewards
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-6">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error || !systems || systems.length === 0) {
    return (
      <Card className={cn('bg-card/50 backdrop-blur border-border/50', className)}>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Diamond className="w-5 h-5 text-cyan-500" />
            Daily LP Rewards
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground text-center py-4">
            No LP claim systems available at the moment.
          </p>
        </CardContent>
      </Card>
    );
  }

  // Count available claims
  const availableClaims = systems.filter(s => statuses.get(s.id)?.can_claim).length;
  const hasBonus = lpMultiplier > 1;

  return (
    <Card className={cn('bg-card/50 backdrop-blur border-border/50', className)}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Diamond className="w-5 h-5 text-cyan-500" />
            Daily LP Rewards
          </CardTitle>
          {(availableClaims > 0 || hasBonus) && (
            <Badge className="bg-cyan-500/20 text-cyan-400 border-cyan-500/30">
              {availableClaims + (hasBonus ? 1 : 0)} Available
            </Badge>
          )}
        </div>
        {discordUsername && (
          <p className="text-xs text-muted-foreground flex items-center gap-1">
            <span>Connected as</span>
            <span className="text-cyan-400">{discordUsername}</span>
            <span>• Synced with Discord</span>
          </p>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        {systems.map(system => (
          <ClaimSystemButton
            key={`${system.id}-${refreshKey}`}
            system={system}
            status={statuses.get(system.id)}
            discordId={discordId!}
            onClaimSuccess={handleClaimSuccess}
          />
        ))}
        
        {/* Badge Bonus Claim Button */}
        {hasBonus && walletAddress && discordId && tier !== 'None' && (
          <BadgeBonusClaimButton
            key={`badge-${tier}-${refreshKey}`}
            walletAddress={walletAddress}
            discordId={discordId}
            tier={tier as 'Bronze' | 'Silver' | 'Gold' | 'Platinum'}
            onClaimSuccess={handleClaimSuccess}
          />
        )}
        
        <div className="pt-2 flex items-center justify-center gap-1 text-xs text-muted-foreground">
          <span>Claims sync with</span>
          <a 
            href="https://discord.gg/rpjvBbkYE3" 
            target="_blank" 
            rel="noopener noreferrer"
            className="text-cyan-400 hover:underline inline-flex items-center gap-1"
          >
            Discord server
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </CardContent>
    </Card>
  );
}

export default LPClaimCard;
