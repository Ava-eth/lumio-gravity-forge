import { Heart, Eye, ShoppingCart, Tag } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { useMarketplace } from "@/hooks/useMarketplace";
import { useOpenMarketplace } from "@/hooks/useOpenMarketplace";
import { useWallet } from "@/hooks/useWallet";
import { parseEther } from "viem";
import { useNFTStats } from "@/hooks/useNFTStats";
import { useNFTLike } from "@/hooks/useNFTLike";
import { useMarketplaceListing } from "@/hooks/useMarketplaceListings";
import { useNFTLastSale } from "@/hooks/useNFTLastSale";

interface NFTCardProps {
  id?: string;
  image: string;
  name?: string;
  title?: string;
  creator: string;
  price: string | number;
  currency?: string;
  likes?: number;
  views?: number;
  className?: string;
  isListView?: boolean;
  isListed?: boolean;
  variant?: "default" | "horizontal";
  showMetric?: boolean;
  metricValue?: number;
  metricType?: string;
  // Marketplace props
  collectionAddress?: string;
  tokenId?: bigint;
  seller?: string;
  isMarketplaceListing?: boolean;
  marketplace?: "lumio" | "openmarket";
  listId?: number;
}

export function NFTCard({
  id,
  image,
  name,
  title,
  creator,
  price,
  currency = "G",
  likes = 0,
  views = 0,
  className,
  isListView = false,
  isListed,
  variant = "default",
  showMetric = false,
  metricValue = 0,
  metricType = "likes",
  collectionAddress,
  tokenId,
  seller,
  isMarketplaceListing = false,
  marketplace = "lumio",
  listId,
}: NFTCardProps) {
  const displayTitle = name || title || "Untitled";
  const displayPrice = typeof price === "number" ? price.toString() : price;
  const navigate = useNavigate();

  const { buyNFT, isPending } = useMarketplace();
  const openMarketplace = useOpenMarketplace();
  const { isConnected, address } = useWallet();

  // Fetch actual listing price from blockchain
  const { listing } = useMarketplaceListing(collectionAddress, tokenId);

  // Fetch real-time stats from database if we have collection and token info
  const { likes: dbLikes, views: dbViews } = useNFTStats(collectionAddress || "", tokenId?.toString() || "0");

  // Fetch last sale price
  const { data: lastSale } = useNFTLastSale(collectionAddress || "", tokenId?.toString() || "0");

  const {
    isLiked,
    toggleLike,
    isLoading: isLikeLoading,
  } = useNFTLike(collectionAddress || "", tokenId?.toString() || "", seller || "");

  // Use database stats if available, otherwise fall back to props
  const displayLikes = collectionAddress && tokenId !== undefined ? dbLikes : likes;
  const displayViews = collectionAddress && tokenId !== undefined ? dbViews : views;

  const handleLike = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (collectionAddress && tokenId) {
      toggleLike();
    }
  };

  const handleBuyNFT = (e: React.MouseEvent) => {
    e.stopPropagation();

    if (marketplace === "openmarket" && listId != null) {
      // Buy from Open Marketplace using listId and quantity
      openMarketplace.buyItem(BigInt(listId), 1n, parseEther(displayPrice));
    } else if (collectionAddress && tokenId !== undefined) {
      // Buy from V2 Marketplace (handles V1/V2 detection internally)
      // Use blockchain listing price if available, otherwise convert displayPrice
      const buyPrice = listing?.price ?? parseEther(displayPrice);
      buyNFT(collectionAddress, tokenId, buyPrice);
    }
  };

  const isOwner = seller && address?.toLowerCase() === seller.toLowerCase();
  const canBuy =
    isConnected &&
    !isOwner &&
    displayPrice && 
    parseFloat(displayPrice) > 0 &&
    ((marketplace === "lumio" && collectionAddress && tokenId !== undefined) ||
      (marketplace === "openmarket" && listId != null) ||
      (isMarketplaceListing && collectionAddress && tokenId !== undefined));

  const handleCardClick = () => {
    if (collectionAddress && tokenId !== undefined) {
      navigate(`/nft/${collectionAddress}/${tokenId}`);
    }
  };

  if (isListView || variant === "horizontal") {
    return (
      <Card
        className={`group overflow-hidden border-border bg-lumio-surface hover:bg-lumio-surface-hover transition-all duration-300 hover:shadow-lg hover:shadow-lumio-primary/20 ${className}`}
      >
        <div className="flex cursor-pointer" onClick={handleCardClick}>
          <div className="relative w-32 h-32 flex-shrink-0 overflow-hidden">
            <img
              src={image || '/placeholder.svg'}
              alt={displayTitle}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                if (target.src !== '/placeholder.svg') {
                  target.src = '/placeholder.svg';
                }
              }}
            />
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors duration-300 flex items-center justify-center">
              <Eye className="w-6 h-6 text-white opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
            </div>
          </div>
          <div className="flex-1 p-4">
            <div className="flex justify-between items-start">
              <div className="flex-1">
                <h3 className="font-semibold text-lg mb-1 text-foreground group-hover:text-lumio-primary transition-colors">
                  {displayTitle}
                </h3>
                <p className="text-muted-foreground text-sm mb-2">by {creator}</p>
                <div className="flex items-center gap-3">
                  <Badge variant="secondary" className="bg-background/80 drop-shadow-sm">
                    <Eye className="w-3 h-3 mr-1" />
                    {displayViews}
                  </Badge>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleLike}
                    className="px-2 py-1 rounded-full hover:bg-accent drop-shadow-sm"
                    disabled={isLikeLoading}
                  >
                    <Heart className={`w-3 h-3 mr-1 ${isLiked ? "fill-red-500 text-red-500" : "text-foreground"}`} />
                    {displayLikes}
                  </Button>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs text-muted-foreground">Current Price</p>
                <p className="font-bold text-lg bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
                  {displayPrice} {currency}
                </p>
                {lastSale && (
                  <div className="flex items-center justify-end gap-1 mt-1">
                    <Tag className="w-3 h-3 text-muted-foreground" />
                    <span className="text-xs text-muted-foreground">
                      Last: {lastSale.price.toLocaleString()} {lastSale.currency}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card
      className={`group overflow-hidden border-border bg-lumio-surface hover:bg-lumio-surface-hover transition-all duration-300 hover:shadow-lg hover:shadow-lumio-primary/20 ${className}`}
    >
      <div className="relative aspect-square overflow-hidden cursor-pointer" onClick={handleCardClick}>
        <img
          src={image || '/placeholder.svg'}
          alt={displayTitle}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
          onError={(e) => {
            const target = e.target as HTMLImageElement;
            if (target.src !== '/placeholder.svg') {
              target.src = '/placeholder.svg';
            }
          }}
        />

        {/* Professional Hover Overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-all duration-300">
          <div className="absolute inset-0 p-5 flex flex-col justify-between">
            {/* Top section - Title and Creator */}
            <div className="space-y-1">
              <h3 className="font-bold text-xl text-white truncate drop-shadow-lg">
                {displayTitle}
              </h3>
              <p className="text-white/90 text-sm truncate drop-shadow-md">
                by {creator}
              </p>
            </div>

            {/* Bottom section - Stats, Price, and Actions */}
            <div className="space-y-3">
              {/* Stats Row */}
              <div className="flex items-center gap-3">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleLike}
                  disabled={isLikeLoading}
                  className="h-8 px-3 bg-white/15 backdrop-blur-md rounded-full hover:bg-white/25 transition-all border border-white/20 drop-shadow-lg"
                >
                  <Heart
                    className={`w-3.5 h-3.5 ${isLiked ? "fill-red-500 text-red-500" : "text-white"}`}
                  />
                  <span className="text-white text-sm font-medium ml-1.5">{displayLikes}</span>
                </Button>
                <div className="h-8 flex items-center gap-1.5 px-3 bg-white/15 backdrop-blur-md rounded-full border border-white/20 drop-shadow-lg">
                  <Eye className="w-3.5 h-3.5 text-white" />
                  <span className="text-white text-sm font-medium">{displayViews}</span>
                </div>
              </div>

              {/* Price Section - Compact */}
              <div className="bg-black/40 backdrop-blur-md rounded-lg px-3 py-2.5 border border-white/10 drop-shadow-xl">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-white/70 uppercase tracking-wider mb-0.5">Price</p>
                    <p className="font-bold text-xl text-white drop-shadow-lg">
                      {displayPrice} <span className="text-sm text-white/90">{currency}</span>
                    </p>
                  </div>
                  {lastSale && (
                    <div className="flex items-center gap-1.5 px-2 py-1 bg-white/10 rounded-lg border border-white/20">
                      <Tag className="w-3 h-3 text-white/80" />
                      <span className="text-xs text-white/90 font-medium">
                        {lastSale.price.toLocaleString()}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              {canBuy && (
                <Button
                  onClick={handleBuyNFT}
                  disabled={isPending || openMarketplace.isPending}
                  className="w-full h-10 bg-gradient-to-r from-lumio-primary to-lumio-secondary hover:from-lumio-primary/90 hover:to-lumio-secondary/90 text-white font-semibold text-sm rounded-lg shadow-lg shadow-lumio-primary/30 hover:shadow-lumio-primary/50 transition-all"
                >
                  <ShoppingCart className="w-4 h-4 mr-2" />
                  {isPending || openMarketplace.isPending ? "Processing..." : "Buy Now"}
                </Button>
              )}

              {isMarketplaceListing && !isConnected && (
                <Button
                  disabled
                  variant="outline"
                  className="w-full h-10 bg-white/10 border-white/30 text-white/70 backdrop-blur-md rounded-lg text-sm"
                >
                  Connect Wallet to Buy
                </Button>
              )}

              {isOwner && isMarketplaceListing && (
                <div className="w-full h-10 flex items-center justify-center text-sm font-medium text-white bg-white/15 backdrop-blur-md rounded-lg border border-white/20">
                  <Tag className="w-4 h-4 mr-2" />
                  You own this NFT
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}
