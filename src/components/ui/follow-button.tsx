import { Button } from "@/components/ui/button";
import { useFollow } from "@/hooks/useFollow";
import { useWallet } from "@/hooks/useWallet";
import { UserPlus, UserMinus } from "lucide-react";

interface FollowButtonProps {
  creatorWallet: string;
  variant?: "default" | "outline" | "ghost";
  size?: "sm" | "default" | "lg";
}

export function FollowButton({ creatorWallet, variant = "default", size = "default" }: FollowButtonProps) {
  const { address } = useWallet();
  const { isFollowing: checkIsFollowing, followCreator, unfollowCreator, isFollowingMutation, isUnfollowing } = useFollow();

  if (!address || address === creatorWallet) {
    return null;
  }

  const isFollowing = checkIsFollowing(creatorWallet);
  const isLoading = isFollowingMutation || isUnfollowing;

  const handleClick = () => {
    if (isFollowing) {
      unfollowCreator.mutate(creatorWallet);
    } else {
      followCreator.mutate(creatorWallet);
    }
  };

  return (
    <Button
      onClick={handleClick}
      disabled={isLoading}
      variant={isFollowing ? "outline" : variant}
      size={size}
      className="gap-2"
    >
      {isFollowing ? (
        <>
          <UserMinus className="h-4 w-4" />
          {isLoading ? "Unfollowing..." : "Unfollow"}
        </>
      ) : (
        <>
          <UserPlus className="h-4 w-4" />
          {isLoading ? "Following..." : "Follow"}
        </>
      )}
    </Button>
  );
}