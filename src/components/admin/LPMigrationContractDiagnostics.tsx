import { useState } from "react";
import { useReadContracts, useWriteContract, useWaitForTransactionReceipt, useAccount } from "wagmi";
import { formatUnits, parseUnits, isAddress } from "viem";
import { LP_MIGRATION_ABI } from "@/config/lp-migration-abi";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertTriangle, CheckCircle2, Loader2, Download, Pause, Play, Shield } from "lucide-react";
import { toast } from "sonner";

interface Props {
  contractAddress?: string | null;
  tokenAddress?: string | null;
  tokenDecimals?: number;
  tokenSymbol?: string;
  expectedOracle?: string | null;
  expectedRate?: number; // off-chain "1" means on-chain should be 1e18
  chainId?: number;
}

export function LPMigrationContractDiagnostics({
  contractAddress,
  tokenAddress,
  tokenDecimals = 18,
  tokenSymbol = "TOKEN",
  expectedOracle,
  expectedRate = 1,
  chainId = 1625,
}: Props) {
  const { address: connectedAddress } = useAccount();
  const valid = !!contractAddress && isAddress(contractAddress);

  const { data, isLoading, refetch } = useReadContracts({
    allowFailure: true,
    contracts: valid
      ? ([
          { address: contractAddress as `0x${string}`, abi: LP_MIGRATION_ABI, functionName: "paused", chainId },
          { address: contractAddress as `0x${string}`, abi: LP_MIGRATION_ABI, functionName: "oracleSigner", chainId },
          { address: contractAddress as `0x${string}`, abi: LP_MIGRATION_ABI, functionName: "exchangeRate", chainId },
          { address: contractAddress as `0x${string}`, abi: LP_MIGRATION_ABI, functionName: "getContractTokenBalance", chainId },
          { address: contractAddress as `0x${string}`, abi: LP_MIGRATION_ABI, functionName: "owner", chainId },
          { address: contractAddress as `0x${string}`, abi: LP_MIGRATION_ABI, functionName: "rewardToken", chainId },
          { address: contractAddress as `0x${string}`, abi: LP_MIGRATION_ABI, functionName: "totalClaimed", chainId },
          { address: contractAddress as `0x${string}`, abi: LP_MIGRATION_ABI, functionName: "maxClaimPerWallet", chainId },
        ] as const)
      : [],
    query: { enabled: valid, refetchInterval: 15000 },
  });

  const paused = data?.[0]?.result as boolean | undefined;
  const oracleSigner = data?.[1]?.result as string | undefined;
  const exchangeRate = data?.[2]?.result as bigint | undefined;
  const tokenBalance = data?.[3]?.result as bigint | undefined;
  const owner = data?.[4]?.result as string | undefined;
  const rewardToken = data?.[5]?.result as string | undefined;
  const totalClaimed = data?.[6]?.result as bigint | undefined;
  const maxClaim = data?.[7]?.result as bigint | undefined;

  const expectedRateWei = expectedRate ? parseUnits(String(expectedRate), 18) : 0n;
  const rateMatch = exchangeRate !== undefined && exchangeRate === expectedRateWei;
  const oracleMatch =
    !!oracleSigner &&
    !!expectedOracle &&
    oracleSigner.toLowerCase() === expectedOracle.toLowerCase();
  const tokenMatch =
    !!rewardToken &&
    !!tokenAddress &&
    rewardToken.toLowerCase() === tokenAddress.toLowerCase();
  const isOwner = !!owner && !!connectedAddress && owner.toLowerCase() === connectedAddress.toLowerCase();

  const issues: string[] = [];
  if (data && !isLoading) {
    if (paused) issues.push("Contract is PAUSED — claims will revert with EnforcedPause.");
    if (!rateMatch && exchangeRate !== undefined)
      issues.push(`exchangeRate mismatch: on-chain ${exchangeRate?.toString()} vs expected ${expectedRateWei.toString()} (${expectedRate} × 1e18). Will cause InvalidAmount or wrong token amount.`);
    if (!oracleMatch && oracleSigner)
      issues.push(`oracleSigner mismatch: on-chain ${oracleSigner} vs config ${expectedOracle || "(unset)"}. Will revert with InvalidSignature.`);
    if (!tokenMatch && rewardToken)
      issues.push(`rewardToken mismatch: on-chain ${rewardToken} vs config ${tokenAddress || "(unset)"}.`);
    if (tokenBalance !== undefined && tokenBalance === 0n)
      issues.push("Contract has 0 reward token balance — claims will revert with InsufficientTokenBalance.");
  }

  // ─── Withdraw form ───
  const [withdrawTo, setWithdrawTo] = useState("");
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const { writeContractAsync, isPending: isWriting } = useWriteContract();
  const [pendingTx, setPendingTx] = useState<`0x${string}` | undefined>();
  const { isLoading: isMining } = useWaitForTransactionReceipt({ hash: pendingTx });

  const handleWithdraw = async (max = false) => {
    if (!valid || !contractAddress) return;
    const to = withdrawTo.trim();
    if (!isAddress(to)) {
      toast.error("Recipient must be a valid address");
      return;
    }
    const amt = max
      ? tokenBalance ?? 0n
      : parseUnits(withdrawAmount || "0", tokenDecimals);
    if (amt <= 0n) {
      toast.error("Amount must be > 0");
      return;
    }
    try {
      const hash = await writeContractAsync({
        address: contractAddress as `0x${string}`,
        abi: LP_MIGRATION_ABI,
        functionName: "withdrawTokens",
        args: [to as `0x${string}`, amt],
        chainId,
      } as any);
      setPendingTx(hash);
      toast.success("Withdrawal submitted");
      setTimeout(() => refetch(), 4000);
    } catch (e: any) {
      toast.error(e?.shortMessage || e?.message || "Withdraw failed");
    }
  };

  const handlePauseToggle = async () => {
    if (!valid || !contractAddress) return;
    try {
      const hash = await writeContractAsync({
        address: contractAddress as `0x${string}`,
        abi: LP_MIGRATION_ABI,
        functionName: paused ? "unpause" : "pause",
        chainId,
      } as any);
      setPendingTx(hash);
      toast.success(paused ? "Unpause submitted" : "Pause submitted");
      setTimeout(() => refetch(), 4000);
    } catch (e: any) {
      toast.error(e?.shortMessage || e?.message || "Failed");
    }
  };

  if (!valid) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Contract Diagnostics</CardTitle>
          <CardDescription>No contract address configured for this chain.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Shield className="w-4 h-4" />
          Live Contract Diagnostics
          {isLoading && <Loader2 className="w-3 h-3 animate-spin" />}
          {!isLoading && issues.length === 0 && (
            <Badge variant="default" className="ml-2 gap-1">
              <CheckCircle2 className="w-3 h-3" /> Healthy
            </Badge>
          )}
          {!isLoading && issues.length > 0 && (
            <Badge variant="destructive" className="ml-2 gap-1">
              <AlertTriangle className="w-3 h-3" /> {issues.length} issue{issues.length > 1 ? "s" : ""}
            </Badge>
          )}
        </CardTitle>
        <CardDescription className="font-mono text-xs break-all">{contractAddress}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {issues.length > 0 && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              <ul className="list-disc pl-4 space-y-1 text-xs">
                {issues.map((it, i) => <li key={i}>{it}</li>)}
              </ul>
            </AlertDescription>
          </Alert>
        )}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          <Stat label="Paused" value={paused === undefined ? "—" : paused ? "YES" : "no"} bad={!!paused} />
          <Stat label="Token Balance" value={tokenBalance !== undefined ? `${Number(formatUnits(tokenBalance, tokenDecimals)).toLocaleString()} ${tokenSymbol}` : "—"} bad={tokenBalance === 0n} />
          <Stat label="Exchange Rate" value={exchangeRate !== undefined ? `${exchangeRate.toString()} ${rateMatch ? "✓" : "✗"}` : "—"} bad={exchangeRate !== undefined && !rateMatch} mono />
          <Stat label="Total Claimed" value={totalClaimed !== undefined ? Number(formatUnits(totalClaimed, tokenDecimals)).toLocaleString() : "—"} />
          <Stat label="Oracle Signer" value={oracleSigner ? `${oracleSigner.slice(0,6)}…${oracleSigner.slice(-4)} ${oracleMatch ? "✓" : "✗"}` : "—"} bad={!!oracleSigner && !oracleMatch} mono />
          <Stat label="Reward Token" value={rewardToken ? `${rewardToken.slice(0,6)}…${rewardToken.slice(-4)} ${tokenMatch ? "✓" : "✗"}` : "—"} bad={!!rewardToken && !tokenMatch} mono />
          <Stat label="Owner" value={owner ? `${owner.slice(0,6)}…${owner.slice(-4)}` : "—"} mono />
          <Stat label="Max / Wallet" value={maxClaim !== undefined ? (maxClaim === 0n ? "Unlimited" : Number(formatUnits(maxClaim, tokenDecimals)).toLocaleString()) : "—"} />
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => refetch()}>Refresh</Button>
          <Button size="sm" variant="outline" onClick={handlePauseToggle} disabled={!isOwner || isWriting || isMining}>
            {paused ? <><Play className="w-3 h-3 mr-1" />Unpause</> : <><Pause className="w-3 h-3 mr-1" />Pause</>}
          </Button>
          {!isOwner && (
            <span className="text-xs text-muted-foreground self-center">
              Connect the contract owner wallet to perform admin actions.
            </span>
          )}
        </div>

        {/* Withdraw section */}
        <div className="border-t pt-4 space-y-3">
          <div>
            <h4 className="text-sm font-semibold flex items-center gap-2">
              <Download className="w-4 h-4" /> Emergency Withdraw Reward Tokens
            </h4>
            <p className="text-xs text-muted-foreground">
              Owner-only. Pulls deposited tokens out of this contract. Use this if you need to recover
              tokens from a bad/misdeployed contract before redeploying.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Recipient address</Label>
              <Input
                value={withdrawTo}
                onChange={(e) => setWithdrawTo(e.target.value)}
                placeholder="0x..."
                className="font-mono text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Amount ({tokenSymbol})</Label>
              <Input
                type="number"
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(e.target.value)}
                placeholder="0.0"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="destructive"
              onClick={() => handleWithdraw(false)}
              disabled={!isOwner || isWriting || isMining || !withdrawTo || !withdrawAmount}
            >
              {(isWriting || isMining) ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <Download className="w-3 h-3 mr-1" />}
              Withdraw Amount
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleWithdraw(true)}
              disabled={!isOwner || isWriting || isMining || !withdrawTo || !tokenBalance}
            >
              Withdraw ALL ({tokenBalance !== undefined ? Number(formatUnits(tokenBalance, tokenDecimals)).toLocaleString() : "0"})
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function Stat({ label, value, mono, bad }: { label: string; value: string; mono?: boolean; bad?: boolean }) {
  return (
    <div className={`rounded-md border p-2 ${bad ? "border-destructive/40 bg-destructive/5" : "border-border/50 bg-background/40"}`}>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={`mt-0.5 text-xs ${mono ? "font-mono" : "font-medium"} truncate`}>{value}</div>
    </div>
  );
}
