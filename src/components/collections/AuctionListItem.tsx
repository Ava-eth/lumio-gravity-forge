import { useState } from "react";
import { formatEther } from "viem";
import { Clock, Gavel } from "lucide-react";
import { useAuctionTimer } from "@/hooks/useAuctionTimer";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useWallet } from "@/hooks/useWallet";
import { useMarketplace } from "@/hooks/useMarketplace";
import { useNavigate } from "react-router-dom";
import { useReadContract } from "wagmi";
import { NFT_COLLECTION_ABI } from "@/config/contracts";

interface AuctionListItemProps {
  auction: any;
}

export function AuctionListItem({ auction }: AuctionListItemProps) {
  const { address } = useWallet();
  const { placeBid, isPending } = useMarketplace();
  const navigate = useNavigate();
  const timeLeft = useAuctionTimer(auction.endTime);
  const isEnded = timeLeft === "Ended";
  const isOwner = address && auction.seller && address.toLowerCase() === auction.seller.toLowerCase();

  const [bidDialogOpen, setBidDialogOpen] = useState(false);
  const [bidAmount, setBidAmount] = useState("");

  // Fetch royalty info - V2 uses startingPrice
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

  const handlePlaceBid = async () => {
    if (!bidAmount || parseFloat(bidAmount) <= 0) return;
    
    await placeBid(
      auction.collection,
      auction.tokenId,
      BigInt(Math.floor(parseFloat(bidAmount) * 1e18))
    );
    
    setBidDialogOpen(false);
    setBidAmount("");
  };

  const handleCardClick = () => {
    navigate(`/nft/${auction.collection}/${auction.tokenId}`);
  };

  return (
    <div 
      className="group overflow-hidden border-border bg-lumio-surface hover:bg-lumio-surface-hover transition-all duration-300 hover:shadow-lg hover:shadow-lumio-primary/20 rounded-lg cursor-pointer"
      onClick={handleCardClick}
    >
      <div className="relative aspect-square overflow-hidden bg-lumio-surface">
        {auction.metadata?.image && (
          <img
            src={auction.metadata.image}
            alt={auction.metadata?.name || `NFT #${auction.tokenId.toString()}`}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
          />
        )}
        
        {/* Hover overlay with details */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300">
          <div className="absolute inset-0 p-6 flex flex-col justify-end">
            <h3 className="font-semibold text-xl mb-2 text-white truncate">
              {auction.metadata?.name || `NFT #${auction.tokenId.toString()}`}
            </h3>
            <p className="text-white/80 text-base mb-4 truncate">
              {auction.metadata?.description || "No description"}
            </p>
            
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="px-3 py-2 bg-white/10 backdrop-blur-sm rounded-full">
                  <Clock className="w-4 h-4 text-white inline mr-1" />
                  <span className="text-white text-sm">{timeLeft}</span>
                </div>
              </div>
              
              <div className="text-right">
                <p className="text-sm text-white/60 mb-1">
                  {auction.highestBid > 0n ? "Current Bid" : "Starting Bid"}
                </p>
                <p className="font-bold text-lg text-white">
                  {auction.highestBid > 0n 
                    ? formatEther(auction.highestBid) 
                    : formatEther(auction.startingPrice)
                  } G
                </p>
              </div>
            </div>

            <Dialog open={bidDialogOpen} onOpenChange={(open) => {
              setBidDialogOpen(open);
              if (!open) {
                setBidAmount("");
              }
            }}>
              <DialogTrigger asChild>
                <Button 
                  className="w-full bg-gradient-to-r from-lumio-primary to-lumio-secondary hover:opacity-90 py-6" 
                  size="lg"
                  onClick={(e) => {
                    e.stopPropagation(); // Prevent card click
                    setBidDialogOpen(true);
                  }}
                  disabled={isEnded || isOwner}
                >
                  <Gavel className="w-5 h-5 mr-2" />
                  {isOwner ? "Your Auction" : isEnded ? "Auction Ended" : "Place Bid"}
                </Button>
              </DialogTrigger>
              <DialogContent onClick={(e) => e.stopPropagation()}>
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
                      Time left: <span className="font-semibold">{timeLeft}</span>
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
                    disabled={isPending || !bidAmount}
                  >
                    {isPending ? "Placing Bid..." : "Confirm Bid"}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </div>
    </div>
  );
}
