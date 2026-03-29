import { Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { useMarketplace } from "@/hooks/useMarketplace";
import { useOpenMarketplace } from "@/hooks/useOpenMarketplace";
import { useWallet } from "@/hooks/useWallet";
import { parseEther } from "viem";
import { useMarketplaceListing } from "@/hooks/useMarketplaceListings";
import { useNFTLastSale } from "@/hooks/useNFTLastSale";
import { formatGAmount } from "@/hooks/useGTokenPrice";
import { resolveUrl } from "@/lib/ipfs-resolver";
import { useState } from "react";
import { ChainBadge } from "@/components/ui/chain-badge";

interface NFTCardProps {
  id?: string;
  image: string;
  name?: string;
  title?: string;
  creator: string;
  price: string | number;
  currency?: string;
  className?: string;
  isListView?: boolean;
  isListed?: boolean;
  variant?: "default" | "horizontal";
  // Marketplace props
  collectionAddress?: string;
  tokenId?: bigint;
  seller?: string;
  isMarketplaceListing?: boolean;
  marketplace?: "lumio" | "openmarket";
  listId?: number;
  marketplaceContract?: string;
  chainId?: number; // Chain the NFT is on
}

export function NFTCard({
  id,
  image,
  name,
  title,
  price,
  currency = "G",
  className,
  isListView = false,
  isListed,
  variant = "default",
  collectionAddress,
  tokenId,
  seller,
  isMarketplaceListing = false,
  marketplace = "lumio",
  listId,
  marketplaceContract,
  chainId,
}: NFTCardProps) {
  const displayTitle = name || title || "Untitled";
  const displayPrice = typeof price === "number" ? price.toString() : price;
  const navigate = useNavigate();
  
  // Optimize image: use thumb size for grid cards, small for horizontal
  const optimizedImage = image ? resolveUrl(image, { 
    size: variant === 'horizontal' ? 'small' : 'thumb',
    format: 'webp',
    quality: 85
  }) : undefined;
  
  // Image loading state
  const [imageLoading, setImageLoading] = useState(true);
  const [imageError, setImageError] = useState(false);

  const { buyNFT, isPending } = useMarketplace();
  const openMarketplace = useOpenMarketplace();
  const { isConnected, address } = useWallet();

  // Fetch actual listing price from blockchain
  const { listing } = useMarketplaceListing(collectionAddress, tokenId);

  // Fetch last sale price
  const { data: lastSale } = useNFTLastSale(collectionAddress || "", tokenId?.toString() || "0");

  const handleBuyNFT = (e: React.MouseEvent) => {
    e.stopPropagation();

    if (marketplace === "openmarket" && listId != null) {
      // Buy from Open Marketplace using listId and quantity
      // Pass marketplaceContract for V1/V2 detection
      openMarketplace.buyItem(BigInt(listId), 1n, parseEther(displayPrice), marketplaceContract);
    } else if (collectionAddress && tokenId !== undefined) {
      // Buy from V2 Marketplace (handles V1/V2 detection internally)
      // Use blockchain listing price if available, otherwise convert displayPrice
      const buyPrice = listing?.price ?? parseEther(displayPrice);
      buyNFT(collectionAddress, tokenId, buyPrice);
    }
  };

  const isOwner = seller && address?.toLowerCase() === seller.toLowerCase();
  const canBuy =
    isMarketplaceListing &&
    isConnected &&
    !isOwner &&
    ((marketplace === "lumio" && collectionAddress && tokenId !== undefined) ||
      (marketplace === "openmarket" && listId != null));

  const handleCardClick = () => {
    if (collectionAddress && tokenId !== undefined) {
      navigate(`/nft/${collectionAddress}/${tokenId}`);
    }
  };

  if (isListView || variant === "horizontal") {
    return (
      <Card
        className={`group overflow-hidden border-border bg-card hover:border-primary/50 transition-all duration-200 cursor-pointer ${className}`}
        onClick={handleCardClick}
      >
        <div className="flex">
          {/* Image */}
          <div className="relative w-24 h-24 flex-shrink-0 overflow-hidden">
            <img
              src={imageError ? '/placeholder.svg' : (image || '/placeholder.svg')}
              alt={displayTitle}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
              loading="lazy"
              decoding="async"
              onLoad={() => setImageLoading(false)}
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                if (target.src !== '/placeholder.svg') {
                  setImageLoading(false);
                  setImageError(true);
                }
              }}
            />
            {imageLoading && !imageError && (
              <div className="absolute inset-0 bg-card flex items-center justify-center">
                <Loader2 className="w-6 h-6 text-primary animate-spin" />
              </div>
            )}
            <ChainBadge chainId={chainId} size="sm" className="absolute top-1 left-1 z-10" />
          </div>
          
          {/* Content */}
          <div className="flex-1 p-3 flex items-center justify-between">
            <div className="flex-1 min-w-0">
              <h3 className="font-medium text-sm text-foreground truncate">{displayTitle}</h3>
              {lastSale && (
                <p className="text-xs text-muted-foreground mt-0.5">
                  Last sale {formatGAmount(lastSale.price)}
                </p>
              )}
            </div>
            
            {/* Price / Buy button */}
            <div className="flex items-center gap-2 ml-3">
              {canBuy ? (
                <Button
                  onClick={handleBuyNFT}
                  disabled={isPending || openMarketplace.isPending}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                  size="sm"
                >
                  {isPending || openMarketplace.isPending ? "..." : "Buy"} {formatGAmount(displayPrice, { showG: false })} {currency}
                </Button>
              ) : null}
              {/* Price always visible when not buyable */}
              {!canBuy && (
                <div className="flex items-baseline gap-1">
                  <span className="font-mono font-semibold text-foreground">
                    {formatGAmount(displayPrice, { showG: false })}
                  </span>
                  <span className="text-muted-foreground text-sm">{currency}</span>
                </div>
              )}
              {/* Price visible when buyable but not hovered */}
              {canBuy && (
                <div className="flex items-baseline gap-1 group-hover:opacity-0 transition-opacity duration-200">
                  <span className="font-mono font-semibold text-foreground">
                    {formatGAmount(displayPrice, { showG: false })}
                  </span>
                  <span className="text-muted-foreground text-sm">{currency}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card
      className={`group overflow-hidden border-border bg-card hover:border-primary/50 transition-all duration-200 cursor-pointer ${className}`}
      onClick={handleCardClick}
    >
      {/* Image Container */}
      <div className="relative aspect-square overflow-hidden">
        <img
          src={imageError ? '/placeholder.svg' : (optimizedImage || '/placeholder.svg')}
          alt={displayTitle}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          loading="lazy"
          decoding="async"
          onLoad={() => setImageLoading(false)}
          onError={(e) => {
            const target = e.target as HTMLImageElement;
            if (target.src !== '/placeholder.svg') {
              setImageLoading(false);
              setImageError(true);
            }
          }}
        />

        {/* Loading spinner overlay */}
        {imageLoading && !imageError && (
          <div className="absolute inset-0 bg-card flex items-center justify-center z-10">
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
          </div>
        )}

        {/* Chain badge */}
        <ChainBadge chainId={chainId} size="sm" className="absolute top-2 left-2 z-10" />
      </div>

      {/* Content below image - OpenSea style */}
      <CardContent className="p-3 space-y-1">
        {/* NFT Name */}
        <h3 className="font-medium text-sm text-foreground truncate">{displayTitle}</h3>
        
        {/* Price row with hover Buy button */}
        <div className="relative">
          {/* Price - always visible */}
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono font-semibold text-foreground">
              {formatGAmount(displayPrice, { showG: false })}
            </span>
            <span className="text-muted-foreground text-sm">{currency}</span>
          </div>
          
          {/* Last sale */}
          {lastSale && (
            <p className="text-xs text-muted-foreground mt-0.5">
              Last sale {formatGAmount(lastSale.price)}
            </p>
          )}

          {/* Buy Now button - appears on hover, overlays price */}
          {canBuy && (
            <div className="absolute inset-0 flex items-center opacity-0 group-hover:opacity-100 transition-opacity duration-200">
              <Button
                onClick={handleBuyNFT}
                disabled={isPending || openMarketplace.isPending}
                className="w-full h-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm rounded-none"
                size="sm"
              >
                {isPending || openMarketplace.isPending ? "Buying..." : "Buy now"}
                <span className="ml-2 font-mono">{formatGAmount(displayPrice, { showG: false })}</span>
                <span className="ml-1 text-primary-foreground/80">{currency}</span>
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
