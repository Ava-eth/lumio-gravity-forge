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
    <div
      key={`${auction.collection}-${auction.tokenId.toString()}`}
      className="border border-border rounded-2xl overflow-hidden hover:shadow-lg transition-transform transform hover:scale-[1.02] bg-card cursor-pointer"
    >
      <div className="relative">
        <img
          src={auction.metadata?.image || "/placeholder.svg"}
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
      <div className="p-4 space-y-2 flex-1">
        <h3 className="font-bold text-lg truncate">
          {auction.metadata?.name || `NFT #${auction.tokenId.toString()}`}
        </h3>
        <p className="text-sm text-muted-foreground truncate">
          {auction.metadata?.description || "No description"}
        </p>
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">
            Min: <span className="font-semibold">{formatEther(auction.minBid)} G</span>
          </p>
          {auction.highestBid > 0n && (
            <p className="text-xs text-primary font-semibold">
              Current: {formatEther(auction.highestBid)} G
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
