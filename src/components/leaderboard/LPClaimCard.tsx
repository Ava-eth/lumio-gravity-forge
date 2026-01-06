import { useState } from 'react';
import { Diamond, Clock, CheckCircle2, Loader2, AlertCircle, ExternalLink, Sparkles, Lock, Image as ImageIcon } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useToast } from '@/hooks/use-toast';
import { useLPClaimsForUser, useLPClaim, useCountdown, LPClaimSystem, LPClaimStatus } from '@/hooks/useLPClaims';
import { awardLP } from '@/services/lpPurchaseApi';
import {
  useNFTClaimsForUser,
  useNFTClaim,
  useNFTClaimCountdown,
  NFTClaimSystem,
  NFTClaimEligibility,
} from '@/hooks/useNFTClaims';
import { cn } from '@/lib/utils';
import { Link } from 'react-router-dom';

interface LPClaimCardProps {
  discordId: string | null;
  discordUsername?: string | null;
  walletAddress?: string | null;
  className?: string;
}

// Shorten address helper
function shortenAddress(address: string): string {
  if (!address) return '';
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

// NFT Bonus claim button (compact version for inside the main card)
function NFTBonusClaimButton({
  system,
  eligibility,
  discordId,
  walletAddress,
  onClaimSuccess,
}: {
  system: NFTClaimSystem;
  eligibility: NFTClaimEligibility | undefined;
  discordId: string;
  walletAddress: string;
  onClaimSuccess: () => void;
}) {
  const { claim, claiming } = useNFTClaim();
  const { toast } = useToast();
  const { timeLeft } = useNFTClaimCountdown(eligibility?.nextClaimTime);
  
  const hasError = eligibility && 'error' in eligibility;
  const isEligible = eligibility?.eligible ?? false;
  const isCooldown = !isEligible && eligibility?.reason === 'Cooldown active';
  const noNFT = !isEligible && eligibility?.reason?.includes('do not own');

  const handleClaim = async () => {
    try {
      const result = await claim(system.id, discordId, walletAddress);
      if (result.success) {
        toast({
          title: '🎉 NFT Bonus Claimed!',
          description: `+${result.pointsAwarded} LP bonus claimed!`,
        });
        onClaimSuccess();
      } else {
        toast({
          title: 'Claim Failed',
          description: result.error || 'Unable to claim bonus.',
          variant: 'destructive',
        });
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to process bonus claim.',
        variant: 'destructive',
      });
    }
  };

  const intervalText = system.interval === 'daily' ? 'daily' : 
    system.interval === 'hourly' ? 'hourly' : 
    system.interval === 'weekly' ? 'weekly' : `${system.intervalValue}h`;

  return (
    <div
      className={cn(
        'flex items-center justify-between py-2 px-3 rounded-lg transition-all',
        isEligible
          ? 'bg-gradient-to-r from-amber-500/10 to-orange-500/10 border border-amber-500/20'
          : noNFT
          ? 'bg-muted/10 opacity-50'
          : 'bg-muted/20'
      )}
    >
      <div className="flex items-center gap-2">
        <Sparkles className={cn('w-4 h-4', isEligible ? 'text-amber-500' : 'text-muted-foreground')} />
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <span className={cn('font-semibold text-sm', isEligible ? 'text-amber-400' : 'text-foreground')}>
              +{system.points} LP
            </span>
            <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4">
              {intervalText}
            </Badge>
            <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4 gap-0.5 bg-purple-500/10 text-purple-400 border-purple-500/20">
              <ImageIcon className="w-2.5 h-2.5" />
              NFT
            </Badge>
          </div>
          <Link
            to={`/live/${system.collection}`}
            className="text-[10px] text-cyan-400/70 hover:text-cyan-400 hover:underline flex items-center gap-1"
          >
            {noNFT ? '🔗 Mint NFT to unlock' : `Collection: ${shortenAddress(system.collection)}`}
          </Link>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {isCooldown && (
          <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
            <Clock className="w-3 h-3" />
            <span>{timeLeft}</span>
          </div>
        )}

        <Button
          size="sm"
          onClick={handleClaim}
          disabled={!isEligible || claiming || hasError}
          className={cn(
            'h-7 px-3 text-xs',
            isEligible
              ? 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white'
              : ''
          )}
        >
          {claiming ? (
            <Loader2 className="w-3 h-3 animate-spin" />
          ) : isEligible ? (
            'Claim'
          ) : isCooldown ? (
            <CheckCircle2 className="w-3 h-3" />
          ) : noNFT ? (
            <Lock className="w-3 h-3" />
          ) : hasError ? (
            <AlertCircle className="w-3 h-3" />
          ) : (
            <AlertCircle className="w-3 h-3" />
          )}
        </Button>
      </div>
    </div>
  );
}

// Individual claim button for a system
function ClaimSystemButton({
  system,
  status,
  discordId,
  walletAddress,
  onClaimSuccess
}: {
  system: LPClaimSystem;
  status: LPClaimStatus | undefined;
  discordId: string;
  walletAddress: string | null;
  onClaimSuccess: () => void;
}) {
  const { claim, claiming } = useLPClaim();
  const { toast } = useToast();
  const { timeLeft } = useCountdown(status?.cooldown?.next_claim_at || null);
  const canClaim = status?.can_claim ?? false;
  const basePoints = system.points_amount;

  const handleClaim = async () => {
    if (!walletAddress) {
      toast({
        title: 'Wallet Required',
        description: 'Please connect your wallet to claim LP.',
        variant: 'destructive'
      });
      return;
    }
    
    try {
      const result = await claim(system.id, discordId);
      if (result.success) {
        // Award LP via the LP API (same as Rewards page)
        try {
          const claimId = `lp-claim-${system.id}-${discordId}-${Date.now()}`;
          const lpResult = await awardLP({
            wallet_address: walletAddress,
            amount: basePoints,
            reward_type: 'daily_claim',
            reward_card_id: `lp-claim-system-${system.id}`,
            reward_card_title: system.button_text || 'Daily LP Claim',
            claim_id: claimId
          });
          
          if (lpResult.success) {
            toast({
              title: '🎉 LP Claimed!',
              description: `+${lpResult.amount_awarded} LP (Balance: ${lpResult.new_balance} LP)`
            });
          } else if (lpResult.error === 'already_processed') {
            // Already processed - still show success
            toast({
              title: '🎉 LP Claimed!',
              description: result.message || `You've claimed ${basePoints} LP!`
            });
          } else {
            toast({
              title: '🎉 Claim Recorded!',
              description: result.message || `+${basePoints} LP (balance may take a moment to update)`
            });
          }
        } catch (lpError) {
          // LP award failed but claim was recorded
          console.error('LP award error:', lpError);
          toast({
            title: '🎉 LP Claimed!',
            description: `+${basePoints} LP (balance may take a moment to update)`
          });
        }
        onClaimSuccess();
      } else {
        toast({
          title: 'Claim Failed',
          description: result.message || 'Unable to claim LP at this time.',
          variant: 'destructive'
        });
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to process claim. Please try again.',
        variant: 'destructive'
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
            canClaim && 'bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600'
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

export function LPClaimCard({
  discordId,
  discordUsername,
  walletAddress,
  className
}: LPClaimCardProps) {
  const { systems, statuses, isLoading, error, hasDiscord } = useLPClaimsForUser(discordId);
  const { 
    systems: nftSystems, 
    eligibilities: nftEligibilities, 
    isLoading: nftLoading 
  } = useNFTClaimsForUser(discordId, walletAddress || null);
  const [refreshKey, setRefreshKey] = useState(0);

  const handleClaimSuccess = () => {
    // Trigger refresh after successful claim
    setRefreshKey(prev => prev + 1);
  };

  // Count available NFT bonus claims
  const availableNFTClaims = nftSystems?.filter(s => nftEligibilities.get(s.id)?.eligible).length || 0;
  const totalNFTBonus = nftSystems?.reduce((sum, s) => {
    const elig = nftEligibilities.get(s.id);
    return sum + (elig?.eligible ? s.points : 0);
  }, 0) || 0;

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

  if (isLoading) {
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
  const totalAvailable = availableClaims + availableNFTClaims;

  return (
    <Card className={cn('bg-card/50 backdrop-blur border-border/50', className)}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Diamond className="w-5 h-5 text-cyan-500" />
            Daily LP Rewards
            {nftSystems && nftSystems.length > 0 && (
              <Badge variant="secondary" className="text-[10px] gap-1 bg-amber-500/10 text-amber-400 border-amber-500/20">
                <Sparkles className="w-3 h-3" />
                {nftSystems.length}x Bonus
              </Badge>
            )}
          </CardTitle>
          {totalAvailable > 0 && (
            <Badge className="bg-cyan-500/20 text-cyan-400 border-cyan-500/30">
              {totalAvailable} Available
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
        {/* Main LP Claims */}
        {systems.map(system => (
          <ClaimSystemButton 
            key={`${system.id}-${refreshKey}`} 
            system={system} 
            status={statuses.get(system.id)} 
            discordId={discordId!}
            walletAddress={walletAddress || null}
            onClaimSuccess={handleClaimSuccess} 
          />
        ))}
        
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
