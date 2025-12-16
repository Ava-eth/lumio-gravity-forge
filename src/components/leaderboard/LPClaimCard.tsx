import { useState, useEffect } from 'react';
import { Diamond, Clock, CheckCircle2, Loader2, AlertCircle, ExternalLink, Sparkles, Medal } from 'lucide-react';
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
import { useBadgeClaimStatus, useClaimBadgeLP, formatTimeRemaining } from '@/hooks/useBadgeLPClaims';
import { cn } from '@/lib/utils';

interface LPClaimCardProps {
  discordId: string | null;
  discordUsername?: string | null;
  walletAddress?: string | null;
  className?: string;
}

// Individual claim button for a system
function ClaimSystemButton({
  system,
  status,
  discordId,
  lpMultiplier,
  onClaimSuccess,
}: {
  system: LPClaimSystem;
  status: LPClaimStatus | undefined;
  discordId: string;
  lpMultiplier: number;
  onClaimSuccess: () => void;
}) {
  const { claim, claiming } = useLPClaim();
  const { toast } = useToast();
  const { timeLeft, isExpired } = useCountdown(status?.cooldown?.next_claim_at || null);

  const canClaim = status?.can_claim ?? false;
  const basePoints = system.points_amount;
  const bonusPoints = Math.floor(basePoints * (lpMultiplier - 1));
  const totalPoints = Math.floor(basePoints * lpMultiplier);
  const hasBonus = lpMultiplier > 1;

  const handleClaim = async () => {
    try {
      const result = await claim(system.id, discordId);
      
      if (result.success) {
        toast({
          title: '🎉 LP Claimed!',
          description: hasBonus 
            ? `You've claimed ${totalPoints} LP (${basePoints} + ${bonusPoints} bonus)!`
            : result.message || `You've claimed ${basePoints} LP!`,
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
            {hasBonus ? (
              <div className="flex items-center gap-1">
                <span className="font-semibold text-foreground">{totalPoints} LP</span>
                <Badge variant="outline" className="text-xs bg-purple-500/10 text-purple-400 border-purple-500/30">
                  <Sparkles className="w-3 h-3 mr-1" />
                  +{bonusPoints} bonus
                </Badge>
              </div>
            ) : (
              <span className="font-semibold text-foreground">{basePoints} LP</span>
            )}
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
              ? hasBonus
                ? 'bg-gradient-to-r from-purple-500 to-cyan-500 hover:from-purple-600 hover:to-cyan-600'
                : 'bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600'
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
            {hasBonus && (
              <Badge variant="outline" className="ml-2 bg-purple-500/10 text-purple-400 border-purple-500/30">
                <Sparkles className="w-3 h-3 mr-1" />
                {tier} {lpMultiplier}x
              </Badge>
            )}
          </CardTitle>
          {availableClaims > 0 && (
            <Badge className="bg-cyan-500/20 text-cyan-400 border-cyan-500/30">
              {availableClaims} Available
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
        {hasBonus && (
          <Alert className="mt-2 bg-purple-500/10 border-purple-500/30">
            <Sparkles className="h-4 w-4 text-purple-400" />
            <AlertDescription className="text-purple-200 text-xs">
              Your {tier} badge grants you {lpMultiplier}x LP rewards!
            </AlertDescription>
          </Alert>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        {systems.map(system => (
          <ClaimSystemButton
            key={`${system.id}-${refreshKey}`}
            system={system}
            status={statuses.get(system.id)}
            discordId={discordId!}
            lpMultiplier={lpMultiplier}
            onClaimSuccess={handleClaimSuccess}
          />
        ))}
        
        {/* Badge Bonus Claim Button */}
        {walletAddress && tier && tier !== 'None' && (
          <BadgeBonusButton 
            walletAddress={walletAddress} 
            tierName={tier}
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

// Badge Bonus Claim Button
function BadgeBonusButton({ 
  walletAddress, 
  tierName,
  onClaimSuccess 
}: { 
  walletAddress: string; 
  tierName: string;
  onClaimSuccess: () => void;
}) {
  const { toast } = useToast();
  const { data: status, refetch } = useBadgeClaimStatus(walletAddress, tierName as any);
  const { mutateAsync: claimBonus, isPending } = useClaimBadgeLP();

  if (!status || !status.systemEnabled) return null;

  const handleClaim = async () => {
    try {
      const result = await claimBonus({ walletAddress, tierName: tierName as any });
      
      toast({
        title: 'Success!',
        description: `Claimed ${result.pointsAwarded} LP badge bonus`,
      });
      
      refetch();
      onClaimSuccess();
    } catch (error: any) {
      toast({
        title: 'Claim Failed',
        description: error.message || 'Something went wrong',
        variant: 'destructive',
      });
    }
  };

  return (
    <Button
      onClick={handleClaim}
      disabled={!status.canClaim || isPending}
      className={cn(
        'w-full h-auto py-3 transition-all',
        status.canClaim 
          ? 'bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700'
          : 'bg-muted'
      )}
    >
      <div className="flex items-center justify-between w-full">
        <div className="flex items-center gap-2">
          <Medal className="w-4 h-4" />
          <span className="font-semibold">{tierName} Bonus</span>
        </div>
        {isPending ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : status.canClaim ? (
          <Badge variant="secondary" className="gap-1">
            <Diamond className="w-3 h-3" />
            +{status.lpAmount} LP
          </Badge>
        ) : (
          <div className="flex items-center gap-1 text-xs">
            <Clock className="w-3 h-3" />
            {formatTimeRemaining(status.secondsRemaining)}
          </div>
        )}
      </div>
    </Button>
  );
}

export default LPClaimCard;
