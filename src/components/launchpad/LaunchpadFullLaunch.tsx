import { useState, useEffect } from "react";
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
  ExternalLink
} from "lucide-react";
import { FaDiscord, FaTelegram, FaMedium, FaGithub, FaTwitter } from "react-icons/fa";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { useLaunchpadFactory, useLaunchpadStats, LaunchMode, LAUNCHPAD_FACTORY_ABI, LAUNCHPAD_FACTORY_ADDRESS } from "@/hooks/useLaunchpadFactory";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";

type LaunchModeType = "PRESALE" | "DEGEN" | "ICO" | "IDO" | "TGE" | "FAIR_LAUNCH";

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
}

const LaunchpadFullLaunch = () => {
  const { address } = useAccount();
  const publicClient = usePublicClient();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [deployedProjectId, setDeployedProjectId] = useState<string | null>(null);
  
  // Contract hooks
  const { 
    createPresale, 
    isPending, 
    isConfirming, 
    isSuccess, 
    hash,
    error,
    feesLoaded,
  } = useLaunchpadFactory();
  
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
  });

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
    
    const txHash = await createPresale(tokenConfig, presaleConfigData);
    
    if (txHash && publicClient) {
      // Wait for transaction receipt and decode ProjectCreated event
      try {
        const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
        
        // Find and decode ProjectCreated event
        let chainProjectId: number | undefined;
        let tokenAddress: string | undefined;
        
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
          factory_address: LAUNCHPAD_FACTORY_ADDRESS,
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

  const modeInfo: Record<LaunchModeType, { icon: any; description: string; color: string }> = {
    PRESALE: { 
      icon: Rocket, 
      description: "Standard presale with soft/hard caps and optional vesting",
      color: "text-orange-500"
    },
    DEGEN: { 
      icon: Flame, 
      description: "High-risk mode with multiplied returns and burns",
      color: "text-orange-500"
    },
    ICO: { 
      icon: Coins, 
      description: "Initial Coin Offering with KYC and compliance",
      color: "text-orange-500"
    },
    IDO: { 
      icon: TrendingUp, 
      description: "Initial DEX Offering with auto-liquidity",
      color: "text-orange-500"
    },
    TGE: { 
      icon: Target, 
      description: "Token Generation Event with vesting schedules",
      color: "text-orange-500"
    },
    FAIR_LAUNCH: { 
      icon: Users, 
      description: "Everyone pays same price, no whales",
      color: "text-orange-500"
    },
  };

  const isStep1Valid = config.tokenName && config.tokenSymbol && config.totalSupply && config.description && config.website && config.twitter;
  const isStep2Valid = config.softCap && config.hardCap && config.tokenPrice;
  const isStep3Valid = config.startTime && config.endTime;

  return (
    <div className="max-w-3xl mx-auto">
      {/* Progress Steps */}
      <div className="flex items-center justify-center mb-8">
        {["Token", "Presale", "Timeline", "Features", "Review"].map((label, i) => (
          <div key={i} className="flex items-center">
            <div className="flex flex-col items-center">
              <div
                className={cn(
                  "h-10 w-10 rounded-full flex items-center justify-center font-semibold",
                  step > i + 1
                    ? "bg-primary text-primary-foreground"
                    : step === i + 1
                    ? "bg-primary text-primary-foreground ring-2 ring-primary ring-offset-2"
                    : "bg-muted text-muted-foreground"
                )}
              >
                {step > i + 1 ? <CheckCircle2 className="h-5 w-5" /> : i + 1}
              </div>
              <span className="text-xs mt-1 text-muted-foreground">{label}</span>
            </div>
            {i < 4 && (
              <div 
                className={cn(
                  "h-1 w-12 mx-1",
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
            {/* Mode Selection */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {(Object.keys(modeInfo) as LaunchModeType[]).map((mode) => {
                const { icon: Icon, description, color } = modeInfo[mode];
                return (
                  <div
                    key={mode}
                    onClick={() => updateConfig("mode", mode)}
                    className={cn(
                      "border rounded-lg p-4 cursor-pointer transition-all",
                      config.mode === mode
                        ? "border-primary bg-primary/5 ring-1 ring-primary"
                        : "hover:border-primary/50"
                    )}
                  >
                    <Icon className={cn("h-8 w-8 mb-2", color)} />
                    <h4 className="font-semibold">{mode.replace("_", " ")}</h4>
                    <p className="text-xs text-muted-foreground">{description}</p>
                  </div>
                );
              })}
            </div>

            {config.mode === "DEGEN" && (
              <Alert variant="destructive">
                <Flame className="h-4 w-4" />
                <AlertDescription>
                  <strong>DEGEN MODE:</strong> High risk/reward. 2x-5x multipliers, 
                  aggressive burns, and rugged mechanics. Not for the faint-hearted!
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
                Next: Presale Config
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 2: Presale Configuration */}
      {step === 2 && (
        <Card>
          <CardHeader>
            <CardTitle>Presale Configuration</CardTitle>
            <CardDescription>
              Set pricing, caps, and contribution limits
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Token Price (G / USDT) *</Label>
                <Input
                  type="number"
                  step="0.0001"
                  placeholder="0.0001"
                  value={config.tokenPrice}
                  onChange={(e) => updateConfig("tokenPrice", e.target.value)}
                />
              </div>
              {config.autoListEnabled && (
                <div className="space-y-2">
                  <Label>Listing Price (G / USDT)</Label>
                  <Input
                    type="number"
                    step="0.0001"
                    placeholder="0.0002"
                    value={config.listingPrice}
                    onChange={(e) => updateConfig("listingPrice", e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    {((Number(config.listingPrice) / Number(config.tokenPrice) - 1) * 100).toFixed(0)}% above presale
                  </p>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Soft Cap (G / USDT) *</Label>
                <Input
                  type="number"
                  placeholder="50"
                  value={config.softCap}
                  onChange={(e) => updateConfig("softCap", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Hard Cap (G / USDT) *</Label>
                <Input
                  type="number"
                  placeholder="100"
                  value={config.hardCap}
                  onChange={(e) => updateConfig("hardCap", e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Min Contribution (G / USDT)</Label>
                <Input
                  type="number"
                  step="0.1"
                  placeholder="0.1"
                  value={config.minContribution}
                  onChange={(e) => updateConfig("minContribution", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Max Contribution (G / USDT)</Label>
                <Input
                  type="number"
                  step="0.1"
                  placeholder="5"
                  value={config.maxContribution}
                  onChange={(e) => updateConfig("maxContribution", e.target.value)}
                />
              </div>
            </div>

            {config.mode === "DEGEN" && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>DEGEN Multiplier: {config.degenMultiplier}x</Label>
                  <Badge variant="destructive">{config.degenMultiplier}x Risk</Badge>
                </div>
                <Slider
                  value={[config.degenMultiplier]}
                  onValueChange={([v]) => updateConfig("degenMultiplier", v)}
                  min={1}
                  max={5}
                  step={1}
                />
                <p className="text-xs text-muted-foreground">
                  Higher multiplier = higher rewards but more aggressive burns
                </p>
              </div>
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
            <CardTitle>Review & Launch</CardTitle>
            <CardDescription>
              Confirm your launch configuration
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Summary */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-muted rounded-lg p-4 space-y-2">
                <h4 className="font-semibold">Token</h4>
                <div className="text-sm space-y-1">
                  <p><span className="text-muted-foreground">Name:</span> {config.tokenName}</p>
                  <p><span className="text-muted-foreground">Symbol:</span> {config.tokenSymbol}</p>
                  <p><span className="text-muted-foreground">Supply:</span> {Number(config.totalSupply).toLocaleString()}</p>
                </div>
              </div>
              <div className="bg-muted rounded-lg p-4 space-y-2">
                <h4 className="font-semibold">Presale</h4>
                <div className="text-sm space-y-1">
                  <p><span className="text-muted-foreground">Mode:</span> {config.mode}</p>
                  <p><span className="text-muted-foreground">Price:</span> {config.tokenPrice} G / USDT</p>
                  <p><span className="text-muted-foreground">Hard Cap:</span> {config.hardCap} G / USDT</p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Badge>{config.mode}</Badge>
              <Badge variant="outline" className="border-green-500/30 text-green-500">G + USDT Accepted</Badge>
              {config.whitelistEnabled && <Badge variant="secondary">Whitelist</Badge>}
              {config.vestingEnabled && <Badge variant="secondary">Vesting</Badge>}
              {config.autoListEnabled && <Badge variant="secondary">Auto-List</Badge>}
              {config.burnUnsold && <Badge variant="secondary">Burn Unsold</Badge>}
              {config.antiBot && <Badge variant="secondary">Anti-Bot</Badge>}
            </div>

            <Alert>
              <Info className="h-4 w-4" />
              <AlertDescription>
                Launch fee: <strong>{launchFee} G</strong>{Number(launchFee) === 0 ? ' (Free)' : ''}
              </AlertDescription>
            </Alert>

            {isSuccess && (
              <Alert className="border-green-500 bg-green-500/10">
                <CheckCircle2 className="h-4 w-4 text-green-500" />
                <AlertDescription>
                  Presale launched successfully!
                </AlertDescription>
              </Alert>
            )}

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep(4)}>Back</Button>
              <Button 
                onClick={handleLaunch}
                disabled={isPending || isConfirming || !feesLoaded}
                className="min-w-[160px]"
              >
                {!feesLoaded ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Loading fees...
                  </>
                ) : isPending || isConfirming ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {isPending ? "Confirm..." : "Launching..."}
                  </>
                ) : (
                  <>
                    <Rocket className="mr-2 h-4 w-4" />
                    Launch Presale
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
