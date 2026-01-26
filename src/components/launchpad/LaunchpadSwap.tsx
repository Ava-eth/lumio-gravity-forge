import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAccount, useWriteContract, useWaitForTransactionReceipt, useReadContract } from "wagmi";
import { parseEther, formatEther } from "viem";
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
import { cn } from "@/lib/utils";

interface TokenInfo {
  address: string;
  symbol: string;
  name: string;
  balance: string;
  decimals: number;
  logo?: string;
}

const LaunchpadSwap = () => {
  const { address } = useAccount();
  const { toast } = useToast();
  
  const [fromAmount, setFromAmount] = useState("");
  const [toAmount, setToAmount] = useState("");
  const [slippage, setSlippage] = useState(0.5);
  const [showSettings, setShowSettings] = useState(false);
  
  // Mock tokens for UI - will be replaced with actual launched tokens
  const [fromToken, setFromToken] = useState<TokenInfo | null>({
    address: "0x0000000000000000000000000000000000000000",
    symbol: "G",
    name: "Gravity",
    balance: "100.0",
    decimals: 18,
  });
  
  const [toToken, setToToken] = useState<TokenInfo | null>(null);

  // Mock available tokens (launched via launchpad)
  const availableTokens: TokenInfo[] = [
    {
      address: "0x0000000000000000000000000000000000000000",
      symbol: "G",
      name: "Gravity",
      balance: "100.0",
      decimals: 18,
    },
  ];

  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const handleSwap = async () => {
    if (!address || !fromToken || !toToken || !fromAmount) {
      toast({
        title: "Invalid Input",
        description: "Please select tokens and enter an amount",
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "Swap Initiated",
      description: "Please confirm the transaction in your wallet",
    });
    // TODO: Integrate with LAUNCHPAD_FACTORY_CONFIG swap function
  };

  const handleFlipTokens = () => {
    const temp = fromToken;
    setFromToken(toToken);
    setToToken(temp);
    setFromAmount(toAmount);
    setToAmount(fromAmount);
  };

  const calculateOutput = (inputAmount: string) => {
    if (!inputAmount || isNaN(Number(inputAmount))) {
      setToAmount("");
      return;
    }
    // Mock calculation - will be replaced with actual price from contract
    const mockRate = 1000; // 1 G = 1000 tokens
    setToAmount((Number(inputAmount) * mockRate).toFixed(2));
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
                  Balance: {fromToken.balance} {fromToken.symbol}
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
                value={fromToken?.address || ""}
                onValueChange={(value) => {
                  const token = availableTokens.find(t => t.address === value);
                  setFromToken(token || null);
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
                    if (fromToken) {
                      const amount = (Number(fromToken.balance) * percent / 100).toFixed(4);
                      setFromAmount(amount);
                      calculateOutput(amount);
                    }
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
              {toToken && (
                <span className="text-xs text-muted-foreground">
                  Balance: {toToken.balance} {toToken.symbol}
                </span>
              )}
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
                value={toToken?.address || ""}
                onValueChange={(value) => {
                  const token = availableTokens.find(t => t.address === value);
                  setToToken(token || null);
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
          </div>

          {/* Price Info */}
          {fromToken && toToken && fromAmount && (
            <div className="bg-muted/50 rounded-lg p-3 space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Rate</span>
                <span>1 {fromToken.symbol} = 1000 {toToken.symbol}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Slippage</span>
                <span>{slippage}%</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Min. Received</span>
                <span>{(Number(toAmount) * (1 - slippage / 100)).toFixed(2)} {toToken.symbol}</span>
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

          {/* Swap Button */}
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

          {isSuccess && (
            <Alert className="border-green-500 bg-green-500/10">
              <TrendingUp className="h-4 w-4 text-green-500" />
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
