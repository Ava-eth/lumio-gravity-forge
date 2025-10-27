import { Heart, Eye, ShoppingCart } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { useMarketplace } from "@/hooks/useMarketplace";
import { useWallet } from "@/hooks/useWallet";
import { parseEther } from "viem";
import { useNFTStats } from "@/hooks/useNFTStats";
import { useNFTLike } from "@/hooks/useNFTLike";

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
}: NFTCardProps) {
  const displayTitle = name || title || "Untitled";
  const displayPrice = typeof price === "number" ? price.toString() : price;
  const navigate = useNavigate();

  const { buyNFT, isPending } = useMarketplace();
  const { isConnected, address } = useWallet();

  // Fetch real-time stats from database if we have collection and token info
  const { likes: dbLikes, views: dbViews } = useNFTStats(collectionAddress || "", tokenId?.toString() || "0");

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
    if (collectionAddress && tokenId !== undefined) {
      const priceInWei = parseEther(displayPrice);
      buyNFT(collectionAddress, tokenId, priceInWei);
    }
  };

  const isOwner = seller && address?.toLowerCase() === seller.toLowerCase();
  const canBuy = isMarketplaceListing && isConnected && !isOwner && collectionAddress && tokenId !== undefined;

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
              src={image}
              alt={displayTitle}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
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
                <div className="flex items-center gap-4">
                  <Badge variant="secondary" className="bg-background/80">
                    <Eye className="w-3 h-3 mr-1" />
                    {displayViews}
                  </Badge>
                  <Button variant="ghost" size="sm" onClick={handleLike} className="p-1 rounded-full" disabled={isLikeLoading}>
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
              </div>
            </div>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card className={`group overflow-hidden border-border bg-lumio-surface hover:bg-lumio-surface-hover transition-all duration-300 hover:shadow-lg hover:shadow-lumio-primary/20 ${className}`}>
      <div className="relative aspect-square overflow-hidden cursor-pointer" onClick={handleCardClick}>
        <img
          src={image}
          alt={displayTitle}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
        />
        
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300">
          <div className="absolute inset-0 p-4 flex flex-col justify-end">
            <h3 className="font-semibold text-lg mb-1 text-white truncate">{displayTitle}</h3>
            <p className="text-white/80 text-sm mb-3 truncate">by {creator}</p>
            
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleLike}
                  className="p-2 bg-white/10 backdrop-blur-sm rounded-full hover:bg-white/20"
                  disabled={isLikeLoading}
                >
                  <Heart className={`w-4 h-4 ${isLiked ? "fill-red-500 text-red-500" : "text-white"}`} />
                  <span className="text-white text-xs ml-1">{displayLikes}</span>
                </Button>
                <div className="flex items-center gap-1 px-2 py-1 bg-white/10 backdrop-blur-sm rounded-full">
                  <Eye className="w-4 h-4 text-white" />
                  <span className="text-white text-xs">{displayViews}</span>
                </div>
              </div>
              
              <div className="text-right">
                <p className="text-xs text-white/60">Price</p>
                <p className="font-bold text-white">{displayPrice} {currency}</p>
              </div>
            </div>

            {canBuy && (
              <Button onClick={handleBuyNFT} disabled={isPending} className="w-full bg-gradient-to-r from-lumio-primary to-lumio-secondary hover:opacity-90" size="sm">
                <ShoppingCart className="w-4 h-4 mr-2" />
                {isPending ? "Buying..." : "Buy Now"}
              </Button>
            )}

            {isMarketplaceListing && !isConnected && (
              <Button disabled variant="outline" className="w-full bg-white/10 text-white border-white/20" size="sm">
                Connect Wallet
              </Button>
            )}

            {isOwner && isMarketplaceListing && (
              <div className="text-center text-sm text-white/80 bg-white/10 rounded py-2">You own this NFT</div>
            )}
          </div>
        </div>
      </div>

      <CardContent className="p-4 space-y-2">
        <h3 className="font-semibold text-lg text-foreground group-hover:text-lumio-primary transition-colors truncate cursor-pointer" onClick={handleCardClick}>
          {displayTitle}
        </h3>
        <p className="text-muted-foreground text-sm truncate">by {creator}</p>
        
        <div className="flex items-center justify-between pt-2">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={handleLike} className="p-1 rounded-full" disabled={isLikeLoading}>
              <Heart className={`w-4 h-4 ${isLiked ? "fill-red-500 text-red-500" : ""}`} />
              <span className="text-xs ml-1">{displayLikes}</span>
            </Button>
            <div className="flex items-center gap-1 text-muted-foreground">
              <Eye className="w-4 h-4" />
              <span className="text-xs">{displayViews}</span>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs text-muted-foreground">Price</p>
            <p className="font-semibold text-lumio-accent">{displayPrice} {currency}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
