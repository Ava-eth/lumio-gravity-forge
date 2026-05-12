import { useState, useEffect, useMemo, useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2, Lock, Minus, Plus, CheckCircle2, Clock, AlertCircle, Crown, Users, Zap, Star, Sparkles, HelpCircle, Globe, Coins } from "lucide-react";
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
import { gravityChain, monadChain } from "@/config/chains";
import { usePlatformFee } from "@/hooks/usePlatformFee";
import { useLPBalance, useLPPurchaseFlow, useCollectionLPConfig } from "@/hooks/useLPPurchase";
import { awardLP } from "@/services/lpPurchaseApi";
const uuidv4 = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

// Platform fee per NFT (50G / 50MON)
const PLATFORM_FEE = parseEther("50");

interface V3PhaseMintInterfaceProps {
  collectionAddress: string;
  collectionName: string;
  collectionSymbol: string;
  chainId?: number;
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
 * Chain-aware: works on both Gravity and Monad
 */
export function V3PhaseMintInterface({
  collectionAddress,
  collectionName,
  collectionSymbol,
  chainId: chainIdProp,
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

  // Determine the correct chain for this collection
  const collectionChainId = chainIdProp || gravityChain.id;
  const isMonad = collectionChainId === monadChain.id;
  const currencySymbol = collectionChainId === 8453 ? 'ETH' : (isMonad ? 'MON' : 'G');
  const networkName = isMonad ? 'Monad' : 'Gravity';
  const isWrongNetwork = chain?.id !== collectionChainId;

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
    hash,
    getAllPhases,
    getEligiblePhases,
    isOnAllowlist,
  } = useNFTCollectionV3(collectionAddress, collectionChainId);

  // Real per-NFT platform fee from the collection's factory (chain-aware).
  const { platformFee: PLATFORM_FEE } = usePlatformFee(collectionAddress, collectionChainId);

  // ============ LP MINTING (chain-agnostic, works on Gravity + Monad + Base) ============
  const { data: lpConfig } = useCollectionLPConfig(collectionAddress);
  const { data: lpBalanceResp, refetch: refetchLPBalance } = useLPBalance(address);
  const {
    status: lpPurchaseStatus,
    startPurchase: startLPPurchase,
    confirmPurchase: confirmLPPurchase,
    cancelPurchase: cancelLPPurchase,
    isLoading: isLPLoading,
  } = useLPPurchaseFlow();

  const lpMintingEnabled = lpConfig?.lpMintingEnabled ?? false;
  const lpCost = lpConfig?.lpCost ?? 0;
  const userLPBalance = lpBalanceResp?.balance ?? 0;
  const lpTotalCost = lpCost * quantity;
  const hasEnoughLP = userLPBalance >= lpTotalCost;

  // Collection owner wallet (for LP-revenue award)
  const { data: collectionOwnerWallet } = useQuery({
    queryKey: ['v3-collection-owner', collectionAddress],
    queryFn: async () => {
      const { data } = await supabase
        .from('user_contracts')
        .select('user_id, users!inner(wallet_address)')
        .eq('contract_address', collectionAddress.toLowerCase())
        .maybeSingle();
      return (data as any)?.users?.wallet_address || null;
    },
    enabled: !!collectionAddress,
    staleTime: 5 * 60 * 1000,
  });

  const lastLPHandledHashRef = useRef<string | null>(null);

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
    if (selectedPhaseId !== null) {
      return enrichedPhases.find(p => p.id === selectedPhaseId);
    }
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

  // Handle mint (native currency)
  const handleMint = async () => {
    if (!selectedPhase || !isConnected) return;
    await mintPhase(selectedPhase.id, quantity, selectedPhase.price);
  };

  // Handle LP-mint: reserve LP off-chain, then run the on-chain mint.
  // The actual on-chain payment is whatever the phase price + platform fee is
  // (typically configured to 0 + platform fee for LP-only collections).
  const handleLPMint = async () => {
    if (!selectedPhase || !isConnected || !address) return;
    if (!lpMintingEnabled || lpCost <= 0) return;
    if (!hasEnoughLP) {
      toast({
        title: "Insufficient LP",
        description: `You need ${lpTotalCost} LP but only have ${userLPBalance} LP`,
        variant: "destructive",
      });
      return;
    }

    try {
      // Step 1: Reserve LP (no deduction yet)
      const initRes = await startLPPurchase(
        collectionAddress,
        address,
        lpTotalCost,
        collectionName,
      );
      if (!initRes) return;

      // Step 2: Trigger on-chain mint
      await mintPhase(selectedPhase.id, quantity, selectedPhase.price);
    } catch (err: any) {
      console.error('[V3 LP-Mint] error', err);
      try { await cancelLPPurchase('Mint flow failed'); } catch {}
      toast({
        title: "LP Mint Failed",
        description: err?.message || "Could not start LP mint",
        variant: "destructive",
      });
    }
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
      await switchChain({ chainId: collectionChainId });
    } catch (error) {
      toast({
        title: "Network Switch Failed",
        description: `Please switch to ${networkName} network manually`,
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

  // LP-mint: confirm reserved LP after on-chain success, then award LP to owner.
  // Mirrors the V2 flow so Monad/Base V3 collections earn LP just like Gravity.
  useEffect(() => {
    if (!isSuccess || !hash || !address) return;
    if (lpPurchaseStatus.state !== 'awaiting-tx' || !lpPurchaseStatus.transactionId) return;
    if (lastLPHandledHashRef.current === hash) return;
    lastLPHandledHashRef.current = hash;

    (async () => {
      try {
        await confirmLPPurchase(hash);
        refetchLPBalance();
        toast({
          title: "LP Mint Complete!",
          description: `Spent ${lpTotalCost} LP to mint ${quantity} ${collectionSymbol}`,
        });

        // Award LP to collection owner (skip if owner is the minter)
        if (
          collectionOwnerWallet &&
          collectionOwnerWallet.toLowerCase() !== address.toLowerCase()
        ) {
          try {
            await awardLP({
              wallet_address: collectionOwnerWallet,
              amount: lpTotalCost,
              reward_type: 'lp_mint_revenue',
              reward_card_id: `lp-mint-${collectionAddress}`,
              reward_card_title: `LP Mint Revenue: ${collectionName}`,
              claim_id: `lp-mint-${hash}-${uuidv4()}`,
            });
          } catch (err) {
            console.error('[V3 LP-Mint] award to owner failed:', err);
          }
        }
      } catch (err) {
        console.error('[V3 LP-Mint] confirm failed:', err);
      }
    })();
  }, [isSuccess, hash, address, lpPurchaseStatus.state, lpPurchaseStatus.transactionId]);

  // Loading state
  if (phasesLoading) {
    return (
      <Card className="border border-border/50 bg-[#1a1a2e]/90 backdrop-blur">
        <CardContent className="p-4 sm:p-6 flex items-center justify-center min-h-[300px]">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </CardContent>
      </Card>
    );
  }

  // No phases configured
  if (phaseCount === 0 || !phases || phases.length === 0) {
    return (
      <Card className="border border-border/50 bg-[#1a1a2e]/90 backdrop-blur">
        <CardContent className="p-4 sm:p-6 text-center">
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
        <CardContent className="p-4 sm:p-6 text-center">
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
        <CardContent className="p-4 sm:p-5 space-y-4">
          {/* Top Row: Eligibility + Phase + Progress */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-4">
            <div className="flex items-center gap-2 flex-wrap">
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
                <span className="text-xl sm:text-2xl font-bold">
                  {mintPrice > 0 ? mintPrice : 'FREE'}
                </span>
                {mintPrice > 0 && (
                  <>
                    <span className="text-base sm:text-lg font-semibold text-muted-foreground">{currencySymbol}</span>
                    {!isMonad && (
                      <span className="text-xs sm:text-sm text-muted-foreground">
                        ({formatGWithUSD(mintPrice, gTokenUsdPrice).usd})
                      </span>
                    )}
                  </>
                )}
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                Platform Fee: <span className="text-foreground">{platformFeeAmount} {currencySymbol}</span>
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
              className="w-full h-11 sm:h-12 text-base sm:text-lg font-semibold bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600"
              size="lg"
            >
              Switch to {networkName}
            </Button>
          ) : (
            <Button
              onClick={handleMint}
              disabled={!canMintNow || !agreedToTerms || isLoading || isPending || isConfirming}
              className="w-full h-11 sm:h-12 text-base sm:text-lg font-semibold bg-gradient-to-r from-primary to-purple-600 hover:from-primary/90 hover:to-purple-600/90 disabled:opacity-50"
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
                mintPrice === 0 ? "Mint Free" : `Mint for ${totalCost} ${currencySymbol}`
              )}
            </Button>
          )}

          {/* LP Mint Section (chain-agnostic — works on Gravity, Monad, Base) */}
          {lpMintingEnabled && lpCost > 0 && !isWrongNetwork && (
            <div className="space-y-2 pt-2 border-t border-border/30">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <Coins className="w-3.5 h-3.5 text-yellow-400" />
                  <span>Your LP</span>
                </div>
                <span className={cn("font-semibold", hasEnoughLP ? "text-green-400" : "text-red-400")}>
                  {userLPBalance} LP
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">LP Cost ({quantity}x)</span>
                <span className="font-semibold text-yellow-400">{lpTotalCost} LP</span>
              </div>
              <Button
                onClick={handleLPMint}
                disabled={
                  !isConnected ||
                  !selectedPhase ||
                  !agreedToTerms ||
                  isLoading || isPending || isConfirming || isLPLoading ||
                  !hasEnoughLP
                }
                variant="outline"
                className="w-full h-11 text-sm font-semibold border-yellow-500/40 bg-yellow-500/5 hover:bg-yellow-500/10 text-yellow-200"
              >
                {isLPLoading ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Processing LP...</>
                ) : !hasEnoughLP ? (
                  <><AlertCircle className="w-4 h-4 mr-2" /> Insufficient LP</>
                ) : (
                  <><Coins className="w-4 h-4 mr-2" /> Mint with {lpTotalCost} LP</>
                )}
              </Button>
              <p className="text-[10px] text-muted-foreground text-center">
                LP mint still pays the on-chain platform fee in {currencySymbol}.
              </p>
            </div>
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
          const isSelected = selectedPhaseId === phase.id;
          const phaseProgress = Number(phase.maxSupply) > 0
            ? (Number(phase.totalMinted) / Number(phase.maxSupply)) * 100
            : 0;

          return (
            <Card
              key={phase.id}
              className={cn(
                "border cursor-pointer transition-all",
                isSelected
                  ? "border-primary/50 bg-primary/5"
                  : phase.canMint
                  ? "border-border/50 hover:border-primary/30 bg-card/30"
                  : "border-border/20 bg-card/20 opacity-60 cursor-not-allowed"
              )}
              onClick={() => handleSelectPhase(phase)}
            >
              <CardContent className="p-3 sm:p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {/* Status Indicator */}
                    <div
                      className={cn(
                        "w-2 h-2 rounded-full flex-shrink-0",
                        phase.canMint
                          ? "bg-green-500 animate-pulse"
                          : phase.hasEnded || phase.isSoldOut
                          ? "bg-red-500"
                          : !phase.hasStarted
                          ? "bg-yellow-500"
                          : "bg-muted"
                      )}
                    />

                    {/* Phase Name */}
                    <span className="font-medium text-sm truncate">{phase.name}</span>

                    {/* Badges */}
                    <div className="flex gap-1 flex-shrink-0">
                      {phase.requiresAllowlist && (
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-[10px] px-1.5 py-0",
                            phase.isAllowlisted
                              ? "border-teal-500/30 text-teal-400"
                              : "border-muted text-muted-foreground"
                          )}
                        >
                          <Crown className="w-3 h-3 mr-0.5" />
                          {phase.isAllowlisted ? "✓" : "AL"}
                        </Badge>
                      )}

                      {phase.isSoldOut && (
                        <Badge className="bg-red-500/20 text-red-400 border-red-500/30 text-[10px] px-1.5 py-0">
                          Sold Out
                        </Badge>
                      )}

                      {!phase.hasStarted && (
                        <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30 text-[10px] px-1.5 py-0">
                          Upcoming
                        </Badge>
                      )}
                    </div>
                  </div>

                  {/* Price */}
                  <div className="text-right flex-shrink-0">
                    <div className="font-semibold text-sm">
                      {Number(formatEther(phase.price)) > 0
                        ? `${formatEther(phase.price)} ${currencySymbol}`
                        : "FREE"}
                    </div>
                    {Number(phase.maxSupply) > 0 && (
                      <div className="text-[10px] text-muted-foreground">
                        {Number(phase.totalMinted)}/{Number(phase.maxSupply)}
                      </div>
                    )}
                  </div>
                </div>

                {/* Phase Progress Bar */}
                {Number(phase.maxSupply) > 0 && (
                  <Progress value={phaseProgress} className="h-1 mt-2 bg-muted/20" />
                )}

                {/* Phase Countdown */}
                {phase.isTimeActive && phase.endTimeMs > 0 && (
                  <div className="mt-2">
                    <PhaseCountdown endTime={phase.endTimeMs} />
                  </div>
                )}

                {/* Schedule info for upcoming phases */}
                {!phase.hasStarted && phase.startTimeFormatted && (
                  <div className="mt-2 text-[10px] text-muted-foreground flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    Starts {phase.startTimeFormatted}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Info Section */}
      <div className="text-xs text-muted-foreground space-y-1 px-1">
        {userMintCount !== undefined && userMintCount > 0 && (
          <div className="flex items-center gap-1">
            <Users className="w-3 h-3" />
            You have minted {userMintCount} NFT{userMintCount > 1 ? 's' : ''} from this collection
          </div>
        )}
        {globalMaxPerWallet && globalMaxPerWallet > 0 && (
          <div className="flex items-center gap-1">
            <Zap className="w-3 h-3" />
            Max {globalMaxPerWallet} per wallet
          </div>
        )}
      </div>
    </div>
  );
}
