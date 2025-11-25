import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { TrendingUp, ChevronRight, ChevronLeft, ChevronDown, Verified } from "lucide-react";
import { useAllCollectionStats } from "@/hooks/useAllCollectionStats";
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

const COLLECTIONS_PER_PAGE = 10; // Increased from 5 to match NFTSortedList height

type Timeframe = '1h' | '24h' | '3d' | '7d';

export default function TrendingCollectionsChart() {
  const navigate = useNavigate();
  const [currentPage, setCurrentPage] = useState(1);
  const [timeframe, setTimeframe] = useState<Timeframe>('24h');
  
  // Use unified data source (Lumio Factory + External Gravity collections)
  const { data: collections, isLoading, error } = useAllCollectionStats();

  // Remove duplicates and sort collections
  const uniqueCollections = useMemo(() => {
    if (!collections) return [];

    // Remove duplicates by collection address
    const unique = Array.from(
      new Map(collections.map(c => [c.collection_address, c])).values()
    );

    // Sort by floor price, then listed count
    return unique.sort((a, b) => {
      if (b.floor_price !== a.floor_price) return b.floor_price - a.floor_price;
      if (b.listed_count !== a.listed_count) return b.listed_count - a.listed_count;
      if (b.total_holders !== a.total_holders) return b.total_holders - a.total_holders;
      return b.total_supply - a.total_supply;
    });
  }, [collections]);

  // Limit to 5 collections on mobile, show 10 on desktop to match NFTSortedList height
  const displayedCollections = uniqueCollections?.slice(0, 5) || [];
  
  // Pagination calculations (for desktop)
  const totalPages = uniqueCollections ? Math.ceil(uniqueCollections.length / COLLECTIONS_PER_PAGE) : 0;
  const startIndex = (currentPage - 1) * COLLECTIONS_PER_PAGE;
  const endIndex = startIndex + COLLECTIONS_PER_PAGE;
  const currentCollections = uniqueCollections?.slice(startIndex, endIndex) || [];

  const handleNextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage((prev) => prev + 1);
      // Smooth scroll to section
      document.getElementById("collection-stats")?.scrollIntoView({ behavior: "smooth" });
    }
  };

  const handlePrevPage = () => {
    if (currentPage > 1) {
      setCurrentPage((prev) => prev - 1);
      document.getElementById("collection-stats")?.scrollIntoView({ behavior: "smooth" });
    }
  };

  if (isLoading) {
    return (
      <section className="relative py-6 space-y-4">
        <div className="text-left mb-6">
          <h2 className="text-2xl font-bold text-foreground flex items-center gap-2 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
            <TrendingUp className="w-5 h-5 sm:w-6 sm:h-6" />
            Collection Statistics
          </h2>
          <p className="text-sm text-muted-foreground mt-2 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">Real-time market data for verified collections</p>
        </div>
        <Skeleton className="h-96 w-full rounded-lg" />
      </section>
    );
  }

  // Handle error state
  if (error) {
    console.error('Collection statistics error:', error);
    return (
      <section className="relative py-6 space-y-4">
        <div className="text-left mb-6">
          <h2 className="text-2xl font-bold text-foreground flex items-center gap-2 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
            <TrendingUp className="w-5 h-5 sm:w-6 sm:h-6" />
            Collection Statistics
          </h2>
        </div>
        <div className="text-center py-12">
          <p className="text-red-500 mb-2">Error loading collection data</p>
          <p className="text-sm text-muted-foreground">{error || 'Please try again later'}</p>
        </div>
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
    <section id="collection-stats" className="relative py-6 space-y-6 w-full">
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
              <th className="p-2 pl-1 text-right font-semibold whitespace-nowrap text-[10px]">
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
              const globalIndex = startIndex + i;
              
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
                            <Badge variant="outline" className="text-[8px] px-1 py-0 h-4 border-blue-500/30 bg-blue-500/10 text-blue-400">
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
                  <td className="p-2 pl-1 text-right">
                    {typeof col.floor_price === "number" && col.floor_price > 0 ? (
                      <FloorPriceChart
                        currentPrice={col.floor_price}
                        timeframe={timeframe as '24h' | '3d' | '7d'}
                        collectionAddress={col.collection_address}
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

      {/* Collections Cards - Mobile View (Limited to 5) */}
      <div className="md:hidden space-y-3 px-2">
        {/* Collection Cards */}
        {displayedCollections.map((col, i) => {
          
          return (
            <div
              key={col.collection_address}
              className="bg-primary/10 backdrop-blur-sm border border-primary/20 rounded-lg p-3 space-y-2 cursor-pointer hover:bg-primary/15 transition-all duration-200 overflow-hidden"
              onClick={() => navigate(`/collection/${col.collection_address}`)}
            >
              {/* Header with Image and Name */}
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="relative flex-shrink-0">
                  {col.collection_image ? (
                    <img
                      src={col.collection_image}
                      alt={col.collection_name}
                      className="w-10 h-10 rounded-lg border border-primary/30 object-cover"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-lg border border-primary/30 bg-primary/20 flex items-center justify-center">
                      <TrendingUp className="w-5 h-5 text-muted-foreground" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-semibold text-sm text-foreground truncate">{col.collection_name}</h3>
                    {col.is_verified && (
                      <img 
                        src="https://imgur.com/2OGgRaf.png" 
                        alt="Verified Collection" 
                        className="h-4 w-4 shrink-0" 
                      />
                    )}
                    {'collection_type' in col && col.collection_type === 'external' && (
                      <Badge variant="outline" className="text-[9px] px-1.5 py-0.5 h-5 border-blue-500/30 bg-blue-500/10 text-blue-400">
                        Gravity NFT
                      </Badge>
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground">Rank #{i + 1}</span>
                </div>
              </div>

              {/* Floor Price with Price Trend */}
              <div className="flex items-center justify-between gap-2 py-1.5 border-t border-primary/20 min-w-0">
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <span className="text-xs text-muted-foreground uppercase">Floor</span>
                  {/* Timeframe Selector Dropdown - Mobile */}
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
                    <DropdownMenuContent align="start" className="bg-card border-primary/30">
                      <DropdownMenuItem onClick={() => setTimeframe('1h')} className="cursor-pointer text-xs">
                        1 Hour
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setTimeframe('24h')} className="cursor-pointer text-xs">
                        24 Hours
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setTimeframe('3d')} className="cursor-pointer text-xs">
                        3 Days
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setTimeframe('7d')} className="cursor-pointer text-xs">
                        7 Days
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                <div className="flex items-end gap-2 min-w-0 flex-1 justify-end">
                  <div className="flex flex-col items-end gap-0.5 min-w-0">
                    <span className="font-bold text-foreground text-sm sm:text-base truncate max-w-[120px]">
                      {typeof col.floor_price === "number" && col.floor_price > 0 ? col.floor_price.toFixed(2) : "—"}<span className="text-xs sm:text-sm"> G</span>
                    </span>
                  </div>
                  {typeof col.floor_price === "number" && col.floor_price > 0 ? (
                    <div className="flex-shrink-0">
                      <FloorPriceChart
                        currentPrice={col.floor_price}
                        timeframe={timeframe as '24h' | '3d' | '7d'}
                        collectionAddress={col.collection_address}
                      />
                    </div>
                  ) : null}
                </div>
              </div>

              {/* Trade Volume */}
              <div className="flex items-center justify-between py-1.5 border-t border-primary/20">
                <span className="text-xs text-muted-foreground uppercase">Volume</span>
                <span className="font-semibold text-foreground text-sm">
                  {/* Trade volume placeholder - will be implemented */}
                  —
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pagination Controls or See More Button */}
      {totalPages > 1 ? (
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 mt-6">
          <Button
            variant="outline"
            size="default"
            onClick={handlePrevPage}
            disabled={currentPage === 1}
            className="gap-2 w-full sm:w-auto"
          >
            <ChevronLeft className="w-4 h-4" />
            Previous
          </Button>
          
          <div className="flex items-center gap-2">
            <span className="text-xs sm:text-sm text-muted-foreground">
              Page <span className="font-semibold text-foreground">{currentPage}</span> of{" "}
              <span className="font-semibold text-foreground">{totalPages}</span>
            </span>
          </div>

          <Button
            variant="outline"
            size="default"
            onClick={handleNextPage}
            disabled={currentPage === totalPages}
            className="gap-2 w-full sm:w-auto"
          >
            Next
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      ) : (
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
      )}
    </section>
  );
}
