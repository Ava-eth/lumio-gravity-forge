import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { TrendingUp, ChevronRight, ChevronDown, Verified } from "lucide-react";
import { useStatsCollections } from "@/hooks/useHomepagePriority";
import { useCollectionPriceChanges } from "@/hooks/useCollectionPriceChanges";
import { FloorPriceChart } from "@/components/charts/FloorPriceChart";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const COLLECTIONS_PER_PAGE = 20; // Display 20 collections to match NFTSortedList

type Timeframe = '1h' | '24h' | '3d' | '7d';

interface TrendingCollectionsChartProps {
  // ⚡ OPTIMIZED: Accept pre-fetched data from parent to avoid duplicate API calls
  statsCollections?: any[];
  isLoading?: boolean;
}

export default function TrendingCollectionsChart({ 
  statsCollections: propStatsCollections, 
  isLoading: propIsLoading 
}: TrendingCollectionsChartProps) {
  const navigate = useNavigate();
  const [timeframe, setTimeframe] = useState<Timeframe>('24h');
  
  // Fetch price changes for all collections
  const { data: priceChangesMap } = useCollectionPriceChanges();
  
  // Use passed data if available, otherwise fall back to hook (for standalone use)
  const { statsCollections: hookStatsCollections, isLoading: hookIsLoading } = useStatsCollections(
    propStatsCollections, // Pass through to prevent duplicate fetch
    propIsLoading
  );
  
  // Use props if provided, otherwise use hook data
  const statsCollections = propStatsCollections ?? hookStatsCollections;
  const isLoading = propIsLoading ?? hookIsLoading;

  // uniqueCollections is already processed by the hook (filtered and sorted)
  const uniqueCollections = statsCollections;

  // Limit to 5 collections on mobile, show 20 on desktop to match NFTSortedList height
  const displayedCollections = uniqueCollections?.slice(0, 5) || [];
  
  // Always show first 20 collections on desktop (no pagination)
  const currentCollections = uniqueCollections?.slice(0, COLLECTIONS_PER_PAGE) || [];

  if (isLoading) {
    return (
      <section className="relative py-6 space-y-4">
        <Skeleton className="h-8 w-48 mb-2" />
        <Skeleton className="h-4 w-64 mb-4" />
        <Skeleton className="h-96 w-full rounded-lg" />
      </section>
    );
  }

  if (!uniqueCollections || uniqueCollections.length === 0) {
    return (
      <section className="relative space-y-6">
        <div className="text-center py-12 text-muted-foreground">
          No collection data available yet. Start trading to see statistics!
        </div>
      </section>
    );
  }

  return (
    <section id="collection-stats" className="relative py-4 sm:py-6 space-y-4 sm:space-y-6 w-full">
      {/* Collections Table - Desktop View */}
      <div className="hidden md:block rounded-lg border border-primary/20 bg-primary/10 backdrop-blur-sm w-full">
        <table className="w-full text-sm table-fixed">
          <colgroup>
            <col className="w-[65%]" />
            <col className="w-[35%]" />
          </colgroup>
          <thead className="bg-primary/10 text-muted-foreground uppercase text-xs border-b border-primary/20">
            <tr>
              <th className="p-2 pr-1 text-left font-semibold text-[10px]">Collection</th>
              <th className="p-2 pl-1 text-right font-semibold whitespace-nowrap text-[10px] hidden lg:table-cell">
                <div className="flex items-center justify-end gap-1.5">
                  <span className="text-xs">Vol</span>
                  {/* Timeframe Selector Dropdown - Desktop */}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" size="sm" className="h-5 text-xs bg-primary/20 border-primary/30 hover:bg-primary/30 px-1.5">
                        {timeframe === '1h' ? '1H' : 
                         timeframe === '24h' ? '24H' : 
                         timeframe === '3d' ? '3D' : 
                         '7D'}
                        <ChevronDown className="ml-0.5 h-2.5 w-2.5" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="bg-card border-primary/30">
                      <DropdownMenuItem onClick={() => setTimeframe('1h')} className="cursor-pointer">
                        1 Hour
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setTimeframe('24h')} className="cursor-pointer">
                        24 Hours
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setTimeframe('3d')} className="cursor-pointer">
                        3 Days
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setTimeframe('7d')} className="cursor-pointer">
                        7 Days
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </th>
            </tr>
          </thead>
          <tbody className="bg-primary/5">
            {currentCollections.map((col, i) => {
              return (
                <tr
                  key={col.collection_address}
                  className="border-b border-primary/20 hover:bg-primary/15 transition-all duration-200 cursor-pointer"
                  onClick={() => navigate(`/collection/${col.collection_address}`)}
                >
                  <td className="p-2 pr-1">
                    <div className="flex items-center gap-1.5 min-w-0 w-full">
                      <div className="relative flex-shrink-0">
                        {col.collection_image ? (
                          <img
                            src={col.collection_image}
                            alt={col.collection_name}
                            className="w-8 h-8 rounded-lg border border-primary/30 object-cover"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-lg border border-primary/30 bg-primary/20 flex items-center justify-center">
                            <TrendingUp className="w-4 h-4 text-muted-foreground" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1 mb-0.5">
                          <span className="font-semibold text-foreground text-xs truncate">{col.collection_name}</span>
                          {col.is_verified && (
                            <img 
                              src="https://imgur.com/2OGgRaf.png" 
                              alt="Verified Collection" 
                              className="h-3 w-3 shrink-0" 
                            />
                          )}
                          {'collection_type' in col && col.collection_type === 'external' && (
                            <Badge variant="outline" className="text-[8px] px-1 py-0 h-4 border-primary/30 bg-primary/10 text-primary">
                              Gravity
                            </Badge>
                          )}
                        </div>
                        <div className="text-[10px] text-muted-foreground truncate">
                          <span className="font-semibold text-foreground">{typeof col.floor_price === "number" && col.floor_price > 0 ? `${col.floor_price.toFixed(2)} G` : "—"}</span>
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="p-2 pl-1 text-right hidden lg:table-cell">
                    {typeof col.floor_price === "number" && col.floor_price > 0 ? (
                      <FloorPriceChart
                        currentPrice={col.floor_price}
                        timeframe={timeframe as '24h' | '3d' | '7d'}
                        collectionAddress={col.collection_address}
                        volumeChange={
                          priceChangesMap ? (
                            timeframe === '1h' ? priceChangesMap.get(col.collection_address.toLowerCase())?.price_change_1h :
                            timeframe === '24h' ? priceChangesMap.get(col.collection_address.toLowerCase())?.price_change_24h :
                            priceChangesMap.get(col.collection_address.toLowerCase())?.price_change_7d
                          ) : undefined
                        }
                      />
                    ) : (
                      <div className="text-xs text-muted-foreground">No data</div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Collections Table - Mobile View (matching desktop) */}
      <div className="md:hidden rounded-lg border border-primary/20 bg-primary/10 backdrop-blur-sm w-full">
        {/* Mobile Header */}
        <div className="flex items-center justify-between px-3 py-2 bg-primary/10 border-b border-primary/20">
          <span className="text-[10px] font-semibold text-muted-foreground uppercase">Collection</span>
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-semibold text-muted-foreground uppercase">Vol</span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="h-5 text-xs bg-primary/20 border-primary/30 hover:bg-primary/30 px-1.5">
                  {timeframe === '1h' ? '1H' : timeframe === '24h' ? '24H' : timeframe === '3d' ? '3D' : '7D'}
                  <ChevronDown className="ml-0.5 h-2.5 w-2.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="bg-card border-primary/30">
                <DropdownMenuItem onClick={() => setTimeframe('1h')} className="cursor-pointer">1 Hour</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setTimeframe('24h')} className="cursor-pointer">24 Hours</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setTimeframe('3d')} className="cursor-pointer">3 Days</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setTimeframe('7d')} className="cursor-pointer">7 Days</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        
        {/* Mobile Rows */}
        <div className="bg-primary/5">
          {displayedCollections.map((col) => (
            <div
              key={col.collection_address}
              className="flex items-center justify-between p-2 border-b border-primary/20 last:border-b-0 hover:bg-primary/15 transition-all duration-200 cursor-pointer"
              onClick={() => navigate(`/collection/${col.collection_address}`)}
            >
              {/* Collection Info */}
              <div className="flex items-center gap-1.5 min-w-0 flex-1">
                <div className="relative flex-shrink-0">
                  {col.collection_image ? (
                    <img
                      src={col.collection_image}
                      alt={col.collection_name}
                      className="w-8 h-8 rounded-lg border border-primary/30 object-cover"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-lg border border-primary/30 bg-primary/20 flex items-center justify-center">
                      <TrendingUp className="w-4 h-4 text-muted-foreground" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1 mb-0.5">
                    <span className="font-semibold text-foreground text-xs truncate">{col.collection_name}</span>
                    {col.is_verified && (
                      <img src="https://imgur.com/2OGgRaf.png" alt="Verified" className="h-3 w-3 shrink-0" />
                    )}
                    {'collection_type' in col && col.collection_type === 'external' && (
                      <Badge variant="outline" className="text-[8px] px-1 py-0 h-4 border-primary/30 bg-primary/10 text-primary">
                        Gravity
                      </Badge>
                    )}
                  </div>
                  <div className="text-[10px] text-muted-foreground">
                    <span className="font-semibold text-foreground">{typeof col.floor_price === "number" && col.floor_price > 0 ? `${col.floor_price.toFixed(2)} G` : "—"}</span>
                  </div>
                </div>
              </div>
              
              {/* Floor Price Chart */}
              <div className="flex-shrink-0 ml-2">
                {typeof col.floor_price === "number" && col.floor_price > 0 ? (
                  <FloorPriceChart
                    currentPrice={col.floor_price}
                    timeframe={timeframe as '24h' | '3d' | '7d'}
                    collectionAddress={col.collection_address}
                    volumeChange={
                      priceChangesMap ? (
                        timeframe === '1h' ? priceChangesMap.get(col.collection_address.toLowerCase())?.price_change_1h :
                        timeframe === '24h' ? priceChangesMap.get(col.collection_address.toLowerCase())?.price_change_24h :
                        priceChangesMap.get(col.collection_address.toLowerCase())?.price_change_7d
                      ) : undefined
                    }
                  />
                ) : (
                  <div className="text-xs text-muted-foreground">No data</div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* See More Button - Always show */}
      <div className="flex justify-center mt-6">
        <Button
          variant="outline"
          size="default"
          onClick={() => navigate('/collections')}
          className="gap-2 w-full sm:w-auto"
        >
          See More
          <ChevronRight className="w-4 h-4" />
        </Button>
      </div>
    </section>
  );
}
