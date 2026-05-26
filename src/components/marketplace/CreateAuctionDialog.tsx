import { useState, useEffect } from "react";
import { useAccount, useWaitForTransactionReceipt, useWriteContract, useReadContract, useSwitchChain } from "wagmi";
import { parseEther, formatEther } from "viem";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Loader2, Gavel, Clock, Lock } from "lucide-react";
import { getOpenMarketConfigForChain } from "@/config/contracts";
import { monadChain, gravityChain } from "@/config/chains";
import { toast } from "sonner";

interface CreateAuctionDialogProps {
  nftAddress: string;
  tokenId: string;
  isERC1155?: boolean;
  userBalance?: bigint;
  /** Chain the NFT lives on. Defaults to the wallet's connected chain. */
  chainId?: number;
  children?: React.ReactNode;
}

export function CreateAuctionDialog({
  nftAddress,
  tokenId,
  isERC1155 = false,
  userBalance = 1n,
  chainId,
  children,
}: CreateAuctionDialogProps) {
  const { address, chain } = useAccount();
  const { switchChainAsync } = useSwitchChain();
  const [open, setOpen] = useState(false);
  const [minBid, setMinBid] = useState("");
  const [amount, setAmount] = useState("1");
  const [duration, setDuration] = useState("3"); // days
  const [isPrivate, setIsPrivate] = useState(false);
  const [allowedBidder, setAllowedBidder] = useState("");

  const targetChainId = chainId ?? chain?.id ?? gravityChain.id;
  const activeOpenMarket = getOpenMarketConfigForChain(targetChainId);
  const currencySymbol =
    targetChainId === 8453 ? 'ETH' : targetChainId === monadChain.id ? 'MON' : 'G';

  const { writeContract, data: hash, error, isPending } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  // Read listing fee dynamically from the active marketplace
  const { data: listingFeeData } = useReadContract({
    address: activeOpenMarket.address as `0x${string}`,
    abi: activeOpenMarket.abi,
    functionName: 'LISTING_FEE',
    chainId: targetChainId,
  } as any);
  const listingFee = (listingFeeData as bigint) ?? parseEther("5");

  const handleCreateAuction = async () => {
    if (!minBid || !amount) return;
    try {
      // Ensure wallet is on the right chain (Monad vs Gravity) before simulation
      if (chain?.id !== targetChainId) {
        await switchChainAsync({ chainId: targetChainId });
      }

      const minBidAmount = parseEther(minBid);
      const durationInSeconds = BigInt(parseInt(duration) * 24 * 60 * 60);

      writeContract({
        address: activeOpenMarket.address as `0x${string}`,
        abi: activeOpenMarket.abi,
        functionName: "createAuction",
        args: [
          nftAddress as `0x${string}`,
          BigInt(tokenId),
          "0x0000000000000000000000000000000000000000" as `0x${string}`,
          minBidAmount,
          durationInSeconds,
          BigInt(amount),
        ],
        value: listingFee,
        chainId: targetChainId,
      } as any);
    } catch (e: any) {
      toast.error(e?.shortMessage || e?.message || 'Failed to create auction');
    }
  };

  useEffect(() => {
    if (isSuccess) {
      const t = setTimeout(() => {
        setOpen(false);
        setMinBid("");
        setAmount("1");
      }, 2000);
      return () => clearTimeout(t);
    }
  }, [isSuccess]);


  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {children || (
          <Button variant="outline" className="w-full gap-2">
            <Gavel className="w-4 h-4" />
            Create Auction
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Create Auction</DialogTitle>
          <DialogDescription>
            Set your minimum bid and auction duration. A 5 {currencySymbol} listing fee is required.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Minimum Bid */}
          <div className="space-y-2">
            <Label htmlFor="minBid">Minimum Bid</Label>
            <div className="flex gap-2">
              <Input
                id="minBid"
                type="number"
                step="0.001"
                placeholder="0.0"
                value={minBid}
                onChange={(e) => setMinBid(e.target.value)}
                className="flex-1"
              />
              <Badge variant="outline" className="flex items-center px-3">
                {currencySymbol}
              </Badge>
            </div>
          </div>

          {/* Amount (for ERC1155) */}
          {isERC1155 && (
            <div className="space-y-2">
              <Label htmlFor="amount">
                Amount to Auction
                <span className="ml-2 text-xs text-muted-foreground">
                  (You own: {userBalance.toString()})
                </span>
              </Label>
              <Input
                id="amount"
                type="number"
                min="1"
                max={userBalance.toString()}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
          )}

          {/* Duration */}
          <div className="space-y-2">
            <Label htmlFor="duration" className="flex items-center gap-2">
              <Clock className="w-4 h-4" />
              Auction Duration
            </Label>
            <Select value={duration} onValueChange={setDuration}>
              <SelectTrigger id="duration">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">1 Day</SelectItem>
                <SelectItem value="2">2 Days</SelectItem>
                <SelectItem value="3">3 Days</SelectItem>
                <SelectItem value="5">5 Days</SelectItem>
                <SelectItem value="7">7 Days</SelectItem>
                <SelectItem value="14">14 Days</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Auction will end at: {new Date(Date.now() + parseInt(duration) * 24 * 60 * 60 * 1000).toLocaleString()}
            </p>
          </div>

          {/* Private Auction */}
          <div className="flex items-center justify-between space-x-2 rounded-lg border p-4">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4" />
              <div>
                <Label htmlFor="private" className="text-sm font-medium">
                  Private Auction
                </Label>
                <p className="text-xs text-muted-foreground">
                  Only allow specific bidder
                </p>
              </div>
            </div>
            <Switch
              id="private"
              checked={isPrivate}
              onCheckedChange={setIsPrivate}
            />
          </div>

          {/* Allowed Bidder */}
          {isPrivate && (
            <div className="space-y-2">
              <Label htmlFor="bidder">Allowed Bidder Address</Label>
              <Input
                id="bidder"
                placeholder="0x..."
                value={allowedBidder}
                onChange={(e) => setAllowedBidder(e.target.value)}
              />
            </div>
          )}

          {/* Info */}
          <Alert>
            <AlertDescription className="text-xs space-y-2">
              <div className="flex justify-between">
                <span>Listing Fee:</span>
                <span className="font-mono">{formatEther(listingFee)} {currencySymbol}</span>
              </div>
              <div className="flex justify-between">
                <span>Marketplace Fee (on sale):</span>
                <span className="font-mono">10%</span>
              </div>
              <p className="pt-2 border-t">
                💡 NFT will be held in escrow until auction ends. Highest bidder wins!
              </p>
            </AlertDescription>
          </Alert>

          {/* Error */}
          {error && (
            <Alert variant="destructive">
              <AlertDescription className="text-xs">
                {error.message}
              </AlertDescription>
            </Alert>
          )}

          {/* Success */}
          {isSuccess && (
            <Alert>
              <AlertDescription className="text-xs text-green-600">
                ✅ Auction created successfully!
              </AlertDescription>
            </Alert>
          )}
        </div>

        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setOpen(false)} className="flex-1">
            Cancel
          </Button>
          <Button 
            onClick={handleCreateAuction} 
            disabled={!minBid || !amount || isPending || isConfirming || isSuccess}
            className="flex-1 gap-2"
          >
            {isPending || isConfirming ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {isPending ? "Confirm..." : "Creating..."}
              </>
            ) : (
              <>
                <Gavel className="w-4 h-4" />
                Create Auction
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
