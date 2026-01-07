import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Navbar } from '@/components/layout/navbar';
import { Gift, ShoppingBag, Crown, Users, Palette, Gamepad2, Ticket, Handshake, LayoutDashboard, Star, Trophy, Medal, Zap, Heart, Shield, Gem, Package, Coins, Wallet, Award, Loader2, Clock, CheckCircle2, Lock, AlertCircle, ExternalLink, Archive } from 'lucide-react';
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
import { LPCollectionsGrid } from '@/components/rewards/LPCollectionsGrid';
import { LumioDollGame } from '@/components/rewards/LumioDollGame';
import { RaffleSectionV2 } from '@/components/rewards/RaffleSectionV2';
import { MysteryBoxSectionV2 } from '@/components/rewards/MysteryBoxSectionV2';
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
  Sparkles: <Archive className="w-5 h-5" />,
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
  return <div className="min-h-screen flex flex-col bg-background relative overflow-hidden">
      {/* Dynamic Background Elements */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] rounded-full bg-lumio-primary/5 blur-[120px]" />
        <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] rounded-full bg-lumio-secondary/5 blur-[120px]" />
        <div className="absolute top-[20%] right-[30%] w-[30%] h-[30%] rounded-full bg-blue-500/5 blur-[100px]" />
      </div>

      <Navbar />
      
      {/* LP Balance Banner - Top Right */}
      {address && <div className="fixed top-20 right-4 z-40 animate-in slide-in-from-right-10 duration-700 fade-in">
          <LPBalanceDisplay walletAddress={address} compact />
        </div>}
      
      <div className="container mx-auto px-4 py-12 relative z-10">
        {/* Header */}
        <div className="mb-12 text-center md:text-left">
          <h1 className="text-5xl font-black mb-4 bg-gradient-to-r from-white via-white to-white/50 bg-clip-text text-transparent tracking-tight">
            Rewards Hub
          </h1>
          <p className="text-lg text-muted-foreground/80 max-w-2xl">
            Claim exclusive rewards, participate in daily activities, and earn LP tokens to level up your journey.
          </p>
        </div>

        {/* Featured Reward Spotlight */}
        {featuredReward && <div className="mb-12 transform hover:scale-[1.01] transition-transform duration-500">
            <RewardSpotlight reward={featuredReward} onClaim={handleSpotlightClaim} isLoading={claimReward.isPending} />
          </div>}

        <div className="flex flex-col lg:flex-row gap-8">
          {/* Sidebar */}
          <aside className="lg:w-64 flex-shrink-0">
            <div className="sticky top-24 space-y-2">
              <div className="px-4 py-2 text-xs font-bold text-muted-foreground/50 uppercase tracking-wider mb-2">
                Navigation
              </div>
              
              {sectionsLoading ? (
                 <div className="space-y-2">
                    {[1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-12 w-full rounded-xl opacity-20" />)}
                  </div>
              ) : (
                sections?.map(section => {
                  const isActive = activeSlug === section.slug;
                  return (
                    <button
                      key={section.id}
                      onClick={() => handleSectionChange(section.slug)}
                      className={cn(
                        "w-full flex items-center gap-4 px-4 py-3.5 rounded-xl transition-all duration-300 group relative overflow-hidden",
                        isActive 
                          ? "bg-gradient-to-r from-lumio-primary/20 to-transparent text-white shadow-[inset_2px_0_0_0_#F97316]" 
                          : "text-muted-foreground hover:text-white hover:bg-white/5"
                      )}
                    >
                      {isActive && (
                        <div className="absolute inset-0 bg-lumio-primary/5 animate-pulse" />
                      )}
                      
                      <span className={cn(
                        "relative z-10 p-1.5 rounded-lg transition-colors duration-300",
                        isActive ? "bg-lumio-primary text-black shadow-lg shadow-lumio-primary/20" : "bg-white/5 group-hover:bg-white/10 group-hover:scale-110"
                      )}>
                        {ICON_MAP[section.icon] || <Gift className="w-4 h-4" />}
                      </span>
                      
                      <div className="flex flex-col items-start relative z-10 flex-1">
                        <span className={cn("text-sm font-semibold tracking-wide", isActive && "text-lumio-primary")}>
                          {section.title}
                        </span>
                      </div>

                      {section.badge_text && (
                        <span className="relative z-10 text-[10px] font-bold px-2 py-0.5 rounded-full bg-lumio-primary text-black shadow-lg shadow-lumio-primary/20 animate-pulse">
                          {section.badge_text}
                        </span>
                      )}
                      
                      {isActive && (
                        <ChevronRight className="w-4 h-4 text-lumio-primary/50 relative z-10 animate-in slide-in-from-left-2" />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Main Content */}
          <main className="flex-1 min-w-0">
            {sectionsLoading ? (
              <div className="space-y-6">
                <Skeleton className="h-10 w-48 opacity-20 rounded-xl" />
                <Skeleton className="h-4 w-96 opacity-20 rounded-lg" />
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-8">
                  {[1, 2, 3, 4, 5, 6].map(i => <Skeleton key={i} className="h-64 rounded-2xl opacity-10" />)}
                </div>
              </div>
            ) : activeSection ? (
              <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                <SectionContent 
                  section={activeSection} 
                  cooldowns={cooldowns || {}} 
                  walletAddress={address} 
                  discordId={user?.discord_id}
                  isConnected={isConnected}
                  onLPAwarded={() => address && fetchLPBalance(address)}
                />
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-20 px-4 rounded-3xl bg-white/5 border border-white/10 backdrop-blur-sm text-center">
                <div className="p-6 rounded-full bg-white/5 mb-6">
                  <Gift className="w-12 h-12 text-muted-foreground/50" />
                </div>
                <h2 className="text-2xl font-bold mb-2">Select a Category</h2>
                <p className="text-muted-foreground max-w-md">Choose a category from the sidebar to view available rewards.</p>
              </div>
            )}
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
    return <MysteryBoxSectionV2 walletAddress={walletAddress} />;
  }
  if (section.slug === 'raffle') {
    return <RaffleSectionV2 walletAddress={walletAddress} />;
  }
  if (section.slug === 'lp-mint') {
    return <LPMintSection />;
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
  
  // Dynamic gradient based on state
  const borderGradient = requirementMet 
    ? "group-hover:opacity-100 opacity-50 bg-gradient-to-r from-lumio-primary via-white/50 to-lumio-secondary" 
    : "opacity-20 bg-white";

  return <div className={cn(
    "group relative transition-all duration-500 hover:-translate-y-2 select-none",
    !requirementMet && "opacity-80"
  )}>
      {/* Glow Effect */}
      <div className={cn(
        "absolute -inset-0.5 rounded-2xl blur opacity-0 group-hover:opacity-50 transition duration-500",
        requirementMet ? "bg-lumio-primary/50" : "bg-white/20"
      )} />
      
      {/* Card Base */}
      <div className="relative flex flex-col h-full bg-[#121212] rounded-2xl overflow-hidden border border-white/10 group-hover:border-transparent transition-colors duration-300">
        
        {/* Animated Border Gradient on Hover */}
        <div className={cn(
          "absolute inset-0 p-[2px] rounded-2xl -z-10 transition-opacity duration-300 opacity-0 group-hover:opacity-100",
          "bg-gradient-to-br from-lumio-primary via-white/10 to-lumio-secondary"
        )}>
          <div className="absolute inset-0 bg-[#121212] rounded-2xl" />
        </div>

        {/* Image / Header Area */}
        <div className="relative h-32 overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-b from-white/5 to-transparent z-10" />
          
          {card.image_url ? (
             <img 
               src={card.image_url} 
               alt={card.title} 
               className="w-full h-full object-cover transform group-hover:scale-110 transition-transform duration-700 ease-out opacity-60 group-hover:opacity-100" 
             />
          ) : (
             <div className="w-full h-full bg-gradient-to-br from-lumio-primary/10 to-lumio-secondary/10 flex items-center justify-center">
                <Palette className="w-12 h-12 text-white/10 group-hover:text-lumio-primary/50 transition-colors duration-500" />
             </div>
          )}
          
          {/* LP Amount Pill */}
          <div className="absolute top-3 right-3 z-20">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/60 backdrop-blur-md border border-white/10 shadow-xl group-hover:border-lumio-primary/50 transition-colors">
              <span className="text-white font-black text-sm">+{card.lp_amount}</span>
              <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">LP</span>
            </div>
          </div>
        </div>
      
        <div className="relative p-5 flex flex-col flex-1 z-20">
           {/* Content */}
           <div className="mb-4">
             <h3 className="text-xl font-bold text-white mb-2 leading-tight group-hover:text-white group-hover:drop-shadow-[0_0_10px_rgba(255,255,255,0.3)] transition-all duration-300">
               {card.title}
             </h3>
             {card.description && <p className="text-sm text-muted-foreground/80 leading-relaxed font-medium line-clamp-2 group-hover:line-clamp-none transition-all duration-300">
               {card.description}
             </p>}
           </div>

           {/* Tags */}
           <div className="flex flex-wrap gap-2 mb-6">
              {getIntervalLabel() && (
                <div className="px-2 py-1 rounded-md bg-white/5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground border border-white/5">
                  {getIntervalLabel()}
                </div>
              )}
              {getRequirementLabel() && (
                <div className="px-2 py-1 rounded-md bg-blue-500/10 text-[10px] font-bold uppercase tracking-wider text-blue-400 border border-blue-500/20">
                  {getRequirementLabel()}
                </div>
              )}
           </div>

           {/* Cooldown Timer */}
           {isOnCooldown && timeLeft && (
             <div className="mb-4 flex items-center gap-2 text-xs font-semibold text-orange-400 bg-orange-400/10 px-3 py-2 rounded-lg border border-orange-400/20">
               <Clock className="w-3.5 h-3.5" />
               <span className="animate-pulse">Next claim in {timeLeft}</span>
             </div>
           )}

           <div className="flex-1" />

           {/* Action Button */}
           {!hasCheckedEligibility ? (
             <button
               onClick={handleCheckEligibility}
               disabled={isOnCooldown}
               className={cn(
                 "w-full py-3.5 rounded-xl font-bold text-sm tracking-wide transition-all duration-300 relative overflow-hidden group/btn",
                 isOnCooldown 
                   ? "bg-white/5 text-muted-foreground cursor-not-allowed border border-white/5"
                   : "bg-gradient-to-r from-blue-600 to-blue-500 text-white shadow-lg shadow-blue-500/20 hover:shadow-blue-500/40 hover:scale-[1.02] active:scale-[0.98]"
               )}
             >
               {!isOnCooldown && (
                 <div className="absolute inset-0 bg-white/20 translate-y-[100%] group-hover/btn:translate-y-0 transition-transform duration-300" />
               )}
               <span className="relative flex items-center justify-center gap-2">
                 {isOnCooldown ? <CheckCircle2 className="w-4 h-4" /> : <Shield className="w-4 h-4" />}
                 {isOnCooldown ? 'Claimed' : 'Check Eligibility'}
               </span>
             </button>
           ) : (
             <button
               onClick={handleClaim}
               disabled={!canClaim}
               className={cn(
                 "w-full py-3.5 rounded-xl font-bold text-sm tracking-wide transition-all duration-300 relative overflow-hidden group/btn",
                 canClaim 
                   ? "bg-gradient-to-r from-lumio-primary to-lumio-secondary text-white shadow-lg shadow-lumio-primary/20 hover:shadow-lumio-primary/40 hover:scale-[1.02] active:scale-[0.98]"
                   : "bg-white/5 text-muted-foreground cursor-not-allowed border border-white/5"
               )}
             >
               {canClaim && (
                 <div className="absolute inset-0 bg-white/20 translate-y-[100%] group-hover/btn:translate-y-0 transition-transform duration-300" />
               )}
               <span className="relative flex items-center justify-center gap-2">
                 {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> 
                  : isOnCooldown ? <CheckCircle2 className="w-4 h-4" /> 
                  : !requirementMet ? <Lock className="w-4 h-4" /> 
                  : <Palette className="w-4 h-4" />}
                 
                 {isVerifyingRole ? 'Verifying...' 
                  : claimReward.isPending ? 'Claiming...' 
                  : isLoading ? 'Checking...' 
                  : isOnCooldown ? 'Claimed' 
                  : !requirementMet ? 'Locked' 
                  : card.button_text || 'Claim Reward'}
               </span>
             </button>
           )}
        </div>
      </div>
    </div>;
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
  return <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2 bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
          Welcome to Rewards
        </h1>
        <p className="text-muted-foreground">
          Your central hub for earning LP tokens and claiming rewards
        </p>
      </div>

      {/* LP Balance Card */}
      <LPBalanceDisplay walletAddress={address} />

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
                <p className="text-2xl font-bold">{isLoadingBalance ? '...' : lpBalance?.balance || 0} LP</p>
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
                <p className="text-2xl font-bold">{isLoadingBalance ? '...' : 0} LP</p>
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
                <p className="text-2xl font-bold">{isLoadingBalance ? '...' : 0} LP</p>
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
              <h4 className="font-medium">Claim Daily Rewards</h4>
              <p className="text-sm text-muted-foreground">Visit LP Market to claim your daily bonuses</p>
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