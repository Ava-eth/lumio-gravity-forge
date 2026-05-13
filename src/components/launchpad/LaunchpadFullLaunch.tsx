import React, { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAccount, usePublicClient } from "wagmi";
import { decodeEventLog } from "viem";
import { useQueryClient } from "@tanstack/react-query";
import { 
  Loader2, 
  Rocket, 
  Info, 
  CheckCircle2, 
  AlertTriangle,
  Users,
  Calendar,
  Shield,
  Flame,
  TrendingUp,
  Lock,
  Coins,
  Target,
  Globe,
  Image,
  FileText,
  ExternalLink,
  CircleCheckBig
} from "lucide-react";
import { FaDiscord, FaTelegram, FaMedium, FaGithub, FaTwitter } from "react-icons/fa";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { useLaunchpadFactory, useLaunchpadStats, LaunchMode, LAUNCHPAD_FACTORY_ABI } from "@/hooks/useLaunchpadFactory";
import { useAccount as useWagmiAccount } from "wagmi";
import { monadChain } from "@/config/chains";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { useGTokenPrice } from "@/hooks/useGTokenPrice";
import { UsdEquivalent } from "@/components/ui/UsdEquivalent";
import { useGalxePassportCheck } from "@/hooks/useGalxePassportCheck";

type LaunchModeType = "PRESALE" | "DEGEN" | "ICO" | "IDO" | "TGE" | "FAIR_LAUNCH";
type LaunchRouteType = "legacy_internal" | "active_external";

interface PresaleConfig {
  mode: LaunchModeType;
  tokenName: string;
  tokenSymbol: string;
  totalSupply: string;
  presaleSupply: string;
  tokenPrice: string;
  softCap: string;
  hardCap: string;
  minContribution: string;
  maxContribution: string;
  startTime: string;
  endTime: string;
  whitelistEnabled: boolean;
  vestingEnabled: boolean;
  vestingCliff: number;
  vestingDuration: number;
  instantReleasePercent: number;
  autoListEnabled: boolean;
  listingPrice: string;
  liquidityPercent: number;
  liquidityLockDuration: number;
  degenMultiplier: number;
  burnUnsold: boolean;
  refundEnabled: boolean;
  kycRequired: boolean;
  antiBot: boolean;
  maxWalletPercent: number;
  description: string;
  website: string;
  twitter: string;
  telegram: string;
  discord: string;
  medium: string;
  github: string;
  tokenLogo: string;
  tokenBanner: string;
  creatorName: string;
  creatorAvatar: string;
}

const LaunchpadFullLaunch = () => {
  const { address } = useAccount();
  const { chain: connectedChain } = useWagmiAccount();
  const publicClient = usePublicClient();
  const { toast } = useToast();
  const navigate = useNavigate();
  const { usdPrice: gPrice } = useGTokenPrice();
  const [step, setStep] = useState(1);
  const [deployedProjectId, setDeployedProjectId] = useState<string | null>(null);

  // Galxe passport check for creator
  const { data: galxeData } = useGalxePassportCheck(address);

  // Auto-populate creator name from user profile when Galxe verified
  useEffect(() => {
    const fetchCreatorProfile = async () => {
      if (!address) return;
      const { data } = await supabase
        .from('users')
        .select('display_name, avatar_url, galxe_passport_verified')
        .ilike('wallet_address', address)
        .single();
      if (data) {
        setConfig(prev => ({
          ...prev,
          creatorName: prev.creatorName || data.display_name || '',
          creatorAvatar: prev.creatorAvatar || data.avatar_url || '',
        }));
      }
    };
    fetchCreatorProfile();
  }, [address]);
  
  // Contract hooks
  const { 
    createPresale, 
    createPresaleExternal,
    isPending, 
    isConfirming, 
    isSuccess, 
    hash,
    error,
    feesLoaded,
    activeCurrency,
    activeAddress: activeFactoryAddress,
    legacyAddress,
  } = useLaunchpadFactory();

  // Dynamic currency symbol based on connected chain
  const currency = activeCurrency || (connectedChain?.id === monadChain.id ? 'MON' : 'G');
  
  const [config, setConfig] = useState<PresaleConfig>({
    mode: "PRESALE",
    tokenName: "",
    tokenSymbol: "",
    totalSupply: "1000000000",
    presaleSupply: "300000000",
    tokenPrice: "0.0001",
    softCap: "50",
    hardCap: "100",
    minContribution: "0.1",
    maxContribution: "5",
    startTime: "",
    endTime: "",
    whitelistEnabled: false,
    vestingEnabled: true,
    vestingCliff: 30,
    vestingDuration: 180,
    instantReleasePercent: 20,
    autoListEnabled: true,
    listingPrice: "0.0002",
    liquidityPercent: 60,
    liquidityLockDuration: 365,
    degenMultiplier: 1,
    burnUnsold: true,
    refundEnabled: true,
    kycRequired: false,
    antiBot: true,
    maxWalletPercent: 2,
    description: "",
    website: "",
    twitter: "",
    telegram: "",
    discord: "",
    medium: "",
    github: "",
    tokenLogo: "",
    tokenBanner: "",
    creatorName: "",
    creatorAvatar: "",
  });
  const [launchRoute, setLaunchRoute] = useState<LaunchRouteType>(connectedChain?.id === monadChain.id ? "active_external" : "legacy_internal");
  const [externalTokenAddress, setExternalTokenAddress] = useState("");

  useEffect(() => {
    // Monad only supports the active external-token flow.
    if (connectedChain?.id === monadChain.id && launchRoute !== "active_external") {
      setLaunchRoute("active_external");
    }
  }, [connectedChain?.id, launchRoute]);

  const queryClient = useQueryClient();
  const { presaleFee, deployFee } = useLaunchpadStats();
  const launchFee = presaleFee ?? "0";

  const updateConfig = (key: keyof PresaleConfig, value: any) => {
    setConfig(prev => ({ ...prev, [key]: value }));
  };

  // Get launch mode enum value
  const getLaunchModeValue = (mode: LaunchModeType): number => {
    switch (mode) {
      case "PRESALE": return LaunchMode.PRESALE;
      case "DEGEN": return LaunchMode.DEGEN;
      case "ICO": return LaunchMode.ICO;
      case "IDO": return LaunchMode.IDO;
      case "TGE": return LaunchMode.TGE;
      case "FAIR_LAUNCH": return LaunchMode.FAIR_LAUNCH;
      default: return LaunchMode.PRESALE;
    }
  };

  const handleLaunch = async () => {
    if (!address) return;
    
    if (!feesLoaded) {
      toast({ title: 'Fees not loaded', description: 'Contract fees have not loaded from chain yet. Please wait a moment.', variant: 'destructive' });
      return;
    }
    
    // Convert datetime-local to Unix timestamp
    const startTimestamp = config.startTime ? Math.floor(new Date(config.startTime).getTime() / 1000) : 0;
    const endTimestamp = config.endTime ? Math.floor(new Date(config.endTime).getTime() / 1000) : 0;
    
    // Validate timestamps
    const now = Math.floor(Date.now() / 1000);
    if (startTimestamp <= now) {
      toast({ title: 'Invalid start time', description: 'Start time must be in the future.', variant: 'destructive' });
      return;
    }
    if (endTimestamp <= startTimestamp) {
      toast({ title: 'Invalid end time', description: 'End time must be after start time.', variant: 'destructive' });
      return;
    }
    const duration = endTimestamp - startTimestamp;
    if (duration < 3600) {
      toast({ title: 'Duration too short', description: 'Presale must be at least 1 hour long.', variant: 'destructive' });
      return;
    }
    if (duration > 30 * 86400) {
      toast({ title: 'Duration too long', description: 'Presale cannot exceed 30 days.', variant: 'destructive' });
      return;
    }

    if (launchRoute === 'legacy_internal') {
      if (connectedChain?.id === monadChain.id) {
        toast({ title: 'Unsupported route on Monad', description: 'Legacy factory-token presales are only available on Gravity.', variant: 'destructive' });
        return;
      }
      if (!legacyAddress) {
        toast({ title: 'Legacy launchpad not configured', description: 'Set VITE_GRAVITY_LAUNCHPAD_LEGACY_ADDRESS before using legacy internal presales.', variant: 'destructive' });
        return;
      }
    }

    if (launchRoute === 'active_external' && !/^0x[a-fA-F0-9]{40}$/.test(externalTokenAddress)) {
      toast({ title: 'Invalid external token address', description: 'Enter a valid ERC-20 token contract address.', variant: 'destructive' });
      return;
    }
    
    // Build token config
    const tokenConfig = {
      name: config.tokenName,
      symbol: config.tokenSymbol,
      decimals: 18,
      totalSupply: config.totalSupply,
      maxSupply: config.totalSupply, // Same as total for presale tokens
      mintable: false,
      burnable: true,
      pausable: false,
      burnOnTransferBps: 0,
      taxOnTransferBps: 0,
      taxReceiver: address,
      hasReflections: false,
      reflectionBps: 0,
    };
    
    // Build presale config matching the contract's PresaleConfig struct
    // presaleRate = tokens per G in presale = presaleSupply / hardCap
    // listingRate = tokens per G at listing = 1 / listingPrice
    const presaleRate = Number(config.presaleSupply) > 0 && Number(config.hardCap) > 0
      ? String(Number(config.presaleSupply) / Number(config.hardCap))
      : config.tokenPrice;
    const listingRate = config.listingPrice && Number(config.listingPrice) > 0
      ? String(1 / Number(config.listingPrice))
      : presaleRate;
    
    console.log('[Launchpad] handleLaunch computed rates:', {
      presaleSupply: config.presaleSupply,
      hardCap: config.hardCap,
      presaleRate,
      listingPrice: config.listingPrice,
      listingRate,
      startTimestamp,
      endTimestamp,
      now,
      liquidityPercent: config.liquidityPercent,
      liquidityLockDuration: config.liquidityLockDuration,
    });
    
    const presaleConfigData = {
      softCap: config.softCap,
      hardCap: config.hardCap,
      minContribution: config.minContribution,
      maxContribution: config.maxContribution,
      presaleRate: presaleRate,
      listingRate: listingRate,
      startTime: startTimestamp,
      endTime: endTimestamp,
      liquidityPercent: config.liquidityPercent,
      liquidityLockDays: config.liquidityLockDuration,
      whitelistEnabled: config.whitelistEnabled,
      vestingCliff: config.vestingEnabled ? config.vestingCliff * 86400 : 0,   // days -> seconds
      vestingDuration: config.vestingEnabled ? config.vestingDuration * 86400 : 0, // days -> seconds
    };
    
    const targetFactoryAddress = launchRoute === 'legacy_internal' ? legacyAddress! : activeFactoryAddress;
    const txHash =
      launchRoute === 'legacy_internal'
        ? await createPresale(tokenConfig, presaleConfigData, { route: 'legacy' })
        : await createPresaleExternal(externalTokenAddress as `0x${string}`, presaleConfigData);
    
    if (txHash && publicClient) {
      // Wait for transaction receipt and decode ProjectCreated event
      try {
        const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
        
        // Find and decode ProjectCreated event
        let chainProjectId: number | undefined;
        let tokenAddress: string | undefined = launchRoute === 'active_external' ? externalTokenAddress : undefined;
        
        for (const log of receipt.logs) {
          try {
            const decoded = decodeEventLog({
              abi: LAUNCHPAD_FACTORY_ABI,
              data: log.data,
              topics: (log as any).topics,
            });
            
            if ((decoded as any).eventName === 'ProjectCreated') {
              chainProjectId = Number(((decoded as any).args as any).projectId);
              tokenAddress = ((decoded as any).args as any).token;
              break;
            }
          } catch {
            // Not our event, continue
          }
        }
        
        // Also extract escrow address from ProjectCreated event
        let escrowAddress: string | undefined;
        for (const log of receipt.logs) {
          try {
            const decoded = decodeEventLog({
              abi: LAUNCHPAD_FACTORY_ABI,
              data: log.data,
              topics: (log as any).topics,
            });
            if ((decoded as any).eventName === 'ProjectCreated') {
              escrowAddress = ((decoded as any).args as any).escrow;
            }
          } catch {
            // Not our event
          }
        }
        
        // Save project to Supabase with chain_project_id
        const insertData: Record<string, any> = {
          token_name: config.tokenName,
          token_symbol: config.tokenSymbol,
          token_description: config.description,
          token_logo_url: config.tokenLogo || null,
          token_banner_url: config.tokenBanner || null,
          token_address: tokenAddress || null,
          total_supply: Number(config.totalSupply),
          tokens_for_sale: Number(config.presaleSupply),
          mode: config.mode,
          status: 'pending',
          soft_cap: Number(config.softCap),
          hard_cap: Number(config.hardCap),
          min_contribution: Number(config.minContribution),
          max_contribution: Number(config.maxContribution),
          token_price: Number(config.tokenPrice),
          start_time: config.startTime ? new Date(config.startTime).toISOString() : null,
          end_time: config.endTime ? new Date(config.endTime).toISOString() : null,
          vesting_enabled: config.vestingEnabled,
          vesting_cliff_days: config.vestingEnabled ? config.vestingCliff : null,
          vesting_duration_days: config.vestingEnabled ? config.vestingDuration : null,
          tge_unlock_percent: config.vestingEnabled ? config.instantReleasePercent : null,
          whitelist_enabled: config.whitelistEnabled,
          listing_price: config.autoListEnabled ? Number(config.listingPrice) : null,
          liquidity_percent: config.autoListEnabled ? config.liquidityPercent : null,
          website_url: config.website || null,
          twitter_url: config.twitter || null,
          telegram_url: config.telegram || null,
          discord_url: config.discord || null,
          creator_wallet: address.toLowerCase(),
          creator_name: config.creatorName || null,
          creator_avatar_url: config.creatorAvatar || null,
          factory_address: targetFactoryAddress,
          escrow_address: escrowAddress || null,
          chain_project_id: chainProjectId ?? null,
        };

        const { data: project, error: dbError } = await supabase
          .from('launchpad_projects')
          .insert(insertData as any)
          .select()
          .single();
          
        if (dbError) {
          console.error('Error saving project to database:', dbError);
        } else if (project) {
          setDeployedProjectId(project.id);
          // Invalidate all launchpad caches so stats/lists update immediately
          queryClient.invalidateQueries({ queryKey: ['launchpad'] });
          toast({
            title: "Project Created!",
            description: `Your presale has been created successfully. Project ID: ${chainProjectId}`,
          });
        }
      } catch (err) {
        console.error('Error processing transaction:', err);
      }
    }
  };
  
  // Navigate to project page when successful
  useEffect(() => {
    if (isSuccess && deployedProjectId) {
      setTimeout(() => {
        navigate(`/launchpad/project/${deployedProjectId}`);
      }, 2000);
    }
  }, [isSuccess, deployedProjectId, navigate]);

  const modeInfo: Record<LaunchModeType, { icon: any; label: string; description: string; color: string; bgColor: string; borderColor: string; features: string[] }> = {
    PRESALE: { 
      icon: Rocket, 
      label: "Presale",
      description: "Standard presale with soft/hard caps, vesting, and auto-liquidity",
      color: "text-blue-500",
      bgColor: "bg-blue-500/10",
      borderColor: "border-blue-500",
      features: ["Soft/Hard Cap", "Vesting", "Whitelist", "Auto-List"]
    },
    DEGEN: { 
      icon: Flame, 
      label: "Degen",
      description: "High-risk trading with swap engine and aggressive mechanics",
      color: "text-red-500",
      bgColor: "bg-red-500/10",
      borderColor: "border-red-500",
      features: ["Swap Engine", "High Risk", "Burns", "Fast"]
    },
    ICO: { 
      icon: Coins, 
      label: "ICO",
      description: "Traditional ICO with compliance features and KYC support",
      color: "text-amber-500",
      bgColor: "bg-amber-500/10",
      borderColor: "border-amber-500",
      features: ["KYC Ready", "Compliance", "Vesting", "Audit"]
    },
    IDO: { 
      icon: TrendingUp, 
      label: "IDO",
      description: "DEX offering with mandatory liquidity provisioning",
      color: "text-green-500",
      bgColor: "bg-green-500/10",
      borderColor: "border-green-500",
      features: ["Auto-LP", "DEX Listing", "LP Lock", "LP Burn"]
    },
    TGE: { 
      icon: Target, 
      label: "TGE",
      description: "Token generation event with structured vesting schedules",
      color: "text-purple-500",
      bgColor: "bg-purple-500/10",
      borderColor: "border-purple-500",
      features: ["Cliff Period", "Linear Vest", "TGE Unlock", "Schedule"]
    },
    FAIR_LAUNCH: { 
      icon: Users, 
      label: "Fair Launch",
      description: "Equal opportunity — same price, no whales, no whitelist",
      color: "text-teal-500",
      bgColor: "bg-teal-500/10",
      borderColor: "border-teal-500",
      features: ["Equal Price", "No WL", "Anti-Whale", "Community"]
    },
  };

  // Mode-specific defaults
  useEffect(() => {
    if (config.mode === "FAIR_LAUNCH") {
      setConfig(prev => ({ ...prev, whitelistEnabled: false, listingPrice: prev.tokenPrice }));
    } else if (config.mode === "IDO") {
      setConfig(prev => ({ ...prev, autoListEnabled: true, liquidityPercent: Math.max(prev.liquidityPercent, 51) }));
    } else if (config.mode === "TGE") {
      setConfig(prev => ({ ...prev, vestingEnabled: true }));
    } else if (config.mode === "ICO") {
      setConfig(prev => ({ ...prev, kycRequired: true }));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.mode]);

  const isStep1Valid = config.tokenName && config.tokenSymbol && config.totalSupply && config.description && config.website && config.twitter;
  const isStep2Valid = config.softCap && config.hardCap && config.tokenPrice;
  const isStep3Valid = config.startTime && config.endTime;

  const stepLabels = ["Token", config.mode === "DEGEN" ? "Degen Config" : "Sale Config", "Timeline", "Features", "Review"];

  return (
    <div className="max-w-3xl mx-auto">
      {/* Mode Badge */}
      {config.mode && (
        <div className="flex items-center justify-center mb-4">
          <Badge variant="outline" className={cn("text-sm px-3 py-1", modeInfo[config.mode].color)}>
            {React.createElement(modeInfo[config.mode].icon, { className: "h-3.5 w-3.5 mr-1.5" })}
            {modeInfo[config.mode].label} Mode
          </Badge>
        </div>
      )}

      {/* Progress Steps */}
      <div className="flex items-center justify-center mb-8">
        {stepLabels.map((label, i) => (
          <div key={i} className="flex items-center">
            <div className="flex flex-col items-center">
              <div
                className={cn(
                  "h-10 w-10 rounded-full flex items-center justify-center font-semibold text-sm transition-all",
                  step > i + 1
                    ? "bg-primary text-primary-foreground"
                    : step === i + 1
                    ? "bg-primary text-primary-foreground ring-2 ring-primary ring-offset-2 ring-offset-background"
                    : "bg-muted text-muted-foreground"
                )}
              >
                {step > i + 1 ? <CheckCircle2 className="h-5 w-5" /> : i + 1}
              </div>
              <span className={cn("text-xs mt-1.5", step === i + 1 ? "text-foreground font-medium" : "text-muted-foreground")}>{label}</span>
            </div>
            {i < 4 && (
              <div 
                className={cn(
                  "h-0.5 w-10 sm:w-14 mx-1 rounded-full transition-colors",
                  step > i + 1 ? "bg-primary" : "bg-muted"
                )} 
              />
            )}
          </div>
        ))}
      </div>

      {/* Step 1: Launch Mode & Token */}
      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Rocket className="h-5 w-5" />
              Choose Launch Mode
            </CardTitle>
            <CardDescription>
              Select how you want to launch your token
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-3">
              <Label>Launch Route</Label>
              <Select value={launchRoute} onValueChange={(value) => setLaunchRoute(value as LaunchRouteType)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select launch route" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="legacy_internal" disabled={connectedChain?.id === monadChain.id}>
                    Legacy Factory Token (deploy + presale)
                  </SelectItem>
                  <SelectItem value="active_external">
                    V2/V3 External Token Presale
                  </SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {launchRoute === 'legacy_internal'
                  ? `Uses Gravity legacy launchpad ${legacyAddress ? `(${legacyAddress})` : '(not configured)'}.`
                  : `Uses active ${currency} launchpad (${activeFactoryAddress}).`}
              </p>
              {launchRoute === 'active_external' && (
                <div className="space-y-2 pt-1">
                  <Label>External Token Address *</Label>
                  <Input
                    placeholder="0x..."
                    value={externalTokenAddress}
                    onChange={(e) => setExternalTokenAddress(e.target.value.trim())}
                  />
                  <p className="text-xs text-muted-foreground">
                    Token must already exist and use 18 decimals. Presale is created in awaiting-verification mode.
                  </p>
                </div>
              )}
            </div>

            <Separator />

            {/* Mode Selection */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {(Object.keys(modeInfo) as LaunchModeType[]).map((mode) => {
                const info = modeInfo[mode];
                const Icon = info.icon;
                const isSelected = config.mode === mode;
                return (
                  <div
                    key={mode}
                    onClick={() => updateConfig("mode", mode)}
                    className={cn(
                      "border-2 rounded-xl p-4 cursor-pointer transition-all group",
                      isSelected
                        ? `${info.borderColor} ${info.bgColor} shadow-md`
                        : "border-border hover:border-primary/40 hover:bg-muted/30"
                    )}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <Icon className={cn("h-7 w-7", info.color)} />
                      {isSelected && <CheckCircle2 className={cn("h-4 w-4", info.color)} />}
                    </div>
                    <h4 className="font-semibold text-sm">{info.label}</h4>
                    <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">{info.description}</p>
                    <div className="flex flex-wrap gap-1 mt-2.5">
                      {info.features.map((f: string) => (
                        <span key={f} className={cn(
                          "text-[9px] font-medium px-1.5 py-0.5 rounded-full",
                          isSelected ? `${info.bgColor} ${info.color}` : "bg-muted text-muted-foreground"
                        )}>{f}</span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {config.mode === "DEGEN" && (
              <Alert variant="destructive" className="border-red-500/50 bg-red-500/5">
                <Flame className="h-4 w-4" />
                <AlertDescription className="text-sm">
                  <strong>DEGEN MODE</strong> activates the swap engine after presale. Tokens trade freely with aggressive price mechanics. High risk/reward — not for the faint-hearted.
                </AlertDescription>
              </Alert>
            )}

            {config.mode === "FAIR_LAUNCH" && (
              <Alert className="border-teal-500/50 bg-teal-500/5">
                <Users className="h-4 w-4 text-teal-500" />
                <AlertDescription className="text-sm">
                  <strong>Fair Launch</strong> ensures equal opportunity: same price for all, no whitelist, and anti-whale protections enforced.
                </AlertDescription>
              </Alert>
            )}

            {config.mode === "IDO" && (
              <Alert className="border-green-500/50 bg-green-500/5">
                <TrendingUp className="h-4 w-4 text-green-500" />
                <AlertDescription className="text-sm">
                  <strong>IDO</strong> requires mandatory liquidity provisioning. A portion of raised funds will be automatically added to a DEX pool.
                </AlertDescription>
              </Alert>
            )}

            <Separator />

            {/* Token Details */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Token Name *</Label>
                <Input
                  placeholder="My Token"
                  value={config.tokenName}
                  onChange={(e) => updateConfig("tokenName", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Symbol *</Label>
                <Input
                  placeholder="MTK"
                  value={config.tokenSymbol}
                  onChange={(e) => updateConfig("tokenSymbol", e.target.value.toUpperCase())}
                  maxLength={10}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Total Supply *</Label>
                <Input
                  type="number"
                  placeholder="1000000000"
                  value={config.totalSupply}
                  onChange={(e) => updateConfig("totalSupply", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Presale Allocation</Label>
                <Input
                  type="number"
                  placeholder="300000000"
                  value={config.presaleSupply}
                  onChange={(e) => updateConfig("presaleSupply", e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  {((Number(config.presaleSupply) / Number(config.totalSupply)) * 100).toFixed(1)}% of total
                </p>
              </div>
            </div>

            <Separator />

            {/* Project Info */}
            <div className="space-y-4">
              <h4 className="font-semibold flex items-center gap-2">
                <FileText className="h-4 w-4" />
                Project Information
              </h4>
              
              <div className="space-y-2">
                <Label>Description *</Label>
                <Textarea
                  placeholder="Describe your project, its utility, and what makes it unique..."
                  value={config.description}
                  onChange={(e) => updateConfig("description", e.target.value)}
                  rows={4}
                  maxLength={500}
                />
                <p className="text-xs text-muted-foreground">
                  {config.description.length}/500 characters
                </p>
              </div>

              {/* Creator / Project Name */}
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  Creator / Project Name
                  {galxeData?.verified && (
                    <Badge className="bg-purple-500/20 text-purple-400 border-purple-500/30 text-[10px] py-0">
                      <CircleCheckBig className="h-2.5 w-2.5 mr-0.5" />
                      Galxe Verified
                    </Badge>
                  )}
                </Label>
                <Input
                  placeholder={galxeData?.verified ? "Your project or team name" : "Requires Galxe Passport verification"}
                  value={config.creatorName}
                  onChange={(e) => updateConfig("creatorName", e.target.value)}
                  disabled={!galxeData?.verified}
                  maxLength={50}
                />
                {!galxeData?.verified ? (
                  <p className="text-xs text-destructive">
                    Verify your Galxe Passport in Profile → Verification to set a creator name.
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Displayed publicly as the project creator. You can edit this later.
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  Creator Avatar URL
                </Label>
                <Input
                  placeholder="https://example.com/avatar.png"
                  value={config.creatorAvatar}
                  onChange={(e) => updateConfig("creatorAvatar", e.target.value)}
                  disabled={!galxeData?.verified}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Image className="h-4 w-4" />
                    Token Logo URL
                  </Label>
                  <Input
                    placeholder="https://example.com/logo.png"
                    value={config.tokenLogo}
                    onChange={(e) => updateConfig("tokenLogo", e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">Square image, 256x256 recommended</p>
                </div>
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Image className="h-4 w-4" />
                    Banner URL
                  </Label>
                  <Input
                    placeholder="https://example.com/banner.png"
                    value={config.tokenBanner}
                    onChange={(e) => updateConfig("tokenBanner", e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">1200x400 recommended</p>
                </div>
              </div>
            </div>

            <Separator />

            {/* Social Links */}
            <div className="space-y-4">
              <h4 className="font-semibold flex items-center gap-2">
                <Globe className="h-4 w-4" />
                Social Links
              </h4>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Globe className="h-4 w-4" />
                    Website *
                  </Label>
                  <Input
                    placeholder="https://yourproject.com"
                    value={config.website}
                    onChange={(e) => updateConfig("website", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <FaTwitter className="h-4 w-4" />
                    Twitter/X *
                  </Label>
                  <Input
                    placeholder="https://twitter.com/yourproject"
                    value={config.twitter}
                    onChange={(e) => updateConfig("twitter", e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <FaTelegram className="h-4 w-4" />
                    Telegram
                  </Label>
                  <Input
                    placeholder="https://t.me/yourproject"
                    value={config.telegram}
                    onChange={(e) => updateConfig("telegram", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <FaDiscord className="h-4 w-4" />
                    Discord
                  </Label>
                  <Input
                    placeholder="https://discord.gg/yourproject"
                    value={config.discord}
                    onChange={(e) => updateConfig("discord", e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <FaMedium className="h-4 w-4" />
                    Medium
                  </Label>
                  <Input
                    placeholder="https://medium.com/@yourproject"
                    value={config.medium}
                    onChange={(e) => updateConfig("medium", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <FaGithub className="h-4 w-4" />
                    GitHub
                  </Label>
                  <Input
                    placeholder="https://github.com/yourproject"
                    value={config.github}
                    onChange={(e) => updateConfig("github", e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <Button onClick={() => setStep(2)} disabled={!isStep1Valid}>
                Next: {config.mode === "DEGEN" ? "Degen Config" : "Sale Config"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 2: Sale Configuration */}
      {step === 2 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {React.createElement(modeInfo[config.mode].icon, { className: cn("h-5 w-5", modeInfo[config.mode].color) })}
              {config.mode === "DEGEN" ? "Degen Configuration" : config.mode === "FAIR_LAUNCH" ? "Fair Launch Pricing" : "Sale Configuration"}
            </CardTitle>
            <CardDescription>
              {config.mode === "DEGEN" 
                ? "Set initial pricing and contribution limits for degen mode"
                : config.mode === "FAIR_LAUNCH"
                ? "Equal pricing for all participants — listing price matches presale price"
                : "Set pricing, caps, and contribution limits"}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Token Price ({currency}) *</Label>
                <Input
                  type="number"
                  step="0.0001"
                  placeholder="0.0001"
                  value={config.tokenPrice}
                  onChange={(e) => updateConfig("tokenPrice", e.target.value)}
                />
                <UsdEquivalent amount={config.tokenPrice} tokenPriceUsd={gPrice} size="xs" />
              </div>
              {config.autoListEnabled && (
                <div className="space-y-2">
                <Label>Listing Price ({currency})</Label>
                  <Input
                    type="number"
                    step="0.0001"
                    placeholder="0.0002"
                    value={config.listingPrice}
                    onChange={(e) => updateConfig("listingPrice", e.target.value)}
                  />
                  <UsdEquivalent amount={config.listingPrice} tokenPriceUsd={gPrice} size="xs" />
                  <p className="text-xs text-muted-foreground">
                    {((Number(config.listingPrice) / Number(config.tokenPrice) - 1) * 100).toFixed(0)}% above presale
                  </p>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Soft Cap ({currency}) *</Label>
                <Input
                  type="number"
                  placeholder="50"
                  value={config.softCap}
                  onChange={(e) => updateConfig("softCap", e.target.value)}
                />
                <UsdEquivalent amount={config.softCap} tokenPriceUsd={gPrice} size="xs" />
              </div>
              <div className="space-y-2">
                <Label>Hard Cap ({currency}) *</Label>
                <Input
                  type="number"
                  placeholder="100"
                  value={config.hardCap}
                  onChange={(e) => updateConfig("hardCap", e.target.value)}
                />
                <UsdEquivalent amount={config.hardCap} tokenPriceUsd={gPrice} size="xs" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Min Contribution ({currency})</Label>
                <Input
                  type="number"
                  step="0.1"
                  placeholder="0.1"
                  value={config.minContribution}
                  onChange={(e) => updateConfig("minContribution", e.target.value)}
                />
                <UsdEquivalent amount={config.minContribution} tokenPriceUsd={gPrice} size="xs" />
              </div>
              <div className="space-y-2">
                <Label>Max Contribution ({currency})</Label>
                <Input
                  type="number"
                  step="0.1"
                  placeholder="5"
                  value={config.maxContribution}
                  onChange={(e) => updateConfig("maxContribution", e.target.value)}
                />
                <UsdEquivalent amount={config.maxContribution} tokenPriceUsd={gPrice} size="xs" />
              </div>
            </div>

            {config.mode === "DEGEN" && (
              <div className="space-y-4 rounded-lg border-2 border-red-500/30 bg-red-500/5 p-4">
                <div className="flex items-center gap-2">
                  <Flame className="h-5 w-5 text-red-500" />
                  <h4 className="font-semibold text-red-500">Degen Mode Settings</h4>
                </div>
                <p className="text-xs text-muted-foreground">
                  After your presale completes, you can activate the swap engine. Tokens will trade freely against {currency} with automatic price discovery.
                  Set an initial degen price below — this is the starting swap price once degen mode is enabled.
                </p>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Initial Degen Price ({currency})</Label>
                    <Input
                      type="number"
                      step="0.0001"
                      placeholder="0.0002"
                      value={config.listingPrice}
                      onChange={(e) => updateConfig("listingPrice", e.target.value)}
                    />
                    <UsdEquivalent amount={config.listingPrice} tokenPriceUsd={gPrice} size="xs" />
                    <p className="text-xs text-muted-foreground">Starting price in the swap engine</p>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label>Risk Level: {config.degenMultiplier}x</Label>
                      <Badge variant="destructive" className="text-xs">{config.degenMultiplier}x</Badge>
                    </div>
                    <Slider
                      value={[config.degenMultiplier]}
                      onValueChange={([v]) => updateConfig("degenMultiplier", v)}
                      min={1}
                      max={5}
                      step={1}
                    />
                    <p className="text-xs text-muted-foreground">Higher = more volatile trading</p>
                  </div>
                </div>
              </div>
            )}

            {config.mode === "FAIR_LAUNCH" && (
              <Alert className="border-teal-500/30 bg-teal-500/5">
                <Users className="h-4 w-4 text-teal-500" />
                <AlertDescription className="text-xs">
                  Listing price is locked to presale price. Whitelist is disabled. Max contribution per wallet enforced equally.
                </AlertDescription>
              </Alert>
            )}

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep(1)}>Back</Button>
              <Button onClick={() => setStep(3)} disabled={!isStep2Valid}>
                Next: Timeline
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 3: Timeline & Whitelist */}
      {step === 3 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Timeline & Access
            </CardTitle>
            <CardDescription>
              Set presale schedule and access controls
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Start Time *</Label>
                <Input
                  type="datetime-local"
                  value={config.startTime}
                  onChange={(e) => updateConfig("startTime", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>End Time *</Label>
                <Input
                  type="datetime-local"
                  value={config.endTime}
                  onChange={(e) => updateConfig("endTime", e.target.value)}
                />
              </div>
            </div>

            <Separator />

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label className="flex items-center gap-2">
                    <Users className="h-4 w-4" />
                    Whitelist Only
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Only whitelisted addresses can contribute
                  </p>
                </div>
                <Switch
                  checked={config.whitelistEnabled}
                  onCheckedChange={(v) => updateConfig("whitelistEnabled", v)}
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <Label className="flex items-center gap-2">
                    <Shield className="h-4 w-4" />
                    KYC Required
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Contributors must pass identity verification
                  </p>
                </div>
                <Switch
                  checked={config.kycRequired}
                  onCheckedChange={(v) => updateConfig("kycRequired", v)}
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <Label>Anti-Bot Protection</Label>
                  <p className="text-xs text-muted-foreground">
                    Block bots and multi-wallet abuse
                  </p>
                </div>
                <Switch
                  checked={config.antiBot}
                  onCheckedChange={(v) => updateConfig("antiBot", v)}
                />
              </div>
            </div>

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep(2)}>Back</Button>
              <Button onClick={() => setStep(4)} disabled={!isStep3Valid}>
                Next: Features
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 4: Advanced Features */}
      {step === 4 && (
        <Card>
          <CardHeader>
            <CardTitle>Advanced Features</CardTitle>
            <CardDescription>
              Configure vesting, liquidity, and post-sale options
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <Tabs defaultValue="vesting">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="vesting">Vesting</TabsTrigger>
                <TabsTrigger value="liquidity">Liquidity</TabsTrigger>
                <TabsTrigger value="extras">Extras</TabsTrigger>
              </TabsList>

              <TabsContent value="vesting" className="space-y-4 pt-4">
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="flex items-center gap-2">
                      <Lock className="h-4 w-4" />
                      Enable Vesting
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Tokens release over time to prevent dumps
                    </p>
                  </div>
                  <Switch
                    checked={config.vestingEnabled}
                    onCheckedChange={(v) => updateConfig("vestingEnabled", v)}
                  />
                </div>

                {config.vestingEnabled && (
                  <>
                    <div className="space-y-2">
                      <Label>Instant Release: {config.instantReleasePercent}%</Label>
                      <Slider
                        value={[config.instantReleasePercent]}
                        onValueChange={([v]) => updateConfig("instantReleasePercent", v)}
                        max={100}
                        step={5}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Cliff (days)</Label>
                        <Input
                          type="number"
                          value={config.vestingCliff}
                          onChange={(e) => updateConfig("vestingCliff", Number(e.target.value))}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Vesting Duration (days)</Label>
                        <Input
                          type="number"
                          value={config.vestingDuration}
                          onChange={(e) => updateConfig("vestingDuration", Number(e.target.value))}
                        />
                      </div>
                    </div>
                  </>
                )}
              </TabsContent>

              <TabsContent value="liquidity" className="space-y-4 pt-4">
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Auto-List on DEX</Label>
                    <p className="text-xs text-muted-foreground">
                      Automatically add liquidity after presale
                    </p>
                  </div>
                  <Switch
                    checked={config.autoListEnabled}
                    onCheckedChange={(v) => updateConfig("autoListEnabled", v)}
                  />
                </div>

                {config.autoListEnabled && (
                  <>
                    <div className="space-y-2">
                      <Label>Liquidity %: {config.liquidityPercent}%</Label>
                      <Slider
                        value={[config.liquidityPercent]}
                        onValueChange={([v]) => updateConfig("liquidityPercent", v)}
                        min={30}
                        max={100}
                        step={5}
                      />
                      <p className="text-xs text-muted-foreground">
                        Percentage of raised funds going to liquidity
                      </p>
                    </div>
                    <div className="space-y-2">
                      <Label>Liquidity Lock: {config.liquidityLockDuration} days</Label>
                      <Slider
                        value={[config.liquidityLockDuration]}
                        onValueChange={([v]) => updateConfig("liquidityLockDuration", v)}
                        min={30}
                        max={730}
                        step={30}
                      />
                    </div>
                  </>
                )}
              </TabsContent>

              <TabsContent value="extras" className="space-y-4 pt-4">
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Burn Unsold Tokens</Label>
                    <p className="text-xs text-muted-foreground">
                      Burn tokens not sold during presale
                    </p>
                  </div>
                  <Switch
                    checked={config.burnUnsold}
                    onCheckedChange={(v) => updateConfig("burnUnsold", v)}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <Label>Enable Refunds</Label>
                    <p className="text-xs text-muted-foreground">
                      Allow refunds if soft cap not met
                    </p>
                  </div>
                  <Switch
                    checked={config.refundEnabled}
                    onCheckedChange={(v) => updateConfig("refundEnabled", v)}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Max Wallet %: {config.maxWalletPercent}%</Label>
                  <Slider
                    value={[config.maxWalletPercent]}
                    onValueChange={([v]) => updateConfig("maxWalletPercent", v)}
                    min={1}
                    max={10}
                    step={0.5}
                  />
                  <p className="text-xs text-muted-foreground">
                    Maximum % of supply any wallet can hold
                  </p>
                </div>
              </TabsContent>
            </Tabs>

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep(3)}>Back</Button>
              <Button onClick={() => setStep(5)}>
                Next: Review
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 5: Review & Launch */}
      {step === 5 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-primary" />
              Review & Launch
            </CardTitle>
            <CardDescription>
              Double-check your configuration before deploying on-chain
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Mode Header */}
            <div className={cn("rounded-xl p-4 flex items-center gap-4", modeInfo[config.mode].bgColor)}>
              {React.createElement(modeInfo[config.mode].icon, { className: cn("h-10 w-10", modeInfo[config.mode].color) })}
              <div>
                <h3 className={cn("text-lg font-bold", modeInfo[config.mode].color)}>{modeInfo[config.mode].label} Mode</h3>
                <p className="text-xs text-muted-foreground">{modeInfo[config.mode].description}</p>
              </div>
            </div>

            {/* Summary Grid */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-muted/50 rounded-lg p-3.5 space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Route</h4>
                <div className="text-sm space-y-1.5">
                  <div className="flex justify-between"><span className="text-muted-foreground">Type</span><span className="font-medium">{launchRoute === 'legacy_internal' ? 'Legacy Internal' : 'V2/V3 External'}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Factory</span><span className="font-medium text-xs truncate max-w-[220px]">{launchRoute === 'legacy_internal' ? (legacyAddress || 'Not configured') : activeFactoryAddress}</span></div>
                  {launchRoute === 'active_external' && (
                    <div className="flex justify-between"><span className="text-muted-foreground">External Token</span><span className="font-medium text-xs truncate max-w-[220px]">{externalTokenAddress || '-'}</span></div>
                  )}
                </div>
              </div>
              <div className="bg-muted/50 rounded-lg p-3.5 space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Token</h4>
                <div className="text-sm space-y-1.5">
                  <div className="flex justify-between"><span className="text-muted-foreground">Name</span><span className="font-medium">{config.tokenName}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Symbol</span><span className="font-medium">${config.tokenSymbol}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Supply</span><span className="font-medium">{Number(config.totalSupply).toLocaleString()}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">For Sale</span><span className="font-medium">{Number(config.presaleSupply).toLocaleString()} ({((Number(config.presaleSupply) / Number(config.totalSupply)) * 100).toFixed(1)}%)</span></div>
                </div>
              </div>
              <div className="bg-muted/50 rounded-lg p-3.5 space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Sale</h4>
                <div className="text-sm space-y-1.5">
                  <div className="flex justify-between"><span className="text-muted-foreground">Price</span><span className="font-medium">{config.tokenPrice} {currency}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Soft Cap</span><span className="font-medium">{config.softCap} {currency}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Hard Cap</span><span className="font-medium">{config.hardCap} {currency}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Listing Price</span><span className="font-medium">{config.listingPrice} {currency}</span></div>
                </div>
              </div>
              <div className="bg-muted/50 rounded-lg p-3.5 space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Timeline</h4>
                <div className="text-sm space-y-1.5">
                  <div className="flex justify-between"><span className="text-muted-foreground">Start</span><span className="font-medium text-xs">{config.startTime ? new Date(config.startTime).toLocaleDateString() : '-'}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">End</span><span className="font-medium text-xs">{config.endTime ? new Date(config.endTime).toLocaleDateString() : '-'}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Contribution</span><span className="font-medium">{config.minContribution}-{config.maxContribution} {currency}</span></div>
                </div>
              </div>
              <div className="bg-muted/50 rounded-lg p-3.5 space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Features</h4>
                <div className="text-sm space-y-1.5">
                  {config.vestingEnabled && <div className="flex justify-between"><span className="text-muted-foreground">Vesting</span><span className="font-medium">{config.vestingCliff}d cliff, {config.vestingDuration}d vest</span></div>}
                  {config.autoListEnabled && <div className="flex justify-between"><span className="text-muted-foreground">Liquidity</span><span className="font-medium">{config.liquidityPercent}% locked {config.liquidityLockDuration}d</span></div>}
                  <div className="flex justify-between"><span className="text-muted-foreground">Max Wallet</span><span className="font-medium">{config.maxWalletPercent}%</span></div>
                </div>
              </div>
            </div>

            {/* Feature Badges */}
            <div className="flex flex-wrap gap-1.5">
              <Badge variant="outline" className={cn(modeInfo[config.mode].color, "text-xs")}>{modeInfo[config.mode].label}</Badge>
              {config.whitelistEnabled && <Badge variant="secondary" className="text-xs">Whitelist</Badge>}
              {config.vestingEnabled && <Badge variant="secondary" className="text-xs">Vesting</Badge>}
              {config.autoListEnabled && <Badge variant="secondary" className="text-xs">Auto-LP</Badge>}
              {config.burnUnsold && <Badge variant="secondary" className="text-xs">Burn Unsold</Badge>}
              {config.antiBot && <Badge variant="secondary" className="text-xs">Anti-Bot</Badge>}
              {config.kycRequired && <Badge variant="secondary" className="text-xs">KYC</Badge>}
              {config.refundEnabled && <Badge variant="secondary" className="text-xs">Refundable</Badge>}
            </div>

            {/* Fee Info */}
            <div className="flex items-center gap-3 rounded-lg bg-primary/5 border border-primary/20 p-3">
              <Coins className="h-5 w-5 text-primary flex-shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-medium">Launch Fee</p>
                <p className="text-xs text-muted-foreground">Deployment + launch fee paid on-chain</p>
              </div>
              <span className="text-lg font-bold text-primary">{launchFee} {currency}</span>
            </div>

            {config.mode === "DEGEN" && (
              <Alert variant="destructive" className="border-red-500/50 bg-red-500/5">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription className="text-xs">
                  After your presale finishes, you can enable Degen Mode from the project page. This activates the swap engine at your configured initial price.
                </AlertDescription>
              </Alert>
            )}

            {isSuccess && (
              <Alert className="border-green-500 bg-green-500/10">
                <CheckCircle2 className="h-4 w-4 text-green-500" />
                <AlertDescription>
                  {modeInfo[config.mode].label} launched successfully! Redirecting to project page...
                </AlertDescription>
              </Alert>
            )}

            {error && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription className="text-xs">
                  {(error as any)?.shortMessage || error.message || 'Transaction failed'}
                </AlertDescription>
              </Alert>
            )}

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep(4)}>Back</Button>
              <Button 
                onClick={handleLaunch}
                disabled={
                  isPending ||
                  isConfirming ||
                  !feesLoaded ||
                  (launchRoute === 'legacy_internal' && (!legacyAddress || connectedChain?.id === monadChain.id)) ||
                  (launchRoute === 'active_external' && !/^0x[a-fA-F0-9]{40}$/.test(externalTokenAddress))
                }
                className={cn("min-w-[180px]", modeInfo[config.mode].bgColor)}
              >
                {!feesLoaded ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Loading fees...
                  </>
                ) : isPending || isConfirming ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {isPending ? "Confirm in wallet..." : "Deploying..."}
                  </>
                ) : (
                  <>
                    {React.createElement(modeInfo[config.mode].icon, { className: "mr-2 h-4 w-4" })}
                    Launch {modeInfo[config.mode].label}
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default LaunchpadFullLaunch;
