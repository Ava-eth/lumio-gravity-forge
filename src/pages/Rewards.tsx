import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Navbar } from '@/components/layout/navbar';
import { Gift, ShoppingBag, Crown, Users, Sparkles, Gamepad2, Ticket, Handshake, LayoutDashboard, Star, Trophy, Medal, Zap, Heart, Shield, Gem, Package, Coins, Wallet, Award, Loader2, Clock, CheckCircle2, Lock, AlertCircle, ExternalLink } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { useWallet } from '@/hooks/useWallet';
import { useRewardSections, useClaimReward, useUserCooldowns, RewardCard, RewardSection } from '@/hooks/useRewards';
import { useLPMint } from '@/hooks/useLPMint';
import { useNFTOwnershipCheck } from '@/hooks/useNFTOwnership';
import { useWalletHasDiscordRole, checkWalletHasRole } from '@/hooks/useDiscordRoles';
import { awardLP } from '@/services/lpPurchaseApi';
import { LPBalanceDisplay } from '@/components/rewards/LPBalanceDisplay';
import { GoldenTicketRaffle } from '@/components/rewards/GoldenTicketRaffle';
import { LPCollectionsGrid } from '@/components/rewards/LPCollectionsGrid';
import { LumioDollGame } from '@/components/rewards/LumioDollGame';
import { RaffleSection as RaffleSectionComponent } from '@/components/rewards/RaffleSection';
import { MysteryBoxSection } from '@/components/rewards/MysteryBoxSection';
import { RewardSpotlight } from '@/components/rewards/RewardSpotlight';
import { useToast } from '@/hooks/use-toast';

// Icon mapping for dynamic icons
const ICON_MAP: Record<string, React.ReactNode> = {
  Gift: <Gift className="w-5 h-5" />,
  ShoppingBag: <ShoppingBag className="w-5 h-5" />,
  Crown: <Crown className="w-5 h-5" />,
  Users: <Users className="w-5 h-5" />,
  Gamepad2: <Gamepad2 className="w-5 h-5" />,
  Ticket: <Ticket className="w-5 h-5" />,
  Handshake: <Handshake className="w-5 h-5" />,
  Sparkles: <Sparkles className="w-5 h-5" />,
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
  Award: <Award className="w-5 h-5" />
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
    lpBalance,
    isLoadingBalance,
    fetchLPBalance
  } = useLPMint();

  // Refresh LP balance on mount
  useEffect(() => {
    if (address) {
      fetchLPBalance(address);
    }
  }, [address, fetchLPBalance]);

  // Find the active section
  const activeSection = useMemo(() => {
    return sections?.find(s => s.slug === activeSlug) || sections?.[0];
  }, [sections, activeSlug]);

  // Find spotlight reward (latest/featured) - first active card across all sections
  const spotlightReward = useMemo(() => {
    if (!sections) return null;
    for (const section of sections) {
      if (section.cards && section.cards.length > 0) {
        // Return the first card marked as featured OR the first card in the first section
        const featured = section.cards.find(c => c.is_featured);
        if (featured) return featured;
      }
    }
    // Fallback to first card of first section with cards
    for (const section of sections) {
      if (section.cards && section.cards.length > 0) {
        return section.cards[0];
      }
    }
    return null;
  }, [sections]);

  const handleSectionChange = (slug: string) => {
    setSearchParams({
      section: slug
    });
  };

  const handleSpotlightClaim = () => {
    // Scroll to the section containing the spotlight reward
    if (spotlightReward) {
      const section = sections?.find(s => s.cards?.some(c => c.id === spotlightReward.id));
      if (section) {
        handleSectionChange(section.slug);
        // Scroll to the specific card after a brief delay for render
        setTimeout(() => {
          const cardElement = document.getElementById(`reward-card-${spotlightReward.id}`);
          cardElement?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 100);
      }
    }
  };

  return <div className="min-h-screen flex flex-col bg-background bg-gradient-hero" style={{
    backgroundAttachment: 'fixed'
  }}>
      <Navbar />
      
      {/* LP Balance Banner - Top Right */}
      {address && <div className="fixed top-20 right-4 z-40">
          <LPBalanceDisplay walletAddress={address} compact />
        </div>}
      
      <div className="container mx-auto px-4 py-8">
        {/* Spotlight Header */}
        {spotlightReward && activeSlug === 'overview' && (
          <RewardSpotlight
            reward={spotlightReward}
            onClaim={handleSpotlightClaim}
            canClaim={isConnected}
          />
        )}

        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl md:text-5xl font-black mb-3 bg-gradient-to-r from-lumio-primary via-lumio-secondary to-lumio-primary bg-clip-text text-transparent">
            Rewards Hub
          </h1>
          <p className="text-base md:text-lg text-muted-foreground">
            Claim your rewards, play games, and earn LP tokens
          </p>
        </div>

        <div className="flex flex-col lg:flex-row gap-6">
          {/* Sidebar */}
          <aside className="lg:w-72 flex-shrink-0">
            <Card className="bg-card/80 backdrop-blur-xl border-2 border-border/50 sticky top-24 rounded-3xl overflow-hidden shadow-xl">
              
              <CardContent className="space-y-2 p-4">
                {sectionsLoading ? <div className="space-y-3">
                    {[1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-14 w-full rounded-2xl" />)}
                  </div> : sections?.map(section => <Button 
                    key={section.id} 
                    variant={activeSlug === section.slug ? 'secondary' : 'ghost'} 
                    className={cn(
                      'w-full justify-start gap-3 h-auto py-4 px-4 rounded-2xl transition-all duration-300',
                      activeSlug === section.slug 
                        ? 'bg-gradient-to-r from-lumio-primary/20 to-lumio-secondary/20 text-lumio-primary border-2 border-lumio-primary/40 shadow-lg shadow-lumio-primary/20 font-bold' 
                        : 'hover:bg-muted/50 hover:scale-[1.02] border-2 border-transparent'
                    )} 
                    onClick={() => handleSectionChange(section.slug)}
                  >
                      <div className="flex items-center gap-3 flex-1">
                        <span className={cn(
                          "transition-colors duration-300",
                          activeSlug === section.slug ? 'text-lumio-primary' : 'text-muted-foreground'
                        )}>
                          {ICON_MAP[section.icon] || <Gift className="w-5 h-5" />}
                        </span>
                        <div className="flex flex-col items-start flex-1">
                          <div className="flex items-center gap-2 w-full">
                            <span className="font-semibold text-sm">{section.title}</span>
                            {section.badge_text && <span className="text-[10px] px-2 py-0.5 rounded-full bg-lumio-primary/30 text-lumio-primary font-bold border border-lumio-primary/50">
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
          <main className="flex-1 min-w-0">
            {sectionsLoading ? <div className="space-y-6">
                <Skeleton className="h-10 w-64 rounded-2xl" />
                <Skeleton className="h-6 w-96 rounded-2xl" />
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 mt-8">
                  {[1, 2, 3, 4, 5, 6].map(i => <Skeleton key={i} className="h-64 rounded-3xl" />)}
                </div>
              </div> : activeSection ? <SectionContent section={activeSection} cooldowns={cooldowns || {}} walletAddress={address} discordId={user?.discord_id} isConnected={isConnected} onLPAwarded={() => address && fetchLPBalance(address)} /> : <Card className="p-12 text-center rounded-3xl border-2 border-dashed border-border/50">
                <div className="max-w-md mx-auto space-y-4">
                  <div className="w-20 h-20 mx-auto rounded-full bg-gradient-to-br from-lumio-primary/10 to-lumio-secondary/10 flex items-center justify-center">
                    <Gift className="w-10 h-10 text-muted-foreground opacity-50" />
                  </div>
                  <h2 className="text-2xl font-black">No Rewards Available</h2>
                  <p className="text-muted-foreground">Check back later for new rewards and exciting opportunities!</p>
                </div>
              </Card>}
          </main>
        </div>
      </div>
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
    return <MysteryBoxSection walletAddress={walletAddress} />;
  }
  if (section.slug === 'raffle') {
    return <RaffleSectionComponent walletAddress={walletAddress} />;
  }
  if (section.slug === 'lp-mint') {
    return <LPMintSection />;
  }

  // Default: render cards grid
  return <div className="space-y-8">
      <div className="space-y-3">
        <h1 className="text-4xl md:text-5xl font-black mb-3 flex items-center gap-4">
          <div className="p-3 rounded-2xl bg-gradient-to-br from-lumio-primary/20 to-lumio-secondary/20 border-2 border-lumio-primary/30">
            {ICON_MAP[section.icon] || <Gift className="w-8 h-8 text-lumio-primary" />}
          </div>
          <span className="bg-gradient-to-r from-lumio-primary via-lumio-secondary to-lumio-primary bg-clip-text text-transparent">
            {section.title}
          </span>
        </h1>
        {section.description && <p className="text-base md:text-lg text-muted-foreground pl-20">{section.description}</p>}
      </div>

      {!isConnected ? <Alert className="rounded-2xl border-2 border-lumio-primary/30 bg-lumio-primary/5">
          <Wallet className="h-5 w-5 text-lumio-primary" />
          <AlertDescription className="text-base font-medium">
            Connect your wallet to claim rewards and start earning LP tokens
          </AlertDescription>
        </Alert> : section.cards && section.cards.length > 0 ? <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {section.cards.map(card => <RewardCardComponent key={card.id} card={card} cooldownUntil={cooldowns[card.id]} walletAddress={walletAddress} discordId={discordId} onLPAwarded={onLPAwarded} />)}
        </div> : <Card className="p-12 text-center rounded-3xl border-2 border-dashed border-border/50">
          <div className="max-w-md mx-auto space-y-4">
            <div className="w-20 h-20 mx-auto rounded-full bg-gradient-to-br from-lumio-primary/10 to-lumio-secondary/10 flex items-center justify-center">
              <Gift className="w-10 h-10 text-muted-foreground opacity-50" />
            </div>
            <h3 className="text-2xl font-black">No Rewards Yet</h3>
            <p className="text-muted-foreground">Rewards for this section will be added soon! Stay tuned for exciting opportunities.</p>
          </div>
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
  const [showEligibilityCheck, setShowEligibilityCheck] = useState(false);
  const [eligibilityChecked, setEligibilityChecked] = useState(false);

  // NFT ownership check for nft_holder requirements
  const nftCollectionAddress = card.requirement_type === 'nft_holder' ? card.requirement_value?.collection_address : null;
  const nftMinAmount = card.requirement_value?.min_amount || 1;
  const {
    data: nftOwnership,
    isLoading: nftLoading
  } = useNFTOwnershipCheck(walletAddress, nftCollectionAddress, nftMinAmount);

  // Discord role check for discord_role requirements (uses wallet address)
  const requiredRoleId = card.requirement_type === 'discord_role' ? card.requirement_value?.role_id : null;
  const {
    data: roleCheck,
    isLoading: roleLoading
  } = useWalletHasDiscordRole(walletAddress, requiredRoleId);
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

  // Check requirements
  const {
    requirementMet,
    requirementReason
  } = useMemo(() => {
    if (card.requirement_type === 'none') {
      return {
        requirementMet: true,
        requirementReason: null
      };
    }
    if (card.requirement_type === 'discord_connected') {
      return {
        requirementMet: !!discordId,
        requirementReason: !discordId ? 'Connect Discord to claim' : null
      };
    }
    if (card.requirement_type === 'discord_role') {
      if (!walletAddress) {
        return {
          requirementMet: false,
          requirementReason: 'Connect wallet to claim'
        };
      }
      if (roleLoading) {
        return {
          requirementMet: false,
          requirementReason: 'Checking Discord role...'
        };
      }
      const roleName = card.requirement_value?.role_name || 'the required role';
      // Check for specific failure reasons from API
      if (roleCheck?.reason === 'not_linked') {
        return {
          requirementMet: false,
          requirementReason: 'Link your Discord account to claim'
        };
      }
      if (roleCheck?.reason === 'not_in_server') {
        return {
          requirementMet: false,
          requirementReason: 'Join the LUMIO Discord server to claim'
        };
      }
      if (!hasDiscordRole) {
        return {
          requirementMet: false,
          requirementReason: `Requires ${roleName} Discord role`
        };
      }
      return {
        requirementMet: true,
        requirementReason: `✓ You have the ${roleName} role`
      };
    }
    if (card.requirement_type === 'nft_holder') {
      if (nftLoading) {
        return {
          requirementMet: false,
          requirementReason: 'Checking NFT ownership...'
        };
      }
      const collectionName = card.requirement_value?.collection_name || 'the required';
      if (!nftOwnership?.meetsRequirement) {
        return {
          requirementMet: false,
          requirementReason: `Requires ${nftMinAmount}+ NFT${nftMinAmount > 1 ? 's' : ''} from ${collectionName} collection`
        };
      }
      return {
        requirementMet: true,
        requirementReason: `✓ You own ${nftOwnership?.ownedCount || nftMinAmount} ${collectionName} NFT${(nftOwnership?.ownedCount || nftMinAmount) > 1 ? 's' : ''}`
      };
    }
    // Other requirements are checked server-side
    return {
      requirementMet: true,
      requirementReason: null
    };
  }, [card.requirement_type, card.requirement_value, walletAddress, discordId, nftOwnership, nftLoading, nftMinAmount, hasDiscordRole, roleLoading, roleCheck]);

  const handleCheckEligibility = () => {
    setEligibilityChecked(true);
    setShowEligibilityCheck(true);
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
            const reason = roleCheckResult.reason === 'not_linked' 
              ? 'Please link your Discord account first'
              : roleCheckResult.reason === 'not_in_server'
              ? 'You must be a member of the LUMIO Discord server'
              : `You don't have the ${roleName} Discord role`;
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
            claim_id: result.claim_id,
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
  const canClaim = !isOnCooldown && requirementMet && !claimReward.isPending && !nftLoading && !roleLoading && !isVerifyingRole;
  const isLoading = nftLoading || roleLoading || isVerifyingRole || claimReward.isPending;

  // Requirements list with status indicators
  const requirements = useMemo(() => {
    const reqs: Array<{ label: string; met: boolean; loading: boolean }> = [];
    
    if (card.requirement_type === 'discord_connected') {
      reqs.push({ label: 'Discord Connected', met: !!discordId, loading: false });
    } else if (card.requirement_type === 'discord_role') {
      const roleName = card.requirement_value?.role_name || 'Discord Role';
      reqs.push({ label: roleName, met: hasDiscordRole, loading: roleLoading });
    } else if (card.requirement_type === 'nft_holder') {
      const collectionName = card.requirement_value?.collection_name || 'NFT Collection';
      const minAmount = card.requirement_value?.min_amount || 1;
      reqs.push({ 
        label: `${collectionName} (${minAmount}+ NFTs)`, 
        met: nftOwnership?.meetsRequirement || false, 
        loading: nftLoading 
      });
    } else if (card.requirement_type === 'none') {
      reqs.push({ label: 'No Requirements', met: true, loading: false });
    }

    return reqs;
  }, [card, discordId, hasDiscordRole, roleLoading, nftOwnership, nftLoading]);
  
  return <Card 
    id={`reward-card-${card.id}`}
    className={cn(
      "group relative overflow-hidden transition-all duration-500 flex flex-col",
      "rounded-3xl border-2",
      requirementMet 
        ? "border-lumio-primary/30 hover:border-lumio-primary hover:shadow-2xl hover:shadow-lumio-primary/20" 
        : "border-border/50 opacity-75",
      "animate-card-breathe hover:scale-[1.02]"
    )}
  >
    {/* Gradient overlay */}
    <div className={cn(
      "absolute inset-0 opacity-0 group-hover:opacity-10 transition-opacity duration-500",
      "bg-gradient-to-br from-lumio-primary via-transparent to-lumio-secondary pointer-events-none"
    )} />

    {/* Image header with gradient */}
    {card.image_url && <div className="relative h-32 bg-gradient-to-br from-lumio-primary/10 via-lumio-secondary/5 to-transparent flex items-center justify-center overflow-hidden">
        <div className="absolute inset-0 bg-[url('/grid.svg')] opacity-10" />
        <img 
          src={card.image_url} 
          alt={card.title} 
          className="relative h-20 w-20 object-contain drop-shadow-xl group-hover:scale-110 transition-transform duration-500" 
        />
      </div>}
      
      <CardHeader className="pb-3 relative z-10">
        <div className="flex items-start justify-between gap-3">
          <CardTitle className="text-xl font-black group-hover:text-lumio-primary transition-colors duration-300">
            {card.title}
          </CardTitle>
          <Badge className="shrink-0 bg-gradient-to-r from-lumio-primary/20 to-lumio-secondary/20 text-lumio-primary font-black text-base px-3 py-1 border border-lumio-primary/30 rounded-2xl">
            +{card.lp_amount} LP
          </Badge>
        </div>
        {card.description && <CardDescription className="text-sm mt-2">{card.description}</CardDescription>}
      </CardHeader>
      
      <CardContent className="flex flex-col flex-1 space-y-3 relative z-10">
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline" className="text-xs rounded-full px-3 py-1 border-lumio-primary/20">
            {getIntervalLabel()}
          </Badge>
        </div>

        {/* Cooldown indicator */}
        {isOnCooldown && timeLeft && <div className="flex items-center gap-2 p-3 rounded-2xl bg-muted/50 border border-border/50">
            <Clock className="w-4 h-4 text-lumio-primary" />
            <span className="text-sm font-medium">Next claim in {timeLeft}</span>
          </div>}

        {/* Requirements with dots (if not showing full check) */}
        {!showEligibilityCheck && requirements.length > 0 && card.requirement_type !== 'none' && (
          <div className="space-y-2 p-3 rounded-2xl bg-card/50 border border-border/50">
            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
              Requirements
            </div>
            {requirements.map((req, idx) => (
              <div key={idx} className="flex items-center gap-2">
                {req.loading ? (
                  <Loader2 className="w-3 h-3 animate-spin text-muted-foreground" />
                ) : (
                  <div className={cn(
                    "w-3 h-3 rounded-full border-2",
                    req.met 
                      ? "bg-green-500 border-green-400 animate-pulse-subtle" 
                      : "bg-red-500/20 border-red-400"
                  )} />
                )}
                <span className={cn(
                  "text-xs font-medium",
                  req.met ? "text-green-400" : "text-muted-foreground"
                )}>
                  {req.label}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Spacer to push buttons to bottom */}
        <div className="flex-1" />

        {/* Action Buttons */}
        <div className="space-y-2 pt-2">
          {!walletAddress ? (
            <Button 
              className="w-full rounded-2xl font-bold" 
              variant="outline"
              disabled
            >
              <Lock className="w-4 h-4 mr-2" />
              Connect Wallet
            </Button>
          ) : (
            <>
              {/* Check Eligibility Button (if not checked yet) */}
              {!eligibilityChecked && card.requirement_type !== 'none' && (
                <Button
                  className="w-full rounded-2xl font-bold border-2 border-lumio-primary/30 hover:border-lumio-primary"
                  variant="outline"
                  onClick={handleCheckEligibility}
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <><Loader2 className="w-4 h-4 animate-spin mr-2" /> Checking...</>
                  ) : (
                    <><AlertCircle className="w-4 h-4 mr-2" /> Check Eligibility</>
                  )}
                </Button>
              )}

              {/* Claim Button */}
              {(eligibilityChecked || card.requirement_type === 'none') && (
                <Button 
                  className={cn(
                    "w-full rounded-2xl font-bold transition-all duration-300",
                    canClaim 
                      ? "bg-gradient-to-r from-lumio-primary to-lumio-secondary hover:scale-[1.02] hover:shadow-xl hover:shadow-lumio-primary/50" 
                      : "opacity-60"
                  )} 
                  onClick={handleClaim} 
                  disabled={!canClaim}
                >
                  {isLoading ? (
                    <><Loader2 className="w-4 h-4 animate-spin mr-2" /> Processing...</>
                  ) : isOnCooldown ? (
                    <><CheckCircle2 className="w-4 h-4 mr-2" /> Claimed</>
                  ) : !requirementMet ? (
                    <><Lock className="w-4 h-4 mr-2" /> Not Eligible</>
                  ) : (
                    <><Gift className="w-4 h-4 mr-2" /> {card.button_text || 'Claim Reward'}</>
                  )}
                </Button>
              )}
            </>
          )}
        </div>
      </CardContent>

      <style>{`
        @keyframes card-breathe {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-2px); }
        }

        .animate-card-breathe {
          animation: card-breathe 4s ease-in-out infinite;
        }

        @keyframes pulse-subtle {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.8; transform: scale(0.95); }
        }

        .animate-pulse-subtle {
          animation: pulse-subtle 2s ease-in-out infinite;
        }
      `}</style>
    </Card>;
}

// Overview Section
function OverviewSection() {
  const {
    user,
    address
  } = useWallet();
  const {
    lpBalance,
    isLoadingBalance
  } = useLPMint();
  return <div className="space-y-8">
      <div className="space-y-3">
        <h1 className="text-4xl md:text-5xl font-black mb-3 bg-gradient-to-r from-lumio-primary via-lumio-secondary to-lumio-primary bg-clip-text text-transparent">
          Welcome to Rewards
        </h1>
        <p className="text-base md:text-lg text-muted-foreground">
          Your central hub for earning LP tokens and claiming exciting rewards
        </p>
      </div>

      {/* LP Balance Card */}
      <LPBalanceDisplay walletAddress={address} />

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="relative overflow-hidden rounded-3xl border-2 border-lumio-primary/30 bg-gradient-to-br from-lumio-primary/10 via-card to-card shadow-xl hover:shadow-2xl hover:shadow-lumio-primary/20 transition-all duration-300 hover:scale-[1.02]">
          <div className="absolute top-0 right-0 w-32 h-32 bg-lumio-primary/10 rounded-full blur-3xl" />
          <CardContent className="p-6 relative z-10">
            <div className="flex items-center gap-4">
              <div className="p-4 rounded-2xl bg-gradient-to-br from-lumio-primary/30 to-lumio-primary/10 border-2 border-lumio-primary/30">
                <Coins className="w-7 h-7 text-lumio-primary" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Current Balance</p>
                <p className="text-3xl font-black text-lumio-primary">{isLoadingBalance ? '...' : lpBalance?.balance || 0} LP</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden rounded-3xl border-2 border-green-500/30 bg-gradient-to-br from-green-500/10 via-card to-card shadow-xl hover:shadow-2xl hover:shadow-green-500/20 transition-all duration-300 hover:scale-[1.02]">
          <div className="absolute top-0 right-0 w-32 h-32 bg-green-500/10 rounded-full blur-3xl" />
          <CardContent className="p-6 relative z-10">
            <div className="flex items-center gap-4">
              <div className="p-4 rounded-2xl bg-gradient-to-br from-green-500/30 to-green-500/10 border-2 border-green-500/30">
                <Trophy className="w-7 h-7 text-green-500" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Earned</p>
                <p className="text-3xl font-black text-green-500">{isLoadingBalance ? '...' : 0} LP</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden rounded-3xl border-2 border-purple-500/30 bg-gradient-to-br from-purple-500/10 via-card to-card shadow-xl hover:shadow-2xl hover:shadow-purple-500/20 transition-all duration-300 hover:scale-[1.02]">
          <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/10 rounded-full blur-3xl" />
          <CardContent className="p-6 relative z-10">
            <div className="flex items-center gap-4">
              <div className="p-4 rounded-2xl bg-gradient-to-br from-purple-500/30 to-purple-500/10 border-2 border-purple-500/30">
                <Sparkles className="w-7 h-7 text-purple-500" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Spent</p>
                <p className="text-3xl font-black text-purple-500">{isLoadingBalance ? '...' : 0} LP</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Getting Started */}
      <Card className="rounded-3xl border-2 border-border/50 bg-card/80 backdrop-blur-xl shadow-xl">
        <CardHeader>
          <CardTitle className="text-2xl font-black flex items-center gap-3">
            <Sparkles className="w-6 h-6 text-lumio-primary" />
            Getting Started
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-start gap-4 group hover:translate-x-2 transition-transform duration-300">
            <div className="shrink-0 w-12 h-12 rounded-2xl bg-gradient-to-br from-lumio-primary/30 to-lumio-primary/10 border-2 border-lumio-primary/30 flex items-center justify-center">
              <span className="font-black text-lg text-lumio-primary">1</span>
            </div>
            <div>
              <h4 className="font-bold text-lg mb-1">Connect Discord</h4>
              <p className="text-sm text-muted-foreground">Link your Discord to unlock role-based rewards and exclusive benefits</p>
            </div>
          </div>
          <div className="flex items-start gap-4 group hover:translate-x-2 transition-transform duration-300">
            <div className="shrink-0 w-12 h-12 rounded-2xl bg-gradient-to-br from-lumio-primary/30 to-lumio-primary/10 border-2 border-lumio-primary/30 flex items-center justify-center">
              <span className="font-black text-lg text-lumio-primary">2</span>
            </div>
            <div>
              <h4 className="font-bold text-lg mb-1">Claim Daily Rewards</h4>
              <p className="text-sm text-muted-foreground">Visit LP Market to claim your daily bonuses and stack up rewards</p>
            </div>
          </div>
          <div className="flex items-start gap-4 group hover:translate-x-2 transition-transform duration-300">
            <div className="shrink-0 w-12 h-12 rounded-2xl bg-gradient-to-br from-lumio-primary/30 to-lumio-primary/10 border-2 border-lumio-primary/30 flex items-center justify-center">
              <span className="font-black text-lg text-lumio-primary">3</span>
            </div>
            <div>
              <h4 className="font-bold text-lg mb-1">Play Lumio Doll</h4>
              <p className="text-sm text-muted-foreground">Risk LP for bigger rewards in the Russian doll game - fortune favors the bold!</p>
            </div>
          </div>
          <div className="flex items-start gap-4 group hover:translate-x-2 transition-transform duration-300">
            <div className="shrink-0 w-12 h-12 rounded-2xl bg-gradient-to-br from-lumio-primary/30 to-lumio-primary/10 border-2 border-lumio-primary/30 flex items-center justify-center">
              <span className="font-black text-lg text-lumio-primary">4</span>
            </div>
            <div>
              <h4 className="font-bold text-lg mb-1">Mint with LP</h4>
              <p className="text-sm text-muted-foreground">Use your LP tokens to mint exclusive NFTs and expand your collection</p>
            </div>
          </div>
        </CardContent>
      </Card>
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

// Raffle Section
function RaffleSection() {
  return <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2 flex items-center gap-3">
          <Ticket className="w-8 h-8 text-lumio-primary" />
          <span className="bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
            Raffle
          </span>
        </h1>
        <p className="text-muted-foreground">
          Use your LP to enter raffles and win exclusive prizes
        </p>
      </div>

      <GoldenTicketRaffle />
    </div>;
}

// LP Mint Section
function LPMintSection() {
  return <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2 flex items-center gap-3">
          <Sparkles className="w-8 h-8 text-lumio-primary" />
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