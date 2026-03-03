import { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { useAccount, useBalance } from "wagmi";
import { formatEther, parseEther, type Address } from "viem";
import {
  Loader2,
  Droplets,
  Plus,
  Minus,
  Info,
  AlertTriangle,
  Zap,
  TrendingUp,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  useDegenPool,
  useDegenSwapWrite,
  useTokenBalance,
  useTokenAllowance,
  useDegenLPPosition,
  useDegenLPValue,
} from "@/hooks/useDegenSwap";
import { DEGEN_SWAP_ADDRESS, isDegenSwapDeployed } from "@/config/degen-swap";

interface DegenPoolCreateProps {
  tokenAddress: string;
  tokenSymbol: string;
  tokenName: string;
  isCreator?: boolean;
}

const DegenPoolCreate = ({
  tokenAddress,
  tokenSymbol,
  tokenName,
  isCreator = false,
}: DegenPoolCreateProps) => {
  const { address } = useAccount();
  const { toast } = useToast();

  // ── State ─────────────────────────────────────────────────────
  const [tokenAmount, setTokenAmount] = useState("");
  const [gAmount, setGAmount] = useState("");
  const [removeShares, setRemoveShares] = useState("");

  // ── Pool data ─────────────────────────────────────────────────
  const { pool, refetch: refetchPool } = useDegenPool(tokenAddress);

  // ── Balances ──────────────────────────────────────────────────
  const { data: nativeBalance } = useBalance({ address });
  const { balanceFormatted: tokenBalanceFormatted } = useTokenBalance(
    tokenAddress,
    address
  );
  const { allowance, refetch: refetchAllowance } = useTokenAllowance(
    tokenAddress,
    address
  );

  // ── LP Position ───────────────────────────────────────────────
  const {
    shares,
    sharesFormatted,
    hasPosition,
    refetch: refetchLP,
  } = useDegenLPPosition(tokenAddress, address);
  const { tokenValue, gValue } = useDegenLPValue(tokenAddress, address);

  // ── Write hooks ───────────────────────────────────────────────
  const {
    createPool,
    addLiquidity,
    removeLiquidity,
    approveToken,
    isPending,
    isConfirming,
    isSuccess,
  } = useDegenSwapWrite();

  // ── Derived ───────────────────────────────────────────────────
  const poolExists = pool?.active === true;
  const gBalance = nativeBalance
    ? Number(formatEther(nativeBalance.value)).toFixed(4)
    : "0";

  const needsApproval =
    tokenAmount &&
    allowance !== undefined &&
    allowance < parseEther(tokenAmount || "0");

  const initialPrice =
    tokenAmount && gAmount && Number(tokenAmount) > 0
      ? (Number(gAmount) / Number(tokenAmount)).toFixed(8)
      : null;

  // ── Success effect ────────────────────────────────────────────
  useEffect(() => {
    if (isSuccess) {
      setTokenAmount("");
      setGAmount("");
      setRemoveShares("");
      refetchPool();
      refetchLP();
      refetchAllowance();
    }
  }, [isSuccess, refetchPool, refetchLP, refetchAllowance]);

  // ── Handlers ──────────────────────────────────────────────────
  const handleApprove = async () => {
    if (!tokenAddress) return;
    await approveToken(
      tokenAddress,
      "115792089237316195423570985008687907853269984665640564039457584007913129639935"
    );
    setTimeout(() => refetchAllowance(), 3000);
  };

  const handleCreatePool = async () => {
    if (!tokenAmount || !gAmount) return;
    await createPool(tokenAddress, tokenAmount, gAmount);
  };

  const handleAddLiquidity = async () => {
    if (!tokenAmount || !gAmount) return;
    await addLiquidity(tokenAddress, tokenAmount, gAmount);
  };

  const handleRemoveLiquidity = async () => {
    if (!removeShares) return;
    await removeLiquidity(tokenAddress, removeShares);
  };

  if (!isDegenSwapDeployed()) {
    return (
      <Alert>
        <Info className="h-4 w-4" />
        <AlertDescription>
          DegenSwapRouter deployment pending. Pool creation will be available
          once deployed.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Droplets className="h-5 w-5 text-blue-500" />
          Liquidity Pool — {tokenSymbol}
        </CardTitle>
        <CardDescription>
          {poolExists
            ? `Trading pool is live for ${tokenName}`
            : `Create a liquidity pool for ${tokenName} to enable trading`}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* ── Pool Status ──────────────────────────────────────── */}
        {poolExists && pool && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-muted rounded-lg p-3 text-center">
              <div className="text-xs text-muted-foreground">Price</div>
              <div className="text-sm font-bold">{pool.price.toFixed(6)} G</div>
            </div>
            <div className="bg-muted rounded-lg p-3 text-center">
              <div className="text-xs text-muted-foreground">
                {tokenSymbol} Reserve
              </div>
              <div className="text-sm font-bold">
                {pool.reserveTokenFormatted.toLocaleString()}
              </div>
            </div>
            <div className="bg-muted rounded-lg p-3 text-center">
              <div className="text-xs text-muted-foreground">G Reserve</div>
              <div className="text-sm font-bold">
                {pool.reserveGFormatted.toLocaleString()}
              </div>
            </div>
            <div className="bg-muted rounded-lg p-3 text-center">
              <div className="text-xs text-muted-foreground">Volume</div>
              <div className="text-sm font-bold">
                {pool.volumeFormatted.toLocaleString()} G
              </div>
            </div>
          </div>
        )}

        {/* ── LP Position ──────────────────────────────────────── */}
        {hasPosition && (
          <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-3 space-y-1">
            <div className="text-sm font-semibold flex items-center gap-1">
              <TrendingUp className="h-3 w-3 text-green-500" />
              Your LP Position
            </div>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div>
                <span className="text-muted-foreground">LP Shares:</span>{" "}
                <span className="font-medium">{sharesFormatted.toFixed(4)}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Token Value:</span>{" "}
                <span className="font-medium">
                  {tokenValue.toFixed(4)} {tokenSymbol}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground">G Value:</span>{" "}
                <span className="font-medium">{gValue.toFixed(4)} G</span>
              </div>
            </div>
          </div>
        )}

        <Separator />

        {/* ── Actions ──────────────────────────────────────────── */}
        {!poolExists ? (
          // ── Create Pool ────────────────────────────────────────
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-yellow-500" />
              <span className="font-semibold">Create Liquidity Pool</span>
            </div>
            <p className="text-sm text-muted-foreground">
              Deposit {tokenSymbol} + G to create the trading pool. The ratio
              sets the initial price.
            </p>

            <div className="space-y-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <Label>{tokenSymbol} Amount</Label>
                  <span className="text-xs text-muted-foreground">
                    Balance: {tokenBalanceFormatted.toFixed(2)}
                  </span>
                </div>
                <Input
                  type="number"
                  placeholder="e.g. 1000000"
                  value={tokenAmount}
                  onChange={(e) => setTokenAmount(e.target.value)}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <Label>G Amount</Label>
                  <span className="text-xs text-muted-foreground">
                    Balance: {gBalance}
                  </span>
                </div>
                <Input
                  type="number"
                  placeholder="e.g. 100"
                  value={gAmount}
                  onChange={(e) => setGAmount(e.target.value)}
                />
              </div>

              {initialPrice && (
                <div className="bg-muted/50 rounded-lg p-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Initial Price</span>
                    <span className="font-semibold">
                      1 {tokenSymbol} = {initialPrice} G
                    </span>
                  </div>
                </div>
              )}

              {needsApproval ? (
                <Button
                  className="w-full"
                  onClick={handleApprove}
                  disabled={isPending || isConfirming}
                >
                  {isPending || isConfirming ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : null}
                  Approve {tokenSymbol}
                </Button>
              ) : (
                <Button
                  className="w-full"
                  onClick={handleCreatePool}
                  disabled={
                    !tokenAmount ||
                    !gAmount ||
                    Number(tokenAmount) <= 0 ||
                    Number(gAmount) <= 0 ||
                    isPending ||
                    isConfirming
                  }
                >
                  {isPending || isConfirming ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="mr-2 h-4 w-4" />
                  )}
                  Create Pool
                </Button>
              )}
            </div>
          </div>
        ) : (
          // ── Manage Liquidity (Pool exists) ─────────────────────
          <Tabs defaultValue="add">
            <TabsList className="w-full">
              <TabsTrigger value="add" className="flex-1">
                <Plus className="mr-1 h-3 w-3" /> Add
              </TabsTrigger>
              <TabsTrigger value="remove" className="flex-1">
                <Minus className="mr-1 h-3 w-3" /> Remove
              </TabsTrigger>
            </TabsList>

            {/* ── Add Liquidity Tab ──────────────────────────── */}
            <TabsContent value="add" className="space-y-3 mt-3">
              <p className="text-sm text-muted-foreground">
                Add more liquidity to the pool. Deposit both {tokenSymbol} and G
                proportionally.
              </p>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <Label>{tokenSymbol} Amount</Label>
                  <span className="text-xs text-muted-foreground">
                    Balance: {tokenBalanceFormatted.toFixed(2)}
                  </span>
                </div>
                <Input
                  type="number"
                  placeholder="0.0"
                  value={tokenAmount}
                  onChange={(e) => {
                    setTokenAmount(e.target.value);
                    // Auto-calculate G amount based on current pool ratio
                    if (pool && pool.reserveToken > 0n && e.target.value) {
                      const ratio =
                        Number(formatEther(pool.reserveG)) /
                        Number(formatEther(pool.reserveToken));
                      setGAmount((Number(e.target.value) * ratio).toFixed(6));
                    }
                  }}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <Label>G Amount</Label>
                  <span className="text-xs text-muted-foreground">
                    Balance: {gBalance}
                  </span>
                </div>
                <Input
                  type="number"
                  placeholder="0.0"
                  value={gAmount}
                  onChange={(e) => setGAmount(e.target.value)}
                />
              </div>

              {needsApproval ? (
                <Button
                  className="w-full"
                  onClick={handleApprove}
                  disabled={isPending || isConfirming}
                >
                  {isPending || isConfirming ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : null}
                  Approve {tokenSymbol}
                </Button>
              ) : (
                <Button
                  className="w-full"
                  onClick={handleAddLiquidity}
                  disabled={
                    !tokenAmount ||
                    !gAmount ||
                    Number(tokenAmount) <= 0 ||
                    Number(gAmount) <= 0 ||
                    isPending ||
                    isConfirming
                  }
                >
                  {isPending || isConfirming ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="mr-2 h-4 w-4" />
                  )}
                  Add Liquidity
                </Button>
              )}
            </TabsContent>

            {/* ── Remove Liquidity Tab ───────────────────────── */}
            <TabsContent value="remove" className="space-y-3 mt-3">
              {!hasPosition ? (
                <Alert>
                  <Info className="h-4 w-4" />
                  <AlertDescription>
                    You don't have any LP position in this pool.
                  </AlertDescription>
                </Alert>
              ) : (
                <>
                  <p className="text-sm text-muted-foreground">
                    Remove your liquidity by burning LP shares. You'll receive
                    {" "}{tokenSymbol} and G proportionally.
                  </p>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <Label>LP Shares to Remove</Label>
                      <button
                        className="text-xs text-primary underline"
                        onClick={() => setRemoveShares(sharesFormatted.toString())}
                      >
                        Max: {sharesFormatted.toFixed(4)}
                      </button>
                    </div>
                    <Input
                      type="number"
                      placeholder="0.0"
                      value={removeShares}
                      onChange={(e) => setRemoveShares(e.target.value)}
                    />
                  </div>

                  <div className="flex gap-2">
                    {[25, 50, 75, 100].map((pct) => (
                      <Button
                        key={pct}
                        variant="outline"
                        size="sm"
                        className="flex-1 text-xs"
                        onClick={() =>
                          setRemoveShares(
                            (sharesFormatted * pct / 100).toFixed(8)
                          )
                        }
                      >
                        {pct}%
                      </Button>
                    ))}
                  </div>

                  <Button
                    className="w-full"
                    variant="destructive"
                    onClick={handleRemoveLiquidity}
                    disabled={
                      !removeShares ||
                      Number(removeShares) <= 0 ||
                      isPending ||
                      isConfirming
                    }
                  >
                    {isPending || isConfirming ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Minus className="mr-2 h-4 w-4" />
                    )}
                    Remove Liquidity
                  </Button>
                </>
              )}
            </TabsContent>
          </Tabs>
        )}

        {/* ── Success ──────────────────────────────────────────── */}
        {isSuccess && (
          <Alert className="border-green-500/50 bg-green-500/10">
            <TrendingUp className="h-4 w-4 text-green-500" />
            <AlertDescription>Transaction completed successfully!</AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
};

export default DegenPoolCreate;
