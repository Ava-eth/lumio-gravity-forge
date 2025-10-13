import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ShoppingCart, User } from "lucide-react";
import { useMarketplace } from "@/hooks/useMarketplace";
import { useWallet } from "@/hooks/useWallet";
import type { Listing } from "@/hooks/useMarketplaceListings";

interface NFTMarketplaceCardProps {
  listing: Listing;
  collectionAddress: string;
}

export function NFTMarketplaceCard({ listing, collectionAddress }: NFTMarketplaceCardProps) {
  const { buyNFT, delistNFT, isPending } = useMarketplace();
  const { isConnected, address } = useWallet();

  const handleBuyNFT = () => {
    buyNFT(collectionAddress, listing.tokenId, listing.price);
  };

  const handleDelist = () => {
    delistNFT(collectionAddress, listing.tokenId);
  };

  const isOwner = address?.toLowerCase() === listing.seller.toLowerCase();
  const price = (Number(listing.price) / 1e18).toFixed(4);

  return (
    <Card className="overflow-hidden hover:shadow-lg transition-shadow">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <Badge variant="secondary">
            NFT #{listing.tokenId.toString()}
          </Badge>
          {listing.isPrivate && (
            <Badge variant="outline">Private Sale</Badge>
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
            <span className="font-semibold text-lg">{price} G</span>
          </div>

          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <User className="w-3 h-3" />
            <span>
              Seller: {listing.seller.slice(0, 6)}...{listing.seller.slice(-4)}
            </span>
          </div>
        </div>
      </CardContent>

      <CardFooter className="pt-0 flex-col gap-2">
        {listing.active && isConnected && !isOwner && (
          <Button 
            onClick={handleBuyNFT}
            disabled={isPending}
            className="w-full"
          >
            <ShoppingCart className="w-4 h-4 mr-2" />
            {isPending ? "Buying..." : `Buy for ${price} G`}
          </Button>
        )}

        {isOwner && listing.active && (
          <Button 
            onClick={handleDelist}
            disabled={isPending}
            variant="outline"
            className="w-full"
          >
            {isPending ? "Delisting..." : "Delist NFT"}
          </Button>
        )}

        {!isConnected && (
          <Button disabled variant="outline" className="w-full">
            Connect Wallet to Buy
          </Button>
        )}

        {isOwner && listing.active && (
          <div className="text-center text-sm text-muted-foreground w-full">
            You own this NFT
          </div>
        )}

        {!listing.active && (
          <Badge variant="secondary" className="w-full justify-center">
            Not Listed
          </Badge>
        )}
      </CardFooter>
    </Card>
  );
}
