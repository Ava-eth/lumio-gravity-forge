import { Bell, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { useActivity } from "@/hooks/useActivity";
import { formatDistanceToNow } from "date-fns";
import { useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";

export function NotificationBell() {
  const { activities = [], isLoading, unreadCount, markAsRead, markAllAsRead } = useActivity();
  const navigate = useNavigate();

  const handleNotificationClick = (activity: any) => {
    // Mark as read
    if (!activity.is_read) {
      console.log('🔔 Marking notification as read:', activity.id);
      markAsRead(activity.id);
    }

    // Navigate based on activity type
    switch (activity.activity_type) {
      case 'follow':
      case 'followed':
        // Navigate to the follower's profile
        if (activity.from_address) {
          navigate(`/profile/${activity.from_address}`);
        }
        break;
        
      case 'deploy':
        // Navigate to the deployed collection
        if (activity.collection_address) {
          navigate(`/collection/${activity.collection_address}`);
        } else if (activity.collection_id) {
          navigate(`/collection/${activity.collection_id}`);
        }
        break;
        
      case 'mint':
      case 'list':
      case 'delist':
      case 'sale':
      case 'purchase':
      case 'transfer':
      case 'like':
      case 'bid':
      case 'auction_start':
      case 'auction_end':
      case 'auction_won':
      case 'auction_outbid':
      case 'offer_received':
      case 'offer_made':
      case 'offer_accepted':
        // Navigate to the NFT page
        // Check for both undefined and null since token_id could be null in database
        if (activity.collection_address && activity.token_id != null) {
          navigate(`/nft/${activity.collection_address}/${activity.token_id}`);
        } else if (activity.collection_id) {
          navigate(`/collection/${activity.collection_id}`);
        } else if (activity.collection_address) {
          // Temporary fallback for old activities without token_id - navigate to collection
          navigate(`/collection/${activity.collection_address}`);
        }
        break;
        
      default:
        // Fallback: try NFT page, then collection
        // Check for both undefined and null since token_id could be null in database
        if (activity.collection_address && activity.token_id != null) {
          navigate(`/nft/${activity.collection_address}/${activity.token_id}`);
        } else if (activity.collection_id) {
          navigate(`/collection/${activity.collection_id}`);
        } else if (activity.collection_address) {
          // Fallback: navigate to collection using collection_address
          navigate(`/collection/${activity.collection_address}`);
        }
    }
  };

  const getNotificationIcon = (type: string) => {
    const icons: Record<string, string> = {
      like: "❤️",
      follow: "👤",
      buy: "🎉",
      purchase: "🎉",
      sell: "💰",
      sale: "💰",
      list: "📝",
      delist: "🔕",
      bid: "🔨",
      auction_start: "🏁",
      auction_end: "🏆",
      auction_won: "🏆",
      auction_outbid: "⚠️",
      offer_received: "💌",
      offer_made: "📨",
      offer_accepted: "✅",
      transfer: "📦",
      mint: "✨",
      deploy: "🚀",
    };
    return icons[type] || "🔔";
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="relative">
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <Badge
              variant="destructive"
              className="absolute -top-1 -right-1 h-5 w-5 p-0 flex items-center justify-center text-xs"
            >
              {unreadCount > 9 ? "9+" : unreadCount}
            </Badge>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 md:w-96">
        <div className="flex items-center justify-between p-4">
          <h4 className="font-semibold">Notifications</h4>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                console.log('🔔 Mark all as read button clicked!');
                markAllAsRead();
              }}
              className="text-xs"
            >
              <Check className="h-3 w-3 mr-1" />
              Mark all read
            </Button>
          )}
        </div>
        <DropdownMenuSeparator />
        
        {isLoading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            Loading notifications...
          </div>
        ) : activities.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            <Bell className="h-12 w-12 mx-auto mb-2 opacity-20" />
            <p>No notifications yet</p>
          </div>
        ) : (
          <ScrollArea className="h-[400px]">
            {activities.map((activity) => (
              <DropdownMenuItem
                key={activity.id}
                className={cn(
                  "flex gap-3 p-4 cursor-pointer",
                  !activity.is_read && "bg-primary/5"
                )}
                onClick={() => handleNotificationClick(activity)}
              >
                {/* NFT Image or Icon */}
                <div className="flex-shrink-0">
                  {activity.nft_image_url ? (
                    <img
                      src={activity.nft_image_url}
                      alt={activity.nft_name || "NFT"}
                      className="w-12 h-12 rounded-lg object-cover"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center text-2xl">
                      {getNotificationIcon(activity.activity_type)}
                    </div>
                  )}
                </div>

                {/* Notification Content */}
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">
                    {activity.title || activity.activity_type}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {activity.message || `${activity.activity_type} activity`}
                  </p>
                  {activity.price && (
                    <p className="text-xs font-medium mt-1">
                      {activity.price} {activity.currency || 'G'}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground mt-1">
                    {formatDistanceToNow(new Date(activity.created_at), { addSuffix: true })}
                  </p>
                </div>

                {/* Unread Indicator */}
                {!activity.is_read && (
                  <div className="flex-shrink-0">
                    <div className="w-2 h-2 bg-primary rounded-full" />
                  </div>
                )}
              </DropdownMenuItem>
            ))}
          </ScrollArea>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
