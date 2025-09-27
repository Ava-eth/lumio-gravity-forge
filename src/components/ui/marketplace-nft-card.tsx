import { useState } from "react";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { ShoppingCart, User, Clock, Gavel, Timer } from "lucide-react";
import { Timer as TimerComponent } from "@/components/ui/timer";
import { LikeButton } from "@/components/ui/like-button";
import { FollowButton } from "@/components/ui/follow-button";
import { useMarketplaceData, type MarketplaceItem } from "@/hooks/useMarketplaceData";
import { useWallet } from "@/hooks/useWallet";
import { useToast } from "@/hooks/use-toast";

interface MarketplaceNFTCardProps {
  item: MarketplaceItem;
}

export function MarketplaceNFTCard({ item }: MarketplaceNFTCardProps) {
  const { address, isConnected } = useWallet();
  const { buyNFT, placeBid, isBuying, isPlacingBid } = useMarketplaceData();
  const { toast } = useToast();
  const [bidAmount, setBidAmount] = useState("");

  const isOwner = address?.toLowerCase() === item.seller_wallet.toLowerCase();
  const isAuction = item.listing_type === 'auction';
  const auctionEnded = item.auction_end_time && new Date(item.auction_end_time) < new Date();

  const handleBuyNFT = () => {
    if (!item.token_id) {
      console.error('Token ID not available');
      return;
    }
    
    buyNFT({
      marketplaceItemId: item.marketplace_item_id,
      tokenId: BigInt(item.token_id),
      price: BigInt(Math.floor(item.price * 1e18)), // Convert to wei
    });
  };

  const handlePlaceBid = () => {
    if (!bidAmount || parseFloat(bidAmount) <= item.highest_bid) {
      return;
    }
    
    // For auction items, use the token_id as auction identifier
    if (item.listing_type === 'auction' && !item.token_id) {
      toast({
        title: "Error",
        description: "This auction is not properly configured",
        variant: "destructive",
      });
      return;
    }
    
    placeBid({
      marketplaceItemId: item.marketplace_item_id,
      auctionId: item.token_id ? BigInt(item.token_id) : BigInt(0),
      bidAmount,
    });
    setBidAmount("");
  };

  const formatPrice = (price: number) => {
    return price.toFixed(4);
  };

  const truncateAddress = (address: string) => {
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  return (
    <Card className="overflow-hidden hover:shadow-lg transition-shadow">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <Badge variant="secondary">
            {item.nft_name}
          </Badge>
          {isAuction && (
            <Badge variant={auctionEnded ? "destructive" : "default"} className="flex items-center gap-1">
              <Gavel className="w-3 h-3" />
              {auctionEnded ? "Ended" : "Auction"}
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="aspect-square bg-muted rounded-lg overflow-hidden">
          {item.nft_image_url ? (
            <img 
              src={item.nft_image_url} 
              alt={item.nft_name}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-muted-foreground">
              NFT Preview
            </div>
          )}
        </div>

        <div className="space-y-2">
          <h3 className="font-semibold text-lg line-clamp-1">{item.nft_name}</h3>
          {item.nft_description && (
            <p className="text-sm text-muted-foreground line-clamp-2">
              {item.nft_description}
            </p>
          )}

          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">
              {isAuction ? "Current Bid" : "Price"}
            </span>
            <span className="font-semibold text-lg">
              {formatPrice(isAuction ? item.highest_bid : item.price)} {item.currency}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <User className="w-3 h-3" />
              <span>Seller: {truncateAddress(item.seller_wallet)}</span>
            </div>
            <div className="flex items-center gap-1">
              <LikeButton nftId={item.nft_id} variant="ghost" size="sm" />
              <FollowButton 
                creatorWallet={item.creator_wallet} 
                variant="ghost" 
                size="sm"
              />
            </div>
          </div>

          {isAuction && item.auction_end_time && !auctionEnded && (
            <div className="flex items-center gap-2 text-sm">
              <Timer className="w-3 h-3" />
              <TimerComponent 
                endTime={BigInt(Math.floor(new Date(item.auction_end_time).getTime() / 1000))}
                className="text-sm"
              />
            </div>
          )}
        </div>
      </CardContent>

      <CardFooter className="pt-0 space-y-3">
        {!isAuction && !isOwner && isConnected && (
          <Button 
            onClick={handleBuyNFT}
            disabled={isBuying}
            className="w-full"
          >
            <ShoppingCart className="w-4 h-4 mr-2" />
            {isBuying ? "Buying..." : `Buy for ${formatPrice(item.price)} ${item.currency}`}
          </Button>
        )}

        {isAuction && !auctionEnded && !isOwner && isConnected && (
          <div className="w-full space-y-2">
            <div className="flex gap-2">
              <Input
                type="number"
                placeholder={`Min ${(item.highest_bid + 0.01).toFixed(3)} ${item.currency}`}
                value={bidAmount}
                onChange={(e) => setBidAmount(e.target.value)}
                min={item.highest_bid + 0.01}
                step="0.01"
              />
              <Button 
                onClick={handlePlaceBid}
                disabled={!bidAmount || parseFloat(bidAmount) <= item.highest_bid || isPlacingBid}
                className="shrink-0"
              >
                {isPlacingBid ? "Bidding..." : "Bid"}
              </Button>
            </div>
          </div>
        )}

        {!isConnected && (
          <Button disabled variant="outline" className="w-full">
            Connect Wallet to {isAuction ? "Bid" : "Buy"}
          </Button>
        )}

        {isOwner && (
          <div className="text-center text-sm text-muted-foreground w-full">
            You are the seller of this NFT
          </div>
        )}

        {auctionEnded && (
          <Badge variant="destructive" className="w-full justify-center">
            Auction Ended
          </Badge>
        )}
      </CardFooter>
    </Card>
  );
}