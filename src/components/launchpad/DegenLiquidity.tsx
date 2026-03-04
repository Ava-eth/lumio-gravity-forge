import { useState, useEffect, useMemo } from "react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAccount, useBalance, useReadContract } from "wagmi";
import { formatEther, parseEther, type Address } from "viem";
import {
  Loader2,
  Droplets,
  Plus,
  Minus,
  Info,
  AlertTriangle,
  TrendingUp,
  BarChart3,
  Wallet,
  RefreshCw,
  ArrowRight,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import {
  useDegenPool,
  useDegenSwapWrite,
  useTokenBalance,
  useTokenAllowance,
  useDegenLPPosition,
  useDegenLPValue,
  useDegenPoolCount,
} from "@/hooks/useDegenSwap";
import {
  DEGEN_SWAP_ADDRESS,
  DEGEN_SWAP_ABI,
  isDegenSwapDeployed,
} from "@/config/degen-swap";

interface TokenOption {
  address: string;
  symbol: string;
  name: string;
}

// ── Pool Row ─────────────────────────────────────────────────────

function PoolRow({
  token,
  isSelected,
  onSelect,
  walletAddress,
}: {
  token: TokenOption;
  isSelected: boolean;
  onSelect: () => void;
  walletAddress?: string;
}) {
  const { pool, isLoading } = useDegenPool(token.address);
  const { hasPosition } = useDegenLPPosition(token.address, walletAddress);

  if (isLoading) {
    return (
      <button
        className="w-full p-3 rounded-lg bg-muted/30 animate-pulse"
        disabled
      >
        <div className="h-5 w-32 bg-muted rounded" />
      </button>
    );
  }

  if (!pool || !pool.active) return null;

  return (
    <button
      onClick={onSelect}
      className={`w-full p-3 rounded-lg text-left transition-all border ${
        isSelected
          ? "border-primary bg-primary/10"
          : "border-border/50 bg-card/50 hover:bg-muted/50 hover:border-border"
      }`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center text-xs font-bold">
            {token.symbol.slice(0, 2)}
          </div>
          <div>
            <p className="font-medium text-sm">{token.symbol}/G</p>
            <p className="text-xs text-muted-foreground">{token.name}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-sm font-mono">
            {pool.price.toFixed(6)} G
          </p>
          <div className="flex items-center gap-1">
            {hasPosition && (
              <Badge
                variant="secondary"
                className="text-[9px] px-1 py-0 h-4 bg-green-500/20 text-green-400"
              >
                LP
              </Badge>
            )}
            <span className="text-[10px] text-muted-foreground">
              TVL: {pool.reserveGFormatted.toFixed(2)} G
            </span>
          </div>
        </div>
      </div>
    </button>
  );
}

// ── Main Component ───────────────────────────────────────────────

const DegenLiquidity = () => {
  const { address } = useAccount();
  const { toast } = useToast();

  // ── State ─────────────────────────────────────────────────────
  const [selectedToken, setSelectedToken] = useState<string>("");
  const [activeTab, setActiveTab] = useState<"add" | "remove" | "create">(
    "add"
  );
  const [tokenAmount, setTokenAmount] = useState("");
  const [gAmount, setGAmount] = useState("");
  const [removeShares, setRemoveShares] = useState("");
  const [newTokenAddress, setNewTokenAddress] = useState("");
  const [newTokenAmount, setNewTokenAmount] = useState("");
  const [newGAmount, setNewGAmount] = useState("");
  const [launchedTokens, setLaunchedTokens] = useState<TokenOption[]>([]);
  const [searchFilter, setSearchFilter] = useState("");

  const poolCount = useDegenPoolCount();

  // ── Fetch all pool token addresses from contract ──────────────
  // We read allPoolTokens(i) for i in [0..poolCount)
  // But since wagmi v2 doesn't support multicall easily in hooks,
  // we fetch launched tokens from Supabase and also try contract reads
  useEffect(() => {
    const fetchTokens = async () => {
      const { data } = await supabase
        .from("launchpad_projects")
        .select("token_address, token_symbol, token_name")
        .not("token_address", "is", null);

      if (data) {
        const tokens: TokenOption[] = data
          .filter((p: any) => p.token_address)
          .map((p: any) => ({
            address: p.token_address!,
            symbol: p.token_symbol || "???",
            name: p.token_name || "Unknown",
          }));
        setLaunchedTokens(tokens);
        if (!selectedToken && tokens.length > 0) {
          setSelectedToken(tokens[0].address);
        }
      }
    };
    fetchTokens();
  }, []);

  // ── Pool data ─────────────────────────────────────────────────
  const {
    pool,
    isLoading: poolLoading,
    refetch: refetchPool,
  } = useDegenPool(selectedToken);

  // ── Balances ──────────────────────────────────────────────────
  const { data: nativeBalance } = useBalance({ address });
  const { balanceFormatted: tokenBalanceFormatted } = useTokenBalance(
    selectedToken,
    address
  );
  const { allowance, refetch: refetchAllowance } = useTokenAllowance(
    selectedToken,
    address
  );

  // ── LP Position ───────────────────────────────────────────────
  const {
    shares,
    sharesFormatted,
    hasPosition,
    refetch: refetchLP,
  } = useDegenLPPosition(selectedToken, address);

  const { tokenValue: lpTokenValue, gValue: lpGValue } = useDegenLPValue(
    selectedToken,
    address
  );

  // ── Selected token info ───────────────────────────────────────
  const selectedTokenInfo = useMemo(
    () => launchedTokens.find((t) => t.address === selectedToken),
    [launchedTokens, selectedToken]
  );
  const tokenSymbol = selectedTokenInfo?.symbol || "TOKEN";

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

  // ── G balance ─────────────────────────────────────────────────
  const gBalance = nativeBalance
    ? Number(formatEther(nativeBalance.value)).toFixed(4)
    : "0";

  // ── Needs Approval ────────────────────────────────────────────
  const needsApproval = useMemo(() => {
    const amount = activeTab === "create" ? newTokenAmount : tokenAmount;
    if (!amount || !allowance) return false;
    try {
      return allowance < parseEther(amount);
    } catch {
      return false;
    }
  }, [activeTab, tokenAmount, newTokenAmount, allowance]);

  // ── Filtered tokens ───────────────────────────────────────────
  const filteredTokens = useMemo(() => {
    if (!searchFilter) return launchedTokens;
    const q = searchFilter.toLowerCase();
    return launchedTokens.filter(
      (t) =>
        t.symbol.toLowerCase().includes(q) ||
        t.name.toLowerCase().includes(q) ||
        t.address.toLowerCase().includes(q)
    );
  }, [launchedTokens, searchFilter]);

  // ── Handlers ──────────────────────────────────────────────────

  const handleApprove = async () => {
    const amount = activeTab === "create" ? newTokenAmount : tokenAmount;
    const tokenAddr = activeTab === "create" ? newTokenAddress : selectedToken;
    if (!tokenAddr || !amount) return;
    try {
      await approveToken(tokenAddr, amount);
      toast({ title: "Approved", description: "Token spend approved" });
      refetchAllowance();
    } catch (err: any) {
      toast({
        title: "Error",
        description: err?.message || "Approval failed",
        variant: "destructive",
      });
    }
  };

  const handleCreatePool = async () => {
    if (!newTokenAddress || !newTokenAmount || !newGAmount) return;
    try {
      await createPool(
        newTokenAddress,
        parseEther(newTokenAmount),
        parseEther(newGAmount)
      );
      toast({
        title: "Pool Created",
        description: `${newTokenAddress.slice(0, 8)}... pool is live`,
      });
      setNewTokenAddress("");
      setNewTokenAmount("");
      setNewGAmount("");
      refetchPool();
    } catch (err: any) {
      toast({
        title: "Error",
        description: err?.message || "Pool creation failed",
        variant: "destructive",
      });
    }
  };

  const handleAddLiquidity = async () => {
    if (!selectedToken || !tokenAmount || !gAmount) return;
    try {
      await addLiquidity(
        selectedToken,
        parseEther(tokenAmount),
        parseEther(gAmount)
      );
      toast({
        title: "Liquidity Added",
        description: `Added ${tokenAmount} ${tokenSymbol} + ${gAmount} G`,
      });
      setTokenAmount("");
      setGAmount("");
      refetchPool();
      refetchLP();
    } catch (err: any) {
      toast({
        title: "Error",
        description: err?.message || "Add liquidity failed",
        variant: "destructive",
      });
    }
  };

  const handleRemoveLiquidity = async () => {
    if (!selectedToken || !removeShares) return;
    try {
      await removeLiquidity(selectedToken, parseEther(removeShares));
      toast({
        title: "Liquidity Removed",
        description: `Removed ${removeShares} LP shares`,
      });
      setRemoveShares("");
      refetchPool();
      refetchLP();
    } catch (err: any) {
      toast({
        title: "Error",
        description: err?.message || "Remove liquidity failed",
        variant: "destructive",
      });
    }
  };

  // ── Auto-calc G when token amount changes ─────────────────────
  useEffect(() => {
    if (pool && pool.reserveToken > 0n && tokenAmount) {
      const ratio =
        Number(formatEther(pool.reserveG)) /
        Number(formatEther(pool.reserveToken));
      setGAmount((Number(tokenAmount) * ratio).toFixed(6));
    }
  }, [tokenAmount, pool]);

  // ── Success toast ─────────────────────────────────────────────
  useEffect(() => {
    if (isSuccess) {
      refetchPool();
      refetchLP();
      refetchAllowance();
    }
  }, [isSuccess]);

  if (!isDegenSwapDeployed()) {
    return (
      <Card className="py-20 text-center">
        <Droplets className="h-12 w-12 text-primary mx-auto mb-4" />
        <h3 className="text-2xl font-bold mb-3">Coming Soon</h3>
        <p className="text-muted-foreground max-w-md mx-auto">
          DegenSwap liquidity pools are not yet deployed
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-3xl font-bold flex items-center gap-2">
          <Droplets className="h-8 w-8 text-primary" />
          Liquidity Pools
        </h2>
        <p className="text-muted-foreground mt-1">
          Provide liquidity to earn 0.7% of all trades in the pool
        </p>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* ── Left: Pool Selector ──────────────────────────────── */}
        <div className="lg:col-span-1 space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <BarChart3 className="h-4 w-4" />
                Pools ({poolCount})
              </CardTitle>
              <Input
                placeholder="Search pools..."
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                className="mt-2"
              />
            </CardHeader>
            <CardContent className="space-y-2 max-h-[420px] overflow-y-auto">
              {filteredTokens.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No pools found
                </p>
              ) : (
                filteredTokens.map((token) => (
                  <PoolRow
                    key={token.address}
                    token={token}
                    isSelected={selectedToken === token.address}
                    onSelect={() => setSelectedToken(token.address)}
                    walletAddress={address}
                  />
                ))
              )}
            </CardContent>
          </Card>

          {/* Your Positions Summary */}
          {address && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Wallet className="h-4 w-4" />
                  Your Positions
                </CardTitle>
              </CardHeader>
              <CardContent>
                {launchedTokens.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No pools available
                  </p>
                ) : (
                  <div className="space-y-2">
                    {launchedTokens.map((token) => (
                      <LPPositionSummary
                        key={token.address}
                        token={token}
                        walletAddress={address}
                        isSelected={selectedToken === token.address}
                        onSelect={() => {
                          setSelectedToken(token.address);
                          setActiveTab("remove");
                        }}
                      />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* ── Right: Liquidity Management ──────────────────────── */}
        <div className="lg:col-span-2">
          {/* Pool Stats */}
          {pool && selectedTokenInfo && (
            <Card className="mb-4">
              <CardContent className="p-4">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground">Price</p>
                    <p className="text-sm font-mono font-bold">
                      {pool.price.toFixed(6)} G
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {tokenSymbol} Reserve
                    </p>
                    <p className="text-sm font-mono">{pool.reserveTokenFormatted.toFixed(2)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">G Reserve</p>
                    <p className="text-sm font-mono">{pool.reserveGFormatted.toFixed(2)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Volume</p>
                    <p className="text-sm font-mono">{pool.volumeFormatted.toFixed(2)} G</p>
                  </div>
                </div>

                {/* LP Position */}
                {hasPosition && (
                  <>
                    <Separator className="my-3" />
                    <div className="grid grid-cols-3 gap-4">
                      <div>
                        <p className="text-xs text-muted-foreground">
                          Your LP Shares
                        </p>
                        <p className="text-sm font-mono text-green-400">
                          {sharesFormatted.toFixed(4)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">
                          {tokenSymbol} Value
                        </p>
                        <p className="text-sm font-mono">
                          {lpTokenValue.toFixed(4)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">
                          G Value
                        </p>
                        <p className="text-sm font-mono">
                          {lpGValue.toFixed(4)}
                        </p>
                      </div>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          )}

          {/* Tabs */}
          <Card>
            <CardContent className="p-4">
              <Tabs
                value={activeTab}
                onValueChange={(v) =>
                  setActiveTab(v as "add" | "remove" | "create")
                }
              >
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="add">
                    <Plus className="h-3 w-3 mr-1" />
                    Add
                  </TabsTrigger>
                  <TabsTrigger value="remove">
                    <Minus className="h-3 w-3 mr-1" />
                    Remove
                  </TabsTrigger>
                  <TabsTrigger value="create">
                    <Droplets className="h-3 w-3 mr-1" />
                    Create Pool
                  </TabsTrigger>
                </TabsList>

                {/* ── Add Liquidity ──────────────────────────────── */}
                <TabsContent value="add" className="space-y-4 mt-4">
                  {!pool || !pool.active ? (
                    <Alert>
                      <Info className="h-4 w-4" />
                      <AlertDescription>
                        {!selectedToken
                          ? "Select a pool from the left panel"
                          : "No active pool for this token. Create one first."}
                      </AlertDescription>
                    </Alert>
                  ) : (
                    <>
                      <p className="text-sm text-muted-foreground">
                        Deposit {tokenSymbol} + G in the current pool ratio.
                        You'll receive LP shares proportional to your deposit.
                      </p>

                      {/* Token Input */}
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <Label>{tokenSymbol} Amount</Label>
                          <button
                            className="text-xs text-primary underline"
                            onClick={() =>
                              setTokenAmount(
                                tokenBalanceFormatted.toFixed(6)
                              )
                            }
                          >
                            Balance: {tokenBalanceFormatted.toFixed(4)}
                          </button>
                        </div>
                        <Input
                          type="number"
                          placeholder="0.0"
                          value={tokenAmount}
                          onChange={(e) => setTokenAmount(e.target.value)}
                        />
                      </div>

                      {/* G Input */}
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
                          className="bg-muted/30"
                        />
                        <p className="text-[10px] text-muted-foreground mt-1">
                          Auto-calculated from pool ratio. You can adjust
                          manually.
                        </p>
                      </div>

                      {/* Estimated LP Shares */}
                      {tokenAmount && gAmount && pool && (
                        <div className="p-3 bg-muted/30 rounded-lg text-sm">
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">
                              Pool ratio
                            </span>
                            <span className="font-mono">
                              1 {tokenSymbol} ={" "}
                              {pool.price.toFixed(6)} G
                            </span>
                          </div>
                          <div className="flex justify-between mt-1">
                            <span className="text-muted-foreground">
                              Your share after
                            </span>
                            <span className="font-mono text-primary">
                              {(() => {
                                const tokenAmt = Number(tokenAmount) || 0;
                                const gAmt = Number(gAmount) || 0;
                                const totalTokens =
                                  pool.reserveTokenFormatted + tokenAmt;
                                const share =
                                  totalTokens > 0
                                    ? ((tokenAmt / totalTokens) * 100).toFixed(
                                        2
                                      )
                                    : "0";
                                return `~${share}%`;
                              })()}
                            </span>
                          </div>
                        </div>
                      )}

                      {/* Action Button */}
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
                    </>
                  )}
                </TabsContent>

                {/* ── Remove Liquidity ────────────────────────────── */}
                <TabsContent value="remove" className="space-y-4 mt-4">
                  {!pool || !pool.active ? (
                    <Alert>
                      <Info className="h-4 w-4" />
                      <AlertDescription>
                        Select a pool from the left panel
                      </AlertDescription>
                    </Alert>
                  ) : !hasPosition ? (
                    <Alert>
                      <Info className="h-4 w-4" />
                      <AlertDescription>
                        You don't have any LP position in this pool.
                      </AlertDescription>
                    </Alert>
                  ) : (
                    <>
                      <p className="text-sm text-muted-foreground">
                        Remove your liquidity by burning LP shares. You'll
                        receive {tokenSymbol} and G proportionally.
                      </p>

                      {/* Shares Input */}
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <Label>LP Shares to Remove</Label>
                          <button
                            className="text-xs text-primary underline"
                            onClick={() =>
                              setRemoveShares(sharesFormatted.toString())
                            }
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

                      {/* Percentage Buttons */}
                      <div className="flex gap-2">
                        {[25, 50, 75, 100].map((pct) => (
                          <Button
                            key={pct}
                            variant="outline"
                            size="sm"
                            className="flex-1 text-xs"
                            onClick={() =>
                              setRemoveShares(
                                ((sharesFormatted * pct) / 100).toFixed(8)
                              )
                            }
                          >
                            {pct}%
                          </Button>
                        ))}
                      </div>

                      {/* Estimated Output */}
                      {removeShares && Number(removeShares) > 0 && pool && (
                        <div className="p-3 bg-muted/30 rounded-lg text-sm space-y-1">
                          <p className="text-muted-foreground text-xs">
                            You'll receive approximately:
                          </p>
                          <div className="flex justify-between">
                            <span>{tokenSymbol}</span>
                            <span className="font-mono">
                              {(
                                (Number(removeShares) / sharesFormatted) *
                                lpTokenValue
                              ).toFixed(4)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span>G</span>
                            <span className="font-mono">
                              {(
                                (Number(removeShares) / sharesFormatted) *
                                lpGValue
                              ).toFixed(4)}
                            </span>
                          </div>
                        </div>
                      )}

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

                {/* ── Create Pool ─────────────────────────────────── */}
                <TabsContent value="create" className="space-y-4 mt-4">
                  <p className="text-sm text-muted-foreground">
                    Create a new liquidity pool for any ERC-20 token. The
                    initial price is determined by the ratio of tokens to G you
                    deposit.
                  </p>

                  {/* Token Address */}
                  <div>
                    <Label>Token Contract Address</Label>
                    <Input
                      placeholder="0x..."
                      value={newTokenAddress}
                      onChange={(e) => setNewTokenAddress(e.target.value)}
                      className="font-mono text-sm mt-1"
                    />
                  </div>

                  {/* Token Amount */}
                  <div>
                    <Label>Initial Token Deposit</Label>
                    <Input
                      type="number"
                      placeholder="1000"
                      value={newTokenAmount}
                      onChange={(e) => setNewTokenAmount(e.target.value)}
                      className="mt-1"
                    />
                  </div>

                  {/* G Amount */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <Label>Initial G Deposit</Label>
                      <span className="text-xs text-muted-foreground">
                        Balance: {gBalance}
                      </span>
                    </div>
                    <Input
                      type="number"
                      placeholder="10"
                      value={newGAmount}
                      onChange={(e) => setNewGAmount(e.target.value)}
                    />
                  </div>

                  {/* Price Preview */}
                  {newTokenAmount &&
                    newGAmount &&
                    Number(newTokenAmount) > 0 && (
                      <div className="p-3 bg-muted/30 rounded-lg text-sm space-y-1">
                        <p className="text-muted-foreground text-xs">
                          Initial pool price:
                        </p>
                        <p className="font-mono text-lg text-primary">
                          1 token ={" "}
                          {(
                            Number(newGAmount) / Number(newTokenAmount)
                          ).toFixed(8)}{" "}
                          G
                        </p>
                        <p className="font-mono text-muted-foreground">
                          1 G ={" "}
                          {(
                            Number(newTokenAmount) / Number(newGAmount)
                          ).toFixed(4)}{" "}
                          tokens
                        </p>
                      </div>
                    )}

                  <Alert>
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription className="text-xs">
                      Creating a pool requires depositing both the token and G.
                      Make sure you've approved the token first. The initial
                      ratio sets the token's starting price.
                    </AlertDescription>
                  </Alert>

                  {needsApproval && newTokenAddress ? (
                    <Button
                      className="w-full"
                      onClick={handleApprove}
                      disabled={isPending || isConfirming}
                    >
                      {isPending || isConfirming ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : null}
                      Approve Token
                    </Button>
                  ) : (
                    <Button
                      className="w-full"
                      onClick={handleCreatePool}
                      disabled={
                        !newTokenAddress ||
                        !newTokenAmount ||
                        !newGAmount ||
                        Number(newTokenAmount) <= 0 ||
                        Number(newGAmount) <= 0 ||
                        isPending ||
                        isConfirming
                      }
                    >
                      {isPending || isConfirming ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <Droplets className="mr-2 h-4 w-4" />
                      )}
                      Create Pool
                    </Button>
                  )}
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>

          {/* How LP Works Info */}
          <Card className="mt-4">
            <CardContent className="p-4">
              <h4 className="font-semibold text-sm mb-3 flex items-center gap-2">
                <Info className="h-4 w-4 text-primary" />
                How Liquidity Providing Works
              </h4>
              <div className="space-y-2 text-xs text-muted-foreground">
                <div className="flex items-start gap-2">
                  <span className="text-primary font-bold">1.</span>
                  <span>
                    Deposit token + G in the current pool ratio to receive LP
                    shares
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-primary font-bold">2.</span>
                  <span>
                    Earn 0.7% of every trade in the pool, proportional to your
                    share
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-primary font-bold">3.</span>
                  <span>
                    Withdraw anytime by burning LP shares to get back token + G
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-yellow-400 font-bold">!</span>
                  <span>
                    Be aware of impermanent loss — if the token price changes
                    significantly after you deposit, you may get back a different
                    ratio than you deposited
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

// ── LP Position Summary (for sidebar) ────────────────────────────

function LPPositionSummary({
  token,
  walletAddress,
  isSelected,
  onSelect,
}: {
  token: TokenOption;
  walletAddress: string;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const { hasPosition, sharesFormatted } = useDegenLPPosition(
    token.address,
    walletAddress
  );
  const { tokenValue, gValue } = useDegenLPValue(
    token.address,
    walletAddress
  );

  if (!hasPosition) return null;

  return (
    <button
      onClick={onSelect}
      className={`w-full p-2 rounded-md text-left text-xs transition-all border ${
        isSelected
          ? "border-primary bg-primary/10"
          : "border-transparent hover:bg-muted/50"
      }`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 rounded-full bg-green-500/20 flex items-center justify-center text-[10px] font-bold text-green-400">
            {token.symbol.slice(0, 2)}
          </div>
          <span className="font-medium">{token.symbol}/G</span>
        </div>
        <div className="text-right">
          <p className="font-mono">{sharesFormatted.toFixed(2)} shares</p>
          <p className="text-muted-foreground">
            {gValue.toFixed(4)} G
          </p>
        </div>
      </div>
    </button>
  );
}

export default DegenLiquidity;
