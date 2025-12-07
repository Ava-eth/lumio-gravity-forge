import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Clock, Gavel } from "lucide-react";
import { formatEther } from "viem";
import { useAuctionTimer } from "@/hooks/useAuctionTimer";
import { useReadContract } from "wagmi";
import { NFT_COLLECTION_ABI } from "@/config/contracts";
import { useWallet } from "@/hooks/useWallet";

interface MarketplaceAuctionCardProps {
  auction: any;
  onBidClick: (auction: any) => void;
  bidDialogOpen: boolean;
  selectedAuction: any;
  setBidDialogOpen: (open: boolean) => void;
  setSelectedAuction: (auction: any) => void;
  bidAmount: string;
  setBidAmount: (amount: string) => void;
  handlePlaceBid: () => void;
  isPending: boolean;
}

export function MarketplaceAuctionCard({
  auction,
  onBidClick,
  bidDialogOpen,
  selectedAuction,
  setBidDialogOpen,
  setSelectedAuction,
  bidAmount,
  setBidAmount,
  handlePlaceBid,
  isPending
}: MarketplaceAuctionCardProps) {
  const { address } = useWallet();
  const timeLeft = useAuctionTimer(auction.endTime);
  const isEnded = timeLeft === "Ended";
  const isOwner = address && auction.seller && address.toLowerCase() === auction.seller.toLowerCase();

  // Fetch royalty info - V2 uses startingPrice instead of minBid
  const { data: royaltyData } = useReadContract({
    address: auction.collection as `0x${string}`,
    abi: NFT_COLLECTION_ABI,
    functionName: 'royaltyInfo',
    args: auction.highestBid > 0n ? [auction.tokenId, auction.highestBid] : [auction.tokenId, auction.startingPrice],
  });

  // Calculate royalty percentage
  const royaltyAmount = royaltyData ? Number(royaltyData[1]) : 0;
  const bidValue = auction.highestBid > 0n ? Number(auction.highestBid) : Number(auction.startingPrice);
  const royaltyPercentage = bidValue > 0 ? ((royaltyAmount / bidValue) * 100).toFixed(2) : "0";

  return (
    <Card key={`auction-${auction.collection}-${auction.tokenId}`} className="overflow-hidden">
      <div className="aspect-square relative">
        {auction.metadata.image ? (
          <img 
            src={auction.metadata.image} 
            alt={auction.metadata.name}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-muted flex items-center justify-center">
            <Gavel className="w-12 h-12 text-muted-foreground" />
          </div>
        )}
        <div className="absolute top-2 right-2 flex flex-col gap-2">
          <span className="bg-primary text-primary-foreground px-2 py-1 rounded-md text-xs font-medium">
            Auction
          </span>
          {auction.isPrivate && (
            <span className="bg-yellow-500 text-yellow-950 px-2 py-1 rounded-md text-xs font-medium">
              Private
            </span>
          )}
          <span className={`${isEnded ? 'bg-destructive' : 'bg-secondary'} text-secondary-foreground px-2 py-1 rounded-md text-xs font-medium flex items-center gap-1`}>
            <Clock className="w-3 h-3" />
            {timeLeft}
          </span>
        </div>
      </div>
      <div className="p-4">
        <h3 className="font-semibold mb-1">
          {auction.metadata.name || `Token #${auction.tokenId}`}
        </h3>
        <p className="text-sm text-muted-foreground mb-3 line-clamp-2">
          {auction.metadata.description}
        </p>
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Starting Bid:</span>
            <span className="font-medium">{formatEther(auction.startingPrice)} G</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Current:</span>
            <span className="font-medium text-primary">
              {auction.highestBid > 0n ? formatEther(auction.highestBid) : '0'} G
            </span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Time Left:</span>
            <span className={`font-medium flex items-center gap-1 ${isEnded ? 'text-destructive' : ''}`}>
              <Clock className="w-3 h-3" />
              {timeLeft}
            </span>
          </div>
        </div>
        <Dialog open={bidDialogOpen && selectedAuction?.tokenId === auction.tokenId} onOpenChange={(open) => {
          setBidDialogOpen(open);
          if (!open) {
            setSelectedAuction(null);
            setBidAmount("");
          }
        }}>
          <DialogTrigger asChild>
            <Button 
              className="w-full mt-4" 
              size="sm"
              onClick={() => onBidClick(auction)}
              disabled={isEnded || isOwner}
            >
              <Gavel className="w-4 h-4 mr-2" />
              {isOwner ? "Your Auction" : isEnded ? "Auction Ended" : "Place Bid"}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Place Bid</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">
                  Starting bid: <span className="font-semibold">{formatEther(auction.startingPrice)} G</span>
                </p>
                {auction.highestBid > 0n && (
                  <p className="text-sm text-muted-foreground">
                    Current bid: <span className="font-semibold text-primary">{formatEther(auction.highestBid)} G</span>
                  </p>
                )}
                <p className="text-sm flex items-center gap-2">
                  <Clock className="w-4 h-4" />
                  Time left: <span className={`font-semibold ${isEnded ? 'text-destructive' : ''}`}>{timeLeft}</span>
                </p>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Your Bid (G)</label>
                <Input
                  type="number"
                  step="0.0001"
                  placeholder="Enter bid amount"
                  value={bidAmount}
                  onChange={(e) => setBidAmount(e.target.value)}
                />
              </div>
              
              {bidAmount && parseFloat(bidAmount) > 0 && (
                <div className="rounded-lg bg-muted p-4 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Your bid</span>
                    <span className="font-medium">{parseFloat(bidAmount).toFixed(4)} G</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Platform fee (2.5%)</span>
                    <span className="font-medium">{(parseFloat(bidAmount) * 0.025).toFixed(4)} G</span>
                  </div>
                  {parseFloat(royaltyPercentage) > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Collection royalty ({royaltyPercentage}%)</span>
                      <span className="font-medium">{(parseFloat(bidAmount) * (parseFloat(royaltyPercentage) / 100)).toFixed(4)} G</span>
                    </div>
                  )}
                  <div className="border-t pt-2 flex justify-between">
                    <span className="font-medium">Seller receives</span>
                    <span className="font-bold">
                      {(parseFloat(bidAmount) * (1 - 0.025 - (parseFloat(royaltyPercentage) / 100))).toFixed(4)} G
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">
                    If you win, the fees will be deducted from your bid and sent to platform & royalty receiver.
                  </p>
                </div>
              )}

              <Button 
                onClick={handlePlaceBid} 
                className="w-full"
                disabled={isPending || !bidAmount || isEnded}
              >
                {isPending ? "Placing Bid..." : "Confirm Bid"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </Card>
  );
}
