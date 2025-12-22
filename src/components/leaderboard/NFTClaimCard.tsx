import { useState, useEffect } from 'react';
import { 
  Diamond, 
  Clock, 
  CheckCircle2, 
  Loader2, 
  AlertCircle, 
  ExternalLink,
  Sparkles,
  Lock,
  Image as ImageIcon
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useToast } from '@/hooks/use-toast';
import {
  useNFTClaimsForUser,
  useNFTClaim,
  useNFTClaimCountdown,
  NFTClaimSystem,
  NFTClaimEligibility,
} from '@/hooks/useNFTClaims';
import { cn } from '@/lib/utils';
import { Link } from 'react-router-dom';

interface NFTClaimCardProps {
  discordId: string | null;
  discordUsername?: string | null;
  walletAddress: string | null;
  className?: string;
}

// Shorten address helper
function shortenAddress(address: string): string {
  if (!address) return '';
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

// Individual claim button for a system
function NFTClaimSystemButton({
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
  
  // Check if eligibility check returned an error
  const hasError = eligibility && 'error' in eligibility;
  const errorMessage = hasError ? (eligibility as any).error : null;
  
  const isEligible = eligibility?.eligible ?? false;
  const isCooldown = !isEligible && eligibility?.reason === 'Cooldown active';
  const noNFT = !isEligible && eligibility?.reason?.includes('do not own');

  // Debug: Log eligibility to see what we're getting
  console.log('NFT Claim Eligibility Debug:', {
    systemId: system.id,
    collection: system.collection,
    eligibility,
    hasError,
    errorMessage,
    isEligible,
    isCooldown,
    noNFT,
  });

  const handleClaim = async () => {
    try {
      const result = await claim(system.id, discordId, walletAddress);
      if (result.success) {
        toast({
          title: '🎉 NFT Holder Bonus Claimed!',
          description: `You've claimed ${result.pointsAwarded} LP! New total: ${result.newTotal} LP`,
        });
        onClaimSuccess();
      } else {
        toast({
          title: 'Claim Failed',
          description: result.error || 'Unable to claim at this time.',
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
  const intervalText = (() => {
    switch (system.interval) {
      case 'hourly':
        return 'every hour';
      case 'daily':
        return 'daily';
      case 'weekly':
        return 'weekly';
      default:
        return `every ${system.intervalValue}h`;
    }
  })();

  return (
    <div
      className={cn(
        'flex items-center justify-between p-4 rounded-lg border transition-all',
        isEligible
          ? 'bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-yellow-500/10 border-amber-500/30'
          : noNFT
          ? 'bg-muted/20 border-muted-foreground/20 opacity-60'
          : 'bg-muted/30 border-border/50'
      )}
    >
      <div className="flex items-center gap-3">
        <div
          className={cn(
            'flex items-center justify-center w-12 h-12 rounded-full',
            isEligible
              ? 'bg-gradient-to-br from-amber-500/20 to-orange-500/20'
              : 'bg-muted/50'
          )}
        >
          {noNFT ? (
            <Lock className="w-5 h-5 text-muted-foreground" />
          ) : (
            <Sparkles
              className={cn(
                'w-5 h-5',
                isEligible ? 'text-amber-500' : 'text-muted-foreground'
              )}
            />
          )}
        </div>
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={cn(
                'font-bold text-lg',
                isEligible ? 'text-amber-500' : 'text-foreground'
              )}
            >
              +{system.points} LP
            </span>
            <Badge
              variant="outline"
              className={cn(
                'text-xs',
                isEligible
                  ? 'border-amber-500/30 text-amber-400'
                  : 'border-muted-foreground/30'
              )}
            >
              {intervalText}
            </Badge>
            <Badge
              variant="secondary"
              className="text-xs gap-1 bg-purple-500/10 text-purple-400 border-purple-500/20"
            >
              <ImageIcon className="w-3 h-3" />
              NFT Holder
            </Badge>
          </div>
          <div className="flex items-center gap-2 mt-1">
            <p className="text-xs text-muted-foreground">
              Collection:{' '}
              <Link
                to={`/collection/${system.collection}`}
                className="text-cyan-400 hover:underline"
              >
                {shortenAddress(system.collection)}
              </Link>
            </p>
          </div>
          {noNFT && (
            <p className="text-xs text-amber-500/80 mt-1">
              ⚠️ You need to mint an NFT from this collection
            </p>
          )}
          {hasError && (
            <p className="text-xs text-red-400/80 mt-1">
              ⚠️ Error checking eligibility: {errorMessage}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        {isCooldown && (
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Clock className="w-3 h-3" />
            <span>{timeLeft}</span>
          </div>
        )}

        <Button
          size="sm"
          onClick={handleClaim}
          disabled={!isEligible || claiming || hasError}
          className={cn(
            'min-w-[100px]',
            isEligible &&
              'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white'
          )}
        >
          {claiming ? (
            <>
              <Loader2 className="w-4 h-4 mr-1 animate-spin" />
              Claiming...
            </>
          ) : isEligible ? (
            <>
              <Sparkles className="w-4 h-4 mr-1" />
              Claim
            </>
          ) : isCooldown ? (
            <>
              <CheckCircle2 className="w-4 h-4 mr-1" />
              Claimed
            </>
          ) : noNFT ? (
            <>
              <Lock className="w-4 h-4 mr-1" />
              Locked
            </>
          ) : hasError ? (
            <>
              <AlertCircle className="w-4 h-4 mr-1" />
              Error
            </>
          ) : (
            <>
              <AlertCircle className="w-4 h-4 mr-1" />
              Unavailable
            </>
          )}
        </Button>
      </div>
    </div>
  );
}

export function NFTClaimCard({
  discordId,
  discordUsername,
  walletAddress,
  className,
}: NFTClaimCardProps) {
  const { systems, eligibilities, isLoading, error, hasDiscord, hasWallet } =
    useNFTClaimsForUser(discordId, walletAddress);
  const [refreshKey, setRefreshKey] = useState(0);

  // Debug: Log what we're working with
  console.log('NFTClaimCard User Data:', {
    discordId,
    discordUsername,
    walletAddress: walletAddress ? `${walletAddress.slice(0, 10)}...` : null,
    hasDiscord,
    hasWallet,
    systemsCount: systems?.length,
    eligibilitiesCount: eligibilities.size,
  });

  const handleClaimSuccess = () => {
    setRefreshKey((prev) => prev + 1);
  };

  // Don't render if no systems available
  if (!isLoading && (!systems || systems.length === 0)) {
    return null;
  }

  // Show wallet not connected
  if (!hasWallet) {
    return (
      <Card
        className={cn(
          'bg-gradient-to-br from-amber-500/5 via-card/50 to-orange-500/5 backdrop-blur border-amber-500/20',
          className
        )}
      >
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Sparkles className="w-5 h-5 text-amber-500" />
            NFT Holder Bonus
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Alert className="bg-amber-500/10 border-amber-500/30">
            <AlertCircle className="h-4 w-4 text-amber-500" />
            <AlertDescription className="text-amber-200">
              <p className="font-medium mb-1">Connect your wallet to claim NFT bonuses!</p>
              <p className="text-sm text-amber-200/80">
                Minters of specific NFT collections can claim extra LP rewards.
              </p>
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  // Show Discord not connected
  if (!hasDiscord) {
    return (
      <Card
        className={cn(
          'bg-gradient-to-br from-amber-500/5 via-card/50 to-orange-500/5 backdrop-blur border-amber-500/20',
          className
        )}
      >
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Sparkles className="w-5 h-5 text-amber-500" />
            NFT Holder Bonus
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Alert className="bg-amber-500/10 border-amber-500/30">
            <AlertCircle className="h-4 w-4 text-amber-500" />
            <AlertDescription className="text-amber-200">
              <p className="font-medium mb-1">Connect Discord to claim NFT holder bonuses!</p>
              <p className="text-sm text-amber-200/80">
                Link your Discord account to unlock exclusive rewards for NFT minters.
              </p>
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  if (isLoading) {
    return (
      <Card
        className={cn(
          'bg-gradient-to-br from-amber-500/5 via-card/50 to-orange-500/5 backdrop-blur border-amber-500/20',
          className
        )}
      >
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Sparkles className="w-5 h-5 text-amber-500" />
            NFT Holder Bonus
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-6">
            <Loader2 className="w-6 h-6 animate-spin text-amber-500/50" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card
        className={cn(
          'bg-gradient-to-br from-amber-500/5 via-card/50 to-orange-500/5 backdrop-blur border-amber-500/20',
          className
        )}
      >
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Sparkles className="w-5 h-5 text-amber-500" />
            NFT Holder Bonus
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground text-center py-4">
            Failed to load NFT claim systems. Please try again later.
          </p>
        </CardContent>
      </Card>
    );
  }

  // Count available claims
  const availableClaims = systems?.filter(
    (s) => eligibilities.get(s.id)?.eligible
  ).length || 0;

  return (
    <Card
      className={cn(
        'bg-gradient-to-br from-amber-500/5 via-card/50 to-orange-500/5 backdrop-blur border-amber-500/20',
        className
      )}
    >
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Sparkles className="w-5 h-5 text-amber-500" />
            NFT Holder Bonus
            <Badge
              variant="outline"
              className="text-xs border-purple-500/30 text-purple-400"
            >
              2x Multiplier
            </Badge>
          </CardTitle>
          {availableClaims > 0 && (
            <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30 animate-pulse">
              {availableClaims} Available
            </Badge>
          )}
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          Extra LP rewards for users who minted NFTs from partner collections
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        {systems?.map((system) => (
          <NFTClaimSystemButton
            key={`${system.id}-${refreshKey}`}
            system={system}
            eligibility={eligibilities.get(system.id)}
            discordId={discordId!}
            walletAddress={walletAddress!}
            onClaimSuccess={handleClaimSuccess}
          />
        ))}

        <div className="pt-2 flex items-center justify-center gap-1 text-xs text-muted-foreground">
          <span>Must have</span>
          <span className="text-amber-400 font-medium">minted</span>
          <span>an NFT (not bought) to be eligible</span>
        </div>
      </CardContent>
    </Card>
  );
}

export default NFTClaimCard;
