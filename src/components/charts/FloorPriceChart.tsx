import { useState, useEffect } from "react";
import { TrendingUp, TrendingDown } from "lucide-react";

type Timeframe = '24h' | '3d' | '7d';

interface FloorPriceChartProps {
  currentPrice: number;
  timeframe: Timeframe;
  collectionAddress?: string;
}

/**
 * Reusable mini sparkline chart component for displaying floor price trends
 * Fetches historical price data from cache and shows percentage change
 */
export function FloorPriceChart({ 
  currentPrice, 
  timeframe,
  collectionAddress
}: FloorPriceChartProps) {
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
