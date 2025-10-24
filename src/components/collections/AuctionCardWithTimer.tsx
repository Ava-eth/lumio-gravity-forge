import { useState } from "react";
import { Clock, Gavel } from "lucide-react";
import { formatEther } from "viem";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAuctionTimer } from "@/hooks/useAuctionTimer";

interface AuctionCardWithTimerProps {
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

export function AuctionCardWithTimer({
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
}: AuctionCardWithTimerProps) {
  const timeLeft = useAuctionTimer(auction.endTime);
  const isEnded = timeLeft === "Ended";

  return (
    <div
      key={`${auction.collection}-${auction.tokenId.toString()}`}
      className="border border-border rounded-2xl overflow-hidden hover:shadow-lg transition-transform transform hover:scale-[1.02] bg-card"
    >
      <div className="relative">
        <img 
          src={auction.metadata?.image || '/placeholder.svg'} 
          alt={auction.metadata?.name || `NFT #${auction.tokenId.toString()}`} 
          className="w-full h-56 object-cover" 
        />
        <div className="absolute top-2 right-2 flex flex-col gap-2">
          <span className="bg-primary text-primary-foreground px-2 py-1 rounded-md text-xs font-medium">
            Auction
          </span>
          <span className={`${isEnded ? 'bg-destructive' : 'bg-secondary'} text-secondary-foreground px-2 py-1 rounded-md text-xs font-medium flex items-center gap-1`}>
            <Clock className="w-3 h-3" />
            {timeLeft}
          </span>
        </div>
      </div>
      <div className="p-4 space-y-2">
        <h3 className="font-bold text-lg truncate">
          {auction.metadata?.name || `NFT #${auction.tokenId.toString()}`}
        </h3>
        <p className="text-sm text-muted-foreground truncate">
          {auction.metadata?.description || 'No description'}
        </p>
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">
            Min Bid: <span className="font-semibold">{formatEther(auction.minBid)} G</span>
          </p>
          {auction.highestBid > 0n && (
            <p className="text-xs text-muted-foreground">
              Current: <span className="font-semibold text-primary">{formatEther(auction.highestBid)} G</span>
            </p>
          )}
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
              className="w-full mt-2" 
              size="sm"
              onClick={() => onBidClick(auction)}
              disabled={isEnded}
            >
              <Gavel className="w-4 h-4 mr-2" />
              {isEnded ? "Auction Ended" : "Place Bid"}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Place Bid</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">
                  Minimum bid: <span className="font-semibold">{formatEther(auction.minBid)} G</span>
                </p>
                {auction.highestBid > 0n && (
                  <p className="text-sm text-muted-foreground">
                    Current bid: <span className="font-semibold text-primary">{formatEther(auction.highestBid)} G</span>
                  </p>
                )}
                <p className="text-sm flex items-center gap-2">
                  <Clock className="w-4 h-4" />
                  Time left: <span className="font-semibold">{timeLeft}</span>
                </p>
                <div className="pt-2 border-t border-border">
                  <p className="text-xs text-muted-foreground">
                    Platform fee: <span className="font-semibold">2.5%</span>
                  </p>
                  <p className="text-xs text-muted-foreground italic mt-1">
                    Fee is deducted when auction ends
                  </p>
                </div>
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
                {bidAmount && (
                  <div className="bg-muted p-3 rounded-lg space-y-1">
                    <p className="text-xs text-muted-foreground">
                      Your bid: <span className="font-semibold">{bidAmount} G</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Platform fee (2.5%): <span className="font-semibold">{(parseFloat(bidAmount) * 0.025).toFixed(4)} G</span>
                    </p>
                    <p className="text-xs text-muted-foreground border-t border-border pt-1 mt-1">
                      You pay: <span className="font-semibold text-primary">{bidAmount} G</span>
                    </p>
                    <p className="text-xs text-muted-foreground italic">
                      (Fee deducted if you win)
                    </p>
                  </div>
                )}
              </div>
              <Button 
                onClick={handlePlaceBid} 
                className="w-full"
                disabled={isPending || !bidAmount}
              >
                {isPending ? "Placing Bid..." : "Confirm Bid"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
