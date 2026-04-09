import { useState, useMemo } from "react";
import { Tag, Gift, ArrowRightLeft, Coins, Package } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatGAmount } from "@/hooks/useGTokenPrice";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import { useCollectionChain } from "@/hooks/useCollectionChain";

type ActivityType = "sale" | "listing" | "offer" | "transfer" | "mint" | "all";

interface Activity {
  id: string;
  activity_type: string;
  price?: number;
  from_address?: string;
  to_address?: string;
  created_at: string;
  tx_hash?: string;
}

interface NFTActivityTabProps {
  collectionAddress: string;
  tokenId: string;
}

const activityFilters: { type: ActivityType; label: string; icon: React.ReactNode }[] = [
  { type: "all", label: "All", icon: null },
  { type: "sale", label: "Sale", icon: <Package className="w-3.5 h-3.5" /> },
  { type: "listing", label: "Listing", icon: <Tag className="w-3.5 h-3.5" /> },
  { type: "offer", label: "Item Offer", icon: <Gift className="w-3.5 h-3.5" /> },
  { type: "transfer", label: "Transfer", icon: <ArrowRightLeft className="w-3.5 h-3.5" /> },
  { type: "mint", label: "Mint", icon: <Coins className="w-3.5 h-3.5" /> },
];

function formatAddress(address?: string): string {
  if (!address) return "—";
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

function getActivityIcon(type: string) {
  switch (type.toLowerCase()) {
    case "sale":
    case "purchase":
      return <Package className="w-4 h-4 text-green-500" />;
    case "listing":
    case "list":
      return <Tag className="w-4 h-4 text-blue-500" />;
    case "offer":
      return <Gift className="w-4 h-4 text-purple-500" />;
    case "transfer":
      return <ArrowRightLeft className="w-4 h-4 text-orange-500" />;
    case "mint":
      return <Coins className="w-4 h-4 text-yellow-500" />;
    default:
      return <Package className="w-4 h-4 text-muted-foreground" />;
  }
}

export function NFTActivityTab({ collectionAddress, tokenId }: NFTActivityTabProps) {
  const [activeFilter, setActiveFilter] = useState<ActivityType>("all");
  const { getTxUrl } = useCollectionChain(collectionAddress);

  // Fetch activities for this specific NFT
  const { data: activities = [], isLoading } = useQuery({
    queryKey: ["nft-activity", collectionAddress, tokenId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("activities")
        .select("*")
        .eq("collection_address", collectionAddress.toLowerCase())
        .eq("token_id", parseInt(tokenId))
        .order("created_at", { ascending: false })
        .limit(50);

      if (error) {
        console.error("Error fetching NFT activities:", error);
        return [];
      }

      return (data || []) as Activity[];
    },
    enabled: !!collectionAddress && !!tokenId,
    staleTime: 30000,
  });

  const filteredActivities = useMemo(() => {
    if (activeFilter === "all") return activities;
    return activities.filter((a) => {
      const type = a.activity_type?.toLowerCase();
      switch (activeFilter) {
        case "sale":
          return type === "sale" || type === "purchase";
        case "listing":
          return type === "listing" || type === "list";
        case "offer":
          return type === "offer";
        case "transfer":
          return type === "transfer";
        case "mint":
          return type === "mint";
        default:
          return true;
      }
    });
  }, [activities, activeFilter]);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex gap-2 flex-wrap">
          {activityFilters.map((f) => (
            <div key={f.type} className="h-8 w-20 bg-muted/50 rounded-full animate-pulse" />
          ))}
        </div>
        <div className="space-y-2">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-14 bg-muted/50 rounded-lg animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filter Pills */}
      <div className="flex gap-2 flex-wrap">
        {activityFilters.map((filter) => (
          <button
            key={filter.type}
            onClick={() => setActiveFilter(filter.type)}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-colors border",
              activeFilter === filter.type
                ? "bg-foreground text-background border-foreground"
                : "bg-transparent text-foreground border-border hover:bg-muted"
            )}
          >
            {filter.icon}
            {filter.label}
          </button>
        ))}
      </div>

      {/* Activity Table */}
      {filteredActivities.length > 0 ? (
        <div className="overflow-hidden rounded-lg border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="text-left p-3 font-medium text-muted-foreground text-xs uppercase">Event</th>
                <th className="text-left p-3 font-medium text-muted-foreground text-xs uppercase">Price</th>
                <th className="text-left p-3 font-medium text-muted-foreground text-xs uppercase">From</th>
                <th className="text-left p-3 font-medium text-muted-foreground text-xs uppercase">To</th>
                <th className="text-right p-3 font-medium text-muted-foreground text-xs uppercase">Time</th>
              </tr>
            </thead>
            <tbody>
              {filteredActivities.map((activity) => (
                <tr key={activity.id} className="border-t border-border hover:bg-muted/30 transition-colors">
                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      {getActivityIcon(activity.activity_type)}
                      <span className="capitalize">{activity.activity_type}</span>
                    </div>
                  </td>
                  <td className="p-3">
                    {activity.price ? (
                      <span className="font-medium">{formatGAmount(activity.price)}</span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="p-3 font-mono text-xs">
                    {formatAddress(activity.from_address)}
                  </td>
                  <td className="p-3 font-mono text-xs">
                    {formatAddress(activity.to_address)}
                  </td>
                  <td className="p-3 text-right text-muted-foreground">
                    {activity.tx_hash ? (
                      <a
                        href={getTxUrl(activity.tx_hash)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-primary hover:underline"
                      >
                        {formatDistanceToNow(new Date(activity.created_at), { addSuffix: true })} ↗
                      </a>
                    ) : (
                      formatDistanceToNow(new Date(activity.created_at), { addSuffix: true })
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="text-center py-12 text-muted-foreground">
          <Package className="w-10 h-10 mx-auto mb-3 opacity-50" />
          <p>No activity found for this NFT</p>
        </div>
      )}
    </div>
  );
}
