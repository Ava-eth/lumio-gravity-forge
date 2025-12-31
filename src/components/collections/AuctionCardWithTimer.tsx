import { useState } from "react";
import { Clock, Gavel } from "lucide-react";
import { formatEther } from "viem";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAuctionTimer } from "@/hooks/useAuctionTimer";
import { useReadContract } from "wagmi";
import { NFT_COLLECTION_ABI } from "@/config/contracts";
import { useWallet } from "@/hooks/useWallet";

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
  compact?: boolean;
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
  isPending,
  compact = false
}: AuctionCardWithTimerProps) {
  const { address } = useWallet();
  const timeLeft = useAuctionTimer(auction.endTime);
  const isEnded = timeLeft === "Ended";
  const isOwner = address && auction.seller && address.toLowerCase() === auction.seller.toLowerCase();

  // Normalize fields so this component can accept both Lumio (main) auctions
  // and Open Market auctions which may use different keys/types.
  const collectionAddress: `0x${string}` | null = (auction.collection || auction.token) ?? null;
  const tokenIdBig: bigint = auction.tokenId !== undefined
    ? (typeof auction.tokenId === "string" ? BigInt(auction.tokenId) : auction.tokenId)
    : 0n;
  // V2 uses startingPrice, OpenMarket uses minBid - support both
  const startingPriceBig: bigint = (auction.startingPrice ?? auction.minBid) !== undefined
    ? (typeof (auction.startingPrice ?? auction.minBid) === "string" ? BigInt(auction.startingPrice ?? auction.minBid) : (auction.startingPrice ?? auction.minBid))
    : 0n;
  const highestBidBig: bigint = auction.highestBid !== undefined
    ? (typeof auction.highestBid === "string" ? BigInt(auction.highestBid) : auction.highestBid)
    : 0n;

  // Fetch royalty info
  const { data: royaltyData } = useReadContract({
    address: collectionAddress as `0x${string}`,
    abi: NFT_COLLECTION_ABI,
    functionName: 'royaltyInfo',
    args: highestBidBig > 0n ? [tokenIdBig, highestBidBig] : [tokenIdBig, startingPriceBig],
  });

  // Calculate royalty percentage
  const royaltyAmount = royaltyData ? Number(royaltyData[1]) : 0;
  const bidValue = highestBidBig > 0n ? Number(highestBidBig) : Number(startingPriceBig);
  const royaltyPercentage = bidValue > 0 ? ((royaltyAmount / bidValue) * 100).toFixed(2) : "0";

  return (
    <div className="group overflow-hidden border-border bg-lumio-surface hover:bg-lumio-surface-hover transition-all duration-300 hover:shadow-lg hover:shadow-lumio-primary/20 rounded-lg">
      <div className={`relative ${compact ? 'h-32' : 'aspect-square'} overflow-hidden cursor-pointer bg-lumio-surface`}>
        {auction.metadata?.image && (
          <img
            src={auction.metadata.image}
            alt={auction.metadata?.name || `NFT #${tokenIdBig.toString()}`}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
          />
        )}
        
        {/* Hover overlay with details */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300">
          <div className={`absolute inset-0 ${compact ? 'p-3' : 'p-6'} flex flex-col justify-end`}>
            <h3 className={`font-semibold ${compact ? 'text-sm mb-1' : 'text-xl mb-2'} text-white truncate`}>
              {auction.metadata?.name || `NFT #${tokenIdBig.toString()}`}
            </h3>
            {!compact && (
              <p className="text-white/80 text-base mb-4 truncate">
                {auction.metadata?.description || "No description"}
              </p>
            )}
            
            <div className={`flex items-center justify-between ${compact ? 'mb-2' : 'mb-4'}`}>
              <div className="flex items-center gap-3">
                <div className={`${compact ? 'px-2 py-1' : 'px-3 py-2'} bg-white/10 backdrop-blur-sm rounded-full`}>
                  <Clock className={`${compact ? 'w-3 h-3' : 'w-4 h-4'} text-white inline mr-1`} />
                  <span className={`text-white ${compact ? 'text-xs' : 'text-sm'}`}>{timeLeft}</span>
                </div>
              </div>
              
              <div className="text-right">
                <p className={`${compact ? 'text-xs' : 'text-sm'} text-white/60 mb-1`}>
                  {highestBidBig > 0n ? "Current Bid" : "Starting Bid"}
                </p>
                <p className={`font-bold ${compact ? 'text-sm' : 'text-lg'} text-white`}>
                  {highestBidBig > 0n 
                    ? formatEther(highestBidBig) 
                    : formatEther(startingPriceBig)
                  } G
                </p>
              </div>
            </div>

            <Dialog open={bidDialogOpen && (auction.auctionId ? selectedAuction?.auctionId === auction.auctionId : selectedAuction?.tokenId === auction.tokenId)} onOpenChange={(open) => {
              setBidDialogOpen(open);
              if (!open) {
                setSelectedAuction(null);
                setBidAmount("");
              }
            }}>
              <DialogTrigger asChild>
                <Button 
                  className={`w-full bg-gradient-to-r from-lumio-primary to-lumio-secondary hover:opacity-90 ${compact ? 'py-2 text-xs' : 'py-6'}`} 
                  size={compact ? "sm" : "lg"}
                  onClick={() => onBidClick(auction)}
                  disabled={isEnded || isOwner}
                >
                  <Gavel className={`${compact ? 'w-3 h-3 mr-1' : 'w-5 h-5 mr-2'}`} />
                  {isOwner ? "Your Auction" : isEnded ? "Ended" : "Bid"}
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Place Bid</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <p className="text-sm text-muted-foreground">
                      Starting bid: <span className="font-semibold">{formatEther(startingPriceBig)} G</span>
                    </p>
                    {highestBidBig > 0n && (
                      <p className="text-sm text-muted-foreground">
                        Current bid: <span className="font-semibold text-primary">{formatEther(highestBidBig)} G</span>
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
                        <span className="text-muted-foreground">Your bid amount</span>
                        <span className="font-bold text-primary">{parseFloat(bidAmount).toFixed(4)} G</span>
                      </div>
                      <div className="border-t pt-2 mt-2 space-y-1">
                        <p className="text-xs text-muted-foreground font-medium">Payment breakdown (deducted from bid):</p>
                        <div className="flex justify-between text-xs">
                          <span className="text-muted-foreground">Platform fee (2.5%)</span>
                          <span className="font-medium">-{(parseFloat(bidAmount) * 0.025).toFixed(4)} G</span>
                        </div>
                        {parseFloat(royaltyPercentage) > 0 && (
                          <div className="flex justify-between text-xs">
                            <span className="text-muted-foreground">Collection royalty ({royaltyPercentage}%)</span>
                            <span className="font-medium">-{(parseFloat(bidAmount) * (parseFloat(royaltyPercentage) / 100)).toFixed(4)} G</span>
                          </div>
                        )}
                        <div className="border-t pt-2 flex justify-between">
                          <span className="font-medium text-sm">Seller receives</span>
                          <span className="font-bold text-sm">
                            {(parseFloat(bidAmount) * (1 - 0.025 - (parseFloat(royaltyPercentage) / 100))).toFixed(4)} G
                          </span>
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground mt-2 pt-2 border-t">
                        💡 You only pay <span className="font-semibold text-foreground">{parseFloat(bidAmount).toFixed(4)} G</span>. Fees are deducted from your bid before sending to the seller.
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
