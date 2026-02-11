import React, { MouseEvent } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import verifiedBadge from "@/assets/verified.png";
import { Trophy, Eye, UserPlus, UserMinus } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useFollow } from "@/hooks/useFollow";
import { useWallet } from "@/hooks/useWallet";

/**
 * Compact list item for a creator with a ripple effect on pointer down.
 * - Rendered as a button for keyboard accessibility.
 * - On click navigates to the creator profile (by wallet).
 * - JS ripple implemented inline: creates a circle at click position, animates and removes it.
 */

interface Creator {
  id: string;
  wallet_address: string;
  display_name: string;
  avatar_url: string;
  is_verified_creator: boolean;
  collection_count?: number;
  bio?: string;
  banner_url?: string;
  stats?: {
    totalSales?: string;
    totalNFTs?: number;
    followers?: string;
  };
}

interface Props {
  creator: Creator;
  onClick?: () => void;
}

export default function CreatorListItem({ creator, onClick }: Props) {
  const navigate = useNavigate();
  const { address } = useWallet();
  const { followCreator, unfollowCreator, isFollowing, isFollowingMutation, isUnfollowing } = useFollow();

  const isFollowingCreator = isFollowing(creator.wallet_address);
  const isOwnProfile = address?.toLowerCase() === creator.wallet_address.toLowerCase();

  // Navigate handler (fallback to provided onClick)
  const handleActivate = () => {
    if (onClick) return onClick();
    // default behavior: go to profile by wallet
    navigate(`/profile/${creator.wallet_address}`);
  };

  // Handle follow/unfollow
  const handleFollowToggle = async (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation(); // Prevent card click
    
    if (isFollowingCreator) {
      unfollowCreator.mutate(creator.wallet_address);
    } else {
      followCreator.mutate(creator.wallet_address);
    }
  };

  // Ripple effect: create a span positioned at click coordinates and animate it
  const handlePointerDown = (e: MouseEvent<HTMLButtonElement>) => {
    const btn = e.currentTarget;
    const rect = btn.getBoundingClientRect();

    // Create ripple element
    const ripple = document.createElement("span");
    const size = Math.max(rect.width, rect.height) * 1.2;
    const x = e.clientX - rect.left - size / 2;
    const y = e.clientY - rect.top - size / 2;

    ripple.style.position = "absolute";
    ripple.style.left = `${x}px`;
    ripple.style.top = `${y}px`;
    ripple.style.width = `${size}px`;
    ripple.style.height = `${size}px`;
    ripple.style.borderRadius = "50%";
    ripple.style.pointerEvents = "none";
    ripple.style.background = "radial-gradient(circle, rgba(99,102,241,0.18) 0%, rgba(99,102,241,0.06) 40%, transparent 60%)";
    ripple.style.transform = "scale(0)";
    ripple.style.opacity = "0.9";
    ripple.style.transition = "transform 600ms ease-out, opacity 600ms ease-out";
    ripple.className = "creator-ripple";

    btn.appendChild(ripple);

    // Force reflow then animate
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    ripple.offsetHeight;
    ripple.style.transform = "scale(3.2)";
    ripple.style.opacity = "0";

    // Remove after animation
    setTimeout(() => {
      ripple.remove();
    }, 700);
  };

  return (
    <li className="border-b border-border/50 last:border-b-0">
      <button
        onClick={handleActivate}
        onPointerDown={handlePointerDown}
        className="group relative w-full text-left flex items-center gap-4 p-3 pr-4 hover:bg-muted/50 transition-colors"
        aria-label={`Open profile for ${creator.display_name}`}
        type="button"
      >
        {/* Avatar */}
        <div className="flex-shrink-0">
          <Avatar className="h-12 w-12">
            {creator.avatar_url ? (
              <AvatarImage src={creator.avatar_url} alt={`${creator.display_name} avatar`} />
            ) : (
              <AvatarFallback className="bg-gradient-to-r from-lumio-primary to-lumio-secondary text-background font-bold">
                {creator.display_name?.[0] || "U"}
              </AvatarFallback>
            )}
          </Avatar>
        </div>

        {/* Main info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold truncate">{creator.display_name}</h3>
            {creator.is_verified_creator && (
              <span className="flex items-center gap-1 text-xs text-muted-foreground ml-1">
                <img src={verifiedBadge} alt="Verified" className="w-4 h-4" />
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{creator.bio}</p>
        </div>

        {/* Compact stats */}
        <div className="flex flex-col items-end justify-center text-right ml-3">
          <div className="text-xs text-muted-foreground">Collections</div>
          <div className="text-sm font-medium">{creator.collection_count ?? creator.stats?.totalNFTs ?? "—"}</div>
        </div>

        {/* Follow/Unfollow Button */}
        {!isOwnProfile && address && (
          <Button
            variant={isFollowingCreator ? "outline" : "default"}
            size="sm"
            onClick={handleFollowToggle}
            disabled={isFollowingMutation || isUnfollowing}
            className="ml-2"
          >
            {isFollowingCreator ? (
              <>
                <UserMinus className="w-4 h-4 mr-1" />
                Unfollow
              </>
            ) : (
              <>
                <UserPlus className="w-4 h-4 mr-1" />
                Follow
              </>
            )}
          </Button>
        )}
      </button>
    </li>
  );
}