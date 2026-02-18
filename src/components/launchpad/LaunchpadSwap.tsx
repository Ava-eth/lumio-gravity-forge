import { useState, useEffect, useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt, useBalance } from "wagmi";
import { parseEther, formatEther, type Address } from "viem";
import { 
  Loader2, 
  ArrowDownUp, 
  Info, 
  AlertTriangle,
  RefreshCw,
  TrendingUp,
  Settings2
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { LAUNCHPAD_FACTORY_ADDRESS, LAUNCHPAD_FACTORY_ABI } from "@/hooks/useLaunchpadFactory";

// Minimal ERC20 ABI for balance + approve
const ERC20_ABI = [
  {
    inputs: [{ name: "account", type: "address" }],
    name: "balanceOf",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { name: "spender", type: "address" },
      { name: "value", type: "uint256" },
    ],
    name: "approve",
    outputs: [{ name: "", type: "bool" }],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { name: "owner", type: "address" },
      { name: "spender", type: "address" },
    ],
    name: "allowance",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "symbol",
    outputs: [{ name: "", type: "string" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "decimals",
    outputs: [{ name: "", type: "uint8" }],
    stateMutability: "view",
    type: "function",
  },
] as const;

interface TokenOption {
  address: string;
  symbol: string;
  name: string;
  isNative?: boolean;
}

// G token is native currency on Gravity Chain — represented as zero address
const G_TOKEN: TokenOption = {
  address: "0x0000000000000000000000000000000000000000",
  symbol: "G",
  name: "Gravity (Native)",
  isNative: true,
};

const LaunchpadSwap = () => {
  const { address } = useAccount();
  const { toast } = useToast();
  
  const [fromAmount, setFromAmount] = useState("");
  const [toAmount, setToAmount] = useState("");
  const [slippage, setSlippage] = useState(0.5);
  const [showSettings, setShowSettings] = useState(false);
  const [fromTokenAddr, setFromTokenAddr] = useState<string>(G_TOKEN.address);
  const [toTokenAddr, setToTokenAddr] = useState<string>("");
  const [launchedTokens, setLaunchedTokens] = useState<TokenOption[]>([]);
  const [needsApproval, setNeedsApproval] = useState(false);

  // Fetch launched tokens from Supabase
  useEffect(() => {
    const fetchTokens = async () => {
      const { data } = await supabase
        .from("launchpad_projects")
        .select("token_address, token_symbol, token_name")
        .eq("status", "launched")
        .not("token_address", "is", null);
      
      if (data) {
        const tokens: TokenOption[] = data
          .filter((p) => p.token_address)
          .map((p) => ({
            address: p.token_address!,
            symbol: p.token_symbol,
            name: p.token_name,
          }));
        setLaunchedTokens(tokens);
      }
    };
    fetchTokens();
  }, []);

  // All available tokens = G + launched tokens
  const availableTokens = useMemo(() => [G_TOKEN, ...launchedTokens], [launchedTokens]);

  const fromToken = useMemo(() => availableTokens.find((t) => t.address === fromTokenAddr) || null, [availableTokens, fromTokenAddr]);
  const toToken = useMemo(() => availableTokens.find((t) => t.address === toTokenAddr) || null, [availableTokens, toTokenAddr]);

  // Native G balance
  const { data: nativeBalance } = useBalance({ address });

  // ERC20 balance for fromToken (if not native)
  const { data: erc20Balance } = useReadContract({
    address: fromToken && !fromToken.isNative ? (fromTokenAddr as Address) : undefined,
    abi: ERC20_ABI,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: { enabled: !!address && !!fromToken && !fromToken.isNative },
  });

  // ERC20 allowance for fromToken (if not native)
  const { data: allowance } = useReadContract({
    address: fromToken && !fromToken.isNative ? (fromTokenAddr as Address) : undefined,
    abi: ERC20_ABI,
    functionName: "allowance",
    args: address ? [address, LAUNCHPAD_FACTORY_ADDRESS] : undefined,
    query: { enabled: !!address && !!fromToken && !fromToken.isNative },
  });

  // Check approval need whenever fromAmount or allowance changes
  useEffect(() => {
    if (!fromToken || fromToken.isNative || !fromAmount || !allowance) {
      setNeedsApproval(false);
      return;
    }
    try {
      const needed = parseEther(fromAmount);
      setNeedsApproval((allowance as bigint) < needed);
    } catch {
      setNeedsApproval(false);
    }
  }, [fromAmount, allowance, fromToken]);

  const displayBalance = useMemo(() => {
    if (!fromToken) return "0";
    if (fromToken.isNative) {
      return nativeBalance ? Number(formatEther(nativeBalance.value)).toFixed(4) : "0";
    }
    return erc20Balance ? Number(formatEther(erc20Balance as bigint)).toFixed(4) : "0";
  }, [fromToken, nativeBalance, erc20Balance]);

  // Write contract hooks
  const { writeContractAsync, isPending } = useWriteContract();
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash: txHash });

  const handleApprove = async () => {
    if (!fromToken || fromToken.isNative || !fromAmount) return;
    try {
      const hash = await writeContractAsync({
        address: fromTokenAddr as Address,
        abi: ERC20_ABI,
        functionName: "approve",
        args: [LAUNCHPAD_FACTORY_ADDRESS, parseEther(fromAmount)],
      } as any);
      setTxHash(hash);
      toast({ title: "Approval submitted", description: "Waiting for confirmation..." });
    } catch (err: any) {
      toast({
        title: "Approval failed",
        description: err.shortMessage || err.message || "An error occurred",
        variant: "destructive",
      });
    }
  };

  const handleSwap = async () => {
    if (!address || !fromToken || !toToken || !fromAmount) {
      toast({
        title: "Invalid Input",
        description: "Please select tokens and enter an amount",
        variant: "destructive",
      });
      return;
    }

    try {
      const minOut = toAmount
        ? (Number(toAmount) * (1 - slippage / 100)).toString()
        : "0";

      const hash = await writeContractAsync({
        address: LAUNCHPAD_FACTORY_ADDRESS,
        abi: LAUNCHPAD_FACTORY_ABI,
        functionName: "swap",
        args: [
          fromTokenAddr as Address,
          toTokenAddr as Address,
          parseEther(fromAmount),
          parseEther(minOut),
        ],
      } as any);

      setTxHash(hash);
      toast({ title: "Swap submitted", description: "Waiting for confirmation..." });
    } catch (err: any) {
      toast({
        title: "Swap failed",
        description: err.shortMessage || err.message || "An error occurred",
        variant: "destructive",
      });
    }
  };

  const handleFlipTokens = () => {
    const tempAddr = fromTokenAddr;
    setFromTokenAddr(toTokenAddr);
    setToTokenAddr(tempAddr);
    setFromAmount(toAmount);
    setToAmount(fromAmount);
  };

  const calculateOutput = (inputAmount: string) => {
    if (!inputAmount || isNaN(Number(inputAmount))) {
      setToAmount("");
      return;
    }
    // Contract uses 0.3% fee on a simplified 1:1 rate
    const fee = Number(inputAmount) * 0.003;
    setToAmount((Number(inputAmount) - fee).toFixed(6));
  };

  const slippageOptions = [0.1, 0.5, 1.0, 3.0];

  return (
    <div className="max-w-md mx-auto">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <ArrowDownUp className="h-5 w-5" />
                Swap
              </CardTitle>
              <CardDescription>
                Trade launchpad tokens instantly
              </CardDescription>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setShowSettings(!showSettings)}
            >
              <Settings2 className="h-5 w-5" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Settings Panel */}
          {showSettings && (
            <div className="bg-muted rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between">
                <Label>Slippage Tolerance</Label>
                <Badge variant="secondary">{slippage}%</Badge>
              </div>
              <div className="flex gap-2">
                {slippageOptions.map((option) => (
                  <Button
                    key={option}
                    variant={slippage === option ? "default" : "outline"}
                    size="sm"
                    onClick={() => setSlippage(option)}
                  >
                    {option}%
                  </Button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  step="0.1"
                  placeholder="Custom"
                  className="w-24"
                  onChange={(e) => setSlippage(Number(e.target.value))}
                />
                <span className="text-sm text-muted-foreground">%</span>
              </div>
            </div>
          )}

          {/* From Token */}
          <div className="bg-muted rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <Label>You Pay</Label>
              {fromToken && (
                <span className="text-xs text-muted-foreground">
                  Balance: {displayBalance} {fromToken.symbol}
                </span>
              )}
            </div>
            <div className="flex gap-3">
              <Input
                type="number"
                placeholder="0.0"
                value={fromAmount}
                onChange={(e) => {
                  setFromAmount(e.target.value);
                  calculateOutput(e.target.value);
                }}
                className="text-xl font-semibold"
              />
              <Select
                value={fromTokenAddr}
                onValueChange={(value) => {
                  setFromTokenAddr(value);
                  if (value === toTokenAddr) setToTokenAddr("");
                }}
              >
                <SelectTrigger className="w-32">
                  <SelectValue placeholder="Select" />
                </SelectTrigger>
                <SelectContent>
                  {availableTokens.map((token) => (
                    <SelectItem key={token.address} value={token.address}>
                      {token.symbol}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex gap-2">
              {[25, 50, 75, 100].map((percent) => (
                <Button
                  key={percent}
                  variant="outline"
                  size="sm"
                  className="flex-1 text-xs"
                  onClick={() => {
                    const amount = (Number(displayBalance) * percent / 100).toFixed(4);
                    setFromAmount(amount);
                    calculateOutput(amount);
                  }}
                >
                  {percent}%
                </Button>
              ))}
            </div>
          </div>

          {/* Swap Direction Button */}
          <div className="flex justify-center -my-2 relative z-10">
            <Button
              variant="outline"
              size="icon"
              className="rounded-full bg-background border-2"
              onClick={handleFlipTokens}
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>

          {/* To Token */}
          <div className="bg-muted rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <Label>You Receive</Label>
            </div>
            <div className="flex gap-3">
              <Input
                type="number"
                placeholder="0.0"
                value={toAmount}
                readOnly
                className="text-xl font-semibold bg-transparent"
              />
              <Select
                value={toTokenAddr}
                onValueChange={(value) => {
                  setToTokenAddr(value);
                  if (value === fromTokenAddr) setFromTokenAddr("");
                }}
              >
                <SelectTrigger className="w-32">
                  <SelectValue placeholder="Select" />
                </SelectTrigger>
                <SelectContent>
                  {availableTokens
                    .filter((t) => t.address !== fromTokenAddr)
                    .map((token) => (
                      <SelectItem key={token.address} value={token.address}>
                        {token.symbol}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Price Info */}
          {fromToken && toToken && fromAmount && (
            <div className="bg-muted/50 rounded-lg p-3 space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Rate</span>
                <span>1 {fromToken.symbol} ≈ 1 {toToken.symbol} (simplified)</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Slippage</span>
                <span>{slippage}%</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Min. Received</span>
                <span>{(Number(toAmount) * (1 - slippage / 100)).toFixed(6)} {toToken.symbol}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Platform Fee</span>
                <span>0.3%</span>
              </div>
            </div>
          )}

          {/* Warnings */}
          {slippage > 2 && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                High slippage may result in an unfavorable trade
              </AlertDescription>
            </Alert>
          )}

          {!toToken && (
            <Alert>
              <Info className="h-4 w-4" />
              <AlertDescription>
                Select a token to swap. Only tokens launched via the Launchpad are available.
              </AlertDescription>
            </Alert>
          )}

          {launchedTokens.length === 0 && (
            <Alert>
              <Info className="h-4 w-4" />
              <AlertDescription>
                No launched tokens available yet. Tokens will appear here once projects are launched.
              </AlertDescription>
            </Alert>
          )}

          {/* Approval / Swap Buttons */}
          {needsApproval && fromToken && !fromToken.isNative ? (
            <Button
              className="w-full"
              size="lg"
              onClick={handleApprove}
              disabled={isPending || isConfirming}
            >
              {isPending || isConfirming ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Approving...
                </>
              ) : (
                `Approve ${fromToken.symbol}`
              )}
            </Button>
          ) : (
            <Button
              className="w-full"
              size="lg"
              onClick={handleSwap}
              disabled={!address || !fromToken || !toToken || !fromAmount || isPending || isConfirming}
            >
              {!address ? (
                "Connect Wallet"
              ) : !fromToken || !toToken ? (
                "Select Tokens"
              ) : !fromAmount ? (
                "Enter Amount"
              ) : isPending || isConfirming ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {isPending ? "Confirm in Wallet..." : "Swapping..."}
                </>
              ) : (
                <>
                  <ArrowDownUp className="mr-2 h-4 w-4" />
                  Swap
                </>
              )}
            </Button>
          )}

          {isSuccess && (
            <Alert className="border-accent bg-accent/10">
              <TrendingUp className="h-4 w-4 text-accent" />
              <AlertDescription>
                Swap completed successfully!
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Recent Trades */}
      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="text-lg">Recent Trades</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center text-muted-foreground py-8">
            No recent trades yet
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default LaunchpadSwap;
