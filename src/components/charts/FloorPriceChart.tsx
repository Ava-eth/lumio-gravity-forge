import { useState, useEffect, useMemo } from "react";
import { TrendingUp, TrendingDown } from "lucide-react";
import { cache, CacheNamespace, CacheHelpers } from "@/lib/cache";

type Timeframe = '24h' | '3d' | '7d';

interface FloorPriceChartProps {
  currentPrice: number;
  timeframe: Timeframe;
  collectionAddress?: string;
  /** Pre-fetched historical data to avoid per-row DB queries */
  historicalData?: number[];
  /** If true, fetches real data from DB. Default false for performance. */
  fetchRealData?: boolean;
  /** Volume change percentage - shown instead of chart to minimize DB calls */
  volumeChange?: number;
}

// Generate deterministic mock data based on collection address (consistent across renders)
const generateDeterministicMockData = (price: number, points: number, seed: string) => {
  const data: number[] = [];
  let currentVal = price * 0.85;
  const volatility = 0.08;
  
  // Use collection address as seed for consistent "random" values
  let seedNum = 0;
  for (let i = 0; i < seed.length; i++) {
    seedNum = ((seedNum << 5) - seedNum) + seed.charCodeAt(i);
    seedNum = seedNum & seedNum;
  }
  
  const pseudoRandom = (i: number) => {
    const x = Math.sin(seedNum + i * 12.9898) * 43758.5453;
    return x - Math.floor(x);
  };
  
  for (let i = 0; i < points; i++) {
    const change = (pseudoRandom(i) - 0.45) * volatility;
    currentVal = currentVal * (1 + change);
    data.push(currentVal);
  }
  data[data.length - 1] = price;
  return data;
};

/**
 * Reusable mini sparkline chart component for displaying floor price trends
 * 
 * ⚡ ULTRA-OPTIMIZED: Uses aggressive caching (30min TTL) to minimize Supabase calls.
 * Shows volume change indicator when historical data unavailable.
 */
export function FloorPriceChart({ 
  currentPrice, 
  timeframe,
  collectionAddress,
  historicalData,
  fetchRealData = false,
  volumeChange,
}: FloorPriceChartProps) {
  const [fetchedPrices, setFetchedPrices] = useState<number[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Generate deterministic mock data (consistent based on address)
  const mockData = useMemo(() => {
    const points = timeframe === '24h' ? 24 : timeframe === '3d' ? 18 : 28;
    const seed = collectionAddress || 'default';
    return generateDeterministicMockData(currentPrice, points, seed);
  }, [currentPrice, timeframe, collectionAddress]);

  // Fetch with aggressive caching (30 minutes - historical data rarely changes)
  useEffect(() => {
    if (!fetchRealData || !collectionAddress) {
      return;
    }

    const fetchWithCache = async () => {
      setIsLoading(true);
      try {
        const hoursBack = timeframe === '24h' ? 24 : timeframe === '3d' ? 72 : 168;
        const cacheKey = `floor-history-${collectionAddress}-${timeframe}`;
        
        // Try cache first (30 minute TTL to minimize DB calls)
        const prices = await CacheHelpers.getOrFetch<number[]>(
          CacheNamespace.COLLECTION_STATS,
          cacheKey,
          async () => {
            const { supabase } = await import('@/integrations/supabase/client');
            const { data } = await supabase
              .from('collection_floor_price_cache')
              .select('floor_price')
              .eq('collection_address', collectionAddress.toLowerCase())
              .gte('timestamp', new Date(Date.now() - hoursBack * 60 * 60 * 1000).toISOString())
              .order('timestamp', { ascending: true });

            if (data && data.length > 0) {
              const priceArray = data.map(d => Number(d.floor_price));
              // Ensure current price is included
              if (priceArray[priceArray.length - 1] !== currentPrice) {
                priceArray.push(currentPrice);
              }
              return priceArray;
            }
            return [];
          }
        );
        
        if (prices.length > 0) {
          setFetchedPrices(prices);
        }
      } catch (error) {
        console.warn('[FloorPriceChart] Failed to fetch historical data:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchWithCache();
  }, [collectionAddress, currentPrice, timeframe, fetchRealData]);

  // Priority: historicalData prop > cached/fetched data > show volume indicator
  const priceData = historicalData?.length ? historicalData 
    : fetchedPrices.length > 0 ? fetchedPrices 
    : null; // Don't use mock data - show volume indicator instead
  
  // If no historical data available, show volume change indicator
  if (!priceData) {
    // Always show something - even if volumeChange is undefined/null/0
    if (volumeChange !== undefined && volumeChange !== null && volumeChange !== 0) {
      return (
        <div className="flex items-center justify-end gap-1 text-xs">
          {volumeChange > 0 ? (
            <>
              <TrendingUp className="w-3 h-3 text-green-500" />
              <span className="text-green-500 font-semibold">+{volumeChange.toFixed(1)}%</span>
            </>
          ) : (
            <>
              <TrendingDown className="w-3 h-3 text-red-500" />
              <span className="text-red-500 font-semibold">{volumeChange.toFixed(1)}%</span>
            </>
          )}
        </div>
      );
    }
    // Show dash if no data at all
    return (
      <div className="flex items-center justify-end text-xs text-muted-foreground">
        —
      </div>
    );
  }
  
  // If still loading, show indicator
  if (isLoading || !priceData) {
    return (
      <div className="flex items-center justify-end">
        <div className="w-16 h-8 bg-primary/10 animate-pulse rounded" />
      </div>
    );
  }
  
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
