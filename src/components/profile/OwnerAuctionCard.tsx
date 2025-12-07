import { Clock, Gavel, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatEther } from 'viem';
import { useAuctionTimer } from '@/hooks/useAuctionTimer';

interface OwnerAuctionCardProps {
  auction: any;
  onCancel: () => void;
  onEnd: () => void;
  isCancelling: boolean;
  isEnding: boolean;
}

export function OwnerAuctionCard({ 
  auction, 
  onCancel, 
  onEnd, 
  isCancelling, 
  isEnding 
}: OwnerAuctionCardProps) {
  const timeLeft = useAuctionTimer(auction.endTime);
  const isEnded = timeLeft === "Ended";
  const hasBids = auction.highestBid > 0n;
  const canEnd = isEnded && hasBids;
  const canCancel = !hasBids; // Can only cancel if no bids

  return (
    <div className="border rounded-lg p-4">
      <div className="flex gap-4">
        {auction.metadata?.image ? (
          <img 
            src={auction.metadata.image} 
            alt={auction.metadata.name || `NFT #${auction.tokenId}`}
            className="w-24 h-24 object-cover rounded"
            onError={(e) => {
              e.currentTarget.src = '/placeholder.svg';
              e.currentTarget.onerror = null;
            }}
          />
        ) : (
          <div className="w-24 h-24 bg-muted rounded flex items-center justify-center">
            <Gavel className="w-8 h-8 text-muted-foreground" />
          </div>
        )}
        <div className="flex-1">
          <h3 className="font-semibold">
            {auction.metadata?.name || `Token #${auction.tokenId}`}
          </h3>
          <p className="text-sm text-muted-foreground mb-2">
            {auction.metadata?.description || 'No description available'}
          </p>
          <div className="flex flex-wrap gap-4 text-sm">
            <div>
              <span className="text-muted-foreground">Starting Bid:</span>
              <span className="ml-1 font-medium">{formatEther(auction.startingPrice)} G</span>
            </div>
            <div>
              <span className="text-muted-foreground">Current:</span>
              <span className="ml-1 font-medium">
                {auction.highestBid > 0n ? formatEther(auction.highestBid) : '0'} G
              </span>
            </div>
            <div className={`flex items-center gap-1 ${isEnded ? 'text-destructive' : ''}`}>
              <Clock className="w-4 h-4" />
              <span className="text-muted-foreground">Time:</span>
              <span className="ml-1 font-medium">{timeLeft}</span>
            </div>
          </div>
        </div>
      </div>
      <div className="flex gap-2 mt-3">
        {!hasBids && canCancel ? (
          <Button
            variant="destructive"
            size="sm"
            className="flex-1"
            onClick={onCancel}
            disabled={isCancelling}
          >
            <X className="w-4 h-4 mr-2" />
            {isCancelling ? "Cancelling..." : "Cancel Auction"}
          </Button>
        ) : canEnd ? (
          <Button
            variant="default"
            size="sm"
            className="flex-1 bg-gradient-to-r from-green-600 to-green-700"
            onClick={onEnd}
            disabled={isEnding}
          >
            <Gavel className="w-4 h-4 mr-2" />
            {isEnding ? "Finalizing..." : "Finalize & Claim"}
          </Button>
        ) : hasBids && !isEnded ? (
          <Button
            variant="outline"
            size="sm"
            className="flex-1"
            disabled
          >
            <Clock className="w-4 h-4 mr-2" />
            Auction in progress
          </Button>
        ) : (
          <Button
            variant="outline"
            size="sm"
            className="flex-1"
            disabled
          >
            <Clock className="w-4 h-4 mr-2" />
            Waiting for bids...
          </Button>
        )}
      </div>
    </div>
  );
}
