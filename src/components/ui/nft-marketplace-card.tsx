import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useMarketplace } from "@/hooks/useMarketplace";
import { useWallet } from "@/hooks/useWallet";
import type { Listing } from "@/hooks/useMarketplaceListings";
import { BuyNFTDialog } from "@/components/marketplace/BuyNFTDialog";
import { formatGAmount } from "@/hooks/useGTokenPrice";
import { useState } from "react";
import { resolveUrl } from "@/lib/ipfs-resolver";
import { ChainBadge } from "@/components/ui/chain-badge";
import { getChainCurrency } from "@/lib/chainCurrency";

interface NFTMarketplaceCardProps {
  listing: Listing & { chainId?: number; currency?: string };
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
  /** Skip fetching individual NFT stats for performance in grids (default: true) */
  disableStats?: boolean;
  /** Display variant: grid (default) or list for compact horizontal layout */
  variant?: "grid" | "list";
  /** Additional data for list view */
  listData?: {
    ownerAddress?: string;
    rarityRank?: number;
    topOffer?: string;
    lastSale?: string;
    listedAt?: string;
  };
}

export function NFTMarketplaceCard({ listing, collectionAddress, collectionImage, metadata, externalListing, disableStats = true, variant = "grid", listData }: NFTMarketplaceCardProps) {
  const { buyNFT, delistNFT, isPending } = useMarketplace();
  const { isConnected, address } = useWallet();
  const navigate = useNavigate();
  
  // Image loading state
  const [imageLoading, setImageLoading] = useState(true);
  const [imageError, setImageError] = useState(false);

  // Use collection image as fallback if NFT image is not available
  const displayImage = metadata?.image || collectionImage;
  // Optimize image: use thumb size (150px) for grid cards with WebP format
  const optimizedImage = displayImage ? resolveUrl(displayImage, { 
    size: 'thumb',
    format: 'webp',
    quality: 85
  }) : null;
  const displayTitle = metadata?.name || `NFT #${listing.tokenId}`;
  
  // Chain-aware currency for multi-chain marketplace (Monad => MON, Base => ETH, Gravity => G)
  const chainId = (listing as any).chainId as number | undefined;
  const currencyLabel = (listing as any).currency || getChainCurrency(chainId);
  const showChainBadge = chainId && chainId !== 1625;
  
  // Determine if this is an external listing
  const isExternalListing = !!externalListing;
  const price = (Number(listing.price) / 1e18).toFixed(4);
  const isOwner = address?.toLowerCase() === listing.seller.toLowerCase();
  const canBuy = listing.active && isConnected && !isOwner;

  const handleBuyNFT = (e: React.MouseEvent) => {
    e.stopPropagation();
    
    if (isExternalListing) {
      navigate(`/nft/${collectionAddress}/${listing.tokenId}`);
    } else {
      buyNFT(collectionAddress, listing.tokenId, listing.price);
    }
  };

  const handleCardClick = () => {
    navigate(`/nft/${collectionAddress}/${listing.tokenId}`);
  };

  // List variant - OpenSea-style table row
  if (variant === "list") {
    const truncateAddress = (addr?: string) => {
      if (!addr) return '—';
      return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
    };

    const formatTimeAgo = (dateStr?: string) => {
      if (!dateStr) return '—';
      const date = new Date(dateStr);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMs / 3600000);
      const diffDays = Math.floor(diffMs / 86400000);
      
      if (diffMins < 60) return `${diffMins}m ago`;
      if (diffHours < 24) return `${diffHours}h ago`;
      if (diffDays < 30) return `${diffDays}d ago`;
      return date.toLocaleDateString();
    };

    return (
      <div
        className="group border-b border-border/50 hover:bg-muted/30 transition-all duration-200 cursor-pointer"
        onClick={handleCardClick}
      >
        <div className="flex items-center p-3 gap-4 min-w-max">
          {/* Item: Thumbnail + Name (fixed width) */}
          <div className="flex items-center gap-3 w-[200px] flex-shrink-0">
            <div className="relative w-12 h-12 flex-shrink-0 rounded-md overflow-hidden">
              {optimizedImage ? (
                <img
                  src={imageError ? '/placeholder.svg' : optimizedImage}
                  alt={displayTitle}
                  className="w-full h-full object-cover"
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
              ) : (
                <div className="w-full h-full bg-muted/50 flex items-center justify-center">
                  <div className="text-xs font-bold text-muted-foreground/60">NFT</div>
                </div>
              )}
              {imageLoading && optimizedImage && !imageError && (
                <div className="absolute inset-0 bg-background flex items-center justify-center">
                  <Loader2 className="w-3 h-3 text-primary animate-spin" />
                </div>
              )}
            </div>
            <span className="font-medium text-sm text-foreground truncate">{displayTitle}</span>
          </div>

          {/* Rarity (show rank or dash) */}
          <div className="w-[80px] flex-shrink-0 text-center">
            {listData?.rarityRank ? (
              <span className={`text-sm font-medium ${
                listData.rarityRank <= 10 ? 'text-yellow-400' :
                listData.rarityRank <= 100 ? 'text-purple-400' :
                listData.rarityRank <= 500 ? 'text-blue-400' :
                'text-muted-foreground'
              }`}>
                #{listData.rarityRank.toLocaleString()}
              </span>
            ) : (
              <span className="text-sm text-muted-foreground">—</span>
            )}
          </div>

          {/* Price */}
          <div className="w-[120px] flex-shrink-0">
            {listing.active ? (
              <div className="flex items-center gap-1.5">
                <span className="font-mono font-semibold text-sm text-foreground">
                  {formatGAmount(price, { showG: false })}
                </span>
                <span className="text-xs text-muted-foreground px-1.5 py-0.5 bg-muted/50 rounded">G</span>
              </div>
            ) : (
              <span className="text-sm text-muted-foreground">—</span>
            )}
          </div>

          {/* Top Offer */}
          <div className="w-[100px] flex-shrink-0">
            {listData?.topOffer ? (
              <span className="text-sm text-muted-foreground">{listData.topOffer} G</span>
            ) : (
              <span className="text-sm text-muted-foreground">—</span>
            )}
          </div>

          {/* Last Sale */}
          <div className="w-[100px] flex-shrink-0">
            {listData?.lastSale ? (
              <span className="text-sm text-muted-foreground">{listData.lastSale} G</span>
            ) : (
              <span className="text-sm text-muted-foreground">—</span>
            )}
          </div>

          {/* Owner */}
          <div className="w-[120px] flex-shrink-0">
            <span className="text-sm text-muted-foreground font-mono">
              {truncateAddress(listData?.ownerAddress || listing.seller)}
            </span>
          </div>

          {/* Listed */}
          <div className="w-[80px] flex-shrink-0 text-right">
            <span className="text-sm text-muted-foreground">
              {formatTimeAgo(listData?.listedAt)}
            </span>
          </div>
        </div>
      </div>
    );
  }

  // Grid variant - default
  return (
    <Card
      className="group overflow-hidden border-border bg-transparent hover:border-border/80 transition-all duration-200 cursor-pointer"
      onClick={handleCardClick}
    >
      {/* Image Container */}
      <div className="relative aspect-square overflow-hidden">
        {optimizedImage ? (
          <img
            src={imageError ? '/placeholder.svg' : optimizedImage}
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
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center">
            <div className="text-3xl font-bold text-muted-foreground/60">NFT</div>
          </div>
        )}

        {/* Loading spinner overlay */}
        {imageLoading && optimizedImage && !imageError && (
          <div className="absolute inset-0 bg-background flex items-center justify-center z-10">
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
          </div>
        )}

        {/* Chain badge for non-Gravity (Monad / Base) listings */}
        {showChainBadge && (
          <div className="absolute top-2 left-2 z-20">
            <ChainBadge chainId={chainId} size="sm" />
          </div>
        )}
      </div>

      {/* Content below image - OpenSea style */}
      <CardContent className="p-3 space-y-1">
        {/* NFT Name */}
        <h3 className="font-medium text-sm text-foreground truncate">{displayTitle}</h3>
        
        {/* Price row with hover Buy button */}
        <div className="relative min-h-[2.5rem]">
          {/* Price - always visible */}
          {listing.active ? (
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono font-semibold text-foreground">
                {formatGAmount(price, { showG: false })}
              </span>
              <span className="text-muted-foreground text-sm">{currencyLabel}</span>
            </div>
          ) : (
            <div className="text-sm text-muted-foreground">Not listed</div>
          )}

          {/* Buy Now button - appears on hover, overlays price */}
          {canBuy && !isExternalListing && (
            <div className="absolute inset-0 flex items-center opacity-0 group-hover:opacity-100 transition-opacity duration-200">
              <Button
                onClick={handleBuyNFT}
                disabled={isPending}
                className="w-full h-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm rounded-none"
                size="sm"
              >
                {isPending ? "Buying..." : "Buy now"} {formatGAmount(price, { showG: false })} {currencyLabel}
              </Button>
            </div>
          )}

          {/* External listing Buy Dialog */}
          {canBuy && isExternalListing && externalListing && externalListing.list_id !== null && externalListing.list_id !== undefined && (
            <div className="absolute inset-0 flex items-center opacity-0 group-hover:opacity-100 transition-opacity duration-200">
              <BuyNFTDialog
                listId={String(externalListing.list_id)}
                price={externalListing.price.toString()}
                payToken="0x0000000000000000000000000000000000000000"
                maxAmount={1}
                isERC1155={false}
                sellerAddress={externalListing.seller_address}
              >
                <Button
                  className="w-full h-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm rounded-none"
                  size="sm"
                >
                  Buy now {formatGAmount(price, { showG: false })} {currencyLabel}
                </Button>
              </BuyNFTDialog>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
