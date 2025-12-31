import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ShoppingCart, Heart, Eye, Tag } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useMarketplace } from "@/hooks/useMarketplace";
import { useWallet } from "@/hooks/useWallet";
import type { Listing } from "@/hooks/useMarketplaceListings";
import { useNFTStats } from "@/hooks/useNFTStats";
import { useNFTLastSale } from "@/hooks/useNFTLastSale";
import { BuyNFTDialog } from "@/components/marketplace/BuyNFTDialog";
import { resolveUrl } from "@/lib/ipfs-resolver";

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
  externalListing?: {
    price: string;
    listing_type: 'fixed' | 'auction';
    listing_status: 'active' | 'sold' | 'cancelled';
    seller_address: string;
    is_active: boolean;
    transaction_hash: string;
    list_id?: number | null;
  };
}

export function NFTMarketplaceCard({ listing, collectionAddress, collectionImage, metadata, externalListing }: NFTMarketplaceCardProps) {
  const { buyNFT, delistNFT, isPending } = useMarketplace();
  const { isConnected, address } = useWallet();
  const navigate = useNavigate();

  // Fetch real-time stats from database
  const { likes, views } = useNFTStats(collectionAddress, listing.tokenId.toString());
  
  // Fetch last sale price
  const { data: lastSale } = useNFTLastSale(collectionAddress, listing.tokenId.toString());
  
  // Use collection image as fallback if NFT image is not available
  // Also resolve IPFS URLs to HTTP gateway URLs and validate
  const rawImage = metadata?.image || collectionImage;
  const displayImage = rawImage && rawImage.trim() !== '' 
    ? resolveUrl(rawImage) || rawImage 
    : null;
  
  // Determine if this is an external listing
  const isExternalListing = !!externalListing;

  const handleBuyNFT = (e: React.MouseEvent) => {
    e.stopPropagation();
    
    if (isExternalListing) {
      // For external listings, navigate to TheOpenMarket contract
      // The actual purchase will be handled through the marketplace contract
      console.log('🔗 External listing - redirecting to marketplace:', {
        collection: collectionAddress,
        tokenId: listing.tokenId.toString(),
        price: externalListing?.price,
        seller: externalListing?.seller_address,
      });
      // For now, just navigate to NFT detail page
      // TODO: Implement direct purchase through TheOpenMarket contract
      navigate(`/nft/${collectionAddress}/${listing.tokenId}`);
    } else {
      // Lumio Factory collection - use existing marketplace hook
      buyNFT(collectionAddress, listing.tokenId, listing.price);
    }
  };

  const handleDelist = (e: React.MouseEvent) => {
    e.stopPropagation();
    
    if (isExternalListing) {
      // External listings can't be delisted through our interface
      console.warn('Cannot delist external marketplace item through this interface');
      return;
    }
    
    delistNFT(collectionAddress, listing.tokenId);
  };

  const handleCardClick = () => {
    navigate(`/nft/${collectionAddress}/${listing.tokenId}`);
  };

  const isOwner = address?.toLowerCase() === listing.seller.toLowerCase();
  const price = (Number(listing.price) / 1e18).toFixed(4);
  
  // Show external listing badge if applicable
  const listingTypeBadge = isExternalListing 
    ? (externalListing.listing_type === 'auction' ? 'External Auction' : 'External Listing')
    : null;

  return (
    <Card className="group overflow-hidden border-border bg-lumio-surface hover:bg-lumio-surface-hover transition-all duration-300 hover:shadow-lg hover:shadow-lumio-primary/20">
      <div className="relative aspect-square overflow-hidden cursor-pointer" onClick={handleCardClick}>
        {displayImage ? (
          <img 
            src={displayImage} 
            alt={metadata?.name || `NFT #${listing.tokenId}`} 
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
            onError={(e) => {
              console.error('Failed to load marketplace NFT image:', displayImage);
              e.currentTarget.style.display = 'none';
              const fallback = e.currentTarget.nextElementSibling as HTMLElement;
              if (fallback) fallback.style.display = 'flex';
            }}
          />
        ) : null}
        <div 
          className="absolute inset-0 bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center"
          style={{ display: displayImage ? 'none' : 'flex' }}
        >
          <div className="text-3xl font-bold text-muted-foreground/60">NFT</div>
        </div>

        {/* Hover overlay with details */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300">
          <div className="absolute inset-0 p-4 flex flex-col justify-end">
            <h3 className="font-semibold text-lg mb-1 text-white truncate">
              {metadata?.name || `NFT #${listing.tokenId}`}
            </h3>
            <p className="text-white/80 text-sm mb-3 truncate">
              by {listing.seller.slice(0, 6)}...{listing.seller.slice(-4)}
            </p>

            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 px-2 py-1 bg-white/10 backdrop-blur-sm rounded-full drop-shadow-md">
                  <Heart className="w-3 h-3 text-white" />
                  <span className="text-white text-xs">{likes}</span>
                </div>
                <div className="flex items-center gap-1 px-2 py-1 bg-white/10 backdrop-blur-sm rounded-full drop-shadow-md">
                  <Eye className="w-3 h-3 text-white" />
                  <span className="text-white text-xs">{views}</span>
                </div>
              </div>

              <div className="text-right">
                <p className="text-xs text-white/60 mb-0.5">Price</p>
                <p className="font-bold text-base text-white">
                  {price} G
                </p>
                {lastSale && (
                  <div className="flex items-center justify-end gap-1 mt-0.5">
                    <Tag className="w-3 h-3 text-white/60" />
                    <span className="text-xs text-white/60">
                      Last: {lastSale.price.toLocaleString()} {lastSale.currency}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {listing.active && isConnected && !isOwner && (
              isExternalListing && externalListing && externalListing.list_id !== null && externalListing.list_id !== undefined ? (
                <BuyNFTDialog
                  listId={String(externalListing.list_id)}
                  price={externalListing.price.toString()}
                  payToken="0x0000000000000000000000000000000000000000"
                  maxAmount={1}
                  isERC1155={false}
                  sellerAddress={externalListing.seller_address}
                >
                  <Button
                    className="w-full bg-gradient-to-r from-lumio-primary to-lumio-secondary hover:opacity-90 py-2 text-sm drop-shadow-lg"
                    size="sm"
                  >
                    <ShoppingCart className="w-4 h-4 mr-1" />
                    Buy Now
                  </Button>
                </BuyNFTDialog>
              ) : isExternalListing && externalListing && (externalListing.list_id === null || externalListing.list_id === undefined) ? (
                <Button
                  onClick={handleCardClick}
                  className="w-full bg-gradient-to-r from-lumio-primary to-lumio-secondary hover:opacity-90 py-2 text-sm drop-shadow-lg"
                  size="sm"
                >
                  <ShoppingCart className="w-4 h-4 mr-1" />
                  View Details
                </Button>
              ) : (
                <Button
                  onClick={handleBuyNFT}
                  disabled={isPending}
                  className="w-full bg-gradient-to-r from-lumio-primary to-lumio-secondary hover:opacity-90 py-2 text-sm drop-shadow-lg"
                  size="sm"
                >
                  <ShoppingCart className="w-4 h-4 mr-1" />
                  {isPending ? "Buying..." : "Buy Now"}
                </Button>
              )
            )}

            {isOwner && listing.active && !isExternalListing && (
              <Button 
                onClick={handleDelist}
                disabled={isPending}
                variant="outline"
                className="w-full bg-muted/10 border-border/40 hover:bg-muted/20 py-2 text-sm"
                size="sm"
              >
                {isPending ? "Delisting..." : "Delist NFT"}
              </Button>
            )}
            
            {isOwner && listing.active && isExternalListing && (
              <div className="text-center text-sm text-white/90 bg-white/10 backdrop-blur-sm rounded py-2 drop-shadow-md">
                You own this NFT
              </div>
            )}

            {!isConnected && listing.active && (
              <Button 
                disabled 
                variant="outline" 
                className="w-full bg-muted/10 border-border/40 py-2 text-sm"
                size="sm"
              >
                Connect Wallet
              </Button>
            )}

            {!listing.active && (
              <div className="text-center text-sm text-white/80 bg-white/10 backdrop-blur-sm rounded py-2 drop-shadow-md">
                Not Listed
              </div>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
