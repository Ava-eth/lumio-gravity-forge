import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Navbar } from '@/components/layout/navbar';
import { Footer } from '@/components/layout/footer';
import { Gift, ShoppingBag, Crown, Users, Palette, Gamepad2, Ticket, Handshake, LayoutDashboard, Star, Trophy, Medal, Zap, Heart, Shield, Gem, Package, Coins, Wallet, Award, Loader2, Clock, CheckCircle2, Lock, AlertCircle, ExternalLink, Archive, History, TrendingUp, ArrowRightLeft } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { useWallet } from '@/hooks/useWallet';
import { useRewardSections, useClaimReward, useUserCooldowns, RewardCard, RewardSection } from '@/hooks/useRewards';
import { useLPBalance, useLPMint } from '@/hooks/useLPMint';
import { useNFTOwnershipCheck } from '@/hooks/useNFTOwnership';
import { useWalletHasDiscordRole, checkWalletHasRole } from '@/hooks/useDiscordRoles';
import { awardLP } from '@/services/lpPurchaseApi';
import { LPCollectionsGrid } from '@/components/rewards/LPCollectionsGrid';
import { LumioDollGame } from '@/components/rewards/LumioDollGame';
import { RaffleSectionV2 } from '@/components/rewards/RaffleSectionV2';
import { MysteryBoxSectionV2 } from '@/components/rewards/MysteryBoxSectionV2';
import { RewardSpotlight } from '@/components/rewards/RewardSpotlight';
import { DailyLPClaim } from '@/components/rewards/DailyLPClaim';
import { LPEarningsHistory } from '@/components/rewards/LPEarningsHistory';
import { useToast } from '@/hooks/use-toast';
import { LPMigrationWidget } from '@/components/rewards/LPMigrationWidget';
import { AdSurveyClaimCard } from '@/components/rewards/AdSurveyClaimCard';

// Icon mapping for dynamic icons
const ICON_MAP: Record<string, React.ReactNode> = {
  Gift: <Gift className="w-5 h-5" />,
  ShoppingBag: <ShoppingBag className="w-5 h-5" />,
  Crown: <Crown className="w-5 h-5" />,
  Users: <Users className="w-5 h-5" />,
  Gamepad2: <Gamepad2 className="w-5 h-5" />,
  Ticket: <Ticket className="w-5 h-5" />,
  Handshake: <Handshake className="w-5 h-5" />,
  // Use coin icon for generic "sparkles" sections (better matches claim/LP visuals)
  Sparkles: <Coins className="w-5 h-5 text-lumio-primary" />,
  // Explicit mapping for LP migration/forward-back visuals
  ArrowRightLeft: <ArrowRightLeft className="w-5 h-5" />,
  LayoutDashboard: <LayoutDashboard className="w-5 h-5" />,
  Star: <Star className="w-5 h-5" />,
  Trophy: <Trophy className="w-5 h-5" />,
  Medal: <Medal className="w-5 h-5" />,
  Zap: <Zap className="w-5 h-5" />,
  Heart: <Heart className="w-5 h-5" />,
  Shield: <Shield className="w-5 h-5" />,
  Gem: <Gem className="w-5 h-5" />,
  Package: <Package className="w-5 h-5" />,
  Coins: <Coins className="w-5 h-5" />,
  Wallet: <Wallet className="w-5 h-5" />,
  Award: <Award className="w-5 h-5" />,
  History: <History className="w-5 h-5" />
};
export default function Rewards() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeSlug = searchParams.get('section') || 'overview';
  const {
    user,
    address,
    isConnected
  } = useWallet();
  const {
    toast
  } = useToast();

  // Fetch all sections with their cards
  const {
    data: sections,
    isLoading: sectionsLoading
  } = useRewardSections();
  const {
    data: cooldowns
  } = useUserCooldowns(address);
  const {
    data: lpBalance,
    isLoading: isLoadingBalance,
    refetch: refetchLPBalance
  } = useLPBalance(address);

  // Find the active section
  const activeSection = useMemo(() => {
    return sections?.find(s => s.slug === activeSlug) || sections?.[0];
  }, [sections, activeSlug]);

  // Find featured reward for spotlight
  const featuredReward = useMemo(() => {
    if (!sections) return null;
    for (const section of sections) {
      const featured = section.cards?.find(card => (card as any).is_featured);
      if (featured) {
        return {
          id: featured.id,
          title: featured.title,
          description: featured.description,
          reward_amount: featured.lp_amount,
          gradient_from: (featured as any).gradient_from,
          gradient_to: (featured as any).gradient_to,
          banner_image_url: (featured as any).banner_image_url,
          is_featured: (featured as any).is_featured,
          requirement_type: featured.requirement_type,
          requirement_value: featured.requirement_value
        };
      }
    }
    return null;
  }, [sections]);
  const claimReward = useClaimReward();
  const handleSpotlightClaim = async () => {
    if (!featuredReward?.id || !address) {
      toast({
        title: "Connection Required",
        description: "Please connect your wallet to claim rewards.",
        variant: "destructive"
      });
      return;
    }
    try {
      const result = await claimReward.mutateAsync({
        cardId: featuredReward.id,
        walletAddress: address,
        discordId: user?.discord_id
      });
      if (result.success) {
        toast({
          title: "Reward Claimed!",
          description: `You received ${result.lp_awarded} LP tokens!`
        });
      } else {
        toast({
          title: "Claim Failed",
          description: result.reason || "Unable to claim reward",
          variant: "destructive"
        });
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to claim reward",
        variant: "destructive"
      });
    }
  };
  const handleSectionChange = (slug: string) => {
    setSearchParams({
      section: slug
    });
  };
  return <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      
      {/* LP Balance Banner - Top Right */}
      {address && <div className="fixed top-20 right-4 z-40">
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-lumio-primary/10 border border-lumio-primary/20">
            <Coins className="w-4 h-4 text-lumio-primary" />
            {isLoadingBalance ? (
              <Loader2 className="w-4 h-4 animate-spin text-lumio-primary" />
            ) : (
              <>
                <span className="font-bold text-lumio-primary">{lpBalance?.balance || 0}</span>
                <Badge variant="secondary" className="text-xs">LP</Badge>
              </>
            )}
          </div>
        </div>}
      
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          
          
        </div>

        {/* Featured Reward Spotlight with Lumio Core */}
        {featuredReward && <div className="mb-8">
            <RewardSpotlight reward={featuredReward} onClaim={handleSpotlightClaim} isLoading={claimReward.isPending} />
          </div>}

        <div className="flex flex-col lg:flex-row gap-6">
          {/* Sidebar */}
          <aside className="lg:w-64 flex-shrink-0">
            <Card className="bg-card/50 backdrop-blur border-border/50 sticky top-24">
              
              <CardContent className="space-y-1">
                {sectionsLoading ? <div className="space-y-2">
                    {[1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-10 w-full" />)}
                  </div> : sections?.map(section => <Button key={section.id} variant={activeSlug === section.slug ? 'secondary' : 'ghost'} className={cn('w-full justify-start gap-3 h-auto py-3 px-3', activeSlug === section.slug ? 'bg-lumio-primary/10 text-lumio-primary border border-lumio-primary/20' : 'hover:bg-muted/50')} onClick={() => handleSectionChange(section.slug)}>
                      <div className="flex items-center gap-3 flex-1">
                        <span className={cn(activeSlug === section.slug ? 'text-lumio-primary' : 'text-muted-foreground')}>
                          {ICON_MAP[section.icon] || <Gift className="w-5 h-5" />}
                        </span>
                        <div className="flex flex-col items-start">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-sm">{section.title}</span>
                            {section.badge_text && <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-lumio-primary/20 text-lumio-primary">
                                {section.badge_text}
                              </span>}
                          </div>
                        </div>
                      </div>
                    </Button>)}
              </CardContent>
            </Card>
          </aside>

          {/* Main Content */}
          <main className="flex-1">
            {sectionsLoading ? <div className="space-y-4">
                <Skeleton className="h-8 w-64" />
                <Skeleton className="h-4 w-96" />
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-6">
                  {[1, 2, 3, 4, 5, 6].map(i => <Skeleton key={i} className="h-48" />)}
                </div>
              </div> : activeSection ? <SectionContent section={activeSection} cooldowns={cooldowns || {}} walletAddress={address} discordId={user?.discord_id} isConnected={isConnected} onLPAwarded={() => refetchLPBalance()} /> : <Card className="p-8 text-center">
                <Gift className="w-16 h-16 mx-auto mb-4 text-muted-foreground opacity-50" />
                <h2 className="text-xl font-semibold mb-2">No Rewards Available</h2>
                <p className="text-muted-foreground">Check back later for new rewards!</p>
              </Card>}
          </main>
        </div>
      </div>

      <Footer />
    </div>;
}

// Section Content Component
function SectionContent({
  section,
  cooldowns,
  walletAddress,
  discordId,
  isConnected,
  onLPAwarded
}: {
  section: RewardSection;
  cooldowns: Record<string, string>;
  walletAddress: string | null;
  discordId: string | null;
  isConnected: boolean;
  onLPAwarded?: () => void;
}) {
  // Special handling for specific sections
  if (section.slug === 'overview') {
    return <OverviewSection />;
  }
  if (section.slug === 'lumio-doll') {
    return <LumioDollSection walletAddress={walletAddress} />;
  }
  if (section.slug === 'mystery-boxes') {
    return <MysteryBoxSectionV2 walletAddress={walletAddress} />;
  }
  if (section.slug === 'raffle') {
    return <RaffleSectionV2 walletAddress={walletAddress} />;
  }
  if (section.slug === 'lp-mint') {
    return <LPMintSection />;
  }
  if (section.slug === 'lp-history') {
    return <LPHistorySection walletAddress={walletAddress} />;
  }

  // Default: render cards grid
  return <div className="space-y-6">
      <div>
        
        {section.description}
      </div>

      {!isConnected ? <Alert>
          <Wallet className="h-4 w-4" />
          <AlertDescription>
            Connect your wallet to claim rewards
          </AlertDescription>
        </Alert> : section.cards && section.cards.length > 0 ? <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {section.cards.map(card => <RewardCardComponent key={card.id} card={card} cooldownUntil={cooldowns[card.id]} walletAddress={walletAddress} discordId={discordId} onLPAwarded={onLPAwarded} />)}
        </div> : <Card className="p-8 text-center">
          <Gift className="w-12 h-12 mx-auto mb-4 text-muted-foreground opacity-50" />
          <h3 className="text-lg font-semibold mb-2">No Rewards Yet</h3>
          <p className="text-muted-foreground">Rewards for this section will be added soon!</p>
        </Card>}
    </div>;
}

// Reward Card Component
function RewardCardComponent({
  card,
  cooldownUntil,
  walletAddress,
  discordId,
  onLPAwarded
}: {
  card: RewardCard;
  cooldownUntil?: string;
  walletAddress: string | null;
  discordId: string | null;
  onLPAwarded?: () => void;
}) {
  const {
    toast
  } = useToast();
  const claimReward = useClaimReward();
  const [timeLeft, setTimeLeft] = useState<string | null>(null);
  const [isVerifyingRole, setIsVerifyingRole] = useState(false);
  const [hasCheckedEligibility, setHasCheckedEligibility] = useState(false);
  const [eligibilityResult, setEligibilityResult] = useState<{
    eligible: boolean;
    reason?: string;
  } | null>(null);

  // NFT ownership check for nft_holder requirements (only after eligibility check clicked)
  const nftCollectionAddress = card.requirement_type === 'nft_holder' ? card.requirement_value?.collection_address : null;
  const nftMinAmount = card.requirement_value?.min_amount || 1;
  const {
    data: nftOwnership,
    isLoading: nftLoading
  } = useNFTOwnershipCheck(hasCheckedEligibility ? walletAddress : null, nftCollectionAddress, nftMinAmount);

  // Discord role check for discord_role requirements (only after eligibility check clicked)
  const requiredRoleId = card.requirement_type === 'discord_role' ? card.requirement_value?.role_id : null;
  const {
    data: roleCheck,
    isLoading: roleLoading
  } = useWalletHasDiscordRole(hasCheckedEligibility ? walletAddress : null, requiredRoleId);
  const hasDiscordRole = roleCheck?.hasRole || false;

  // Calculate cooldown
  const isOnCooldown = useMemo(() => {
    if (!cooldownUntil) return false;
    return new Date(cooldownUntil) > new Date();
  }, [cooldownUntil]);

  // Update countdown timer
  useEffect(() => {
    if (!cooldownUntil) {
      setTimeLeft(null);
      return;
    }
    const updateTimer = () => {
      const now = new Date().getTime();
      const end = new Date(cooldownUntil).getTime();
      const diff = end - now;
      if (diff <= 0) {
        setTimeLeft(null);
        return;
      }
      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor(diff % (1000 * 60 * 60) / (1000 * 60));
      const seconds = Math.floor(diff % (1000 * 60) / 1000);
      if (hours > 0) {
        setTimeLeft(`${hours}h ${minutes}m`);
      } else if (minutes > 0) {
        setTimeLeft(`${minutes}m ${seconds}s`);
      } else {
        setTimeLeft(`${seconds}s`);
      }
    };
    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [cooldownUntil]);

  // Update eligibility result when checks complete
  useEffect(() => {
    if (!hasCheckedEligibility) return;
    if (card.requirement_type === 'none') {
      setEligibilityResult({
        eligible: true
      });
      return;
    }
    if (card.requirement_type === 'discord_connected') {
      setEligibilityResult({
        eligible: !!discordId,
        reason: !discordId ? 'Discord not connected' : undefined
      });
      return;
    }
    if (card.requirement_type === 'discord_role') {
      if (roleLoading) return;
      const roleName = card.requirement_value?.role_name || 'the required role';
      if (roleCheck?.reason === 'not_linked') {
        setEligibilityResult({
          eligible: false,
          reason: 'Discord not linked'
        });
      } else if (roleCheck?.reason === 'not_in_server') {
        setEligibilityResult({
          eligible: false,
          reason: 'Not in Discord server'
        });
      } else if (!roleCheck?.hasRole) {
        setEligibilityResult({
          eligible: false,
          reason: `Missing ${roleName} role`
        });
      } else {
        setEligibilityResult({
          eligible: true
        });
      }
      return;
    }
    if (card.requirement_type === 'nft_holder') {
      if (nftLoading) return;
      if (!nftOwnership?.meetsRequirement) {
        setEligibilityResult({
          eligible: false,
          reason: 'Insufficient NFTs'
        });
      } else {
        setEligibilityResult({
          eligible: true
        });
      }
      return;
    }

    // Other requirements default to eligible (checked server-side)
    setEligibilityResult({
      eligible: true
    });
  }, [hasCheckedEligibility, card.requirement_type, card.requirement_value, discordId, nftOwnership, nftLoading, roleCheck, roleLoading]);
  const handleCheckEligibility = () => {
    if (!walletAddress) {
      toast({
        title: 'Connect Wallet',
        description: 'Please connect your wallet first',
        variant: 'destructive'
      });
      return;
    }
    setHasCheckedEligibility(true);
  };
  const handleClaim = async () => {
    if (!walletAddress) {
      toast({
        title: 'Connect Wallet',
        description: 'Please connect your wallet first',
        variant: 'destructive'
      });
      return;
    }

    // Verify Discord role on claim (real-time check using wallet)
    if (card.requirement_type === 'discord_role' && walletAddress) {
      setIsVerifyingRole(true);
      try {
        const roleId = card.requirement_value?.role_id;
        const roleName = card.requirement_value?.role_name || 'required role';
        if (roleId) {
          const roleCheckResult = await checkWalletHasRole(walletAddress, roleId);
          if (!roleCheckResult.hasRole) {
            const reason = roleCheckResult.reason === 'not_linked' ? 'Please link your Discord account first' : roleCheckResult.reason === 'not_in_server' ? 'You must be a member of the LUMIO Discord server' : `You don't have the ${roleName} Discord role`;
            toast({
              title: 'Role Verification Failed',
              description: reason,
              variant: 'destructive'
            });
            setIsVerifyingRole(false);
            return;
          }
        }
      } catch (error) {
        toast({
          title: 'Verification Error',
          description: 'Failed to verify Discord role. Please try again.',
          variant: 'destructive'
        });
        setIsVerifyingRole(false);
        return;
      }
      setIsVerifyingRole(false);
    }
    try {
      // Step 1: Record claim in Supabase
      const result = await claimReward.mutateAsync({
        cardId: card.id,
        walletAddress,
        discordId
      });
      if (result.success && result.claim_id) {
        // Step 2: Award LP via Bot API (with idempotency)
        try {
          const lpResult = await awardLP({
            wallet_address: walletAddress,
            amount: card.lp_amount,
            reward_type: 'reward_claim',
            reward_card_id: card.id,
            reward_card_title: card.title,
            claim_id: result.claim_id
          });
          if (lpResult.success) {
            toast({
              title: '🎉 Reward Claimed!',
              description: `+${lpResult.amount_awarded} LP (Balance: ${lpResult.new_balance} LP)`
            });
            // Refresh LP balance display
            onLPAwarded?.();
          } else if (lpResult.error === 'already_processed') {
            // Idempotent - LP was already awarded (e.g., user refreshed)
            toast({
              title: '🎉 Reward Claimed!',
              description: result.message || `+${result.lp_awarded} LP`
            });
          } else if (lpResult.error === 'wallet_not_linked') {
            // Claim recorded but LP not awarded - user needs to link Discord
            toast({
              title: 'Claim Recorded',
              description: 'Link your Discord account to receive LP rewards.',
              variant: 'destructive'
            });
          } else {
            // LP award failed but claim was recorded
            toast({
              title: 'Partial Success',
              description: 'Claim recorded but LP award failed. Please contact support.',
              variant: 'destructive'
            });
          }
        } catch (lpError) {
          // Network error on LP award - claim is still recorded
          console.error('LP award error:', lpError);
          toast({
            title: '🎉 Reward Claimed!',
            description: `+${result.lp_awarded} LP (balance may take a moment to update)`
          });
        }
      } else if (result.success) {
        // Claim successful but no claim_id returned (shouldn't happen)
        toast({
          title: '🎉 Reward Claimed!',
          description: result.message || `+${result.lp_awarded} LP`
        });
      } else {
        toast({
          title: 'Claim Failed',
          description: result.reason || 'Unable to claim reward',
          variant: 'destructive'
        });
      }
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to claim reward',
        variant: 'destructive'
      });
    }
  };
  const getIntervalLabel = () => {
    if (card.interval_type === 'once') return 'One-time';
    if (card.interval_value === 1) return card.interval_type;
    return `Every ${card.interval_value} ${card.interval_type}`;
  };
  const getRequirementLabel = () => {
    switch (card.requirement_type) {
      case 'discord_role':
        return `Role: ${card.requirement_value?.role_name || 'Discord Role'}`;
      case 'nft_holder':
        {
          const collectionName = card.requirement_value?.collection_name || 'NFT';
          const minAmount = card.requirement_value?.min_amount || 1;
          if (nftOwnership?.meetsRequirement) {
            return `✓ ${collectionName} (${nftOwnership.ownedCount}/${minAmount})`;
          }
          return `${collectionName} (${nftOwnership?.ownedCount || 0}/${minAmount})`;
        }
      case 'badge_holder':
        return `Badge: ${card.requirement_value?.tier || 'Badge'}`;
      case 'discord_connected':
        return 'Discord Required';
      case 'galxe_passport':
        return 'Galxe Verified';
      default:
        return null;
    }
  };
  const requirementMet = eligibilityResult?.eligible ?? false;
  const canClaim = hasCheckedEligibility && !isOnCooldown && requirementMet && !claimReward.isPending && !nftLoading && !roleLoading && !isVerifyingRole;
  const isLoading = hasCheckedEligibility && (nftLoading || roleLoading) || isVerifyingRole || claimReward.isPending;
  return <Card className={cn("group relative overflow-hidden transition-all duration-300 flex flex-col rounded-2xl border-2", "hover:scale-105 hover:shadow-2xl hover:shadow-lumio-primary/30 hover:border-lumio-primary/60 hover:-translate-y-2", "bg-gradient-to-br from-card via-card to-card/80 backdrop-blur-sm", requirementMet ? "border-border/50" : "border-border/30 opacity-70 hover:opacity-85", "cursor-pointer")}>
      {/* Animated background gradient on hover */}
      <div className="absolute inset-0 bg-gradient-to-br from-lumio-primary/0 to-lumio-secondary/0 group-hover:from-lumio-primary/10 group-hover:to-lumio-secondary/10 transition-all duration-500 pointer-events-none" />
      
      {/* Shine effect on hover */}
      <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
      </div>
      
      {card.image_url && <div className="relative h-32 bg-gradient-to-br from-lumio-primary/20 via-lumio-primary/10 to-lumio-secondary/20 flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-t from-card/50 to-transparent" />
          <img src={card.image_url} alt={card.title} className="relative z-10 h-20 w-20 object-contain group-hover:scale-110 transition-transform duration-300" />
        </div>}
      
      <CardHeader className="relative pb-3 pt-4">
        <div className="flex items-start justify-between gap-3 mb-2">
          <CardTitle className="text-xl font-bold text-foreground group-hover:text-lumio-primary transition-colors">
            {card.title}
          </CardTitle>
          <Badge className="bg-gradient-to-r from-lumio-primary to-lumio-secondary text-white font-bold px-3 py-1 rounded-lg shadow-lg">
            +{card.lp_amount} LP
          </Badge>
        </div>
        {card.description && <CardDescription className="text-sm leading-relaxed text-muted-foreground/90">
          {card.description}
        </CardDescription>}
      </CardHeader>
      
      <CardContent className="relative flex flex-col flex-1 space-y-4 pb-5">
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline" className="text-xs rounded-2xl">
            {getIntervalLabel()}
          </Badge>
          {getRequirementLabel() && <Badge variant="secondary" className="text-xs rounded-2xl">
              {getRequirementLabel()}
            </Badge>}
        </div>

        {/* Cooldown indicator */}
        {isOnCooldown && timeLeft && <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Clock className="w-4 h-4" />
            <span>Next claim in {timeLeft}</span>
          </div>}

        {/* Spacer to push button to bottom */}
        <div className="flex-1" />

        {/* Check Eligibility or Claim Button */}
        {!hasCheckedEligibility ? <Button className={cn("relative w-full mt-auto rounded-xl font-bold text-base py-6 overflow-hidden group/btn", isOnCooldown ? ["bg-muted/50 text-muted-foreground cursor-not-allowed"] : ["bg-gradient-to-r from-blue-600 via-blue-500 to-blue-600 bg-[length:200%_100%]", "hover:bg-right-center transition-all duration-500", "shadow-lg shadow-blue-500/30 hover:shadow-xl hover:shadow-blue-500/50", "hover:scale-[1.02] active:scale-[0.98]"])} onClick={handleCheckEligibility} disabled={isOnCooldown}>
            {!isOnCooldown && <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover/btn:translate-x-full transition-transform duration-1000" />}
            <span className="relative flex items-center justify-center gap-2">
              {isOnCooldown ? <CheckCircle2 className="w-5 h-5" /> : <Shield className="w-5 h-5" />}
              {isOnCooldown ? 'Already Claimed' : 'Check Eligibility'}
            </span>
          </Button> : <Button className={cn("relative w-full mt-auto rounded-xl font-bold text-base py-6 overflow-hidden group/btn", canClaim ? ["bg-gradient-to-r from-lumio-primary via-lumio-secondary to-lumio-primary bg-[length:200%_100%]", "hover:bg-right-center transition-all duration-500", "shadow-lg shadow-lumio-primary/30 hover:shadow-xl hover:shadow-lumio-primary/50", "hover:scale-[1.02] active:scale-[0.98]"] : ["bg-muted/50 text-muted-foreground", "cursor-not-allowed"])} onClick={handleClaim} disabled={!canClaim}>
            {/* Animated shine effect */}
            {canClaim && <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover/btn:translate-x-full transition-transform duration-1000" />}
            
            <span className="relative flex items-center justify-center gap-2">
              {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : isOnCooldown ? <CheckCircle2 className="w-5 h-5" /> : !requirementMet ? <Lock className="w-5 h-5" /> : <Palette className="w-5 h-5" />}
              {isVerifyingRole ? 'Verifying...' : claimReward.isPending ? 'Claiming...' : isLoading ? 'Checking...' : isOnCooldown ? 'Already Claimed' : !requirementMet ? 'Not Eligible' : card.button_text || 'Claim Reward'}
            </span>
          </Button>}
      </CardContent>
    </Card>;
}

// Overview Section
function OverviewSection() {
  const { address } = useWallet();
  const { data: lpBalance, isLoading: isLoadingBalance } = useLPBalance(address);

  // Pull total earned/spent directly from lp_balances (single source of truth)
  const { data: balanceStats } = useQuery({
    queryKey: ['lp-balance-stats', address?.toLowerCase()],
    queryFn: async () => {
      if (!address) return null;
      const { data } = await (supabase as any)
        .from('lp_balances')
        .select('balance, total_earned, total_spent')
        .ilike('user_wallet', address)
        .maybeSingle();
      return data as { balance: number; total_earned: number; total_spent: number } | null;
    },
    enabled: !!address,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  const totalEarned = balanceStats?.total_earned ?? 0;
  const totalSpent = balanceStats?.total_spent ?? 0;

  return <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2 bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
          Welcome to Rewards
        </h1>
        <p className="text-muted-foreground">
          Your central hub for earning LP tokens and claiming rewards
        </p>
      </div>

      {/* Daily LP Claim - Featured Spotlight */}
      <DailyLPClaim walletAddress={address} variant="spotlight" />

      {/* LP Migration Widget */}
      <LPMigrationWidget />

      {/* Complete Surveys & Earn LP — hidden */}
      {/* <AdSurveyClaimCard walletAddress={address} /> */}

      {/* LP Balance Card - Now using single source of truth from useLPBalance() */}
      <Card className="bg-card/50 backdrop-blur border-lumio-primary/30">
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
                    <span className="text-3xl font-bold">{lpBalance?.balance ?? 0}</span>
                    <span className="text-lg text-muted-foreground ml-2">LP</span>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="flex items-center gap-2 p-3 bg-green-500/10 rounded-lg">
                  <TrendingUp className="w-4 h-4 text-green-500" />
                  <div>
                    <div className="text-xs text-muted-foreground">Campaigns</div>
                    <div className="font-semibold text-green-500">{lpBalance?.campaignsCompleted ?? 0} completed</div>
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

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-gradient-to-br from-lumio-primary/10 to-transparent border-lumio-primary/20">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-full bg-lumio-primary/20">
                <Coins className="w-6 h-6 text-lumio-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Current Balance</p>
                <p className="text-2xl font-bold">{isLoadingBalance ? '...' : lpBalance?.balance ?? 0} LP</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-green-500/10 to-transparent border-green-500/20">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-full bg-green-500/20">
                <Trophy className="w-6 h-6 text-green-500" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Earned</p>
                <p className="text-2xl font-bold">{totalEarned} LP</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-purple-500/10 to-transparent border-purple-500/20">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-full bg-purple-500/20">
                <Palette className="w-6 h-6 text-purple-500" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Spent</p>
                <p className="text-2xl font-bold">{totalSpent} LP</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>


      {/* Getting Started */}
      <Card>
        <CardHeader>
          <CardTitle>Getting Started</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-start gap-4">
            <div className="p-2 rounded-full bg-lumio-primary/20 text-lumio-primary">
              <span className="font-bold">1</span>
            </div>
            <div>
              <h4 className="font-medium">Connect Discord</h4>
              <p className="text-sm text-muted-foreground">Link your Discord to unlock role-based rewards</p>
            </div>
          </div>
          <div className="flex items-start gap-4">
            <div className="p-2 rounded-full bg-lumio-primary/20 text-lumio-primary">
              <span className="font-bold">2</span>
            </div>
            <div>
              <h4 className="font-medium">Claim Daily LP</h4>
              <p className="text-sm text-muted-foreground">Use the Daily LP Claim above to get free LP every day</p>
            </div>
          </div>
          <div className="flex items-start gap-4">
            <div className="p-2 rounded-full bg-lumio-primary/20 text-lumio-primary">
              <span className="font-bold">3</span>
            </div>
            <div>
              <h4 className="font-medium">Play Lumio Doll</h4>
              <p className="text-sm text-muted-foreground">Risk LP for bigger rewards in the Russian doll game</p>
            </div>
          </div>
          <div className="flex items-start gap-4">
            <div className="p-2 rounded-full bg-lumio-primary/20 text-lumio-primary">
              <span className="font-bold">4</span>
            </div>
            <div>
              <h4 className="font-medium">Mint with LP</h4>
              <p className="text-sm text-muted-foreground">Use your LP to mint exclusive NFTs</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* LP Earnings History */}
      <LPEarningsHistory walletAddress={address} />
    </div>;
}

// Lumio Doll Section (placeholder for now)
function LumioDollSection({
  walletAddress
}: {
  walletAddress: string | null;
}) {
  return <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2 flex items-center gap-3">
          <Gamepad2 className="w-8 h-8 text-lumio-primary" />
          <span className="bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
            Lumio Doll
          </span>
        </h1>
        <p className="text-muted-foreground">
          Russian doll style game - unlock layers for bigger rewards, but beware of losing it all!
        </p>
      </div>

      <LumioDollGame walletAddress={walletAddress} />
    </div>;
}

// LP Mint Section
function LPMintSection() {
  return <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2 flex items-center gap-3">
          <Archive className="w-8 h-8 text-lumio-primary" />
          <span className="bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
            LP Mint
          </span>
        </h1>
        <p className="text-muted-foreground">
          Use your LP tokens to mint exclusive NFTs
        </p>
      </div>

      <LPCollectionsGrid />
    </div>;
}

// LP History Section
function LPHistorySection({
  walletAddress
}: {
  walletAddress: string | null;
}) {
  return <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2 flex items-center gap-3">
          <History className="w-8 h-8 text-lumio-primary" />
          <span className="bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
            LP History
          </span>
        </h1>
        <p className="text-muted-foreground">
          Track all your LP earnings and spending across the platform
        </p>
      </div>

      <LPEarningsHistory walletAddress={walletAddress} maxItems={50} />
    </div>;
}