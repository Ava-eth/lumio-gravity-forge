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
import { useNavigate } from "react-router-dom";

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
  const navigate = useNavigate();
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
    <div className="group overflow-hidden border-border bg-lumio-surface hover:bg-lumio-surface-hover transition-all duration-300 hover:shadow-lg hover:shadow-lumio-primary/20 rounded-lg cursor-pointer"
      onClick={() => navigate(`/nft/${collectionAddress}/${tokenIdBig.toString()}`)}>
      <div className={`relative ${compact ? 'h-32' : 'aspect-square'} overflow-hidden`}>
        <img
          src={auction.metadata?.image || "/placeholder.svg"}
          alt={auction.metadata?.name || `NFT #${tokenIdBig.toString()}`}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
        />
        
        {/* Professional Hover Overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-all duration-300">
          <div className={`absolute inset-0 ${compact ? 'p-2.5' : 'p-4'} flex flex-col justify-between`}>
            {/* Top section - Title */}
            <div>
              <h3 className={`font-bold ${compact ? 'text-xs' : 'text-base'} text-white truncate drop-shadow-lg`}>
                {auction.metadata?.name || `NFT #${tokenIdBig.toString()}`}
              </h3>
            </div>

            {/* Bottom section - Compact Timer, Price, and Bid Button */}
            <div className="space-y-2">
              {/* Timer Badge */}
              <div className="flex items-center gap-2">
                <div className={`${compact ? 'h-6 px-2' : 'h-7 px-2.5'} flex items-center gap-1 bg-white/15 backdrop-blur-md rounded-full border border-white/20 drop-shadow-lg`}>
                  <Clock className={`${compact ? 'w-2.5 h-2.5' : 'w-3 h-3'} text-white`} />
                  <span className={`text-white ${compact ? 'text-[10px]' : 'text-xs'} font-medium`}>{timeLeft}</span>
                </div>
              </div>
              
              {/* Compact Price Display */}
              <div className="bg-black/40 backdrop-blur-md rounded-lg px-2.5 py-1.5 border border-white/10">
                <p className={`${compact ? 'text-[10px]' : 'text-xs'} text-white/70 uppercase tracking-wider mb-0.5`}>
                  {highestBidBig > 0n ? "Current Bid" : "Starting Bid"}
                </p>
                <p className={`font-bold ${compact ? 'text-sm' : 'text-base'} text-white`}>
                  {highestBidBig > 0n 
                    ? parseFloat(formatEther(highestBidBig)).toFixed(4)
                    : parseFloat(formatEther(startingPriceBig)).toFixed(4)
                  } <span className="text-xs text-white/90">G</span>
                </p>
              </div>

              {/* Bid Button */}
              <Dialog open={bidDialogOpen && (auction.auctionId ? selectedAuction?.auctionId === auction.auctionId : selectedAuction?.tokenId === auction.tokenId)} onOpenChange={(open) => {
                setBidDialogOpen(open);
                if (!open) {
                  setSelectedAuction(null);
                  setBidAmount("");
                }
              }}>
                <DialogTrigger asChild>
                  <Button 
                    className={`w-full ${compact ? 'h-7 text-xs' : 'h-9 text-sm'} bg-gradient-to-r from-lumio-primary to-lumio-secondary hover:from-lumio-primary/90 hover:to-lumio-secondary/90 text-white font-semibold rounded-lg shadow-lg shadow-lumio-primary/30 hover:shadow-lumio-primary/50 transition-all`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onBidClick(auction);
                    }}
                    disabled={isEnded || isOwner}
                  >
                    <Gavel className={`${compact ? 'w-2.5 h-2.5 mr-1' : 'w-3.5 h-3.5 mr-1.5'}`} />
                    {isOwner ? "Your Auction" : isEnded ? "Ended" : "Place Bid"}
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
    </div>
  );
}
