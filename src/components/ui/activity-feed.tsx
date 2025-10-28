import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Activity as ActivityIcon, ShoppingCart, Upload, ArrowRightLeft, Heart, Rocket, Lock, Unlock } from "lucide-react";
import { Activity } from "@/hooks/useActivity";

interface ActivityFeedProps {
  activities: Activity[];
  isLoading?: boolean;
  showGlobal?: boolean;
}

export function ActivityFeed({ activities, isLoading, showGlobal = false }: ActivityFeedProps) {
  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'mint':
        return <Rocket className="w-4 h-4" />;
      case 'list':
        return <ShoppingCart className="w-4 h-4" />;
      case 'sale':
        return <ShoppingCart className="w-4 h-4" />;
      case 'purchase':
        return <ShoppingCart className="w-4 h-4" />;
      case 'transfer':
        return <ArrowRightLeft className="w-4 h-4" />;
      case 'like':
        return <Heart className="w-4 h-4" />;
      case 'deploy':
        return <Upload className="w-4 h-4" />;
      case 'stake':
        return <Lock className="w-4 h-4" />;
      case 'unstake':
        return <Unlock className="w-4 h-4" />;
      case 'delist':
        return <ShoppingCart className="w-4 h-4" />;
      default:
        return <ActivityIcon className="w-4 h-4" />;
    }
  };

  const getActivityColor = (type: string) => {
    switch (type) {
      case 'mint':
        return 'bg-green-500';
      case 'list':
        return 'bg-blue-500';
      case 'sale':
      case 'purchase':
        return 'bg-purple-500';
      case 'transfer':
        return 'bg-orange-500';
      case 'like':
        return 'bg-red-500';
      case 'deploy':
        return 'bg-indigo-500';
      case 'stake':
        return 'bg-yellow-500';
      case 'unstake':
        return 'bg-cyan-500';
      case 'delist':
        return 'bg-gray-500';
      default:
        return 'bg-gray-500';
    }
  };

  const getActivityText = (activity: Activity) => {
    const name = activity.user_display_name || 'Unknown';
    const type = activity.activity_type as string;
    
    switch (type) {
      case 'mint':
        return `${name} minted ${activity.nft_name || 'an NFT'}`;
      case 'list':
        return `${name} listed ${activity.nft_name || 'an NFT'} for ${activity.price} ${activity.currency}`;
      case 'delist':
        return `${name} delisted ${activity.nft_name || 'an NFT'}`;
      case 'sale':
        return `${name} sold ${activity.nft_name || 'an NFT'} for ${activity.price} ${activity.currency}`;
      case 'purchase':
        return `${name} purchased ${activity.nft_name || 'an NFT'} for ${activity.price} ${activity.currency}`;
      case 'transfer':
        return `${name} transferred ${activity.nft_name || 'an NFT'}`;
      case 'like':
        return `${name} liked ${activity.nft_name || 'an NFT'}`;
      case 'deploy':
        return `${name} deployed a new contract`;
      case 'stake':
        return `${name} staked ${activity.nft_name || `NFT #${activity.token_id}`}`;
      case 'unstake':
        return `${name} unstaked ${activity.nft_name || `NFT #${activity.token_id}`}`;
      default:
        return `${name} performed an action`;
    }
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    
    const minutes = Math.floor(diff / (1000 * 60));
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    
    if (minutes < 60) {
      return `${minutes}m ago`;
    } else if (hours < 24) {
      return `${hours}h ago`;
    } else {
      return `${days}d ago`;
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ActivityIcon className="w-5 h-5" />
            {showGlobal ? 'Global Activity' : 'Your Activity'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-3 animate-pulse">
                <div className="w-8 h-8 bg-muted rounded-full" />
                <div className="flex-1">
                  <div className="h-4 bg-muted rounded w-3/4 mb-2" />
                  <div className="h-3 bg-muted rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (activities.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ActivityIcon className="w-5 h-5" />
            {showGlobal ? 'Global Activity' : 'Your Activity'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <ActivityIcon className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">
              {showGlobal ? 'No recent activity' : 'No activity yet. Start by minting or listing NFTs!'}
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ActivityIcon className="w-5 h-5" />
          {showGlobal ? 'Global Activity' : 'Your Activity'}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {activities.map((activity) => (
            <div key={activity.id} className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted/30 transition-colors">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white ${getActivityColor(activity.activity_type)}`}>
                {getActivityIcon(activity.activity_type)}
              </div>
              
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground">
                  {getActivityText(activity)}
                </p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xs text-muted-foreground">
                    {formatTime(activity.created_at)}
                  </span>
                  {activity.transaction_hash && (
                    <Badge variant="outline" className="text-xs">
                      <a 
                        href={`https://explorer.gravity.xyz/tx/${activity.transaction_hash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:underline"
                      >
                        View TX
                      </a>
                    </Badge>
                  )}
                </div>
              </div>

              {activity.price && (
                <div className="text-right">
                  <p className="text-sm font-semibold text-primary">
                    {activity.price} {activity.currency}
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}