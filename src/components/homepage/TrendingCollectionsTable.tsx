import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { formatGAmount } from "@/hooks/useGTokenPrice";
import { cn } from "@/lib/utils";
import verifiedBadge from "@/assets/verified.png";
import { ArrowUp, ArrowDown, Minus, ChevronLeft, ChevronRight } from "lucide-react";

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
            <div key={i} className="h-16 bg-card/50 rounded-lg animate-pulse" />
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
          <div className="flex items-center gap-1 bg-muted rounded-lg p-1">
            {(["1h", "24h", "7d"] as TimeFilter[]).map((filter) => (
              <button
                key={filter}
                onClick={() => setTimeFilter(filter)}
                className={cn(
                  "px-3 py-1 text-sm font-medium rounded-md transition-colors",
                  timeFilter === filter
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {filter.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        {/* Mobile scroll hint */}
        <div className="flex items-center gap-1 text-xs text-muted-foreground sm:hidden">
          <ChevronLeft className="w-3 h-3" />
          <span>Scroll</span>
          <ChevronRight className="w-3 h-3" />
        </div>
      </div>

      {/* Table - Mobile scrollable wrapper */}
      <div className="-mx-4 sm:mx-0">
        <div className="overflow-x-auto px-4 sm:px-0 scrollbar-thin scrollbar-thumb-primary/20 scrollbar-track-transparent">
          <table className="w-full min-w-[640px]">
            {/* Header */}
            <thead>
              <tr className="text-left text-xs text-muted-foreground uppercase tracking-wider border-b border-border">
                <th className="pb-3 pl-2 whitespace-nowrap">#</th>
                <th className="pb-3 whitespace-nowrap min-w-[180px]">Collection</th>
                <th className="pb-3 text-right whitespace-nowrap">Floor</th>
                <th className="pb-3 text-right whitespace-nowrap">24h Vol</th>
                <th className="pb-3 text-right whitespace-nowrap">Change</th>
                <th className="pb-3 text-right whitespace-nowrap">Sales</th>
                <th className="pb-3 text-right whitespace-nowrap">Total Volume</th>
                <th className="pb-3 text-right whitespace-nowrap pr-2">Listed</th>
              </tr>
            </thead>

            {/* Body */}
            <tbody>
              {collections.map((collection, index) => {
                const listedPercent = collection.total_items && collection.listed_count
                  ? ((collection.listed_count / collection.total_items) * 100).toFixed(1)
                  : "0";

                return (
                  <tr
                    key={collection.collection_address}
                    onClick={() => navigate(`/collection/${collection.collection_address}`)}
                    className="border-b border-border/50 hover:bg-muted/50 cursor-pointer transition-colors"
                  >
                    {/* Rank */}
                    <td className="py-4 pl-2 text-muted-foreground font-medium">
                      {index + 1}
                    </td>

                    {/* Collection */}
                    <td className="py-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={collection.collection_image || "/placeholder.svg"}
                          alt={collection.collection_name}
                          className="w-10 h-10 rounded-lg object-cover"
                          loading="lazy"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-medium text-foreground truncate">
                              {collection.collection_name}
                            </span>
                            {collection.is_verified && (
                              <img src={verifiedBadge} alt="" className="w-4 h-4 flex-shrink-0" />
                            )}
                          </div>
                          {collection.total_items && (
                            <span className="text-xs text-muted-foreground">
                              {collection.total_items.toLocaleString()} items
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Floor */}
                    <td className="py-4 text-right">
                      <span className="font-medium text-primary">
                        {formatGAmount(collection.floor_price || 0)}
                      </span>
                    </td>

                    {/* 24h Volume */}
                    <td className="py-4 text-right whitespace-nowrap">
                      <span className={cn(
                        "font-medium",
                        (collection.volume_24h || 0) > 0 ? "text-foreground" : "text-muted-foreground"
                      )}>
                        {collection.volume_24h 
                          ? formatGAmount(collection.volume_24h)
                          : "0.00"}
                      </span>
                    </td>

                    {/* Change */}
                    <td className="py-4 text-right whitespace-nowrap">
                      {collection.change_24h !== undefined && collection.change_24h !== 0 ? (
                        <span className={cn(
                          "flex items-center justify-end gap-1 font-medium",
                          collection.change_24h > 0 ? "text-green-500" : "text-red-500"
                        )}>
                          {collection.change_24h > 0 ? (
                            <ArrowUp className="w-3 h-3" />
                          ) : (
                            <ArrowDown className="w-3 h-3" />
                          )}
                          {Math.abs(collection.change_24h).toFixed(2)}%
                        </span>
                      ) : (
                        <span className="text-muted-foreground">0.00%</span>
                      )}
                    </td>

                    {/* Sales */}
                    <td className="py-4 text-right whitespace-nowrap">
                      <span className="font-medium text-foreground">
                        {collection.sales_24h || 0}
                      </span>
                    </td>

                    {/* Total Volume */}
                    <td className="py-4 text-right whitespace-nowrap">
                      <span className="font-medium text-foreground">
                        {formatVolume(collection.total_volume || 0)} G
                      </span>
                    </td>

                    {/* Listed */}
                    <td className="py-4 text-right whitespace-nowrap pr-2">
                      <div className="text-right">
                        <span className="font-medium text-foreground">
                          {collection.listed_count || 0}
                        </span>
                        <span className="text-xs text-muted-foreground ml-1">
                          ({listedPercent}%)
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
