import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { formatGAmount } from "@/hooks/useGTokenPrice";
import { cn } from "@/lib/utils";
import verifiedBadge from "@/assets/verified.png";
import { ArrowUp, ArrowDown } from "lucide-react";

interface TrendingCollection {
  collection_address: string;
  collection_name: string;
  collection_image?: string;
  is_verified?: boolean;
  floor_price?: number;
  volume_24h?: number;
  change_24h?: number;
  sales_24h?: number;
  total_volume?: number;
  listed_count?: number;
  total_items?: number;
}

interface TrendingCollectionsTableProps {
  collections: TrendingCollection[];
  isLoading?: boolean;
}

type TimeFilter = "1h" | "24h" | "7d";

export function TrendingCollectionsTable({ collections, isLoading }: TrendingCollectionsTableProps) {
  const navigate = useNavigate();
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("24h");

  const formatVolume = (volume: number) => {
    if (volume >= 1000000) return `${(volume / 1000000).toFixed(2)}M`;
    if (volume >= 1000) return `${(volume / 1000).toFixed(2)}K`;
    return volume.toFixed(2);
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-4">
          <h2 className="text-xl font-bold text-foreground">Trending</h2>
        </div>
        <div className="space-y-2">
          {[...Array(10)].map((_, i) => (
            <div key={i} className="h-16 border border-border/50 rounded-lg animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header with Time Filters */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-4">
          <h2 className="text-xl font-bold text-foreground">Trending</h2>
          <div className="flex items-center gap-1 bg-transparent border border-border rounded-lg p-1">
            {(["1h", "24h", "7d"] as TimeFilter[]).map((filter) => (
              <button
                key={filter}
                onClick={() => setTimeFilter(filter)}
                className={cn(
                  "px-3 py-1 text-sm font-medium rounded-md transition-colors",
                  timeFilter === filter
                    ? "bg-muted text-white"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {filter.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Table - Mobile scrollable wrapper */}
      <div className="border border-border rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          {/* Header Row */}
          <div className="flex items-center min-w-max border-b border-border bg-transparent text-xs text-muted-foreground uppercase tracking-wider">
            <div className="w-[40px] md:w-[50px] py-3 px-3 text-center">#</div>
            <div className="flex-[2.5] min-w-[180px] py-3 px-3">Collection</div>
            <div className="flex-1 min-w-[80px] py-3 px-3 text-right">Floor</div>
            <div className="flex-1 min-w-[80px] py-3 px-3 text-right">24h Vol</div>
            <div className="flex-1 min-w-[70px] py-3 px-3 text-right">Change</div>
            <div className="flex-[0.8] min-w-[60px] py-3 px-3 text-right">Sales</div>
            <div className="flex-1 min-w-[90px] py-3 px-3 text-right">Total Vol</div>
            <div className="flex-1 min-w-[80px] py-3 px-3 text-right">Listed</div>
          </div>

          {/* Body Rows */}
          {collections.map((collection, index) => {
            const listedPercent = collection.total_items && collection.listed_count
              ? ((collection.listed_count / collection.total_items) * 100).toFixed(1)
              : "0";

            return (
              <div
                key={collection.collection_address}
                onClick={() => navigate(`/collection/${collection.collection_address}`)}
                className="flex items-center min-w-max border-b border-border/50 last:border-b-0 hover:bg-muted/30 cursor-pointer transition-colors"
              >
                {/* Rank */}
                <div className="w-[40px] md:w-[50px] py-3 px-3 text-center text-muted-foreground font-medium">
                  {index + 1}
                </div>

                {/* Collection */}
                <div className="flex-[2.5] min-w-[180px] py-3 px-3">
                  <div className="flex items-center gap-2">
                    <img
                      src={collection.collection_image || "/placeholder.svg"}
                      alt={collection.collection_name}
                      className="w-9 h-9 rounded-lg object-cover flex-shrink-0"
                      loading="lazy"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1">
                        <span className="font-medium text-foreground text-sm truncate max-w-[120px]">
                          {collection.collection_name}
                        </span>
                        {collection.is_verified && (
                          <img src={verifiedBadge} alt="" className="w-3.5 h-3.5 flex-shrink-0" />
                        )}
                      </div>
                      {collection.total_items && (
                        <span className="text-xs text-muted-foreground">
                          {collection.total_items.toLocaleString()} items
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Floor */}
                <div className="flex-1 min-w-[80px] py-3 px-3 text-right">
                  <span className="font-medium text-foreground text-sm">
                    {formatGAmount(collection.floor_price || 0)}
                  </span>
                </div>

                {/* 24h Volume */}
                <div className="flex-1 min-w-[80px] py-3 px-3 text-right">
                  <span className={cn(
                    "font-medium text-sm",
                    (collection.volume_24h || 0) > 0 ? "text-foreground" : "text-muted-foreground"
                  )}>
                    {collection.volume_24h 
                      ? formatGAmount(collection.volume_24h)
                      : "0.00"}
                  </span>
                </div>

                {/* Change */}
                <div className="flex-1 min-w-[70px] py-3 px-3 text-right">
                  {collection.change_24h !== undefined && collection.change_24h !== 0 ? (
                    <span className={cn(
                      "flex items-center justify-end gap-0.5 font-medium text-sm",
                      collection.change_24h > 0 ? "text-green-500" : "text-red-500"
                    )}>
                      {collection.change_24h > 0 ? (
                        <ArrowUp className="w-3 h-3" />
                      ) : (
                        <ArrowDown className="w-3 h-3" />
                      )}
                      {Math.abs(collection.change_24h).toFixed(1)}%
                    </span>
                  ) : (
                    <span className="text-muted-foreground text-sm">0.0%</span>
                  )}
                </div>

                {/* Sales */}
                <div className="flex-[0.8] min-w-[60px] py-3 px-3 text-right">
                  <span className="font-medium text-foreground text-sm">
                    {collection.sales_24h || 0}
                  </span>
                </div>

                {/* Total Volume */}
                <div className="flex-1 min-w-[90px] py-3 px-3 text-right">
                  <span className="font-medium text-foreground text-sm">
                    {formatVolume(collection.total_volume || 0)} G
                  </span>
                </div>

                {/* Listed */}
                <div className="flex-1 min-w-[80px] py-3 px-3 text-right">
                  <span className="font-medium text-foreground text-sm">
                    {collection.listed_count || 0}
                  </span>
                  <span className="text-xs text-muted-foreground ml-1">
                    ({listedPercent}%)
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
