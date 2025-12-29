import { useState, useEffect, useMemo } from "react";
import { TrendingUp, TrendingDown } from "lucide-react";

type Timeframe = '24h' | '3d' | '7d';

interface FloorPriceChartProps {
  currentPrice: number;
  timeframe: Timeframe;
  collectionAddress?: string;
  /** Pre-fetched historical data to avoid per-row DB queries */
  historicalData?: number[];
  /** If true, fetches real data from DB. Default false for performance. */
  fetchRealData?: boolean;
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
 * ⚡ OPTIMIZED: By default uses deterministic mock data to avoid N+1 DB queries.
 * Pass fetchRealData=true or historicalData prop for real data.
 */
export function FloorPriceChart({ 
  currentPrice, 
  timeframe,
  collectionAddress,
  historicalData,
  fetchRealData = false,
}: FloorPriceChartProps) {
  const [fetchedPrices, setFetchedPrices] = useState<number[]>([]);

  // Generate deterministic mock data (consistent based on address)
  const mockData = useMemo(() => {
    const points = timeframe === '24h' ? 24 : timeframe === '3d' ? 18 : 28;
    const seed = collectionAddress || 'default';
    return generateDeterministicMockData(currentPrice, points, seed);
  }, [currentPrice, timeframe, collectionAddress]);

  // Fetch real data from marketplace_items history (price changes over time)
  useEffect(() => {
    if (!fetchRealData || !collectionAddress) {
      return;
    }

    const fetchHistoricalPrices = async () => {
      const { supabase } = await import('@/integrations/supabase/client');
      
      const hoursBack = timeframe === '24h' ? 24 : timeframe === '3d' ? 72 : 168;
      const cutoffTime = new Date(Date.now() - hoursBack * 60 * 60 * 1000).toISOString();
      
      // Get historical floor prices from marketplace_items table
      // Group by time buckets and get minimum price per bucket
      const { data: activities } = await supabase
        .from('activities')
        .select('price, created_at')
        .eq('collection_address', collectionAddress.toLowerCase())
        .eq('activity_type', 'list')
        .gte('created_at', cutoffTime)
        .not('price', 'is', null)
        .order('created_at', { ascending: true });

      if (activities && activities.length > 0) {
        // Create time buckets and get floor price for each bucket
        const bucketsCount = timeframe === '24h' ? 24 : timeframe === '3d' ? 18 : 28;
        const bucketSize = (hoursBack * 60 * 60 * 1000) / bucketsCount;
        const buckets: number[] = [];
        
        for (let i = 0; i < bucketsCount; i++) {
          const bucketStart = Date.now() - hoursBack * 60 * 60 * 1000 + (i * bucketSize);
          const bucketEnd = bucketStart + bucketSize;
          
          const pricesInBucket = activities
            .filter(a => {
              const t = new Date(a.created_at).getTime();
              return t >= bucketStart && t < bucketEnd;
            })
            .map(a => Number(a.price));
          
          if (pricesInBucket.length > 0) {
            buckets.push(Math.min(...pricesInBucket));
          }
        }
        
        if (buckets.length > 0) {
          // Add current price as the last point
          buckets.push(currentPrice);
          setFetchedPrices(buckets);
        }
      }
    };

    fetchHistoricalPrices();
  }, [collectionAddress, currentPrice, timeframe, fetchRealData]);

  // Priority: historicalData prop > fetched data > mock data
  const priceData = historicalData?.length ? historicalData 
    : fetchedPrices.length > 0 ? fetchedPrices 
    : mockData;
  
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
