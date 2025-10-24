import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Gavel, Clock, TrendingUp } from 'lucide-react';
import { useUserMarketplaceListings } from '@/hooks/useUserMarketplaceListings';
import { useWallet } from '@/hooks/useWallet';
import { formatEther } from 'viem';

export function AuctionInterface() {
  const { address } = useWallet();
  const { auctions, loading } = useUserMarketplaceListings(address);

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
              {auctions.map((auction) => (
                <div key={`${auction.collection}-${auction.tokenId}`} className="border rounded-lg p-4">
                  <div className="flex gap-4">
                    {auction.metadata?.image && (
                      <img 
                        src={auction.metadata.image} 
                        alt={auction.metadata.name}
                        className="w-24 h-24 object-cover rounded"
                      />
                    )}
                    <div className="flex-1">
                      <h3 className="font-semibold">
                        {auction.metadata?.name || `Token #${auction.tokenId}`}
                      </h3>
                      <p className="text-sm text-muted-foreground mb-2">
                        {auction.metadata?.description}
                      </p>
                      <div className="flex gap-4 text-sm">
                        <div>
                          <span className="text-muted-foreground">Min Bid:</span>
                          <span className="ml-1 font-medium">{formatEther(auction.minBid)} G</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Current:</span>
                          <span className="ml-1 font-medium">
                            {auction.highestBid > 0n ? formatEther(auction.highestBid) : '0'} G
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Ends:</span>
                          <span className="ml-1 font-medium">
                            {new Date(Number(auction.endTime) * 1000).toLocaleString()}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}