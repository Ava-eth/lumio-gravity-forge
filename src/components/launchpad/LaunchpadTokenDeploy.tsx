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
import { useAccount } from "wagmi";
import { Loader2, Coins, Info, CheckCircle2, AlertTriangle, ExternalLink } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { useLaunchpadFactory, useLaunchpadStats as useFactoryStats } from "@/hooks/useLaunchpadFactory";

interface TokenConfig {
  name: string;
  symbol: string;
  decimals: number;
  totalSupply: string;
  maxSupply: string;
  mintable: boolean;
  burnable: boolean;
  pausable: boolean;
  burnOnTransferBps: number;
  taxOnTransferBps: number;
  taxReceiver: string;
  hasReflections: boolean;
  reflectionBps: number;
}

const LaunchpadTokenDeploy = () => {
  const { address } = useAccount();
  const { toast } = useToast();
  const [step, setStep] = useState(1);
  const [deployedTokenAddress, setDeployedTokenAddress] = useState<string | null>(null);
  
  // Contract hooks
  const { deployToken, isPending, isConfirming, isSuccess, hash, error } = useLaunchpadFactory();
  const { deployFee } = useFactoryStats();
  
  const [config, setConfig] = useState<TokenConfig>({
    name: "",
    symbol: "",
    decimals: 18,
    totalSupply: "1000000",
    maxSupply: "0",
    mintable: false,
    burnable: true,
    pausable: false,
    burnOnTransferBps: 0,
    taxOnTransferBps: 0,
    taxReceiver: "",
    hasReflections: false,
    reflectionBps: 0,
  });

  const handleDeploy = async () => {
    if (!address) return;

    const txHash = await deployToken({
      name: config.name,
      symbol: config.symbol,
      decimals: config.decimals,
      totalSupply: config.totalSupply,
      maxSupply: config.maxSupply || "0",
      mintable: config.mintable,
      burnable: config.burnable,
      pausable: config.pausable,
      burnOnTransferBps: config.burnOnTransferBps,
      taxOnTransferBps: config.taxOnTransferBps,
      taxReceiver: config.taxReceiver || address,
      hasReflections: config.hasReflections,
      reflectionBps: config.reflectionBps,
    });
    
    if (txHash) {
      toast({
        title: "Token Deployment Submitted",
        description: "Transaction is being confirmed...",
      });
    }
  };
  
  // Show success message when confirmed
  useEffect(() => {
    if (isSuccess && hash) {
      toast({
        title: "Token Deployed Successfully!",
        description: "Your token has been deployed to the blockchain.",
      });
    }
  }, [isSuccess, hash, toast]);

  const updateConfig = (key: keyof TokenConfig, value: any) => {
    setConfig(prev => ({ ...prev, [key]: value }));
  };

  const isStep1Valid = config.name.length > 0 && config.symbol.length > 0 && Number(config.totalSupply) > 0;
  const isStep2Valid = true; // Features are optional

  return (
    <div className="max-w-2xl mx-auto">
      {/* Progress Steps */}
      <div className="flex items-center justify-center mb-8">
        {[1, 2, 3].map((s) => (
          <div key={s} className="flex items-center">
            <div
              className={cn(
                "h-10 w-10 rounded-full flex items-center justify-center font-semibold",
                step >= s 
                  ? "bg-primary text-primary-foreground" 
                  : "bg-muted text-muted-foreground"
              )}
            >
              {step > s ? <CheckCircle2 className="h-5 w-5" /> : s}
            </div>
            {s < 3 && (
              <div 
                className={cn(
                  "h-1 w-16 mx-2",
                  step > s ? "bg-primary" : "bg-muted"
                )} 
              />
            )}
          </div>
        ))}
      </div>

      {/* Step 1: Basic Info */}
      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Coins className="h-5 w-5" />
              Token Details
            </CardTitle>
            <CardDescription>
              Configure your token's basic information
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">Token Name *</Label>
                <Input
                  id="name"
                  placeholder="My Token"
                  value={config.name}
                  onChange={(e) => updateConfig("name", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="symbol">Symbol *</Label>
                <Input
                  id="symbol"
                  placeholder="MTK"
                  value={config.symbol}
                  onChange={(e) => updateConfig("symbol", e.target.value.toUpperCase())}
                  maxLength={10}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="totalSupply">Initial Supply *</Label>
                <Input
                  id="totalSupply"
                  type="number"
                  placeholder="1000000"
                  value={config.totalSupply}
                  onChange={(e) => updateConfig("totalSupply", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="decimals">Decimals</Label>
                <Input
                  id="decimals"
                  type="number"
                  value={config.decimals}
                  onChange={(e) => updateConfig("decimals", Number(e.target.value))}
                  min={6}
                  max={18}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="maxSupply">Max Supply (0 = unlimited)</Label>
              <Input
                id="maxSupply"
                type="number"
                placeholder="0"
                value={config.maxSupply}
                onChange={(e) => updateConfig("maxSupply", e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Set to 0 for no maximum supply cap
              </p>
            </div>

            <div className="flex justify-end">
              <Button onClick={() => setStep(2)} disabled={!isStep1Valid}>
                Next: Features
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 2: Features */}
      {step === 2 && (
        <Card>
          <CardHeader>
            <CardTitle>Token Features</CardTitle>
            <CardDescription>
              Enable optional features for your token
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Basic Features */}
            <div className="space-y-4">
              <h4 className="font-medium">Basic Features</h4>
              
              <div className="flex items-center justify-between">
                <div>
                  <Label>Mintable</Label>
                  <p className="text-xs text-muted-foreground">
                    Owner can mint new tokens
                  </p>
                </div>
                <Switch
                  checked={config.mintable}
                  onCheckedChange={(v) => updateConfig("mintable", v)}
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <Label>Burnable</Label>
                  <p className="text-xs text-muted-foreground">
                    Holders can burn their tokens
                  </p>
                </div>
                <Switch
                  checked={config.burnable}
                  onCheckedChange={(v) => updateConfig("burnable", v)}
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <Label>Pausable</Label>
                  <p className="text-xs text-muted-foreground">
                    Owner can pause transfers
                  </p>
                </div>
                <Switch
                  checked={config.pausable}
                  onCheckedChange={(v) => updateConfig("pausable", v)}
                />
              </div>
            </div>

            <Separator />

            {/* Tokenomics */}
            <div className="space-y-4">
              <h4 className="font-medium">Tokenomics</h4>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Burn on Transfer: {config.burnOnTransferBps / 100}%</Label>
                  <Badge variant="secondary">{config.burnOnTransferBps} bps</Badge>
                </div>
                <Slider
                  value={[config.burnOnTransferBps]}
                  onValueChange={([v]) => updateConfig("burnOnTransferBps", v)}
                  max={1000}
                  step={10}
                />
                <p className="text-xs text-muted-foreground">
                  Percentage burned on each transfer (max 10%)
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Tax on Transfer: {config.taxOnTransferBps / 100}%</Label>
                  <Badge variant="secondary">{config.taxOnTransferBps} bps</Badge>
                </div>
                <Slider
                  value={[config.taxOnTransferBps]}
                  onValueChange={([v]) => updateConfig("taxOnTransferBps", v)}
                  max={1000}
                  step={10}
                />
              </div>

              {config.taxOnTransferBps > 0 && (
                <div className="space-y-2">
                  <Label>Tax Receiver Address</Label>
                  <Input
                    placeholder="0x..."
                    value={config.taxReceiver}
                    onChange={(e) => updateConfig("taxReceiver", e.target.value)}
                  />
                </div>
              )}

              <div className="flex items-center justify-between">
                <div>
                  <Label>Holder Reflections</Label>
                  <p className="text-xs text-muted-foreground">
                    Reward holders with redistribution
                  </p>
                </div>
                <Switch
                  checked={config.hasReflections}
                  onCheckedChange={(v) => updateConfig("hasReflections", v)}
                />
              </div>

              {config.hasReflections && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>Reflection Rate: {config.reflectionBps / 100}%</Label>
                    <Badge variant="secondary">{config.reflectionBps} bps</Badge>
                  </div>
                  <Slider
                    value={[config.reflectionBps]}
                    onValueChange={([v]) => updateConfig("reflectionBps", v)}
                    max={500}
                    step={10}
                  />
                </div>
              )}
            </div>

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep(1)}>
                Back
              </Button>
              <Button onClick={() => setStep(3)} disabled={!isStep2Valid}>
                Next: Review
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 3: Review & Deploy */}
      {step === 3 && (
        <Card>
          <CardHeader>
            <CardTitle>Review & Deploy</CardTitle>
            <CardDescription>
              Confirm your token configuration before deployment
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Token Summary */}
            <div className="bg-muted rounded-lg p-4 space-y-3">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Name</span>
                <span className="font-medium">{config.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Symbol</span>
                <span className="font-medium">{config.symbol}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Initial Supply</span>
                <span className="font-medium">
                  {Number(config.totalSupply).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Decimals</span>
                <span className="font-medium">{config.decimals}</span>
              </div>
              <Separator />
              <div className="flex flex-wrap gap-2">
                {config.mintable && <Badge>Mintable</Badge>}
                {config.burnable && <Badge>Burnable</Badge>}
                {config.pausable && <Badge>Pausable</Badge>}
                {config.burnOnTransferBps > 0 && (
                  <Badge variant="secondary">
                    {config.burnOnTransferBps / 100}% Burn
                  </Badge>
                )}
                {config.taxOnTransferBps > 0 && (
                  <Badge variant="secondary">
                    {config.taxOnTransferBps / 100}% Tax
                  </Badge>
                )}
                {config.hasReflections && (
                  <Badge variant="secondary">
                    {config.reflectionBps / 100}% Reflections
                  </Badge>
                )}
              </div>
            </div>

            {/* Fee Info */}
            <Alert>
              <Info className="h-4 w-4" />
              <AlertDescription>
                Deployment fee: <strong>{deployFee} G</strong>
                {Number(deployFee) === 0 && <span className="text-xs ml-1">(Free)</span>}
                <br />
                <span className="text-xs">
                  This fee is read from the smart contract.
                </span>
              </AlertDescription>
            </Alert>

            {/* Warning if using advanced features */}
            {(config.taxOnTransferBps > 500 || config.burnOnTransferBps > 500) && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  High tax/burn rates may affect token tradability and user adoption.
                </AlertDescription>
              </Alert>
            )}

            {isSuccess && hash && (
              <Alert className="border-green-500 bg-green-500/10">
                <CheckCircle2 className="h-4 w-4 text-green-500" />
                <AlertDescription className="flex items-center justify-between">
                  <span>Token deployed successfully!</span>
                  <a 
                    href={`https://explorer.gravity.xyz/tx/${hash}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-primary hover:underline"
                  >
                    View on Explorer <ExternalLink className="h-3 w-3" />
                  </a>
                </AlertDescription>
              </Alert>
            )}

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep(2)}>
                Back
              </Button>
              <Button 
                onClick={handleDeploy} 
                disabled={isPending || isConfirming}
                className="min-w-[140px]"
              >
                {isPending || isConfirming ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {isPending ? "Confirm..." : "Deploying..."}
                  </>
                ) : (
                  <>
                    <Coins className="mr-2 h-4 w-4" />
                    Deploy Token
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

export default LaunchpadTokenDeploy;
