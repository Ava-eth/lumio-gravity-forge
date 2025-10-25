import { Heart, Eye, ShoppingCart } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";
import { useMarketplace } from "@/hooks/useMarketplace";
import { useWallet } from "@/hooks/useWallet";
import { parseEther } from "viem";
import { useNFTStats } from "@/hooks/useNFTStats";
import { useNFTLike } from "@/hooks/useNFTLike";

interface NFTCardProps {
  image: string;
  name?: string;
  creator: string;
  price: string | number;
  currency?: string;
  collectionAddress?: string;
  tokenId?: bigint;
  seller?: string;
  isMarketplaceListing?: boolean;
  className?: string;
}

export function NFTCard({
  image,
  name,
  creator,
  price,
  currency = "G",
  collectionAddress,
  tokenId,
  seller,
  isMarketplaceListing = false,
  className = "",
}: NFTCardProps) {
  const navigate = useNavigate();
  const { buyNFT, isPending } = useMarketplace();
  const { address, isConnected } = useWallet();
  const { likes, views } = useNFTStats(collectionAddress || "", tokenId?.toString() || "0");
  const {
    isLiked,
    toggleLike,
    isLoading: isLikeLoading,
  } = useNFTLike(collectionAddress || "", tokenId?.toString() || "", seller || "");

  const isOwner = seller && address?.toLowerCase() === seller.toLowerCase();
  const displayPrice = typeof price === "number" ? price.toString() : price;

  const handleCardClick = () => {
    if (collectionAddress && tokenId) {
      navigate(`/nft/${collectionAddress}/${tokenId}`);
    }
  };

  const handleLike = (e: React.MouseEvent) => {
    e.stopPropagation(); // prevent triggering navigation
    toggleLike();
  };

  const handleBuy = (e: React.MouseEvent) => {
    e.stopPropagation(); // prevent navigation when buying
    if (collectionAddress && tokenId) {
      const priceInWei = parseEther(displayPrice);
      buyNFT(collectionAddress, tokenId, priceInWei);
    }
  };

  return (
    <Card
      onClick={handleCardClick}
      className={`relative aspect-square overflow-hidden rounded-2xl border border-border hover:shadow-xl hover:shadow-primary/10 transition-all duration-300 cursor-pointer bg-lumio-surface ${className}`}
    >
      {/* NFT Image */}
      <img
        src={image}
        alt={name || "NFT"}
        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
      />

      {/* Hover Overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent opacity-0 hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-4 pointer-events-none">
        {/* Content */}
        <div className="space-y-1 pointer-events-none">
          <h3 className="text-white font-semibold text-lg truncate">{name || "Untitled NFT"}</h3>
          <p className="text-gray-300 text-sm">by {creator}</p>
        </div>

        <div className="mt-3 flex items-center justify-between pointer-events-none">
          <div className="flex items-center gap-3 text-white">
            <button
              onClick={handleLike}
              disabled={isLikeLoading}
              className="flex items-center gap-1 text-sm hover:text-primary transition-colors pointer-events-auto"
            >
              <Heart className={`w-4 h-4 ${isLiked ? "fill-red-500 text-red-500" : ""}`} />
              {likes}
            </button>

            <span className="flex items-center gap-1 text-sm pointer-events-none">
              <Eye className="w-4 h-4" /> {views}
            </span>
          </div>

          <div className="text-right pointer-events-none">
            <p className="text-xs text-gray-300">Price</p>
            <p className="font-semibold text-white">
              {displayPrice} {currency}
            </p>
          </div>
        </div>

        {/* Buy / Connect / Owner */}
        <div className="mt-3 pointer-events-auto">
          {isMarketplaceListing && !isOwner && isConnected && (
            <Button
              onClick={handleBuy}
              disabled={isPending}
              className="w-full bg-primary text-white hover:bg-primary/90"
              size="sm"
            >
              <ShoppingCart className="w-4 h-4 mr-2" />
              {isPending ? "Processing..." : `Buy for ${displayPrice} ${currency}`}
            </Button>
          )}

          {isMarketplaceListing && !isConnected && (
            <Button disabled variant="outline" className="w-full text-white border-white/30" size="sm">
              Connect Wallet to Buy
            </Button>
          )}

          {isOwner && <Badge className="absolute top-3 right-3 bg-primary/90 text-white">You Own This</Badge>}
        </div>
      </div>
    </Card>
  );
}
