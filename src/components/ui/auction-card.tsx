import { useState, useEffect } from "react";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Clock, Gavel, User } from "lucide-react";
import { useMarketplace, type Auction } from "@/hooks/useMarketplace";
import { useWallet } from "@/hooks/useWallet";

interface AuctionCardProps {
  auction: Auction;
}

export function AuctionCard({ auction }: AuctionCardProps) {
  const { placeBid, endAuction, isPending } = useMarketplace();
  const { isConnected, address } = useWallet();
  const [bidAmount, setBidAmount] = useState("");
  const [timeLeft, setTimeLeft] = useState<string>("");

  useEffect(() => {
    const updateTimer = () => {
      const now = Math.floor(Date.now() / 1000);
      const endTime = Number(auction.endTime);
      const timeDiff = endTime - now;

      if (timeDiff <= 0) {
        setTimeLeft("Auction ended");
        return;
      }

      const days = Math.floor(timeDiff / 86400);
      const hours = Math.floor((timeDiff % 86400) / 3600);
      const minutes = Math.floor((timeDiff % 3600) / 60);
      const seconds = timeDiff % 60;

      if (days > 0) {
        setTimeLeft(`${days}d ${hours}h ${minutes}m`);
      } else if (hours > 0) {
        setTimeLeft(`${hours}h ${minutes}m ${seconds}s`);
      } else {
        setTimeLeft(`${minutes}m ${seconds}s`);
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [auction.endTime]);

  const handlePlaceBid = () => {
    const currentPrice = Number(auction.highestBid) / 1e18;
    if (!bidAmount || parseFloat(bidAmount) <= currentPrice) {
      return;
    }
    placeBid(auction.auctionId, bidAmount);
    setBidAmount("");
  };

  const handleEndAuction = () => {
    endAuction(auction.auctionId);
  };

  const canEndAuction = () => {
    const now = Math.floor(Date.now() / 1000);
    return Number(auction.endTime) <= now && !auction.ended;
  };

  const isOwner = address?.toLowerCase() === auction.seller.toLowerCase();
  const currentPrice = (Number(auction.highestBid) / 1e18).toFixed(4);
  const reservePrice = (Number(auction.reservePrice) / 1e18).toFixed(4);

  return (
    <Card className="overflow-hidden hover:shadow-lg transition-shadow">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <Badge variant="secondary" className="flex items-center gap-1">
            <Gavel className="w-3 h-3" />
            Auction #{auction.auctionId.toString()}
          </Badge>
          <Badge variant={timeLeft === "Auction ended" ? "destructive" : "default"}>
            <Clock className="w-3 h-3 mr-1" />
            {timeLeft}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="aspect-square bg-muted rounded-lg flex items-center justify-center">
          <span className="text-muted-foreground">NFT #{auction.tokenId.toString()}</span>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Current Bid</span>
            <span className="font-medium">{currentPrice} G</span>
          </div>
          
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Reserve Price</span>
            <span className="font-medium">{reservePrice} G</span>
          </div>

          {auction.highestBidder !== "0x0000000000000000000000000000000000000000" && (
            <div className="flex items-center gap-2 text-sm">
              <User className="w-3 h-3" />
              <span className="text-muted-foreground">
                {auction.highestBidder.slice(0, 6)}...{auction.highestBidder.slice(-4)}
              </span>
            </div>
          )}
        </div>
      </CardContent>

      <CardFooter className="pt-0 space-y-3">
        {!auction.ended && timeLeft !== "Auction ended" && isConnected && !isOwner && (
          <div className="w-full space-y-2">
            <div className="flex gap-2">
              <Input
                type="number"
                placeholder={`Min ${(parseFloat(currentPrice) + 0.01).toFixed(3)} G`}
                value={bidAmount}
                onChange={(e) => setBidAmount(e.target.value)}
                min={parseFloat(currentPrice) + 0.01}
                step="0.01"
              />
              <Button 
                onClick={handlePlaceBid}
                disabled={!bidAmount || parseFloat(bidAmount) <= parseFloat(currentPrice) || isPending}
                className="shrink-0"
              >
                {isPending ? "Bidding..." : "Bid"}
              </Button>
            </div>
          </div>
        )}

        {canEndAuction() && (
          <Button 
            onClick={handleEndAuction}
            disabled={isPending}
            variant="outline"
            className="w-full"
          >
            {isPending ? "Ending..." : "End Auction"}
          </Button>
        )}

        {!isConnected && (
          <Button disabled variant="outline" className="w-full">
            Connect Wallet to Bid
          </Button>
        )}

        {isOwner && !auction.ended && (
          <div className="text-center text-sm text-muted-foreground">
            You are the seller of this auction
          </div>
        )}
      </CardFooter>
    </Card>
  );
}