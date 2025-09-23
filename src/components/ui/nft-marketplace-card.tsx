import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ShoppingCart, User, Clock } from "lucide-react";
import { formatEther } from "viem";
import { useMarketplace, type MarketItem } from "@/hooks/useMarketplace";
import { useWallet } from "@/hooks/useWallet";

interface NFTMarketplaceCardProps {
  item: MarketItem;
}

export function NFTMarketplaceCard({ item }: NFTMarketplaceCardProps) {
  const { buyNFT, isPending } = useMarketplace();
  const { isConnected, address } = useWallet();

  const handleBuyNFT = () => {
    buyNFT(item.tokenId, item.price);
  };

  const formatExpirationTime = (timestamp: bigint) => {
    if (timestamp === 0n) return null;
    const date = new Date(Number(timestamp) * 1000);
    return date.toLocaleDateString();
  };

  const isOwner = address?.toLowerCase() === item.seller.toLowerCase();
  const price = formatEther(item.price);
  const expirationDate = formatExpirationTime(item.expirationTime);
  const isExpired = item.expirationTime > 0n && Date.now() > Number(item.expirationTime) * 1000;

  return (
    <Card className="overflow-hidden hover:shadow-lg transition-shadow">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <Badge variant="secondary">
            NFT #{item.tokenId.toString()}
          </Badge>
          {expirationDate && (
            <Badge variant={isExpired ? "destructive" : "outline"} className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {isExpired ? "Expired" : `Until ${expirationDate}`}
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="aspect-square bg-muted rounded-lg flex items-center justify-center">
          <span className="text-muted-foreground">NFT Preview</span>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Price</span>
            <span className="font-semibold text-lg">{price} ETH</span>
          </div>

          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <User className="w-3 h-3" />
            <span>
              Seller: {item.seller.slice(0, 6)}...{item.seller.slice(-4)}
            </span>
          </div>

          {item.royaltyPoints > 0 && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Royalty</span>
              <span>{item.royaltyPoints / 100}%</span>
            </div>
          )}
        </div>
      </CardContent>

      <CardFooter className="pt-0">
        {!item.sold && !isExpired && isConnected && !isOwner && (
          <Button 
            onClick={handleBuyNFT}
            disabled={isPending}
            className="w-full"
          >
            <ShoppingCart className="w-4 h-4 mr-2" />
            {isPending ? "Buying..." : `Buy for ${price} ETH`}
          </Button>
        )}

        {!isConnected && (
          <Button disabled variant="outline" className="w-full">
            Connect Wallet to Buy
          </Button>
        )}

        {isOwner && (
          <div className="text-center text-sm text-muted-foreground w-full">
            You own this NFT
          </div>
        )}

        {item.sold && (
          <Badge variant="secondary" className="w-full justify-center">
            Sold
          </Badge>
        )}

        {isExpired && (
          <Badge variant="destructive" className="w-full justify-center">
            Listing Expired
          </Badge>
        )}
      </CardFooter>
    </Card>
  );
}