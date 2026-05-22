import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Diamond, Clock, CheckCircle2, Loader2, AlertCircle, ExternalLink, Coins, Gift, Zap } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { useLPClaimsForUser, useLPClaim, useCountdown, LPClaimSystem, LPClaimStatus } from '@/hooks/useLPClaims';
import { awardLP } from '@/services/lpPurchaseApi';
import { cn } from '@/lib/utils';
import { useAccount } from 'wagmi';
import { supabase } from '@/integrations/supabase/client';
import { useQuery } from '@tanstack/react-query';

// Animated Particles
function FloatingOrb({ delay, x }: { delay: number; x: number }) {
  return (
    <motion.div
      className="absolute rounded-full bg-cyan-500/30 blur-sm"
      style={{
        width: 6,
        height: 6,
        left: `${x}%`,
        bottom: '-5%',
      }}
      animate={{
        y: [0, -200],
        opacity: [0, 0.8, 0],
        scale: [0.5, 1.2, 0.3],
      }}
      transition={{
        duration: 3 + Math.random() * 2,
        delay,
        repeat: Infinity,
        ease: "easeOut",
      }}
    />
  );
}

// Core Visual Element
function ClaimCoreVisual({ canClaim, isClaiming }: { canClaim: boolean; isClaiming: boolean }) {
  return (
    <div className="relative w-24 h-24 md:w-28 md:h-28">
      {/* Outer glow ring */}
      <motion.div 
        className={cn(
          "absolute inset-0 rounded-full",
          canClaim ? "border-2 border-cyan-500/50" : "border border-cyan-500/20"
        )}
        animate={{ 
          rotate: 360,
          boxShadow: canClaim 
            ? ['0 0 20px rgba(6, 182, 212, 0.3)', '0 0 40px rgba(6, 182, 212, 0.5)', '0 0 20px rgba(6, 182, 212, 0.3)']
            : '0 0 10px rgba(6, 182, 212, 0.1)'
        }}
        transition={{ 
          rotate: { duration: 15, repeat: Infinity, ease: "linear" },
          boxShadow: { duration: 2, repeat: Infinity, ease: "easeInOut" }
        }}
      />

      {/* Inner core */}
      <motion.div 
        className={cn(
          "absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-16 md:w-20 md:h-20 rounded-full flex items-center justify-center",
          canClaim 
            ? "bg-gradient-to-br from-cyan-500 via-blue-500 to-cyan-600" 
            : "bg-gradient-to-br from-gray-600 via-gray-700 to-gray-800"
        )}
        animate={{ 
          scale: isClaiming ? [1, 1.1, 1] : canClaim ? [1, 1.05, 1] : 1,
        }}
        transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
      >
        {isClaiming ? (
          <Loader2 className="w-6 h-6 text-white animate-spin" />
        ) : canClaim ? (
          <Gift className="w-6 h-6 text-white" />
        ) : (
          <CheckCircle2 className="w-6 h-6 text-gray-400" />
        )}
      </motion.div>
    </div>
  );
}

// Countdown Timer Display
function CountdownDisplay({ timeLeft }: { timeLeft: string }) {
  return (
    <div className="flex items-center gap-2 text-sm text-muted-foreground bg-black/30 px-3 py-1.5 rounded-full border border-white/5">
      <Clock className="w-4 h-4 text-cyan-500/70" />
      <span className="font-mono">{timeLeft}</span>
    </div>
  );
}

// Individual Claim System Row
function ClaimSystemRow({
  system,
  status,
  discordId,
  walletAddress,
  onClaimSuccess,
  compact = false,
}: {
  system: LPClaimSystem;
  status: LPClaimStatus | undefined;
  discordId: string;
  walletAddress: string;
  onClaimSuccess: () => void;
  compact?: boolean;
}) {
  const { claim, claiming } = useLPClaim();
  const { toast } = useToast();
  const { timeLeft } = useCountdown(status?.cooldown?.next_claim_at || null);
  const canClaim = status?.can_claim ?? false;
  const basePoints = system.points_amount;

  const handleClaim = async () => {
    try {
      const result = await claim(system.id, discordId);
      if (result.success) {
        // Award LP via the LP API
        try {
          const claimId = `daily-lp-${system.id}-${discordId}-${Date.now()}`;
          const lpResult = await awardLP({
            wallet_address: walletAddress,
            amount: basePoints,
            reward_type: 'daily_claim',
            reward_card_id: `daily-claim-system-${system.id}`,
            reward_card_title: system.button_text || 'Daily LP Claim',
            claim_id: claimId
          });
          
          if (lpResult.success) {
            toast({
              title: '🎉 Daily LP Claimed!',
              description: `+${lpResult.amount_awarded} LP added to your balance!`
            });
          } else {
            toast({
              title: '🎉 LP Claimed!',
              description: `+${basePoints} LP claimed successfully!`
            });
          }
        } catch (lpError) {
          toast({
            title: '🎉 LP Claimed!',
            description: `+${basePoints} LP (syncing with Discord...)`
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

  const intervalText = system.interval_value === 1 
    ? system.interval_type === 'hours' ? 'hourly' : 'daily'
    : `${system.interval_value}${system.interval_type === 'hours' ? 'h' : 'd'}`;

  if (compact) {
    return (
      <div className={cn(
        "flex items-center justify-between py-2 px-3 rounded-lg transition-all",
        canClaim 
          ? "bg-gradient-to-r from-cyan-500/10 to-blue-500/10 border border-cyan-500/20" 
          : "bg-white/5 border border-white/5"
      )}>
        <div className="flex items-center gap-3">
          <Diamond className={cn("w-4 h-4", canClaim ? "text-cyan-500" : "text-muted-foreground")} />
          <div>
            <span className={cn("font-bold", canClaim ? "text-cyan-400" : "text-foreground")}>
              +{basePoints} LP
            </span>
            <Badge variant="outline" className="ml-2 text-[10px] px-1.5 py-0 h-4">
              {intervalText}
            </Badge>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {!canClaim && status?.cooldown?.active && (
            <span className="text-xs text-muted-foreground font-mono">{timeLeft}</span>
          )}
          <Button
            size="sm"
            onClick={handleClaim}
            disabled={!canClaim || claiming}
            className={cn(
              "h-7 px-3 text-xs",
              canClaim && "bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600"
            )}
          >
            {claiming ? <Loader2 className="w-3 h-3 animate-spin" /> : canClaim ? 'Claim' : <CheckCircle2 className="w-3 h-3" />}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <motion.div 
      className={cn(
        "flex items-center justify-between p-4 rounded-xl transition-all",
        canClaim 
          ? "bg-gradient-to-r from-cyan-500/15 to-blue-500/10 border border-cyan-500/30 shadow-lg shadow-cyan-500/10" 
          : "bg-white/5 border border-white/10"
      )}
      whileHover={{ scale: canClaim ? 1.02 : 1 }}
    >
      <div className="flex items-center gap-4">
        <div className={cn(
          "flex items-center justify-center w-12 h-12 rounded-full",
          canClaim ? "bg-cyan-500/20" : "bg-white/5"
        )}>
          <Diamond className={cn("w-6 h-6", canClaim ? "text-cyan-400" : "text-muted-foreground")} />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className={cn("text-xl font-bold", canClaim ? "text-cyan-400" : "text-foreground")}>
              +{basePoints} LP
            </span>
            <Badge variant="outline" className="text-xs">
              {intervalText}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">{system.button_text}</p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        {!canClaim && status?.cooldown?.active && (
          <CountdownDisplay timeLeft={timeLeft} />
        )}
        
        <Button 
          onClick={handleClaim} 
          disabled={!canClaim || claiming} 
          className={cn(
            "min-w-[120px] font-semibold",
            canClaim && "bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 shadow-lg shadow-cyan-500/25"
          )}
        >
            {claiming ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Claiming...
              </>
            ) : canClaim ? (
              <>
                <Coins className="w-4 h-4 mr-2" />
                Claim Now
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 mr-2" />
                Claimed
              </>
            )}
        </Button>
      </div>
    </motion.div>
  );
}

// Hook to get user data from Supabase, with fallback to Discord API
const DISCORD_API_BASE = 'https://lumio-bot-production.up.railway.app';

function useUserData(walletAddress: string | null) {
  return useQuery({
    queryKey: ['user-data-for-claims', walletAddress?.toLowerCase()],
    queryFn: async () => {
      if (!walletAddress) return null;
      
      // First try Supabase
      const { data, error } = await supabase
        .from('users')
        .select('discord_id, discord_username')
        .ilike('wallet_address', walletAddress)
        .maybeSingle();
      
      if (error) throw error;
      
      // If user exists and has Discord linked, return it
      if (data?.discord_id) {
        return data;
      }
      
      // Fallback: Check Discord API for linked wallet
      // This handles cases where user linked Discord via bot but isn't in Supabase
      try {
        const response = await fetch(`${DISCORD_API_BASE}/api/roles/user-roles?wallet=${walletAddress}`);
        if (response.ok) {
          const discordData = await response.json();
          if (discordData.linked && discordData.discordId) {
            // User has Discord linked via bot but not in Supabase
            // Create or update the user in Supabase with Discord info
            const normalizedWallet = walletAddress.toLowerCase();
            const displayName = `User ${normalizedWallet.slice(0, 6)}...${normalizedWallet.slice(-4)}`;
            
            // Upsert the user with Discord info
            await supabase
              .from('users')
              .upsert({
                wallet_address: normalizedWallet,
                discord_id: discordData.discordId,
                discord_username: discordData.discordUsername || null,
                display_name: displayName,
                updated_at: new Date().toISOString(),
              }, { 
                onConflict: 'wallet_address',
                ignoreDuplicates: false 
              });
            
            return {
              discord_id: discordData.discordId,
              discord_username: discordData.discordUsername || null
            };
          }
        }
      } catch (apiError) {
        console.warn('Failed to fetch Discord data from API:', apiError);
      }
      
      return data;
    },
    enabled: !!walletAddress,
    staleTime: 30000, // Cache for 30s to avoid hammering the API
  });
}

interface DailyLPClaimProps {
  walletAddress?: string | null;
  variant?: 'spotlight' | 'card' | 'compact';
  className?: string;
}

export function DailyLPClaim({ walletAddress, variant = 'spotlight', className }: DailyLPClaimProps) {
  const { address: connectedAddress } = useAccount();
  const effectiveWallet = walletAddress || connectedAddress;
  const { data: userData, isLoading: userLoading } = useUserData(effectiveWallet ?? null);
  const discordId = userData?.discord_id ?? null;
  const discordUsername = userData?.discord_username ?? null;
  
  const { systems, statuses, isLoading, error, hasDiscord } = useLPClaimsForUser(discordId);
  const [refreshKey, setRefreshKey] = useState(0);
  const { toast } = useToast();

  const handleClaimSuccess = () => {
    setRefreshKey(prev => prev + 1);
  };

  // Calculate totals
  const availableClaims = systems?.filter(s => statuses.get(s.id)?.can_claim).length || 0;
  const totalAvailableLP = systems?.reduce((sum, s) => {
    const status = statuses.get(s.id);
    return sum + (status?.can_claim ? s.points_amount : 0);
  }, 0) || 0;

  // Get the primary system (first one) for spotlight view
  const primarySystem = systems?.[0];
  const primaryStatus = primarySystem ? statuses.get(primarySystem.id) : undefined;
  const { timeLeft: primaryTimeLeft } = useCountdown(primaryStatus?.cooldown?.next_claim_at || null);

  // Loading state
  if (userLoading || isLoading) {
    return (
      <Card className={cn("bg-[#0a0a0a] border-cyan-500/20 p-6", className)}>
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-8 h-8 animate-spin text-cyan-500" />
        </div>
      </Card>
    );
  }

  // Not connected to Discord
  if (!hasDiscord || !discordId) {
    return (
      <Card className={cn("relative overflow-hidden bg-[#0a0a0a] border-amber-500/30 p-6", className)}>
        <div className="relative z-10 flex flex-col md:flex-row items-center gap-6">
          <div className="flex items-center justify-center w-20 h-20 rounded-full bg-amber-500/10 border border-amber-500/30">
            <AlertCircle className="w-10 h-10 text-amber-500" />
          </div>
          <div className="flex-1 text-center md:text-left">
            <h3 className="text-xl font-bold text-white mb-2">Connect Discord to Claim Daily LP</h3>
            <p className="text-muted-foreground mb-4">
              Link your Discord account to unlock daily LP rewards. Your claims sync with our Discord server!
            </p>
            <a 
              href="https://discord.gg/rpjvBbkYE3" 
              target="_blank" 
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-cyan-400 hover:text-cyan-300 hover:underline"
            >
              Join our Discord <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        </div>
      </Card>
    );
  }

  // No systems available
  if (!systems || systems.length === 0) {
    return (
      <Card className={cn("bg-[#0a0a0a] border-cyan-500/20 p-6 text-center", className)}>
        <p className="text-muted-foreground">No daily claims available at the moment.</p>
      </Card>
    );
  }

  // Spotlight variant - main featured display
  if (variant === 'spotlight') {
    const canClaimAny = availableClaims > 0;

    return (
      <motion.div 
        className={cn(
          "relative overflow-hidden rounded-2xl border shadow-xl transition-all duration-500",
          canClaimAny 
            ? "border-cyan-500/30 shadow-cyan-500/20 bg-gradient-to-br from-[#0a0a0a] via-[#0d1117] to-[#0a0a0a]" 
            : "border-white/10 bg-[#0a0a0a]",
          className
        )}
      >
        {/* Background Effects */}
        <div className="absolute inset-0 bg-[linear-gradient(rgba(6,182,212,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(6,182,212,0.03)_1px,transparent_1px)] bg-[size:40px_40px]" />
        
        {canClaimAny && (
          <motion.div 
            className="absolute inset-0"
            style={{
              background: 'radial-gradient(ellipse 50% 70% at 20% 50%, rgba(6, 182, 212, 0.15), transparent 60%)',
            }}
            animate={{ opacity: [0.5, 0.8, 0.5] }}
            transition={{ duration: 3, repeat: Infinity }}
          />
        )}

        {/* Floating Orbs */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          {canClaimAny && [...Array(8)].map((_, i) => (
            <FloatingOrb key={i} delay={i * 0.6} x={10 + Math.random() * 80} />
          ))}
        </div>

        {/* Content */}
        <div className="relative z-10 p-6 md:p-8">
          <div className="flex flex-col md:flex-row items-center gap-6">
            {/* Left: Visual */}
            <ClaimCoreVisual canClaim={canClaimAny} isClaiming={false} />

            {/* Center: Info */}
            <div className="flex-1 text-center md:text-left">
              <div className="flex items-center gap-2 justify-center md:justify-start mb-2">
                <Badge 
                  variant="outline" 
                  className={cn(
                    "uppercase tracking-widest text-[10px] font-bold px-3 py-1",
                    canClaimAny 
                      ? "border-cyan-500/40 text-cyan-400 bg-cyan-500/10" 
                      : "border-white/20 text-muted-foreground bg-white/5"
                  )}
                >
                  <Zap className="w-3 h-3 mr-1.5" />
                  Daily Claim
                </Badge>
                {availableClaims > 0 && (
                  <Badge className="bg-cyan-500/20 text-cyan-400 border-cyan-500/30 text-xs">
                    {availableClaims} Ready
                  </Badge>
                )}
              </div>
              
              <h3 className="text-2xl md:text-3xl font-black text-white mb-2">
                {canClaimAny ? 'Claim Your Daily LP!' : 'Daily LP Claimed'}
              </h3>
              
              <p className="text-muted-foreground mb-4">
                {canClaimAny 
                  ? `You have ${totalAvailableLP} LP waiting to be claimed. Don't miss out!`
                  : 'Come back later for more free LP rewards.'
                }
              </p>

              {discordUsername && (
                <p className="text-xs text-muted-foreground flex items-center gap-1 justify-center md:justify-start">
                  Connected as <span className="text-cyan-400">{discordUsername}</span>
                </p>
              )}
            </div>

            {/* Right: Amount + Timer */}
            <div className="flex flex-col items-center gap-3">
              <motion.div 
                className={cn(
                  "p-4 rounded-xl border",
                  canClaimAny 
                    ? "bg-cyan-500/10 border-cyan-500/30" 
                    : "bg-white/5 border-white/10"
                )}
              >
                <div className="text-center">
                  <div className={cn(
                    "text-4xl font-black",
                    canClaimAny ? "text-cyan-400" : "text-muted-foreground"
                  )}>
                    {canClaimAny ? `+${totalAvailableLP}` : '0'}
                  </div>
                  <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    LP Available
                  </div>
                </div>
              </motion.div>
              
              {!canClaimAny && primaryStatus?.cooldown?.active && (
                <CountdownDisplay timeLeft={primaryTimeLeft} />
              )}
            </div>
          </div>

          {/* Claim Systems */}
          <div className="mt-6 space-y-3">
            {systems.map(system => (
              <ClaimSystemRow
                key={`${system.id}-${refreshKey}`}
                system={system}
                status={statuses.get(system.id)}
                discordId={discordId}
                walletAddress={effectiveWallet!}
                onClaimSuccess={handleClaimSuccess}
                compact={variant !== 'spotlight'}
              />
            ))}
          </div>

          {/* Discord Link */}
          <div className="mt-4 pt-4 border-t border-white/5 flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <span>Synced with</span>
            <a 
              href="https://discord.gg/rpjvBbkYE3" 
              target="_blank" 
              rel="noopener noreferrer" 
              className="text-cyan-400 hover:underline inline-flex items-center gap-1"
            >
              LUMIO Discord
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </motion.div>
    );
  }

  // Compact variant - for sidebar or smaller spaces
  if (variant === 'compact') {
    return (
      <Card className={cn("bg-card/50 backdrop-blur border-border/50 p-4", className)}>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Diamond className="w-5 h-5 text-cyan-500" />
            <span className="font-semibold">Daily LP</span>
          </div>
          {availableClaims > 0 && (
            <Badge className="bg-cyan-500/20 text-cyan-400 border-cyan-500/30 text-xs">
              {availableClaims} Ready
            </Badge>
          )}
        </div>
        <div className="space-y-2">
          {systems.map(system => (
            <ClaimSystemRow
              key={`${system.id}-${refreshKey}`}
              system={system}
              status={statuses.get(system.id)}
              discordId={discordId}
              walletAddress={effectiveWallet!}
              onClaimSuccess={handleClaimSuccess}
              compact
            />
          ))}
        </div>
      </Card>
    );
  }

  // Card variant - standard card display
  return (
    <Card className={cn("bg-card/50 backdrop-blur border-cyan-500/20 p-6", className)}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Diamond className="w-6 h-6 text-cyan-500" />
          <h3 className="text-xl font-bold">Daily LP Claims</h3>
        </div>
        {availableClaims > 0 && (
          <Badge className="bg-cyan-500/20 text-cyan-400 border-cyan-500/30">
            {availableClaims} Available
          </Badge>
        )}
      </div>
      
      {discordUsername && (
        <p className="text-sm text-muted-foreground mb-4 flex items-center gap-1">
          <span>Connected as</span>
          <span className="text-cyan-400">{discordUsername}</span>
        </p>
      )}
      
      <div className="space-y-3">
        {systems.map(system => (
          <ClaimSystemRow
            key={`${system.id}-${refreshKey}`}
            system={system}
            status={statuses.get(system.id)}
            discordId={discordId}
            walletAddress={effectiveWallet!}
            onClaimSuccess={handleClaimSuccess}
          />
        ))}
      </div>
    </Card>
  );
}

export default DailyLPClaim;
