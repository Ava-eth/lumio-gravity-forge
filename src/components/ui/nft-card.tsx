import { Heart, Eye, ShoppingCart } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { useMarketplace } from "@/hooks/useMarketplace";
import { useWallet } from "@/hooks/useWallet";
import { parseEther } from "viem";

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
  variant?: 'default' | 'horizontal';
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
  variant = 'default',
  showMetric = false,
  metricValue = 0,
  metricType = 'likes',
  collectionAddress,
  tokenId,
  seller,
  isMarketplaceListing = false,
}: NFTCardProps) {
  const displayTitle = name || title || 'Untitled';
  const displayPrice = typeof price === 'number' ? price.toString() : price;
  const [isLiked, setIsLiked] = useState(false);
  const [currentLikes, setCurrentLikes] = useState(likes);
  
  const { buyNFT, isPending } = useMarketplace();
  const { isConnected, address } = useWallet();

  const handleLike = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsLiked(!isLiked);
    setCurrentLikes(prev => isLiked ? prev - 1 : prev + 1);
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

  if (isListView || variant === 'horizontal') {
    return (
      <Card className={`group overflow-hidden border-border bg-lumio-surface hover:bg-lumio-surface-hover transition-all duration-300 hover:shadow-lg hover:shadow-lumio-primary/20 ${className}`}>
        <Dialog>
          <DialogTrigger asChild>
            <div className="flex cursor-pointer">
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
                        {views}
                      </Badge>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleLike}
                        className="p-1 rounded-full"
                      >
                        <Heart className={`w-3 h-3 mr-1 ${isLiked ? 'fill-red-500 text-red-500' : 'text-foreground'}`} />
                        {currentLikes}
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
          </DialogTrigger>
          <DialogContent className="max-w-4xl">
            <div className="flex flex-col items-center">
              <img 
                src={image} 
                alt={displayTitle}
                className="max-w-full max-h-[80vh] object-contain rounded-lg"
              />
              <div className="mt-4 text-center">
                <h3 className="text-xl font-semibold">{displayTitle}</h3>
                <p className="text-muted-foreground">by {creator}</p>
                <p className="text-2xl font-bold bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent mt-2">
                  {displayPrice} {currency}
                </p>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </Card>
    );
  }

  return (
    <Card className={`group overflow-hidden border-border bg-lumio-surface hover:bg-lumio-surface-hover transition-all duration-300 hover:shadow-lg hover:shadow-lumio-primary/20 ${className}`}>
      <Dialog>
        <DialogTrigger asChild>
          <div className="relative aspect-square overflow-hidden cursor-pointer">
            <img
              src={image}
              alt={displayTitle}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors duration-300 flex items-center justify-center">
              <Eye className="w-8 h-8 text-white opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
            </div>
            <div className="absolute top-3 right-3 flex gap-2">
              <Badge variant="secondary" className="bg-background/80 backdrop-blur-sm">
                <Eye className="w-3 h-3 mr-1" />
                {views}
              </Badge>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleLike}
                className="p-1 bg-background/80 backdrop-blur-sm rounded-full"
              >
                <Heart className={`w-3 h-3 mr-1 ${isLiked ? 'fill-red-500 text-red-500' : 'text-foreground'}`} />
                {currentLikes}
              </Button>
            </div>
          </div>
        </DialogTrigger>
        <DialogContent className="max-w-4xl">
          <div className="flex flex-col items-center">
            <img 
              src={image} 
              alt={displayTitle}
              className="max-w-full max-h-[80vh] object-contain rounded-lg"
            />
            <div className="mt-4 text-center">
              <h3 className="text-xl font-semibold">{displayTitle}</h3>
              <p className="text-muted-foreground">by {creator}</p>
              <p className="text-2xl font-bold bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent mt-2">
                {displayPrice} {currency}
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      <CardContent className="p-4 space-y-3">
        <h3 className="font-semibold text-lg mb-1 text-foreground group-hover:text-lumio-primary transition-colors">
          {displayTitle}
        </h3>
        <p className="text-muted-foreground text-sm mb-3">by {creator}</p>
        <div className="flex items-center justify-between">
          {showMetric && (
            <div className="text-left">
              <p className="text-xs text-muted-foreground">{metricType}</p>
              <p className="font-bold text-sm">{metricValue}</p>
            </div>
          )}
          <div className="text-right">
            <p className="text-xs text-muted-foreground">Current Price</p>
            <p className="font-bold text-lg bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
              {displayPrice} {currency}
            </p>
          </div>
        </div>
        
        {canBuy && (
          <Button 
            onClick={handleBuyNFT}
            disabled={isPending}
            className="w-full"
            size="sm"
          >
            <ShoppingCart className="w-4 h-4 mr-2" />
            {isPending ? "Buying..." : `Buy for ${displayPrice} ${currency}`}
          </Button>
        )}
        
        {isMarketplaceListing && !isConnected && (
          <Button disabled variant="outline" className="w-full" size="sm">
            Connect Wallet to Buy
          </Button>
        )}
        
        {isOwner && isMarketplaceListing && (
          <div className="text-center text-sm text-muted-foreground">
            You own this NFT
          </div>
        )}
      </CardContent>
    </Card>
  );
}