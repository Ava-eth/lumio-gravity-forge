import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ShoppingCart, User, Heart, Eye } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useMarketplace } from "@/hooks/useMarketplace";
import { useWallet } from "@/hooks/useWallet";
import type { Listing } from "@/hooks/useMarketplaceListings";
import { useNFTStats } from "@/hooks/useNFTStats";

interface NFTMarketplaceCardProps {
  listing: Listing;
  collectionAddress: string;
  collectionImage?: string;
  metadata?: {
    name: string;
    description: string;
    image: string;
    attributes: any[];
  };
}

export function NFTMarketplaceCard({ listing, collectionAddress, collectionImage, metadata }: NFTMarketplaceCardProps) {
  const { buyNFT, delistNFT, isPending } = useMarketplace();
  const { isConnected, address } = useWallet();
  const navigate = useNavigate();

  // Fetch real-time stats from database
  const { likes, views } = useNFTStats(collectionAddress, listing.tokenId.toString());
  
  // Use collection image as fallback if NFT image is not available
  const displayImage = metadata?.image || collectionImage;

  const handleBuyNFT = (e: React.MouseEvent) => {
    e.stopPropagation();
    buyNFT(collectionAddress, listing.tokenId, listing.price);
  };

  const handleDelist = (e: React.MouseEvent) => {
    e.stopPropagation();
    delistNFT(collectionAddress, listing.tokenId);
  };

  const handleCardClick = () => {
    navigate(`/nft/${collectionAddress}/${listing.tokenId}`);
  };

  const isOwner = address?.toLowerCase() === listing.seller.toLowerCase();
  const price = (Number(listing.price) / 1e18).toFixed(4);

  return (
    <Card className="overflow-hidden hover:shadow-lg transition-shadow cursor-pointer" onClick={handleCardClick}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          {metadata?.name ? (
            <h3 className="font-semibold text-lg truncate">{metadata.name}</h3>
          ) : (
            <Badge variant="secondary">
              NFT #{listing.tokenId.toString()}
            </Badge>
          )}
          {listing.isPrivate && (
            <Badge variant="outline">Private</Badge>
          )}
        </div>
        {metadata?.description && (
          <p className="text-sm text-muted-foreground line-clamp-2 mt-2">{metadata.description}</p>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        {displayImage ? (
          <div className="relative w-full h-64 bg-gradient-to-br from-primary/20 to-primary/5 rounded-lg overflow-hidden">
            <img 
              src={displayImage} 
              alt={metadata?.name || `NFT #${listing.tokenId}`} 
              className="w-full h-full object-cover"
              onError={(e) => {
                console.error('Failed to load marketplace NFT image:', displayImage);
                e.currentTarget.style.display = 'none';
                const fallback = e.currentTarget.nextElementSibling as HTMLElement;
                if (fallback) fallback.style.display = 'flex';
              }}
            />
            <div className="absolute inset-0 hidden items-center justify-center bg-gradient-to-br from-primary/20 to-primary/5">
              <div className="text-center">
                <div className="text-2xl font-bold mb-1">{metadata?.name || `NFT #${listing.tokenId}`}</div>
                <div className="text-sm text-muted-foreground">Image unavailable</div>
              </div>
            </div>
          </div>
        ) : (
          <div className="w-full h-64 bg-gradient-to-br from-primary/20 to-primary/5 rounded-lg flex items-center justify-center">
            <div className="text-center">
              <div className="text-2xl font-bold mb-1">NFT #{listing.tokenId.toString()}</div>
              <div className="text-sm text-muted-foreground">No image available</div>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Price</span>
            <span className="font-semibold text-lg">{price} G</span>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <User className="w-3 h-3" />
              <span>
                Seller: {listing.seller.slice(0, 6)}...{listing.seller.slice(-4)}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1 text-sm text-muted-foreground">
                <Eye className="w-3 h-3" />
                {views}
              </div>
              <div className="flex items-center gap-1 text-sm text-muted-foreground">
                <Heart className="w-3 h-3" />
                {likes}
              </div>
            </div>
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
