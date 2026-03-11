import React, { useState, useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAccount, usePublicClient } from "wagmi";
import {
  Loader2,
  Rocket,
  Info,
  CheckCircle2,
  AlertTriangle,
  Calendar,
  Shield,
  Coins,
  Target,
  ExternalLink as ExternalLinkIcon,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  useExternalLaunchpad,
  useExternalCreationFee,
  ExternalLaunchMode,
  EXTERNAL_LAUNCHPAD_ADDRESSES,
  EXTERNAL_LAUNCHPAD_ABI,
} from "@/hooks/useExternalLaunchpad";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { useGTokenPrice } from "@/hooks/useGTokenPrice";
import { UsdEquivalent } from "@/components/ui/UsdEquivalent";
import { decodeEventLog } from "viem";

type SaleMode = "PRESALE" | "ICO" | "IEO";

const MODE_MAP: Record<SaleMode, ExternalLaunchMode> = {
  PRESALE: ExternalLaunchMode.PRESALE,
  ICO: ExternalLaunchMode.ICO,
  IEO: ExternalLaunchMode.IEO,
};

const ExternalTokenLaunch: React.FC = () => {
  const { address, chain } = useAccount();
  const { toast } = useToast();
  const navigate = useNavigate();
  const publicClient = usePublicClient();
  const { usdPrice: gPrice } = useGTokenPrice();
  const { creationFee, isLoading: feeLoading } = useExternalCreationFee();
  const feesLoaded = !feeLoading && parseFloat(creationFee) >= 0;
  const {
    createSale,
    hash,
    isPending,
    isConfirming,
    isSuccess,
    contractAddress,
  } = useExternalLaunchpad();

  // ── Form State ──────────────────────────────────────────────
  const [tokenAddress, setTokenAddress] = useState("");
  const [mode, setMode] = useState<SaleMode>("PRESALE");
  const [softCap, setSoftCap] = useState("");
  const [hardCap, setHardCap] = useState("");
  const [minContribution, setMinContribution] = useState("");
  const [maxContribution, setMaxContribution] = useState("");
  const [tokenPrice, setTokenPrice] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [whitelistEnabled, setWhitelistEnabled] = useState(false);
  const [vestingCliff, setVestingCliff] = useState("0");
  const [vestingDuration, setVestingDuration] = useState("0");
  const [tgeUnlockPercent, setTgeUnlockPercent] = useState("100");

  // ── Supabase metadata ──────────────────────────────────────
  const [tokenName, setTokenName] = useState("");
  const [tokenSymbol, setTokenSymbol] = useState("");
  const [tokenDescription, setTokenDescription] = useState("");
  const [tokenLogoUrl, setTokenLogoUrl] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [twitterUrl, setTwitterUrl] = useState("");
  const [telegramUrl, setTelegramUrl] = useState("");
  const [discordUrl, setDiscordUrl] = useState("");

  const [step, setStep] = useState<"form" | "review" | "success">("form");

  // ── Derived ─────────────────────────────────────────────────
  const chainSupported = !!contractAddress;
  const chainName = chain?.id === 8453 ? "Base" : chain?.id === 1625 ? "Gravity" : chain?.name || "Unknown";

  const isValidAddress = /^0x[a-fA-F0-9]{40}$/.test(tokenAddress);

  const startTimestamp = startDate ? Math.floor(new Date(startDate).getTime() / 1000) : 0;
  const endTimestamp = endDate ? Math.floor(new Date(endDate).getTime() / 1000) : 0;

  const tgeUnlockBps = Math.min(10000, Math.max(0, Math.round(parseFloat(tgeUnlockPercent || "0") * 100)));
  const vestingCliffSeconds = Math.round(parseFloat(vestingCliff || "0") * 86400);
  const vestingDurationSeconds = Math.round(parseFloat(vestingDuration || "0") * 86400);

  const requiredTokens = useMemo(() => {
    const hc = parseFloat(hardCap || "0");
    const tp = parseFloat(tokenPrice || "0");
    if (hc <= 0 || tp <= 0) return "0";
    return (hc * tp).toLocaleString(undefined, { maximumFractionDigits: 4 });
  }, [hardCap, tokenPrice]);

  const canSubmit =
    feesLoaded &&
    isValidAddress &&
    parseFloat(softCap) > 0 &&
    parseFloat(hardCap) >= parseFloat(softCap) &&
    parseFloat(minContribution) > 0 &&
    parseFloat(maxContribution) >= parseFloat(minContribution) &&
    parseFloat(tokenPrice) > 0 &&
    startTimestamp > Math.floor(Date.now() / 1000) &&
    endTimestamp > startTimestamp &&
    tokenName.trim().length > 0 &&
    tokenSymbol.trim().length > 0;

  // ── Submit ──────────────────────────────────────────────────
  const handleSubmit = async () => {
    if (!address || !canSubmit || !publicClient) return;

    try {
      const txHash = await createSale(
        {
          token: tokenAddress as `0x${string}`,
          mode: MODE_MAP[mode],
          softCap,
          hardCap,
          minContribution,
          maxContribution,
          tokenPrice,
          startTime: startTimestamp,
          endTime: endTimestamp,
          whitelistEnabled,
          vestingCliff: vestingCliffSeconds,
          vestingDuration: vestingDurationSeconds,
          tgeUnlockBps,
        },
        creationFee
      );

      if (txHash) {
        // Extract chain_project_id (saleId) from receipt logs
        let chainProjectId: number | null = null;
        try {
          const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
          for (const log of receipt.logs) {
            try {
              const decoded = decodeEventLog({
                abi: EXTERNAL_LAUNCHPAD_ABI,
                data: log.data,
                topics: log.topics as any,
              });
              if ((decoded as any).eventName === 'SaleCreated') {
                chainProjectId = Number(((decoded as any).args as any).saleId);
                break;
              }
            } catch { /* skip non-matching logs */ }
          }
        } catch (err) {
          console.error("Failed to parse receipt:", err);
        }

        // Save to Supabase for discoverability
        let insertedId: string | null = null;
        try {
          const { data: inserted } = await supabase.from("launchpad_projects").insert({
            token_name: tokenName,
            token_symbol: tokenSymbol,
            token_description: tokenDescription,
            token_logo_url: tokenLogoUrl || null,
            token_address: tokenAddress,
            creator_wallet: address,
            mode: mode.toLowerCase(),
            status: "upcoming",
            soft_cap: parseFloat(softCap),
            hard_cap: parseFloat(hardCap),
            min_contribution: parseFloat(minContribution),
            max_contribution: parseFloat(maxContribution),
            token_price: parseFloat(tokenPrice),
            tokens_for_sale: parseFloat(hardCap) * parseFloat(tokenPrice),
            total_supply: 0,
            start_time: new Date(startDate).toISOString(),
            end_time: new Date(endDate).toISOString(),
            whitelist_enabled: whitelistEnabled,
            vesting_cliff_days: parseFloat(vestingCliff) || null,
            vesting_duration_days: parseFloat(vestingDuration) || null,
            tge_unlock_percent: parseFloat(tgeUnlockPercent) || null,
            website_url: websiteUrl || null,
            twitter_url: twitterUrl || null,
            telegram_url: telegramUrl || null,
            discord_url: discordUrl || null,
            factory_address: contractAddress || null,
            chain_project_id: chainProjectId,
          }).select('id').single();
          insertedId = inserted?.id || null;
        } catch (dbErr) {
          console.error("Failed to save to Supabase:", dbErr);
        }

        setStep("success");

        // Navigate to project detail if we got an ID
        if (insertedId) {
          setTimeout(() => navigate(`/launchpad/project/${insertedId}`), 2000);
        }
      }
    } catch (err: any) {
      console.error("createSale error:", err);
    }
  };

  // ── Render: Success ─────────────────────────────────────────
  if (step === "success") {
    return (
      <Card className="max-w-2xl mx-auto">
        <CardContent className="py-16 text-center">
          <CheckCircle2 className="h-16 w-16 text-green-500 mx-auto mb-6" />
          <h3 className="text-2xl font-bold mb-3">Sale Created!</h3>
          <p className="text-muted-foreground mb-2">
            Your external token sale has been submitted on-chain.
          </p>
          <p className="text-sm text-muted-foreground mb-6">
            Next: Approve & deposit <strong>{requiredTokens} tokens</strong> to the contract, then start the sale.
          </p>
          {hash && (
            <a
              href={`${chain?.blockExplorers?.default?.url || "https://explorer.gravity.xyz"}/tx/${hash}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline text-sm flex items-center justify-center gap-1 mb-6"
            >
              View Transaction <ExternalLinkIcon className="h-3 w-3" />
            </a>
          )}
          <div className="flex justify-center gap-4">
            <Button variant="outline" onClick={() => navigate("/launchpad?view=projects")}>
              View Projects
            </Button>
            <Button onClick={() => { setStep("form"); }}>
              Create Another
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // ── Render: Not supported chain ─────────────────────────────
  if (!chainSupported) {
    return (
      <Card className="max-w-2xl mx-auto">
        <CardContent className="py-16 text-center">
          <AlertTriangle className="h-12 w-12 text-yellow-500 mx-auto mb-4" />
          <h3 className="text-xl font-bold mb-2">Unsupported Network</h3>
          <p className="text-muted-foreground">
            External Token Launchpad is available on <strong>Gravity</strong> and <strong>Base</strong>.
            <br />Please switch your wallet network.
          </p>
        </CardContent>
      </Card>
    );
  }

  // ── Render: Review ──────────────────────────────────────────
  if (step === "review") {
    return (
      <Card className="max-w-2xl mx-auto">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            Review Sale Configuration
          </CardTitle>
          <CardDescription>
            Confirm your external token sale details on {chainName}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="text-muted-foreground">Token</div>
            <div className="font-mono text-xs break-all">{tokenAddress}</div>
            <div className="text-muted-foreground">Name / Symbol</div>
            <div>{tokenName} ({tokenSymbol})</div>
            <div className="text-muted-foreground">Mode</div>
            <div><Badge variant="outline">{mode}</Badge></div>
            <div className="text-muted-foreground">Soft Cap</div>
            <div>{softCap} G</div>
            <div className="text-muted-foreground">Hard Cap</div>
            <div>{hardCap} G</div>
            <div className="text-muted-foreground">Token Price</div>
            <div>{tokenPrice} tokens/G</div>
            <div className="text-muted-foreground">Tokens Required</div>
            <div>{requiredTokens}</div>
            <div className="text-muted-foreground">Contribution Range</div>
            <div>{minContribution} – {maxContribution} G</div>
            <div className="text-muted-foreground">Period</div>
            <div className="text-xs">{startDate} → {endDate}</div>
            <div className="text-muted-foreground">Whitelist</div>
            <div>{whitelistEnabled ? "Yes" : "No"}</div>
            <div className="text-muted-foreground">TGE Unlock</div>
            <div>{tgeUnlockPercent}%</div>
            {parseFloat(vestingDuration) > 0 && (
              <>
                <div className="text-muted-foreground">Vesting Cliff</div>
                <div>{vestingCliff} days</div>
                <div className="text-muted-foreground">Vesting Duration</div>
                <div>{vestingDuration} days</div>
              </>
            )}
          </div>

          <Separator />

          <Alert>
            <Info className="h-4 w-4" />
            <AlertDescription>
              Creation fee: <strong>{creationFee} G</strong>
              {gPrice > 0 && (
                <span className="text-muted-foreground ml-1">
                  (≈ <UsdEquivalent amount={parseFloat(creationFee)} tokenPriceUsd={gPrice} />)
                </span>
              )}
            </AlertDescription>
          </Alert>

          <div className="flex gap-3 pt-2">
            <Button variant="outline" className="flex-1" onClick={() => setStep("form")} disabled={isPending || isConfirming}>
              Back
            </Button>
            <Button className="flex-1" onClick={handleSubmit} disabled={isPending || isConfirming}>
              {isPending || isConfirming ? (
                <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Confirming...</>
              ) : (
                <><Rocket className="h-4 w-4 mr-2" /> Create Sale</>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // ── Render: Form ────────────────────────────────────────────
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Network Badge */}
      <div className="flex items-center gap-2">
        <Badge variant="outline" className="text-xs">
          {chainName} • {contractAddress?.slice(0, 6)}…{contractAddress?.slice(-4)}
        </Badge>
      </div>

      {/* Token Address */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Coins className="h-5 w-5 text-primary" />
            Token Details
          </CardTitle>
          <CardDescription>
            Enter the address of your already-deployed ERC-20 token
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Token Contract Address *</Label>
            <Input
              placeholder="0x..."
              value={tokenAddress}
              onChange={(e) => setTokenAddress(e.target.value)}
              className={cn(!tokenAddress ? "" : isValidAddress ? "border-green-500" : "border-destructive")}
            />
            {tokenAddress && !isValidAddress && (
              <p className="text-xs text-destructive">Invalid Ethereum address</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Token Name *</Label>
              <Input placeholder="e.g. My Token" value={tokenName} onChange={(e) => setTokenName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Token Symbol *</Label>
              <Input placeholder="e.g. MTK" value={tokenSymbol} onChange={(e) => setTokenSymbol(e.target.value)} />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Description</Label>
            <Input placeholder="Brief description of your token" value={tokenDescription} onChange={(e) => setTokenDescription(e.target.value)} />
          </div>

          <div className="space-y-2">
            <Label>Logo URL</Label>
            <Input placeholder="https://..." value={tokenLogoUrl} onChange={(e) => setTokenLogoUrl(e.target.value)} />
          </div>
        </CardContent>
      </Card>

      {/* Sale Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Target className="h-5 w-5 text-primary" />
            Sale Configuration
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Launch Mode</Label>
            <Select value={mode} onValueChange={(v) => setMode(v as SaleMode)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="PRESALE">Presale</SelectItem>
                <SelectItem value="ICO">ICO</SelectItem>
                <SelectItem value="IEO">IEO</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Soft Cap (G) *</Label>
              <Input type="number" placeholder="1000" value={softCap} onChange={(e) => setSoftCap(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Hard Cap (G) *</Label>
              <Input type="number" placeholder="5000" value={hardCap} onChange={(e) => setHardCap(e.target.value)} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Min Contribution (G) *</Label>
              <Input type="number" placeholder="1" value={minContribution} onChange={(e) => setMinContribution(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Max Contribution (G) *</Label>
              <Input type="number" placeholder="500" value={maxContribution} onChange={(e) => setMaxContribution(e.target.value)} />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Token Price (tokens per 1 G) *</Label>
            <Input type="number" placeholder="100" value={tokenPrice} onChange={(e) => setTokenPrice(e.target.value)} />
            {parseFloat(hardCap) > 0 && parseFloat(tokenPrice) > 0 && (
              <p className="text-xs text-muted-foreground">
                You'll need to deposit <strong>{requiredTokens}</strong> tokens to escrow
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Timing */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Calendar className="h-5 w-5 text-primary" />
            Timing
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Start Date & Time *</Label>
              <Input type="datetime-local" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>End Date & Time *</Label>
              <Input type="datetime-local" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Vesting */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            Vesting & Distribution
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>TGE Unlock (%)</Label>
            <Input
              type="number"
              min="0"
              max="100"
              placeholder="100"
              value={tgeUnlockPercent}
              onChange={(e) => setTgeUnlockPercent(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Percentage unlocked immediately at Token Generation Event. Set to 100 for no vesting.
            </p>
          </div>

          {parseFloat(tgeUnlockPercent) < 100 && (
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Vesting Cliff (days)</Label>
                <Input type="number" placeholder="0" value={vestingCliff} onChange={(e) => setVestingCliff(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Vesting Duration (days)</Label>
                <Input type="number" placeholder="30" value={vestingDuration} onChange={(e) => setVestingDuration(e.target.value)} />
              </div>
            </div>
          )}

          <div className="flex items-center justify-between">
            <div>
              <Label>Whitelist</Label>
              <p className="text-xs text-muted-foreground">Restrict contributions to whitelisted wallets</p>
            </div>
            <Switch checked={whitelistEnabled} onCheckedChange={setWhitelistEnabled} />
          </div>
        </CardContent>
      </Card>

      {/* Social Links */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Social Links (optional)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Website</Label>
              <Input placeholder="https://..." value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Twitter</Label>
              <Input placeholder="https://twitter.com/..." value={twitterUrl} onChange={(e) => setTwitterUrl(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Telegram</Label>
              <Input placeholder="https://t.me/..." value={telegramUrl} onChange={(e) => setTelegramUrl(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Discord</Label>
              <Input placeholder="https://discord.gg/..." value={discordUrl} onChange={(e) => setDiscordUrl(e.target.value)} />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Submit */}
      <div className="flex justify-end gap-3">
        <Button
          size="lg"
          disabled={!canSubmit}
          onClick={() => setStep("review")}
        >
          Review Sale →
        </Button>
      </div>
    </div>
  );
};

export default ExternalTokenLaunch;
