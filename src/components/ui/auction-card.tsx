import { useState, useEffect } from "react";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Clock, Gavel, User } from "lucide-react";
import { useMarketplace } from "@/hooks/useMarketplace";
import { useWallet } from "@/hooks/useWallet";
import type { Auction } from "@/hooks/useMarketplaceListings";

interface AuctionCardProps {
  auction: Auction;
  collectionAddress: string;
}

export function AuctionCard({ auction, collectionAddress }: AuctionCardProps) {
  const { placeBid, endAuction, cancelAuction, isPending } = useMarketplace();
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
    const currentBid = Number(auction.highestBid) / 1e18;
    // V2 uses startingPrice instead of minBid
    const startingPrice = Number(auction.startingPrice) / 1e18;
    const requiredBid = auction.highestBid > 0n ? currentBid : startingPrice;
    
    if (!bidAmount || parseFloat(bidAmount) <= requiredBid) {
      return;
    }
    
    const bidInWei = BigInt(Math.floor(parseFloat(bidAmount) * 1e18));
    placeBid(collectionAddress, auction.tokenId, bidInWei);
    setBidAmount("");
  };

  const handleEndAuction = () => {
    endAuction(collectionAddress, auction.tokenId);
  };

  const handleCancelAuction = () => {
    cancelAuction(collectionAddress, auction.tokenId);
  };

  const canEndAuction = () => {
    const now = Math.floor(Date.now() / 1000);
    return Number(auction.endTime) <= now && auction.active;
  };

  const canCancel = auction.highestBid === 0n && auction.active;
  const isOwner = address?.toLowerCase() === auction.seller.toLowerCase();
  const currentBid = (Number(auction.highestBid) / 1e18).toFixed(4);
  // V2 uses startingPrice instead of minBid
  const startingBidAmount = (Number(auction.startingPrice) / 1e18).toFixed(4);

  return (
    <Card className="overflow-hidden hover:shadow-lg transition-shadow">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <Badge variant="secondary" className="flex items-center gap-1">
            <Gavel className="w-3 h-3" />
            Token #{auction.tokenId.toString()}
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
            <span className="text-muted-foreground">
              {auction.highestBid > 0n ? "Current Bid" : "Starting Bid"}
            </span>
            <span className="font-medium">
              {auction.highestBid > 0n ? currentBid : startingBidAmount} G
            </span>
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

      <CardFooter className="pt-0 flex-col gap-2">
        {auction.active && timeLeft !== "Auction ended" && isConnected && !isOwner && (
          <div className="w-full space-y-2">
            <div className="flex gap-2">
              <Input
                type="number"
                placeholder={`Min ${auction.highestBid > 0n ? (parseFloat(currentBid) + 0.01).toFixed(3) : startingBidAmount} G`}
                value={bidAmount}
                onChange={(e) => setBidAmount(e.target.value)}
                step="0.01"
              />
              <Button 
                onClick={handlePlaceBid}
                disabled={isPending}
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

        {isOwner && canCancel && (
          <Button 
            onClick={handleCancelAuction}
            disabled={isPending}
            variant="destructive"
            className="w-full"
          >
            {isPending ? "Cancelling..." : "Cancel Auction"}
          </Button>
        )}

        {!isConnected && (
          <Button disabled variant="outline" className="w-full">
            Connect Wallet to Bid
          </Button>
        )}

        {isOwner && auction.active && (
          <div className="text-center text-sm text-muted-foreground">
            You are the seller of this auction
          </div>
        )}
      </CardFooter>
    </Card>
  );
}
