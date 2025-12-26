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

  // Only fetch real data when explicitly requested
  useEffect(() => {
    if (!fetchRealData || !collectionAddress) {
      return;
    }

    const fetchHistoricalPrices = async () => {
      const { supabase } = await import('@/integrations/supabase/client');
      
      const hoursBack = timeframe === '24h' ? 24 : timeframe === '3d' ? 72 : 168;
      const { data } = await supabase
        .from('collection_floor_price_cache')
        .select('floor_price, timestamp')
        .eq('collection_address', collectionAddress.toLowerCase())
        .gte('timestamp', new Date(Date.now() - hoursBack * 60 * 60 * 1000).toISOString())
        .order('timestamp', { ascending: true });

      if (data && data.length > 0) {
        const prices = data.map(d => Number(d.floor_price));
        // Ensure current price is the last point
        if (prices[prices.length - 1] !== currentPrice) {
          prices.push(currentPrice);
        }
        setFetchedPrices(prices);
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
