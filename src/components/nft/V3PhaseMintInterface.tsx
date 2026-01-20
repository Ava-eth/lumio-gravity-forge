import { useState, useEffect, useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2, Lock, Minus, Plus, CheckCircle2, Clock, AlertCircle, Crown, Users, Zap, Star, Sparkles, HelpCircle, Globe } from "lucide-react";
import { useNFTCollectionV3 } from "@/hooks/useNFTCollectionV3";
import { useWallet } from "@/hooks/useWallet";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { formatEther, parseEther } from "viem";
import { format, differenceInDays, differenceInHours, differenceInMinutes, differenceInSeconds } from "date-fns";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useGTokenPrice, formatGWithUSD } from "@/hooks/useGTokenPrice";
import { useSwitchChain, useAccount } from "wagmi";
import { gravityChain } from "@/config/wagmi";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

// Platform fee per NFT (50G)
const PLATFORM_FEE = parseEther("50");

interface V3PhaseMintInterfaceProps {
  collectionAddress: string;
  collectionName: string;
  collectionSymbol: string;
}

// Countdown component for phase end time
function PhaseCountdown({ endTime }: { endTime: number }) {
  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });

  useEffect(() => {
    const calculateTimeLeft = () => {
      const now = Date.now();
      const diff = endTime - now;
      
      if (diff <= 0) {
        return { days: 0, hours: 0, minutes: 0, seconds: 0 };
      }
      
      return {
        days: differenceInDays(endTime, now),
        hours: differenceInHours(endTime, now) % 24,
        minutes: differenceInMinutes(endTime, now) % 60,
        seconds: differenceInSeconds(endTime, now) % 60,
      };
    };

    setTimeLeft(calculateTimeLeft());
    const timer = setInterval(() => setTimeLeft(calculateTimeLeft()), 1000);
    return () => clearInterval(timer);
  }, [endTime]);

  if (timeLeft.days === 0 && timeLeft.hours === 0 && timeLeft.minutes === 0 && timeLeft.seconds === 0) {
    return null;
  }

  return (
    <div className="flex items-center gap-1 text-xs">
      <span className="text-muted-foreground">ENDS</span>
      <div className="flex gap-1">
        {timeLeft.days > 0 && (
          <span className="bg-muted/50 px-1.5 py-0.5 rounded font-mono">{String(timeLeft.days).padStart(2, '0')}d</span>
        )}
        <span className="bg-muted/50 px-1.5 py-0.5 rounded font-mono">{String(timeLeft.hours).padStart(2, '0')}h</span>
        <span className="bg-muted/50 px-1.5 py-0.5 rounded font-mono">{String(timeLeft.minutes).padStart(2, '0')}m</span>
        <span className="bg-muted/50 px-1.5 py-0.5 rounded font-mono">{String(timeLeft.seconds).padStart(2, '0')}s</span>
      </div>
    </div>
  );
}

/**
 * V3 Multi-Phase Mint Interface - Magic Eden Style
 */
export function V3PhaseMintInterface({
  collectionAddress,
  collectionName,
  collectionSymbol,
}: V3PhaseMintInterfaceProps) {
  const [quantity, setQuantity] = useState(1);
  const [agreedToTerms, setAgreedToTerms] = useState(true);
  const [selectedPhaseId, setSelectedPhaseId] = useState<number | null>(null);
  const { address, isConnected } = useWallet();
  const { chain } = useAccount();
  const { switchChain } = useSwitchChain();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { usdPrice: gTokenUsdPrice } = useGTokenPrice();

  const isWrongNetwork = chain?.id !== gravityChain.id;

  const {
    mintingPaused,
    globalMaxPerWallet,
    totalSupply,
    maxSupply,
    phaseCount,
    userMintCount,
    isOwner,
    mintPhase,
    mint,
    isLoading,
    isPending,
    isConfirming,
    isSuccess,
    error,
    getAllPhases,
    getEligiblePhases,
    isOnAllowlist,
  } = useNFTCollectionV3(collectionAddress);

  // Fetch all phases
  const { data: phases, isLoading: phasesLoading, refetch: refetchPhases } = useQuery({
    queryKey: ['v3-phases', collectionAddress],
    queryFn: async () => {
      const allPhases = await getAllPhases();
      return allPhases || [];
    },
    enabled: !!collectionAddress && phaseCount > 0,
    staleTime: 15000,
  });

  // Fetch eligible phase IDs
  const { data: eligiblePhaseIds, refetch: refetchEligible } = useQuery({
    queryKey: ['v3-eligible-phases', collectionAddress, address],
    queryFn: async () => {
      const eligible = await getEligiblePhases();
      return eligible || [];
    },
    enabled: !!collectionAddress && !!address && phaseCount > 0,
    staleTime: 10000,
  });

  // Check allowlist status for each phase
  const { data: allowlistStatus } = useQuery({
    queryKey: ['v3-allowlist-status', collectionAddress, address, phases?.length],
    queryFn: async () => {
      if (!phases || !address) return {};
      const status: Record<number, boolean> = {};
      for (const phase of phases) {
        status[phase.id] = await isOnAllowlist(phase.id, address);
      }
      return status;
    },
    enabled: !!phases && !!address,
    staleTime: 30000,
  });

  // Enrich phases with eligibility and timing info
  const enrichedPhases = useMemo(() => {
    if (!phases) return [];
    
    const now = Date.now();
    
    return phases.map(phase => {
      const startTime = Number(phase.startTime) * 1000;
      const endTime = Number(phase.endTime) * 1000;
      const hasStarted = startTime === 0 || now >= startTime;
      const hasEnded = endTime > 0 && now > endTime;
      const isTimeActive = hasStarted && !hasEnded;
      const isEligible = eligiblePhaseIds?.includes(phase.id) ?? false;
      const isAllowlisted = allowlistStatus?.[phase.id] ?? false;
      const isSoldOut = Number(phase.maxSupply) > 0 && Number(phase.totalMinted) >= Number(phase.maxSupply);
      
      return {
        ...phase,
        hasStarted,
        hasEnded,
        isTimeActive,
        isEligible,
        isAllowlisted,
        isSoldOut,
        canMint: phase.isActive && isTimeActive && isEligible && !isSoldOut,
        priceFormatted: formatEther(phase.price),
        startTimeMs: startTime,
        endTimeMs: endTime,
        startTimeFormatted: startTime > 0 ? format(new Date(startTime), 'MMM dd, HH:mm') : null,
        endTimeFormatted: endTime > 0 ? format(new Date(endTime), 'MMM dd, HH:mm') : null,
      };
    });
  }, [phases, eligiblePhaseIds, allowlistStatus]);

  // Find the selected phase or auto-select best one
  const selectedPhase = useMemo(() => {
    // If user selected a phase, use that
    if (selectedPhaseId !== null) {
      return enrichedPhases.find(p => p.id === selectedPhaseId);
    }
    // Auto-select: first eligible phase that can mint, otherwise first active phase
    return enrichedPhases.find(p => p.canMint) || enrichedPhases.find(p => p.isActive && p.isTimeActive && !p.isSoldOut);
  }, [enrichedPhases, selectedPhaseId]);

  // Auto-select first eligible phase on load
  useEffect(() => {
    if (selectedPhaseId === null && enrichedPhases.length > 0) {
      const firstEligible = enrichedPhases.find(p => p.canMint);
      if (firstEligible) {
        setSelectedPhaseId(firstEligible.id);
      }
    }
  }, [enrichedPhases, selectedPhaseId]);

  // Handle mint
  const handleMint = async () => {
    if (!selectedPhase || !isConnected) return;
    await mintPhase(selectedPhase.id, quantity, selectedPhase.price);
  };

  // Handle phase selection
  const handleSelectPhase = (phase: typeof enrichedPhases[0]) => {
    if (phase.canMint) {
      setSelectedPhaseId(phase.id);
    }
  };

  // Handle network switch
  const handleSwitchNetwork = async () => {
    try {
      await switchChain({ chainId: gravityChain.id });
    } catch (error) {
      toast({
        title: "Network Switch Failed",
        description: "Please switch to Gravity network manually",
        variant: "destructive",
      });
    }
  };

  // Calculate totals
  const mintPrice = selectedPhase ? Number(formatEther(selectedPhase.price * BigInt(quantity))) : 0;
  const platformFeeAmount = Number(formatEther(PLATFORM_FEE * BigInt(quantity)));
  const totalCost = mintPrice + platformFeeAmount;
  const mintProgress = maxSupply && maxSupply > 0 ? ((totalSupply || 0) / maxSupply) * 100 : 0;

  // Refetch on success
  useEffect(() => {
    if (isSuccess) {
      refetchPhases();
      refetchEligible();
      queryClient.invalidateQueries({ queryKey: ['v3-phases'] });
    }
  }, [isSuccess]);

  // Loading state
  if (phasesLoading) {
    return (
      <Card className="border border-border/50 bg-[#1a1a2e]/90 backdrop-blur">
        <CardContent className="p-6 flex items-center justify-center min-h-[300px]">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </CardContent>
      </Card>
    );
  }

  // No phases configured
  if (phaseCount === 0 || !phases || phases.length === 0) {
    return (
      <Card className="border border-border/50 bg-[#1a1a2e]/90 backdrop-blur">
        <CardContent className="p-6 text-center">
          <Clock className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
          <h3 className="font-semibold text-lg">Minting Not Available</h3>
          <p className="text-muted-foreground text-sm mt-1">
            No mint phases have been configured yet. Check back later!
          </p>
        </CardContent>
      </Card>
    );
  }

  // Minting paused
  if (mintingPaused) {
    return (
      <Card className="border border-yellow-500/30 bg-[#1a1a2e]/90 backdrop-blur">
        <CardContent className="p-6 text-center">
          <Lock className="w-12 h-12 mx-auto text-yellow-500 mb-3" />
          <h3 className="font-semibold text-lg">Minting Paused</h3>
          <p className="text-muted-foreground text-sm mt-1">
            Minting is temporarily paused. Check back soon!
          </p>
        </CardContent>
      </Card>
    );
  }

  const canMintNow = selectedPhase?.canMint && isConnected && !isWrongNetwork;

  return (
    <div className="space-y-3">
      {/* Main Mint Panel */}
      <Card className="border border-border/50 bg-[#1a1a2e]/90 backdrop-blur overflow-hidden">
        <CardContent className="p-5 space-y-4">
          {/* Top Row: Eligibility + Phase + Progress */}
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              {selectedPhase?.isEligible ? (
                <Badge className="bg-teal-500/20 text-teal-400 border border-teal-500/30 text-xs font-medium px-2 py-0.5">
                  <Lock className="w-3 h-3 mr-1" />
                  Eligible
                </Badge>
              ) : selectedPhase ? (
                <Badge variant="outline" className="text-muted-foreground border-muted text-xs px-2 py-0.5">
                  <Lock className="w-3 h-3 mr-1" />
                  Not Eligible
                </Badge>
              ) : null}
              
              {selectedPhase && (
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                  <span className="font-medium text-sm">{selectedPhase.name}</span>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger>
                        <HelpCircle className="w-3.5 h-3.5 text-muted-foreground" />
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>Current active mint phase</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
              )}
            </div>

            {/* Progress Section */}
            {maxSupply && maxSupply > 0 && (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-muted-foreground">Total Minted</span>
                <span className="text-primary font-semibold">{Math.round(mintProgress)}%</span>
                <span className="text-muted-foreground">{totalSupply || 0} / {maxSupply}</span>
              </div>
            )}
          </div>

          {/* Progress Bar */}
          {maxSupply && maxSupply > 0 && (
            <Progress value={mintProgress} className="h-1.5 bg-muted/30" />
          )}

          {/* Price Row */}
          <div className="flex items-start justify-between pt-2">
            <div>
              <div className="text-xs text-muted-foreground mb-1">Price</div>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold">
                  {mintPrice > 0 ? mintPrice : 'FREE'}
                </span>
                {mintPrice > 0 && (
                  <>
                    <span className="text-lg font-semibold text-muted-foreground">G</span>
                    <span className="text-sm text-muted-foreground">
                      ({formatGWithUSD(mintPrice, gTokenUsdPrice).usd})
                    </span>
                  </>
                )}
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                Platform Fee: <span className="text-foreground">{platformFeeAmount} G</span>
              </div>
            </div>

            {/* Quantity Selector */}
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                disabled={quantity <= 1}
                className="h-9 w-9 rounded-lg border-border/50"
              >
                <Minus className="w-4 h-4" />
              </Button>
              
              <span className="text-xl font-bold min-w-[40px] text-center">{quantity}</span>
              
              <Button
                variant="outline"
                size="icon"
                onClick={() => {
                  const maxForPhase = selectedPhase ? Number(selectedPhase.maxPerWallet) || 10 : 10;
                  const remaining = maxSupply ? maxSupply - (totalSupply || 0) : 10;
                  const maxAllowed = Math.min(maxForPhase, remaining);
                  setQuantity(Math.min(quantity + 1, maxAllowed));
                }}
                className="h-9 w-9 rounded-lg border-border/50"
              >
                <Plus className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {/* Terms Checkbox */}
          <div className="flex items-center gap-2 text-xs pt-1">
            <Checkbox 
              id="terms" 
              checked={agreedToTerms} 
              onCheckedChange={(checked) => setAgreedToTerms(checked as boolean)}
              className="border-primary/50 data-[state=checked]:bg-primary"
            />
            <label htmlFor="terms" className="text-muted-foreground cursor-pointer">
              By clicking "mint", you agree to the{" "}
              <a href="/terms" className="text-primary hover:underline">Terms of Service</a>
            </label>
          </div>

          {/* Mint Button */}
          {isWrongNetwork && isConnected ? (
            <Button
              onClick={handleSwitchNetwork}
              className="w-full h-12 text-lg font-semibold bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600"
              size="lg"
            >
              Switch to Gravity
            </Button>
          ) : (
            <Button
              onClick={handleMint}
              disabled={!canMintNow || !agreedToTerms || isLoading || isPending || isConfirming}
              className="w-full h-12 text-lg font-semibold bg-gradient-to-r from-primary to-purple-600 hover:from-primary/90 hover:to-purple-600/90 disabled:opacity-50"
              size="lg"
            >
              {!isConnected ? (
                "Connect Wallet"
              ) : isLoading || isPending ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Confirm in Wallet...
                </>
              ) : isConfirming ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Minting...
                </>
              ) : !selectedPhase?.isEligible ? (
                "Not Eligible"
              ) : (
                `Mint for ${totalCost} G`
              )}
            </Button>
          )}

          {/* Success/Error Messages */}
          {isSuccess && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-green-500/10 border border-green-500/30 text-green-400 text-sm">
              <CheckCircle2 className="w-4 h-4" />
              Successfully minted {quantity} {collectionSymbol}!
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-destructive text-sm">
              <AlertCircle className="w-4 h-4" />
              {(error as any)?.shortMessage || error.message || 'Mint failed. Please try again.'}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Phase Cards - Click to select */}
      <div className="space-y-2">
        {enrichedPhases.map((phase) => {
          const isSelectedPhase = selectedPhase?.id === phase.id;
          const phaseEnded = phase.hasEnded || !phase.isActive;
          const phaseSoldOut = phase.isSoldOut;
          const phaseNotStarted = !phase.hasStarted;
          const isClickable = phase.canMint;
          
          return (
            <Card 
              key={phase.id}
              onClick={() => isClickable && handleSelectPhase(phase)}
              className={cn(
                "border bg-[#1a1a2e]/90 backdrop-blur transition-all",
                isClickable && "cursor-pointer hover:border-primary/30",
                isSelectedPhase && phase.canMint
                  ? "border-primary/50 ring-1 ring-primary/20"
                  : "border-border/30"
              )}
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  {/* Left side: Phase info */}
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      "p-2 rounded-lg",
                      phaseEnded || phaseSoldOut ? "bg-muted/30" : "bg-primary/10"
                    )}>
                      <Lock className={cn(
                        "w-4 h-4",
                        phaseEnded || phaseSoldOut ? "text-muted-foreground" : "text-primary"
                      )} />
                    </div>
                    
                    <div className="flex items-center gap-2">
                      <span className={cn(
                        "font-medium",
                        phaseEnded || phaseSoldOut ? "text-muted-foreground" : "text-foreground"
                      )}>
                        {phase.name}
                      </span>
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger>
                            <HelpCircle className="w-3.5 h-3.5 text-muted-foreground" />
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>
                              {Number(phase.maxPerWallet) > 0 
                                ? `Max ${phase.maxPerWallet} per wallet` 
                                : "No wallet limit"}
                            </p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </div>
                  </div>

                  {/* Right side: Status or countdown */}
                  <div className="flex items-center gap-2">
                    {phase.isEligible && phase.canMint && (
                      <Badge className="bg-teal-500/20 text-teal-400 border border-teal-500/30 text-xs">
                        <Lock className="w-3 h-3 mr-1" />
                        Eligible
                      </Badge>
                    )}
                    
                    {phase.isActive && phase.isTimeActive && !phase.isSoldOut && phase.endTimeMs > 0 && (
                      <PhaseCountdown endTime={phase.endTimeMs} />
                    )}
                    
                    {phaseEnded && (
                      <Badge variant="secondary" className="bg-muted/50 text-muted-foreground text-xs">
                        ENDED
                      </Badge>
                    )}
                    
                    {phaseSoldOut && !phaseEnded && (
                      <Badge variant="secondary" className="bg-muted/50 text-muted-foreground text-xs">
                        SOLD OUT
                      </Badge>
                    )}
                    
                    {phaseNotStarted && phase.isActive && (
                      <Badge variant="outline" className="border-yellow-500/30 text-yellow-500 text-xs">
                        <Clock className="w-3 h-3 mr-1" />
                        {phase.startTimeFormatted}
                      </Badge>
                    )}
                  </div>
                </div>

                {/* Phase details row */}
                <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
                  {Number(phase.maxPerWallet) > 0 && (
                    <span>Mint Limit: <span className="text-foreground">{Number(phase.maxPerWallet)}</span></span>
                  )}
                  <span>
                    Price: <span className="text-foreground">
                      {Number(phase.priceFormatted) > 0 ? `${phase.priceFormatted} G` : 'FREE'}
                    </span>
                  </span>
                  {Number(phase.maxSupply) > 0 && (
                    <span>
                      Minted: <span className="text-foreground">{Number(phase.totalMinted)}</span>
                      <span className="text-muted-foreground">/{Number(phase.maxSupply)}</span>
                    </span>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export default V3PhaseMintInterface;
