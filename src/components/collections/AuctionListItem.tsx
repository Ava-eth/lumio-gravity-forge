import { formatEther } from "viem";
import { Clock } from "lucide-react";
import { useAuctionTimer } from "@/hooks/useAuctionTimer";

interface AuctionListItemProps {
  auction: any;
}

export function AuctionListItem({ auction }: AuctionListItemProps) {
  const timeLeft = useAuctionTimer(auction.endTime);
  const isEnded = timeLeft === "Ended";

  return (
    <div className="group overflow-hidden border-border bg-lumio-surface hover:bg-lumio-surface-hover transition-all duration-300 hover:shadow-lg hover:shadow-lumio-primary/20 rounded-lg">
      <div className="relative aspect-square overflow-hidden cursor-pointer">
        <img
          src={auction.metadata?.image || "/placeholder.svg"}
          alt={auction.metadata?.name || `NFT #${auction.tokenId.toString()}`}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
        />
        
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
                  {auction.highestBid > 0n ? "Current Bid" : "Min Bid"}
                </p>
                <p className="font-bold text-lg text-white">
                  {auction.highestBid > 0n 
                    ? formatEther(auction.highestBid) 
                    : formatEther(auction.minBid)
                  } G
                </p>
              </div>
            </div>

            <div className={`text-center text-base py-3 rounded ${
              isEnded 
                ? 'bg-red-500/20 text-red-300' 
                : 'bg-white/10 text-white/80'
            }`}>
              {isEnded ? "Auction Ended" : "Live Auction"}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
