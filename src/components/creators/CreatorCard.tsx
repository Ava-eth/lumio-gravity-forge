import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { CopyableAddress } from "@/components/ui/copyable-address";
import { FollowButton } from "@/components/ui/follow-button";
import { Eye, Trophy, Palette } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useUserStats } from "@/hooks/useUserStats";
import verifiedBadge from "@/assets/verified.png";

interface Creator {
  id: string;
  wallet_address: string;
  display_name: string;
  bio: string;
  avatar_url: string;
  banner_url?: string;
  is_verified_creator: boolean;
}

interface CreatorCardProps {
  creator: Creator;
}

export function CreatorCard({ creator }: CreatorCardProps) {
  const navigate = useNavigate();
  const { data: stats, isLoading } = useUserStats(creator.wallet_address);

  const formatNumber = (num: number) => {
    if (num >= 1000) {
      return `${(num / 1000).toFixed(1)}K`;
    }
    return num.toString();
  };

  const formatSales = (volume: number) => {
    if (volume >= 1000) {
      return `${(volume / 1000).toFixed(1)}K G`;
    }
    return `${volume.toFixed(1)} G`;
  };

  return (
    <Card className="overflow-hidden hover:shadow-lg transition-shadow scale-100 max-w-sm mx-auto w-full">
      {/* Banner */}
      <div className="h-24 bg-gradient-to-r from-lumio-primary/20 to-lumio-secondary/20 relative">
        {creator.banner_url ? (
          <img 
            src={creator.banner_url} 
            alt={`${creator.display_name} banner`}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-r from-lumio-primary/20 to-lumio-secondary/20" />
        )}
        <div className="absolute -bottom-4 left-4">
          <Avatar className="h-12 w-12 border-3 border-background">
            <AvatarImage src={creator.avatar_url} />
            <AvatarFallback className="bg-gradient-to-r from-lumio-primary to-lumio-secondary text-background text-lg font-bold">
              {creator.display_name[0]}
            </AvatarFallback>
          </Avatar>
        </div>
      </div>

      <CardHeader className="pt-6">
        <div className="flex items-center gap-2 mb-2">
          <CardTitle className="text-lg">{creator.display_name}</CardTitle>
          {creator.is_verified_creator && (
            <div className="flex items-center gap-1">
              <img 
                src={verifiedBadge} 
                alt="Verified" 
                className="h-4 w-4"
              />
              <span className="text-xs font-medium text-blue-600 dark:text-blue-400">Verified</span>
            </div>
          )}
        </div>
        <p className="text-muted-foreground text-sm">{creator.bio}</p>
        <CopyableAddress 
          address={creator.wallet_address}
          isVerified={creator.is_verified_creator}
          className="mt-2"
        />
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 text-center">
          <div>
            <p className="text-sm font-medium text-muted-foreground">Total Sales</p>
            <p className="text-lg font-bold text-lumio-primary">
              {isLoading ? '...' : formatSales(stats?.totalVolume || 0)}
            </p>
          </div>
          <div>
            <p className="text-sm font-medium text-muted-foreground">NFTs</p>
            <p className="text-lg font-bold">
              {isLoading ? '...' : stats?.totalNFTs || 0}
            </p>
          </div>
          <div>
            <p className="text-sm font-medium text-muted-foreground">Followers</p>
            <p className="text-lg font-bold">
              {isLoading ? '...' : formatNumber(stats?.followers || 0)}
            </p>
          </div>
        </div>

        {/* Featured Artwork Placeholder */}
        <div>
          <h4 className="font-semibold mb-3 flex items-center gap-2">
            <Palette className="h-4 w-4" />
            Featured Artwork
          </h4>
          <div className="grid grid-cols-3 gap-2">
            {[1, 2, 3].map((index) => (
              <div key={index} className="relative group cursor-pointer">
                <div className="aspect-square bg-gradient-to-br from-lumio-primary/10 to-lumio-secondary/10 rounded-lg overflow-hidden">
                  <div className="w-full h-full bg-lumio-surface rounded-lg flex items-center justify-center">
                    <Palette className="h-8 w-8 text-lumio-primary opacity-50" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <FollowButton 
              creatorWallet={creator.wallet_address} 
              variant="outline" 
              size="sm" 
              className="flex-1"
            />
            <Button 
              variant="default" 
              className="flex-1"
              onClick={() => navigate(`/profile/${creator.wallet_address}`)}
            >
              <Eye className="h-4 w-4 mr-1" />
              View
            </Button>
          </div>
          <Button variant="outline" className="w-full">
            <Trophy className="h-4 w-4 mr-2" />
            Collection
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
