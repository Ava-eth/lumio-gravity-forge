import { useState } from "react";
import { useAccount, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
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
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Loader2, Gavel, AlertTriangle, TrendingUp } from "lucide-react";
import { OPEN_MARKET_CONFIG } from "@/config/contracts";

interface PlaceBidDialogProps {
  auctionId: bigint;
  currentBid: bigint;
  minBid: bigint;
  endTime: bigint;
  isEnded?: boolean;
  children?: React.ReactNode;
}

export function PlaceBidDialog({ 
  auctionId,
  currentBid,
  minBid,
  endTime,
  isEnded = false,
  children 
}: PlaceBidDialogProps) {
  const { address } = useAccount();
  const [open, setOpen] = useState(false);
  const [bidAmount, setBidAmount] = useState("");

  const { writeContract, data: hash, error, isPending } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  // Calculate minimum valid bid
  const minimumBid = currentBid > 0n ? currentBid : minBid;
  const minimumBidFormatted = formatEther(minimumBid);

  // Calculate time remaining
  const now = BigInt(Math.floor(Date.now() / 1000));
  const timeRemaining = Number(endTime) - Number(now);
  const hoursRemaining = Math.floor(timeRemaining / 3600);
  const minutesRemaining = Math.floor((timeRemaining % 3600) / 60);

  const handlePlaceBid = async () => {
    if (!bidAmount) return;

    const bidAmountWei = parseEther(bidAmount);
    
    // Validate bid
    if (bidAmountWei <= minimumBid) {
      alert(`Bid must be higher than ${minimumBidFormatted} G`);
      return;
    }

    writeContract({
      address: OPEN_MARKET_CONFIG.address as `0x${string}`,
      abi: OPEN_MARKET_CONFIG.abi,
      functionName: "placeBid",
      args: [auctionId],
      value: bidAmountWei,
    } as any);
  };

  if (isSuccess) {
    setTimeout(() => {
      setOpen(false);
      setBidAmount("");
    }, 2000);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {children || (
          <Button 
            variant="default" 
            className="w-full gap-2"
            disabled={isEnded || timeRemaining <= 0}
          >
            <Gavel className="w-4 h-4" />
            Place Bid
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[450px]">
        <DialogHeader>
          <DialogTitle>Place Bid</DialogTitle>
          <DialogDescription>
            Enter your bid amount. Your funds will be held in escrow.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Time Remaining */}
          <Alert>
            <AlertDescription className="flex items-center justify-between text-sm">
              <span>Time Remaining:</span>
              <Badge variant={timeRemaining < 3600 ? "destructive" : "outline"}>
                {timeRemaining > 0 ? (
                  `${hoursRemaining}h ${minutesRemaining}m`
                ) : (
                  "Ended"
                )}
              </Badge>
            </AlertDescription>
          </Alert>

          {/* Current/Minimum Bid */}
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">
                {currentBid > 0n ? "Current Bid:" : "Minimum Bid:"}
              </span>
              <span className="font-mono font-semibold">
                {minimumBidFormatted} G
              </span>
            </div>
          </div>

          {/* Bid Amount Input */}
          <div className="space-y-2">
            <Label htmlFor="bidAmount" className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4" />
              Your Bid Amount
            </Label>
            <div className="flex gap-2">
              <Input
                id="bidAmount"
                type="number"
                step="0.001"
                placeholder={`> ${minimumBidFormatted}`}
                value={bidAmount}
                onChange={(e) => setBidAmount(e.target.value)}
                className="flex-1"
              />
              <Badge variant="outline" className="flex items-center px-3">
                G
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Must be higher than current/minimum bid
            </p>
          </div>

          {/* Quick Bid Buttons */}
          <div className="grid grid-cols-3 gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const suggested = Number(minimumBidFormatted) * 1.05;
                setBidAmount(suggested.toFixed(4));
              }}
            >
              +5%
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const suggested = Number(minimumBidFormatted) * 1.10;
                setBidAmount(suggested.toFixed(4));
              }}
            >
              +10%
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const suggested = Number(minimumBidFormatted) * 1.25;
                setBidAmount(suggested.toFixed(4));
              }}
            >
              +25%
            </Button>
          </div>

          {/* Warning */}
          <Alert>
            <AlertTriangle className="w-4 h-4" />
            <AlertDescription className="text-xs space-y-2">
              <p>⚠️ Important Information:</p>
              <ul className="list-disc list-inside space-y-1">
                <li>Your bid amount will be held in escrow</li>
                <li>If outbid, your funds will be automatically refunded</li>
                <li>If you win, NFT will be transferred after auction ends</li>
                <li>Marketplace fee (10%) applies on winning bid</li>
              </ul>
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
                ✅ Bid placed successfully! Good luck!
              </AlertDescription>
            </Alert>
          )}
        </div>

        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setOpen(false)} className="flex-1">
            Cancel
          </Button>
          <Button 
            onClick={handlePlaceBid} 
            disabled={!bidAmount || isPending || isConfirming || isSuccess || timeRemaining <= 0}
            className="flex-1 gap-2"
          >
            {isPending || isConfirming ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {isPending ? "Confirm..." : "Placing..."}
              </>
            ) : (
              <>
                <Gavel className="w-4 h-4" />
                Place Bid
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
