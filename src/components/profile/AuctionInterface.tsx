import { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Gavel, Clock, TrendingUp, X } from 'lucide-react';
import { useUserMarketplaceListings } from '@/hooks/useUserMarketplaceListings';
import { useOpenMarketAuctions } from '@/hooks/useOpenMarketAuctions';
import { useMarketplace } from '@/hooks/useMarketplace';
import { useOpenMarketplace } from '@/hooks/useOpenMarketplace';
import { useWallet } from '@/hooks/useWallet';
import { formatEther, parseEther } from 'viem';
import { toast } from 'sonner';
import { useAuctionTimer } from '@/hooks/useAuctionTimer';
import { OwnerAuctionCard } from './OwnerAuctionCard';
import { useQueryClient } from '@tanstack/react-query';

export function AuctionInterface() {
  const { address } = useWallet();
  const queryClient = useQueryClient();
  const { auctions: mainAuctions, loading: mainLoading } = useUserMarketplaceListings(address);
  const { auctions: openAuctions, loading: openLoading } = useOpenMarketAuctions();
  const mainMarketplace = useMarketplace();
  const openMarketplace = useOpenMarketplace();
  
  const [cancellingAuction, setCancellingAuction] = useState<string | null>(null);
  const [endingAuction, setEndingAuction] = useState<string | null>(null);

  // Filter Open Market auctions for current user - include ended auctions that need claiming
  const userOpenAuctions = useMemo(() => {
    if (!address) return [];
    return openAuctions.filter(
      auction => auction.seller.toLowerCase() === address.toLowerCase() && 
      (auction.isActive || auction.needsClaiming)
    );
  }, [openAuctions, address]);

  // Combine both marketplaces' auctions
  const allAuctions = useMemo(() => {
    // Convert Main Marketplace auctions (V2 - already uses startingPrice) to unified format
    const mainFormatted = mainAuctions.map(auction => ({
      ...auction,
      marketplace: 'main' as const,
      auctionId: undefined,
    }));

    // Convert Open Marketplace auctions to unified format (uses minBid -> map to startingPrice)
    const openFormatted = userOpenAuctions.map(auction => ({
      collection: auction.token,
      tokenId: BigInt(auction.tokenId),
      seller: auction.seller,
      startingPrice: BigInt(auction.minBid),  // Map OpenMarket's minBid to V2's startingPrice
      highestBid: BigInt(auction.highestBid),
      highestBidder: auction.highestBidder,
      endTime: BigInt(auction.endTime),
      active: auction.isActive,
      isPrivate: false,
      metadata: {
        name: auction.name,
        image: auction.image,
        description: '',
      },
      marketplace: 'open' as const,
      auctionId: auction.auctionId,
    }));

    return [...mainFormatted, ...openFormatted];
  }, [mainAuctions, userOpenAuctions]);

  const loading = mainLoading || openLoading;

  const handleCancelAuction = async (collection: string, tokenId: bigint, marketplace: 'main' | 'open', auctionId?: number) => {
    const key = `${collection}-${tokenId}`;
    setCancellingAuction(key);
    try {
      if (marketplace === 'main') {
        await mainMarketplace.cancelAuction(collection, tokenId);
      } else {
        if (auctionId === undefined) throw new Error('Auction ID required for Open Market');
        await openMarketplace.cancelAuction(BigInt(auctionId));
        queryClient.invalidateQueries({ queryKey: ['openMarketAuctions'] });
      }
      toast.success("Auction cancelled successfully");
    } catch (error) {
      console.error("Cancel auction error:", error);
    } finally {
      setCancellingAuction(null);
    }
  };

  const handleEndAuction = async (collection: string, tokenId: bigint, marketplace: 'main' | 'open', auctionId?: number) => {
    const key = `${collection}-${tokenId}`;
    setEndingAuction(key);
    try {
      if (marketplace === 'main') {
        await mainMarketplace.endAuction(collection, tokenId);
      } else {
        if (auctionId === undefined) throw new Error('Auction ID required for Open Market');
        await openMarketplace.endAuction(BigInt(auctionId));
        queryClient.invalidateQueries({ queryKey: ['openMarketAuctions'] });
      }
      toast.success("Auction ended successfully");
    } catch (error) {
      console.error("End auction error:", error);
    } finally {
      setEndingAuction(null);
    }
  };

  const totalBids = allAuctions.reduce((sum, auction) => 
    sum + (auction.highestBid > 0n ? 1 : 0), 0
  );
  
  const highestBid = allAuctions.reduce((max, auction) => 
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
            <div className="text-2xl font-bold text-primary">{allAuctions.length}</div>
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
          ) : allAuctions.length === 0 ? (
            <div className="text-center py-8">
              <Gavel className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground mb-4">No active auctions</p>
              <p className="text-sm text-muted-foreground">
                Create an auction from your NFT collection
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {allAuctions.map((auction) => {
                const key = `${auction.collection}-${auction.tokenId}`;
                return (
                  <div key={key} className="relative">
                    {auction.marketplace === 'open' && (
                      <Badge className="absolute top-2 right-2 z-10 bg-purple-500">
                        Open Market
                      </Badge>
                    )}
                    <OwnerAuctionCard
                      auction={auction}
                      onCancel={() => handleCancelAuction(
                        auction.collection, 
                        auction.tokenId,
                        auction.marketplace,
                        auction.auctionId
                      )}
                      onEnd={() => handleEndAuction(
                        auction.collection, 
                        auction.tokenId,
                        auction.marketplace,
                        auction.auctionId
                      )}
                      isCancelling={cancellingAuction === key}
                      isEnding={endingAuction === key}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}