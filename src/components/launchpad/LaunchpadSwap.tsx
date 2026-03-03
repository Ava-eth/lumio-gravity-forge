import { useState, useEffect, useMemo, useCallback } from "react";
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
import { Separator } from "@/components/ui/separator";
import { useAccount, useBalance } from "wagmi";
import { parseEther, formatEther, type Address } from "viem";
import {
  Loader2,
  Info,
  AlertTriangle,
  RefreshCw,
  TrendingUp,
  TrendingDown,
  Settings2,
  Droplets,
  Zap,
  Clock,
  X,
  ChevronDown,
  ChevronUp,
  Target,
  BookOpen,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import {
  useDegenPool,
  useDegenAmountOut,
  useDegenPriceImpact,
  useDegenSwapWrite,
  useTokenBalance,
  useTokenAllowance,
  useUserLimitOrders,
  useTokenLimitOrders,
  useLimitOrder,
} from "@/hooks/useDegenSwap";
import { isDegenSwapDeployed } from "@/config/degen-swap";

interface TokenOption {
  address: string;
  symbol: string;
  name: string;
}

// ── Limit Order Row ──────────────────────────────────────────────

function LimitOrderRow({
  orderId,
  isOwn,
  tokenSymbol,
  onCancel,
  isCancelling,
}: {
  orderId: number;
  isOwn: boolean;
  tokenSymbol: string;
  onCancel: (id: number) => void;
  isCancelling: boolean;
}) {
  const { order } = useLimitOrder(orderId);

  if (!order || !order.isActive) return null;

  return (
    <div className="flex items-center justify-between py-2 px-3 bg-muted/30 rounded-md text-sm">
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <Badge
          variant={order.isBuyOrder ? "default" : "destructive"}
          className="text-[10px] px-1.5 py-0 shrink-0"
        >
          {order.isBuyOrder ? "BUY" : "SELL"}
        </Badge>
        <span className="truncate text-muted-foreground">
          {order.amountInFormatted.toFixed(4)}{" "}
          {order.isBuyOrder ? "G" : tokenSymbol}
        </span>
        <span className="text-muted-foreground">@</span>
        <span className="font-mono">
          {order.triggerPriceFormatted.toFixed(6)} G
        </span>
      </div>
      {isOwn && (
        <Button
          variant="ghost"
          size="sm"
          className="h-6 w-6 p-0 shrink-0 ml-2"
          onClick={() => onCancel(orderId)}
          disabled={isCancelling}
        >
          {isCancelling ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <X className="h-3 w-3" />
          )}
        </Button>
      )}
    </div>
  );
}

// ── Main Component ───────────────────────────────────────────────

const LaunchpadSwap = () => {
  const { address } = useAccount();
  const { toast } = useToast();

  // ── Core State ────────────────────────────────────────────────
  const [fromAmount, setFromAmount] = useState("");
  const [slippage, setSlippage] = useState(1.0);
  const [showSettings, setShowSettings] = useState(false);
  const [selectedToken, setSelectedToken] = useState<string>("");
  const [tradeMode, setTradeMode] = useState<"market" | "limit">("market");
  const [tradeDirection, setTradeDirection] = useState<"buy" | "sell">("buy");
  const [launchedTokens, setLaunchedTokens] = useState<TokenOption[]>([]);

  // ── Limit Order State ─────────────────────────────────────────
  const [limitPrice, setLimitPrice] = useState("");
  const [showOrders, setShowOrders] = useState(false);

  const isBuying = tradeDirection === "buy";

  // ── Fetch launched tokens from Supabase ───────────────────────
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

  // ── Swap output calc ──────────────────────────────────────────
  const { amountOut } = useDegenAmountOut(selectedToken, isBuying, fromAmount);
  const { impactPercent } = useDegenPriceImpact(
    selectedToken,
    isBuying,
    fromAmount
  );

  // ── Write hooks ───────────────────────────────────────────────
  const {
    buyTokens,
    sellTokens,
    approveToken,
    placeBuyOrder,
    placeSellOrder,
    cancelLimitOrder,
    isPending,
    isConfirming,
    isSuccess,
  } = useDegenSwapWrite();

  // ── Limit order data ──────────────────────────────────────────
  const { orderIds: myOrderIds, refetch: refetchMyOrders } =
    useUserLimitOrders(address);
  const { orderIds: tokenOrderIds, refetch: refetchTokenOrders } =
    useTokenLimitOrders(selectedToken);

  // ── Derived state ─────────────────────────────────────────────
  const selectedTokenInfo = useMemo(
    () => launchedTokens.find((t) => t.address === selectedToken),
    [launchedTokens, selectedToken]
  );

  const fromSymbol = isBuying ? "G" : selectedTokenInfo?.symbol || "TOKEN";
  const toSymbol = isBuying ? selectedTokenInfo?.symbol || "TOKEN" : "G";

  const fromBalance = useMemo(() => {
    if (isBuying) {
      return nativeBalance
        ? Number(formatEther(nativeBalance.value)).toFixed(4)
        : "0";
    }
    return tokenBalanceFormatted.toFixed(4);
  }, [isBuying, nativeBalance, tokenBalanceFormatted]);

  const needsApproval = useMemo(() => {
    if (isBuying) return false;
    if (!fromAmount || !allowance) return false;
    try {
      return allowance < parseEther(fromAmount);
    } catch {
      return false;
    }
  }, [isBuying, fromAmount, allowance]);

  const minAmountOut = useMemo(() => {
    if (!amountOut || amountOut === 0) return "0";
    return (amountOut * (1 - slippage / 100)).toFixed(8);
  }, [amountOut, slippage]);

  const isSwapDisabled =
    !address ||
    !selectedToken ||
    !pool?.active ||
    !fromAmount ||
    Number(fromAmount) <= 0 ||
    isPending ||
    isConfirming ||
    needsApproval;

  const isLimitDisabled =
    !address ||
    !selectedToken ||
    !pool?.active ||
    !fromAmount ||
    Number(fromAmount) <= 0 ||
    !limitPrice ||
    Number(limitPrice) <= 0 ||
    isPending ||
    isConfirming ||
    needsApproval;

  const myActiveOrders = useMemo(
    () => myOrderIds.map((id) => Number(id)),
    [myOrderIds]
  );

  const tokenActiveOrders = useMemo(
    () => tokenOrderIds.map((id) => Number(id)),
    [tokenOrderIds]
  );

  // ── Handlers ──────────────────────────────────────────────────
  const handleApprove = async () => {
    if (!selectedToken || !fromAmount) return;
    await approveToken(
      selectedToken,
      "115792089237316195423570985008687907853269984665640564039457584007913129639935"
    );
    setTimeout(() => refetchAllowance(), 3000);
  };

  const handleMarketSwap = async () => {
    if (!selectedToken || !fromAmount || !address) return;

    if (isBuying) {
      await buyTokens(selectedToken, fromAmount, minAmountOut);
    } else {
      await sellTokens(selectedToken, fromAmount, minAmountOut);
    }

    setTimeout(() => {
      refetchPool();
      refetchAllowance();
      refetchTokenOrders();
    }, 3000);
  };

  const handleLimitOrder = async () => {
    if (!selectedToken || !fromAmount || !limitPrice || !address) return;

    if (isBuying) {
      await placeBuyOrder(selectedToken, fromAmount, limitPrice, "0");
    } else {
      await placeSellOrder(selectedToken, fromAmount, limitPrice, "0");
    }

    setTimeout(() => {
      refetchMyOrders();
      refetchTokenOrders();
    }, 3000);
  };

  const handleCancelOrder = async (orderId: number) => {
    await cancelLimitOrder(orderId);
    setTimeout(() => {
      refetchMyOrders();
      refetchTokenOrders();
    }, 3000);
  };

  const handleSetPercent = (percent: number) => {
    const bal = Number(fromBalance);
    const amount =
      percent === 100
        ? (bal * 0.99).toFixed(6)
        : ((bal * percent) / 100).toFixed(6);
    setFromAmount(amount);
  };

  // ── Auto-fill limit price from market ─────────────────────────
  useEffect(() => {
    if (pool?.price && !limitPrice) {
      setLimitPrice(pool.price.toFixed(8));
    }
  }, [pool?.price]);

  // ── Success effect ────────────────────────────────────────────
  useEffect(() => {
    if (isSuccess) {
      setFromAmount("");
      refetchPool();
      refetchMyOrders();
      refetchTokenOrders();
    }
  }, [isSuccess]);

  const slippageOptions = [0.5, 1.0, 3.0, 5.0];

  // ── Not deployed state ────────────────────────────────────────
  if (!isDegenSwapDeployed()) {
    return (
      <div className="max-w-lg mx-auto">
        <Card className="border-yellow-500/20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-yellow-500" />
              Degen Swap
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Alert>
              <Info className="h-4 w-4" />
              <AlertDescription>
                DegenSwapRouter deployment pending. Trading will be available
                once the contract is live on Gravity Chain.
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto space-y-4">
      {/* ── Header + Token Selector ──────────────────────────── */}
      <Card className="border-yellow-500/20 bg-gradient-to-b from-yellow-500/5 to-transparent">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-xl">
                <Zap className="h-5 w-5 text-yellow-500" />
                Degen Swap
              </CardTitle>
              <CardDescription>
                Fast meme coin trading on Gravity
              </CardDescription>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => {
                  refetchPool();
                  refetchTokenOrders();
                }}
              >
                <RefreshCw className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => setShowSettings(!showSettings)}
              >
                <Settings2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 pt-0">
          {/* Settings */}
          {showSettings && (
            <div className="bg-muted/50 rounded-lg p-3 space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs">Slippage</Label>
                <Badge variant="secondary" className="text-xs">
                  {slippage}%
                </Badge>
              </div>
              <div className="flex gap-1.5">
                {slippageOptions.map((opt) => (
                  <Button
                    key={opt}
                    variant={slippage === opt ? "default" : "outline"}
                    size="sm"
                    className="flex-1 h-7 text-xs"
                    onClick={() => setSlippage(opt)}
                  >
                    {opt}%
                  </Button>
                ))}
                <Input
                  type="number"
                  step="0.1"
                  placeholder="Custom"
                  className="w-16 h-7 text-xs"
                  onChange={(e) => setSlippage(Number(e.target.value) || 1.0)}
                />
              </div>
            </div>
          )}

          {/* Token Selector */}
          <Select
            value={selectedToken}
            onValueChange={(v) => {
              setSelectedToken(v);
              setFromAmount("");
              setLimitPrice("");
            }}
          >
            <SelectTrigger className="bg-muted/50">
              <SelectValue placeholder="Select token to trade..." />
            </SelectTrigger>
            <SelectContent>
              {launchedTokens.map((token) => (
                <SelectItem key={token.address} value={token.address}>
                  <span className="font-semibold">{token.symbol}</span>
                  <span className="text-muted-foreground ml-2 text-xs">
                    {token.name}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Pool Stats Bar */}
          {selectedToken && pool?.active && (
            <div className="grid grid-cols-4 gap-2">
              {[
                { label: "Price", value: `${pool.price.toFixed(6)} G` },
                { label: "Liq", value: `${pool.reserveGFormatted.toFixed(1)} G` },
                { label: "Vol", value: `${pool.volumeFormatted.toFixed(1)} G` },
                { label: "Trades", value: String(Number(pool.tradeCount)) },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="bg-muted/40 rounded-md px-2 py-1.5 text-center"
                >
                  <div className="text-[10px] text-muted-foreground uppercase tracking-wider">
                    {stat.label}
                  </div>
                  <div className="text-xs font-semibold mt-0.5">
                    {stat.value}
                  </div>
                </div>
              ))}
            </div>
          )}

          {selectedToken && !pool?.active && !poolLoading && (
            <Alert>
              <Droplets className="h-4 w-4" />
              <AlertDescription>
                No pool exists yet. The project creator needs to create a
                liquidity pool first.
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* ── Trading Card ───────────────────────────────────────── */}
      {selectedToken && pool?.active && (
        <Card>
          <CardContent className="p-4 space-y-4">
            {/* Buy/Sell Toggle */}
            <div className="grid grid-cols-2 gap-1 bg-muted rounded-lg p-1">
              <Button
                variant={isBuying ? "default" : "ghost"}
                size="sm"
                className={
                  isBuying
                    ? "bg-green-600 hover:bg-green-700 text-white"
                    : "text-muted-foreground hover:text-green-500"
                }
                onClick={() => {
                  setTradeDirection("buy");
                  setFromAmount("");
                }}
              >
                <TrendingUp className="h-4 w-4 mr-1.5" />
                Buy
              </Button>
              <Button
                variant={!isBuying ? "default" : "ghost"}
                size="sm"
                className={
                  !isBuying
                    ? "bg-red-600 hover:bg-red-700 text-white"
                    : "text-muted-foreground hover:text-red-500"
                }
                onClick={() => {
                  setTradeDirection("sell");
                  setFromAmount("");
                }}
              >
                <TrendingDown className="h-4 w-4 mr-1.5" />
                Sell
              </Button>
            </div>

            {/* Market / Limit Tabs */}
            <Tabs
              value={tradeMode}
              onValueChange={(v) => setTradeMode(v as "market" | "limit")}
            >
              <TabsList className="grid w-full grid-cols-2 h-8">
                <TabsTrigger value="market" className="text-xs">
                  <Zap className="h-3 w-3 mr-1" />
                  Market
                </TabsTrigger>
                <TabsTrigger value="limit" className="text-xs">
                  <Target className="h-3 w-3 mr-1" />
                  Limit
                </TabsTrigger>
              </TabsList>

              {/* ── MARKET TAB ──────────────────────────────── */}
              <TabsContent value="market" className="mt-3 space-y-3">
                {/* Amount Input */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <Label className="text-xs">
                      {isBuying ? "You Pay" : "You Sell"}
                    </Label>
                    <button
                      className="text-muted-foreground hover:text-foreground transition-colors"
                      onClick={() => handleSetPercent(100)}
                    >
                      Bal: {fromBalance} {fromSymbol}
                    </button>
                  </div>
                  <div className="flex gap-2 items-center">
                    <Input
                      type="number"
                      placeholder="0.0"
                      value={fromAmount}
                      onChange={(e) => setFromAmount(e.target.value)}
                      className="text-lg font-semibold flex-1"
                    />
                    <Badge
                      variant="secondary"
                      className="text-xs px-2.5 py-1.5 shrink-0"
                    >
                      {fromSymbol}
                    </Badge>
                  </div>
                  <div className="flex gap-1.5">
                    {[25, 50, 75, 100].map((pct) => (
                      <Button
                        key={pct}
                        variant="outline"
                        size="sm"
                        className="flex-1 h-7 text-[11px]"
                        onClick={() => handleSetPercent(pct)}
                      >
                        {pct}%
                      </Button>
                    ))}
                  </div>
                </div>

                {/* Output Display */}
                <div className="bg-muted/50 rounded-lg p-3 space-y-1">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>You Receive</span>
                    <span>{toSymbol}</span>
                  </div>
                  <div className="text-lg font-semibold">
                    {amountOut > 0 ? amountOut.toFixed(6) : "0.0"}
                  </div>
                </div>

                {/* Trade Details */}
                {fromAmount && Number(fromAmount) > 0 && amountOut > 0 && (
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Rate</span>
                      <span>
                        1 {fromSymbol} ={" "}
                        {(amountOut / Number(fromAmount)).toFixed(6)} {toSymbol}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        Price Impact
                      </span>
                      <span
                        className={
                          impactPercent > 5
                            ? "text-red-500 font-semibold"
                            : impactPercent > 2
                              ? "text-yellow-500"
                              : "text-green-500"
                        }
                      >
                        {impactPercent.toFixed(2)}%
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        Min. Received
                      </span>
                      <span>
                        {minAmountOut} {toSymbol}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Fee</span>
                      <span>1%</span>
                    </div>
                  </div>
                )}

                {/* Impact Warning */}
                {impactPercent > 5 && (
                  <Alert variant="destructive" className="py-2">
                    <AlertTriangle className="h-3 w-3" />
                    <AlertDescription className="text-xs">
                      High price impact ({impactPercent.toFixed(1)}%). Reduce
                      trade size.
                    </AlertDescription>
                  </Alert>
                )}

                {/* Market Action Button */}
                {!address ? (
                  <Button className="w-full" size="lg" disabled>
                    Connect Wallet
                  </Button>
                ) : needsApproval ? (
                  <Button
                    className="w-full"
                    size="lg"
                    onClick={handleApprove}
                    disabled={isPending || isConfirming}
                  >
                    {(isPending || isConfirming) && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Approve {selectedTokenInfo?.symbol || "Token"}
                  </Button>
                ) : (
                  <Button
                    className="w-full"
                    size="lg"
                    onClick={handleMarketSwap}
                    disabled={isSwapDisabled}
                    variant={isBuying ? "default" : "destructive"}
                  >
                    {isPending || isConfirming ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : isBuying ? (
                      <TrendingUp className="mr-2 h-4 w-4" />
                    ) : (
                      <TrendingDown className="mr-2 h-4 w-4" />
                    )}
                    {isPending
                      ? "Confirming..."
                      : isConfirming
                        ? "Processing..."
                        : isBuying
                          ? `Buy ${selectedTokenInfo?.symbol || "Tokens"}`
                          : `Sell ${selectedTokenInfo?.symbol || "Tokens"}`}
                  </Button>
                )}
              </TabsContent>

              {/* ── LIMIT TAB ───────────────────────────────── */}
              <TabsContent value="limit" className="mt-3 space-y-3">
                {/* Trigger Price */}
                <div className="space-y-2">
                  <Label className="text-xs flex items-center gap-1">
                    <Target className="h-3 w-3" />
                    Trigger Price (G per token)
                  </Label>
                  <div className="flex gap-2 items-center">
                    <Input
                      type="number"
                      placeholder="0.000000"
                      value={limitPrice}
                      onChange={(e) => setLimitPrice(e.target.value)}
                      className="flex-1"
                    />
                    <Badge
                      variant="secondary"
                      className="text-xs px-2.5 py-1.5"
                    >
                      G
                    </Badge>
                  </div>
                  {pool?.price ? (
                    <div className="flex gap-1.5">
                      {(isBuying
                        ? [
                            { label: "-5%", mult: 0.95 },
                            { label: "-10%", mult: 0.9 },
                            { label: "-20%", mult: 0.8 },
                            { label: "Market", mult: 1.0 },
                          ]
                        : [
                            { label: "+5%", mult: 1.05 },
                            { label: "+10%", mult: 1.1 },
                            { label: "+20%", mult: 1.2 },
                            { label: "Market", mult: 1.0 },
                          ]
                      ).map((opt) => (
                        <Button
                          key={opt.label}
                          variant="outline"
                          size="sm"
                          className="flex-1 h-7 text-[11px]"
                          onClick={() =>
                            setLimitPrice(
                              (pool.price * opt.mult).toFixed(8)
                            )
                          }
                        >
                          {opt.label}
                        </Button>
                      ))}
                    </div>
                  ) : null}
                </div>

                {/* Amount Input */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <Label className="text-xs">
                      Amount ({isBuying ? "G to spend" : "Tokens to sell"})
                    </Label>
                    <button
                      className="text-muted-foreground hover:text-foreground transition-colors"
                      onClick={() => handleSetPercent(100)}
                    >
                      Bal: {fromBalance} {fromSymbol}
                    </button>
                  </div>
                  <div className="flex gap-2 items-center">
                    <Input
                      type="number"
                      placeholder="0.0"
                      value={fromAmount}
                      onChange={(e) => setFromAmount(e.target.value)}
                      className="text-lg font-semibold flex-1"
                    />
                    <Badge
                      variant="secondary"
                      className="text-xs px-2.5 py-1.5 shrink-0"
                    >
                      {fromSymbol}
                    </Badge>
                  </div>
                  <div className="flex gap-1.5">
                    {[25, 50, 75, 100].map((pct) => (
                      <Button
                        key={pct}
                        variant="outline"
                        size="sm"
                        className="flex-1 h-7 text-[11px]"
                        onClick={() => handleSetPercent(pct)}
                      >
                        {pct}%
                      </Button>
                    ))}
                  </div>
                </div>

                {/* Estimated Output */}
                {limitPrice &&
                  fromAmount &&
                  Number(limitPrice) > 0 &&
                  Number(fromAmount) > 0 && (
                    <div className="bg-muted/50 rounded-lg p-3 text-xs space-y-1">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">
                          Est. {isBuying ? "tokens" : "G"} when filled
                        </span>
                        <span className="font-semibold">
                          {isBuying
                            ? (
                                Number(fromAmount) / Number(limitPrice)
                              ).toFixed(4)
                            : (
                                Number(fromAmount) * Number(limitPrice)
                              ).toFixed(6)}{" "}
                          {toSymbol}
                        </span>
                      </div>
                      <div className="flex justify-between text-muted-foreground">
                        <span>Current price</span>
                        <span>{pool?.price.toFixed(6)} G</span>
                      </div>
                      <div className="flex justify-between text-muted-foreground">
                        <span>Diff from market</span>
                        <span
                          className={
                            Math.abs(
                              ((Number(limitPrice) - (pool?.price || 0)) /
                                (pool?.price || 1)) *
                                100
                            ) > 10
                              ? "text-yellow-500"
                              : ""
                          }
                        >
                          {pool?.price
                            ? (
                                ((Number(limitPrice) - pool.price) /
                                  pool.price) *
                                100
                              ).toFixed(1)
                            : "0"}
                          %
                        </span>
                      </div>
                    </div>
                  )}

                {/* Limit Info */}
                <div className="text-xs text-muted-foreground bg-muted/30 rounded-md p-2">
                  <Clock className="h-3 w-3 inline mr-1" />
                  {isBuying
                    ? "Your G will be escrowed. Order executes when price drops to your target."
                    : "Your tokens will be escrowed. Order executes when price rises to your target."}
                </div>

                {/* Limit Action Button */}
                {!address ? (
                  <Button className="w-full" size="lg" disabled>
                    Connect Wallet
                  </Button>
                ) : needsApproval ? (
                  <Button
                    className="w-full"
                    size="lg"
                    onClick={handleApprove}
                    disabled={isPending || isConfirming}
                  >
                    {(isPending || isConfirming) && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Approve {selectedTokenInfo?.symbol || "Token"}
                  </Button>
                ) : (
                  <Button
                    className="w-full"
                    size="lg"
                    onClick={handleLimitOrder}
                    disabled={isLimitDisabled}
                    variant={isBuying ? "default" : "destructive"}
                  >
                    {isPending || isConfirming ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Target className="mr-2 h-4 w-4" />
                    )}
                    {isPending
                      ? "Confirming..."
                      : isConfirming
                        ? "Processing..."
                        : `Place Limit ${isBuying ? "Buy" : "Sell"}`}
                  </Button>
                )}
              </TabsContent>
            </Tabs>

            {/* Success Banner */}
            {isSuccess && (
              <Alert className="border-green-500/50 bg-green-500/10 py-2">
                <TrendingUp className="h-4 w-4 text-green-500" />
                <AlertDescription className="text-xs">
                  {tradeMode === "market"
                    ? `${isBuying ? "Purchase" : "Sale"} completed!`
                    : "Limit order placed!"}
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>
      )}

      {/* ── Open Orders Card ───────────────────────────────────── */}
      {selectedToken && pool?.active && address && (
        <Card>
          <CardHeader className="py-3 px-4">
            <button
              className="flex items-center justify-between w-full"
              onClick={() => setShowOrders(!showOrders)}
            >
              <CardTitle className="text-sm flex items-center gap-2">
                <BookOpen className="h-4 w-4" />
                Orders
                {myActiveOrders.length > 0 && (
                  <Badge variant="secondary" className="text-[10px] px-1.5">
                    {myActiveOrders.length}
                  </Badge>
                )}
              </CardTitle>
              {showOrders ? (
                <ChevronUp className="h-4 w-4 text-muted-foreground" />
              ) : (
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              )}
            </button>
          </CardHeader>
          {showOrders && (
            <CardContent className="pt-0 px-4 pb-4 space-y-3">
              {/* My Orders */}
              {myActiveOrders.length > 0 && (
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">
                    My Orders
                  </Label>
                  {myActiveOrders.map((orderId) => (
                    <LimitOrderRow
                      key={orderId}
                      orderId={orderId}
                      isOwn={true}
                      tokenSymbol={selectedTokenInfo?.symbol || "TOKEN"}
                      onCancel={handleCancelOrder}
                      isCancelling={isPending || isConfirming}
                    />
                  ))}
                </div>
              )}

              {/* All Token Orders */}
              {tokenActiveOrders.length > 0 && (
                <>
                  <Separator />
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">
                      All Open Orders ({tokenActiveOrders.length})
                    </Label>
                    {tokenActiveOrders.slice(0, 10).map((orderId) => (
                      <LimitOrderRow
                        key={orderId}
                        orderId={orderId}
                        isOwn={myActiveOrders.includes(orderId)}
                        tokenSymbol={selectedTokenInfo?.symbol || "TOKEN"}
                        onCancel={handleCancelOrder}
                        isCancelling={isPending || isConfirming}
                      />
                    ))}
                    {tokenActiveOrders.length > 10 && (
                      <p className="text-xs text-muted-foreground text-center">
                        +{tokenActiveOrders.length - 10} more orders
                      </p>
                    )}
                  </div>
                </>
              )}

              {myActiveOrders.length === 0 &&
                tokenActiveOrders.length === 0 && (
                  <p className="text-xs text-muted-foreground text-center py-2">
                    No open orders for this token
                  </p>
                )}
            </CardContent>
          )}
        </Card>
      )}

      {/* ── Pool Details Card ──────────────────────────────────── */}
      {selectedToken && pool?.active && (
        <Card>
          <CardHeader className="py-3 px-4">
            <CardTitle className="text-sm flex items-center gap-2">
              <Droplets className="h-4 w-4" />
              Pool Details
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 px-4 pb-4">
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
              <div>
                <span className="text-muted-foreground">Token Reserve</span>
                <p className="font-semibold">
                  {pool.reserveTokenFormatted.toLocaleString()}{" "}
                  {selectedTokenInfo?.symbol}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">G Reserve</span>
                <p className="font-semibold">
                  {pool.reserveGFormatted.toLocaleString()} G
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">Total Volume</span>
                <p className="font-semibold">
                  {pool.volumeFormatted.toLocaleString()} G
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">Total Trades</span>
                <p className="font-semibold">{Number(pool.tradeCount)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── No Tokens Alert ────────────────────────────────────── */}
      {launchedTokens.length === 0 && (
        <Alert>
          <Info className="h-4 w-4" />
          <AlertDescription>
            No tokens available yet. Deploy a token via the Launchpad to start
            trading.
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
};

export default LaunchpadSwap;
