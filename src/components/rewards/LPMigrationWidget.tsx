import { useState, useCallback } from "react";
import { useWallet } from "@/hooks/useWallet";
import { useLPMigrationEligibility, requestMigrationSignature, confirmMigrationClaim } from "@/hooks/useLPMigration";
import { useLPBalance } from "@/hooks/useLPPurchase";
import { LP_MIGRATION_ABI } from "@/config/lp-migration-abi";
import { useWriteContract, useWaitForTransactionReceipt, useSignMessage } from "wagmi";
import { parseUnits } from "viem";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, ArrowRightLeft, Coins, AlertCircle, CheckCircle2, Wallet, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import gravityLogo from "@/assets/gravity-logo.png";

const MONAD_LOGO = "https://imagedelivery.net/BXluQx4ige9GuW0Ia56BHw/e4f52d39-f5f7-4a26-7a498a5b7200/original";

type ClaimStep = "idle" | "signing" | "confirming" | "claiming" | "waiting" | "done" | "error";

export function LPMigrationWidget() {
  const { address, isConnected } = useWallet();
  const { data: eligibility, isLoading, refetch } = useLPMigrationEligibility(address);
  const queryClient = useQueryClient();

  // Unified LP balance source — same as "Your LP Balance" card (Railway).
  const { data: lpBalanceData } = useLPBalance(address);

  const [chain, setChain] = useState<"gravity" | "monad">("gravity");
  const [lpAmount, setLpAmount] = useState("");
  const [step, setStep] = useState<ClaimStep>("idle");
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();

  const { writeContractAsync } = useWriteContract();
  const { signMessageAsync } = useSignMessage();
  const { isLoading: isTxPending } = useWaitForTransactionReceipt({ hash: txHash });

  const contractAddress = chain === "gravity"
    ? eligibility?.gravity_contract
    : eligibility?.monad_contract;

  const chainId = chain === "gravity" ? 1625 : 143;

  // Use the unified Railway balance; eligibility.lp_available is only a fallback.
  const maxLP = Math.floor(Number(lpBalanceData?.balance ?? eligibility?.lp_available ?? 0));
  const rate = eligibility?.exchange_rate || 1;
  const tokenSymbol = eligibility?.token_symbol || "TOKEN";
  const migrationFee = eligibility?.migration_fee_lp || 0;
  const effectiveLp = Math.max(0, Number(lpAmount || 0) - migrationFee);
  const expectedTokens = effectiveLp * rate;

  const handleClaim = useCallback(async () => {
    if (!address || !lpAmount || Number(lpAmount) <= 0 || !contractAddress) return;

    try {
      // Step 1: Prove wallet ownership + get oracle signature
      setStep("signing");
      const sigData = await requestMigrationSignature(
        address,
        Number(lpAmount),
        chain,
        async ({ message }) => (signMessageAsync as any)({ message }),
      );

      // Step 2: Submit on-chain claim
      setStep("claiming");
      const hash = await writeContractAsync({
        address: contractAddress as `0x${string}`,
        abi: LP_MIGRATION_ABI,
        functionName: "claim",
        args: [
          BigInt(sigData.lp_amount_wei),
          BigInt(sigData.nonce),
          BigInt(sigData.deadline),
          BigInt(sigData.token_amount_wei),
          sigData.signature as `0x${string}`,
        ],
      } as any);

      setTxHash(hash);
      setStep("waiting");

      // Step 3: Confirm
      await confirmMigrationClaim(address, sigData.nonce, hash);

      setStep("done");
      toast.success(`Successfully claimed ${expectedTokens.toFixed(2)} ${tokenSymbol}!`);
      
      // Refresh eligibility
      queryClient.invalidateQueries({ queryKey: ["lp-migration-eligibility", address] });
      // Refresh global LP balance and history so main UI reflects migration burn
      queryClient.invalidateQueries({ queryKey: ['lp-balance', address?.toLowerCase()] });
      queryClient.invalidateQueries({ queryKey: ['lp-full-history', address?.toLowerCase()] });
      
      setTimeout(() => {
        setStep("idle");
        setLpAmount("");
        setTxHash(undefined);
        refetch();
      }, 3000);
    } catch (err: any) {
      console.error("Migration claim error:", err);
      setStep("error");
      const errorMessage = String(err?.message || err || "");
      const revertedOnChain = /revert|simulation failed|transaction reverted/i.test(errorMessage);
      toast.error(
        revertedOnChain
          ? "Migration claim reverted on-chain. This is a contract-side failure, not a wallet issue."
          : errorMessage || "Claim failed",
      );
      setTimeout(() => setStep("idle"), 3000);
    }
  }, [address, lpAmount, contractAddress, chain, chainId, writeContractAsync, expectedTokens, tokenSymbol, queryClient, refetch]);

  if (!isConnected) {
    return (
      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
        <CardContent className="p-6 text-center">
          <Wallet className="w-10 h-10 mx-auto mb-3 text-muted-foreground" />
          <p className="text-muted-foreground">Connect your wallet to access LP Migration</p>
        </CardContent>
      </Card>
    );
  }

  if (isLoading) {
    return (
      <Card className="border-primary/20">
        <CardContent className="p-6 flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin mr-2" />
          <span>Checking eligibility...</span>
        </CardContent>
      </Card>
    );
  }

  if (!eligibility?.eligible) {
    return (
      <Card className="border-destructive/20 bg-destructive/5">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <ArrowRightLeft className="w-5 h-5" />
            LP Migration
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              {eligibility?.reason || "You are not eligible for LP migration"}
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  const progressPercent = maxLP > 0 ? Math.min((Number(lpAmount) / maxLP) * 100, 100) : 0;

  return (
    <Card className="border-primary/30 bg-gradient-to-br from-primary/5 via-transparent to-accent/5 overflow-hidden relative">
      {/* Decorative */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
      
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-primary" />
          LP → {tokenSymbol} Migration
          <Badge variant="outline" className="ml-auto text-xs">
            {chain === "gravity" ? "Gravity" : "Monad"}
          </Badge>
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Chain Selector */}
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Claim on</Label>
          <Select value={chain} onValueChange={(v) => setChain(v as any)}>
            <SelectTrigger className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {eligibility.gravity_contract && (
                <SelectItem value="gravity">
                  <span className="flex items-center gap-2">
                    <img src={gravityLogo} className="w-4 h-4 rounded-full" alt="Gravity" />
                    Gravity Chain
                  </span>
                </SelectItem>
              )}
              {eligibility.monad_contract && (
                <SelectItem value="monad">
                  <span className="flex items-center gap-2">
                    <img src={MONAD_LOGO} className="w-4 h-4 rounded-full" alt="" />
                    Monad
                  </span>
                </SelectItem>
              )}
            </SelectContent>
          </Select>
        </div>

        {/* LP Amount */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs">
            <Label>LP Amount</Label>
            <button
              onClick={() => setLpAmount(String(maxLP))}
              className="text-primary hover:underline"
            >
              Max: {maxLP.toLocaleString()} LP
            </button>
          </div>
          <Input
            type="number"
            value={lpAmount}
            onChange={(e) => setLpAmount(e.target.value)}
            placeholder="Enter LP amount"
            max={maxLP}
            min={0}
            disabled={step !== "idle"}
          />
          <Progress value={progressPercent} className="h-1.5" />
        </div>

        {/* Preview */}
        {Number(lpAmount) > 0 && (
          <div className="bg-muted/50 rounded-lg p-3 space-y-1">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">You send</span>
              <span className="font-medium">{Number(lpAmount).toLocaleString()} LP</span>
            </div>
            {migrationFee > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Migration fee</span>
                <span className="text-destructive">− {migrationFee.toLocaleString()} LP</span>
              </div>
            )}
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Rate</span>
              <span>1 LP = {rate} {tokenSymbol}</span>
            </div>
            <div className="border-t border-border/50 my-1" />
            <div className="flex justify-between text-sm font-semibold">
              <span className="text-muted-foreground">You receive</span>
              <span className="text-primary">
                <Coins className="w-3.5 h-3.5 inline mr-1" />
                {expectedTokens.toLocaleString()} {tokenSymbol}
              </span>
            </div>
            {migrationFee > 0 && Number(lpAmount) > 0 && Number(lpAmount) <= migrationFee && (
              <p className="text-xs text-destructive pt-1">
                Amount must exceed the {migrationFee} LP fee.
              </p>
            )}
          </div>
        )}

        {/* Step indicator */}
        {step !== "idle" && step !== "done" && step !== "error" && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="w-4 h-4 animate-spin" />
            {step === "signing" && "Getting oracle signature..."}
            {step === "claiming" && "Confirm transaction in wallet..."}
            {step === "waiting" && "Waiting for confirmation..."}
          </div>
        )}

        {step === "done" && (
          <Alert className="border-primary/30 bg-primary/10">
            <CheckCircle2 className="h-4 w-4 text-primary" />
            <AlertDescription className="text-primary">
              Claim successful! Tokens have been transferred.
            </AlertDescription>
          </Alert>
        )}

        {/* Claim Button */}
        <Button
          onClick={handleClaim}
          disabled={
            step !== "idle" ||
            !lpAmount ||
            Number(lpAmount) <= migrationFee ||
            Number(lpAmount) > maxLP ||
            !contractAddress
          }
          className="w-full"
          size="lg"
        >
          {step !== "idle" ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <ArrowRightLeft className="w-4 h-4 mr-2" />
          )}
          {step === "idle"
            ? `Claim ${expectedTokens > 0 ? expectedTokens.toLocaleString() + " " + tokenSymbol : "Tokens"}`
            : "Processing..."}
        </Button>

        {!contractAddress && (
          <p className="text-xs text-center text-muted-foreground">
            No contract deployed for {chain === "gravity" ? "Gravity" : "Monad"} yet
          </p>
        )}
      </CardContent>
    </Card>
  );
}
