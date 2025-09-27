import { Button } from "@/components/ui/button";
import { useLike } from "@/hooks/useLike";
import { useWallet } from "@/hooks/useWallet";
import { Heart } from "lucide-react";
import { cn } from "@/lib/utils";

interface LikeButtonProps {
  nftId: string;
  variant?: "default" | "outline" | "ghost";
  size?: "sm" | "default" | "lg";
  showText?: boolean;
}

export function LikeButton({ nftId, variant = "ghost", size = "default", showText = false }: LikeButtonProps) {
  const { address } = useWallet();
  const { isLiked, likeNFT, unlikeNFT, isLiking, isUnliking } = useLike();

  if (!address) {
    return null;
  }

  const liked = isLiked(nftId);
  const isLoading = isLiking || isUnliking;

  const handleClick = () => {
    if (liked) {
      unlikeNFT.mutate(nftId);
    } else {
      likeNFT.mutate(nftId);
    }
  };

  return (
    <Button
      onClick={handleClick}
      disabled={isLoading}
      variant={variant}
      size={size}
      className={cn(
        "gap-2",
        liked && "text-red-500 hover:text-red-600"
      )}
    >
      <Heart 
        className={cn(
          "h-4 w-4",
          liked && "fill-current"
        )} 
      />
      {showText && (
        <>
          {liked ? "Liked" : "Like"}
        </>
      )}
    </Button>
  );
}