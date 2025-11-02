import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { TrendingUp, ChevronRight, ChevronLeft, TrendingDown, CheckCircle } from "lucide-react";
import { useBlockchainCollectionStats } from "@/hooks/useBlockchainCollectionStats";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

const COLLECTIONS_PER_PAGE = 5;

type Timeframe = '24h' | '3d' | '7d';

// Mini sparkline chart component
function FloorPriceChart({ 
  currentPrice, 
  timeframe,
  collectionAddress
}: { 
  currentPrice: number; 
  timeframe: Timeframe;
  collectionAddress?: string;
}) {
  const [historicalPrices, setHistoricalPrices] = useState<number[]>([]);

  // Fetch historical price data from cache
  useEffect(() => {
    if (!collectionAddress) {
      // Fallback to mock data if no address provided
      setHistoricalPrices(generateMockData(currentPrice, timeframe === '24h' ? 24 : timeframe === '3d' ? 18 : 28));
      return;
    }

    const fetchHistoricalPrices = async () => {
      const { supabase } = await import('@/integrations/supabase/client');
      
      const hoursBack = timeframe === '24h' ? 24 : timeframe === '3d' ? 72 : 168;
      const { data } = await supabase
        .from('collection_floor_price_cache')
        .select('floor_price, recorded_at')
        .eq('collection_address', collectionAddress.toLowerCase())
        .gte('recorded_at', new Date(Date.now() - hoursBack * 60 * 60 * 1000).toISOString())
        .order('recorded_at', { ascending: true });

      if (data && data.length > 0) {
        const prices = data.map(d => Number(d.floor_price));
        // Ensure current price is the last point
        if (prices[prices.length - 1] !== currentPrice) {
          prices.push(currentPrice);
        }
        setHistoricalPrices(prices);
      } else {
        // Fallback to mock data
        const points = timeframe === '24h' ? 24 : timeframe === '3d' ? 18 : 28;
        setHistoricalPrices(generateMockData(currentPrice, points));
      }
    };

    fetchHistoricalPrices();
  }, [collectionAddress, currentPrice, timeframe]);

  // Generate mock historical data as fallback
  const generateMockData = (price: number, points: number) => {
    const data: number[] = [];
    let currentVal = price * 0.85;
    const volatility = 0.08;
    
    for (let i = 0; i < points; i++) {
      const change = (Math.random() - 0.45) * volatility;
      currentVal = currentVal * (1 + change);
      data.push(currentVal);
    }
    data[data.length - 1] = price;
    return data;
  };

  const priceData = historicalPrices.length > 0 ? historicalPrices : [currentPrice];
  
  const minPrice = Math.min(...priceData);
  const maxPrice = Math.max(...priceData);
  const priceRange = maxPrice - minPrice || 1; // Avoid division by zero
  
  // Calculate percentage change
  const firstPrice = priceData[0];
  const lastPrice = priceData[priceData.length - 1];
  const percentChange = firstPrice > 0 ? ((lastPrice - firstPrice) / firstPrice) * 100 : 0;
  const isPositive = percentChange >= 0;
  
  // Generate SVG path
  const width = 80;
  const height = 30;
  const points_array = priceData.map((price, i) => {
    const x = (i / (priceData.length - 1)) * width;
    const y = height - ((price - minPrice) / priceRange) * height;
    return `${x},${y}`;
  });
  
  const pathData = `M ${points_array.join(' L ')}`;
  
  return (
    <div className="flex items-center gap-2">
      <svg width={width} height={height} className="overflow-visible">
        <path
          d={pathData}
          fill="none"
          stroke={isPositive ? "#10b981" : "#ef4444"}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div className={`flex items-center gap-1 text-xs font-medium ${isPositive ? 'text-green-500' : 'text-red-500'}`}>
        {isPositive ? (
          <TrendingUp className="w-3 h-3" />
        ) : (
          <TrendingDown className="w-3 h-3" />
        )}
        {Math.abs(percentChange).toFixed(1)}%
      </div>
    </div>
  );
}

export default function TrendingCollectionsChart() {
  const navigate = useNavigate();
  const [currentPage, setCurrentPage] = useState(1);
  const [timeframe, setTimeframe] = useState<Timeframe>('24h');
  const { data: collections, isLoading, error } = useBlockchainCollectionStats();

  // Limit to 5 collections on mobile, show all on desktop
  const displayedCollections = collections?.slice(0, 5) || [];
  
  // Pagination calculations (for desktop - if needed in future)
  const totalPages = collections ? Math.ceil(collections.length / COLLECTIONS_PER_PAGE) : 0;
  const startIndex = (currentPage - 1) * COLLECTIONS_PER_PAGE;
  const endIndex = startIndex + COLLECTIONS_PER_PAGE;
  const currentCollections = collections?.slice(startIndex, endIndex) || [];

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
      <section className="relative py-6 px-[16px] space-y-4">
        <div className="text-left mb-6">
          <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <TrendingUp className="w-6 h-6" />
            Collection Statistics
          </h2>
          <p className="text-muted-foreground mt-2">Real-time market data for verified collections</p>
        </div>
        <Skeleton className="h-96 w-full rounded-lg" />
      </section>
    );
  }

  // Handle error state
  if (error) {
    return (
      <section className="relative py-6 px-[16px] space-y-4">
        <div className="text-left mb-6">
          <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <TrendingUp className="w-6 h-6" />
            Collection Statistics
          </h2>
        </div>
        <div className="text-center py-12 text-red-500">Error loading collection data: {error}</div>
      </section>
    );
  }

  if (!collections || collections.length === 0) {
    return (
      <section className="relative py-6 px-[16px] space-y-4">
        <div className="text-left mb-6">
          <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <TrendingUp className="w-6 h-6" />
            Collection Statistics
          </h2>
        </div>
        <div className="text-center py-12 text-muted-foreground">
          No collection data available yet. Start trading to see statistics!
        </div>
      </section>
    );
  }

  return (
    <section id="collection-stats" className="relative py-6 px-[16px] space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-foreground flex items-center gap-2">
            <TrendingUp className="w-5 h-5 sm:w-6 sm:h-6" />
            Collection Statistics
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground mt-1 sm:mt-2">Real-time market data for verified collections</p>
        </div>
        
        {/* Timeframe Selector */}
        <Tabs value={timeframe} onValueChange={(v) => setTimeframe(v as Timeframe)}>
          <TabsList className="bg-accent/50 w-full sm:w-auto">
            <TabsTrigger value="24h" className="text-xs flex-1 sm:flex-none">24H</TabsTrigger>
            <TabsTrigger value="3d" className="text-xs flex-1 sm:flex-none">3D</TabsTrigger>
            <TabsTrigger value="7d" className="text-xs flex-1 sm:flex-none">7D</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Collections Table - Desktop View */}
      <div className="hidden md:block overflow-x-auto rounded-lg border border-border bg-card/50 backdrop-blur-sm">
        <div className="flex justify-between items-center bg-card/80 px-4 py-3 border-b border-border">
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium text-foreground flex items-center gap-2">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
              </span>
              Live Stats (updates every 5 min)
            </span>
          </div>
          
          {/* Page indicator */}
          {totalPages > 1 && (
            <span className="text-xs text-muted-foreground">
              Showing {startIndex + 1}-{Math.min(endIndex, collections?.length || 0)} of {collections?.length || 0}
            </span>
          )}
        </div>
        <table className="min-w-full text-sm">
          <thead className="bg-accent/50 text-muted-foreground uppercase text-xs border-b border-border">
            <tr>
              <th className="p-4 text-left font-semibold">Collection</th>
              <th className="p-4 text-right font-semibold">Floor Price</th>
              <th className="p-4 text-center font-semibold">Price Trend</th>
              <th className="p-4 text-right font-semibold">Supply</th>
              <th className="p-4 text-right font-semibold">Holders</th>
              <th className="p-4 text-right font-semibold">Listed</th>
            </tr>
          </thead>
          <tbody className="bg-background/50">
            {currentCollections.map((col, i) => {
              const globalIndex = startIndex + i;
              return (
                <tr
                  key={col.collection_address}
                  className="border-b border-border hover:bg-accent/30 transition-all duration-200 cursor-pointer"
                  onClick={() => navigate(`/collection/${col.collection_address}`)}
                >
                  <td className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="relative">
                        {col.collection_image ? (
                          <img
                            src={col.collection_image}
                            alt={col.collection_name}
                            className="w-10 h-10 rounded-lg border border-border object-cover"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-lg border border-border bg-accent flex items-center justify-center">
                            <TrendingUp className="w-5 h-5 text-muted-foreground" />
                          </div>
                        )}
                        <div className="absolute -top-1 -right-1 w-3 h-3 bg-primary rounded-full border-2 border-background"></div>
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-foreground block">{col.collection_name}</span>
                          {col.is_verified && (
                            <img 
                              src="https://imgur.com/2OGgRaf.png" 
                              alt="Verified Collection" 
                              className="h-4 w-4 shrink-0" 
                            />
                          )}
                        </div>
                        <span className="text-xs text-muted-foreground">#{globalIndex + 1}</span>
                      </div>
                    </div>
                  </td>
                  <td className="p-4 text-right">
                    <span className="font-bold text-foreground">
                      {typeof col.floor_price === "number" ? col.floor_price.toFixed(3) : "-"} G
                    </span>
                  </td>
                  <td className="p-4">
                    <div className="flex justify-center">
                      {typeof col.floor_price === "number" && col.floor_price > 0 ? (
                        <FloorPriceChart 
                          currentPrice={col.floor_price} 
                          timeframe={timeframe}
                          collectionAddress={col.collection_address}
                        />
                      ) : (
                        <span className="text-xs text-muted-foreground">No data</span>
                      )}
                    </div>
                  </td>
                  <td className="p-4 text-right">
                    <span className="text-muted-foreground">
                      {typeof col.total_supply === "number" ? col.total_supply.toLocaleString() : "-"}
                    </span>
                  </td>
                  <td className="p-4 text-right">
                    <span className="text-muted-foreground font-medium">
                      {typeof col.total_holders === "number" ? col.total_holders.toLocaleString() : "-"}
                    </span>
                  </td>
                  <td className="p-4 text-right">
                    <span className="text-muted-foreground">
                      {typeof col.listed_count === "number" ? col.listed_count.toLocaleString() : "-"}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Collections Cards - Mobile View (Limited to 5) */}
      <div className="md:hidden space-y-3">
        {/* Live Stats Indicator */}
        <div className="flex items-center justify-between bg-card/80 backdrop-blur-sm px-4 py-2 rounded-lg border border-border">
          <span className="text-xs font-medium text-foreground flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-green-500"></span>
            </span>
            Live Stats
          </span>
          <span className="text-xs text-muted-foreground">
            Top {displayedCollections.length} Collections
          </span>
        </div>

        {/* Collection Cards */}
        {displayedCollections.map((col, i) => {
          return (
            <div
              key={col.collection_address}
              className="bg-card/50 backdrop-blur-sm border border-border rounded-lg p-4 space-y-3 cursor-pointer hover:bg-accent/30 transition-all duration-200"
              onClick={() => navigate(`/collection/${col.collection_address}`)}
            >
              {/* Header with Image and Name */}
              <div className="flex items-center gap-3">
                <div className="relative">
                  {col.collection_image ? (
                    <img
                      src={col.collection_image}
                      alt={col.collection_name}
                      className="w-12 h-12 rounded-lg border border-border object-cover"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-lg border border-border bg-accent flex items-center justify-center">
                      <TrendingUp className="w-6 h-6 text-muted-foreground" />
                    </div>
                  )}
                  <div className="absolute -top-1 -right-1 w-3 h-3 bg-primary rounded-full border-2 border-background"></div>
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-foreground">{col.collection_name}</h3>
                  <span className="text-xs text-muted-foreground">Rank #{i + 1}</span>
                </div>
              </div>

              {/* Floor Price and Trend */}
              <div className="flex items-center justify-between py-2 border-t border-border">
                <span className="text-xs text-muted-foreground uppercase">Floor Price</span>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-foreground text-lg">
                    {typeof col.floor_price === "number" ? col.floor_price.toFixed(3) : "-"} G
                  </span>
                </div>
              </div>

              {/* Price Trend Chart */}
              {typeof col.floor_price === "number" && col.floor_price > 0 && (
                <div className="flex items-center justify-between py-2 border-t border-border">
                  <span className="text-xs text-muted-foreground uppercase">Price Trend</span>
                  <FloorPriceChart 
                    currentPrice={col.floor_price} 
                    timeframe={timeframe}
                    collectionAddress={col.collection_address}
                  />
                </div>
              )}

              {/* Stats Grid */}
              <div className="grid grid-cols-3 gap-3 pt-2 border-t border-border">
                <div className="text-center">
                  <div className="text-xs text-muted-foreground mb-1">Supply</div>
                  <div className="font-semibold text-foreground text-sm">
                    {typeof col.total_supply === "number" ? col.total_supply.toLocaleString() : "-"}
                  </div>
                </div>
                <div className="text-center">
                  <div className="text-xs text-muted-foreground mb-1">Holders</div>
                  <div className="font-semibold text-foreground text-sm">
                    {typeof col.total_holders === "number" ? col.total_holders.toLocaleString() : "-"}
                  </div>
                </div>
                <div className="text-center">
                  <div className="text-xs text-muted-foreground mb-1">Listed</div>
                  <div className="font-semibold text-foreground text-sm">
                    {typeof col.listed_count === "number" ? col.listed_count.toLocaleString() : "-"}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pagination Controls */}
      {totalPages > 1 && (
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
      )}
    </section>
  );
}
