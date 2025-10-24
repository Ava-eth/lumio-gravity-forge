import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Gavel, Clock, TrendingUp, X } from 'lucide-react';
import { useUserMarketplaceListings } from '@/hooks/useUserMarketplaceListings';
import { useMarketplace } from '@/hooks/useMarketplace';
import { useWallet } from '@/hooks/useWallet';
import { formatEther, parseEther } from 'viem';
import { toast } from 'sonner';
import { useAuctionTimer } from '@/hooks/useAuctionTimer';
import { OwnerAuctionCard } from './OwnerAuctionCard';

export function AuctionInterface() {
  const { address } = useWallet();
  const { auctions, loading } = useUserMarketplaceListings(address);
  const marketplace = useMarketplace();
  
  const [cancellingAuction, setCancellingAuction] = useState<string | null>(null);
  const [endingAuction, setEndingAuction] = useState<string | null>(null);

  const handleCancelAuction = async (collection: string, tokenId: bigint) => {
    const key = `${collection}-${tokenId}`;
    setCancellingAuction(key);
    try {
      await marketplace.cancelAuction(collection, tokenId);
      toast.success("Auction cancelled successfully");
    } catch (error) {
      console.error("Cancel auction error:", error);
    } finally {
      setCancellingAuction(null);
    }
  };

  const handleEndAuction = async (collection: string, tokenId: bigint) => {
    const key = `${collection}-${tokenId}`;
    setEndingAuction(key);
    try {
      await marketplace.endAuction(collection, tokenId);
      toast.success("Auction ended successfully");
    } catch (error) {
      console.error("End auction error:", error);
    } finally {
      setEndingAuction(null);
    }
  };

  const totalBids = auctions.reduce((sum, auction) => 
    sum + (auction.highestBid > 0n ? 1 : 0), 0
  );
  
  const highestBid = auctions.reduce((max, auction) => 
    auction.highestBid > max ? auction.highestBid : max, 0n
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Gavel className="w-6 h-6 text-primary" />
        <h2 className="text-2xl font-bold">Auction Management</h2>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-primary">{auctions.length}</div>
            <div className="text-sm text-muted-foreground">Active Auctions</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-primary">{totalBids}</div>
            <div className="text-sm text-muted-foreground">Total Bids</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-primary">
              {formatEther(highestBid)} G
            </div>
            <div className="text-sm text-muted-foreground">Highest Bid</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="w-5 h-5" />
            Active Auctions
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8">
              <p className="text-muted-foreground">Loading auctions...</p>
            </div>
          ) : auctions.length === 0 ? (
            <div className="text-center py-8">
              <Gavel className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground mb-4">No active auctions</p>
              <p className="text-sm text-muted-foreground">
                Create an auction from your NFT collection
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {auctions.map((auction) => {
                const key = `${auction.collection}-${auction.tokenId}`;
                return (
                  <OwnerAuctionCard
                    key={key}
                    auction={auction}
                    onCancel={() => handleCancelAuction(auction.collection, auction.tokenId)}
                    onEnd={() => handleEndAuction(auction.collection, auction.tokenId)}
                    isCancelling={cancellingAuction === key}
                    isEnding={endingAuction === key}
                  />
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}