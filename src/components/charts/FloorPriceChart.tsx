import { useState, useEffect } from "react";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

type Timeframe = '1h' | '24h' | '3d' | '7d';

interface FloorPriceChartProps {
  currentPrice: number;
  timeframe: Timeframe;
  collectionAddress?: string;
}

interface SaleDataPoint {
  price: number;
  timestamp: number;
}

/**
 * Reusable mini sparkline chart component for displaying volume/sales trends
 * Uses actual sales data from activities table to show real trading activity
 */
export function FloorPriceChart({ 
  currentPrice, 
  timeframe,
  collectionAddress
}: FloorPriceChartProps) {
  const [salesData, setSalesData] = useState<SaleDataPoint[]>([]);
  const [volumeChange, setVolumeChange] = useState<number | null>(null);
  const [hasData, setHasData] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Fetch actual sales data from activities table
  useEffect(() => {
    if (!collectionAddress) {
      setIsLoading(false);
      setHasData(false);
      return;
    }

    const fetchSalesData = async () => {
      setIsLoading(true);
      try {
        const { supabase } = await import('@/integrations/supabase/client');
        
        // Fetch double the timeframe to compare periods
        const hoursBack = timeframe === '1h' ? 2 : timeframe === '24h' ? 48 : timeframe === '3d' ? 144 : 336;
        const cutoffTime = new Date(Date.now() - hoursBack * 60 * 60 * 1000).toISOString();
        
        // Fetch sales from activities table
        const { data, error } = await supabase
          .from('activities')
          .select('price, created_at')
          .eq('collection_address', collectionAddress.toLowerCase())
          .eq('activity_type', 'sale')
          .gte('created_at', cutoffTime)
          .not('price', 'is', null)
          .gt('price', 0)
          .order('created_at', { ascending: true });

        if (error) {
          console.error('Error fetching sales data:', error);
          setHasData(false);
          setIsLoading(false);
          return;
        }

        if (data && data.length > 0) {
          const sales = data.map(d => ({
            price: Number(d.price),
            timestamp: new Date(d.created_at).getTime()
          }));
          
          setSalesData(sales);
          setHasData(true);
          
          // Calculate volume change between two periods
          const periodMs = timeframe === '1h' ? 60 * 60 * 1000 : 
                          timeframe === '24h' ? 24 * 60 * 60 * 1000 : 
                          timeframe === '3d' ? 3 * 24 * 60 * 60 * 1000 : 
                          7 * 24 * 60 * 60 * 1000;
          
          const now = Date.now();
          const currentPeriodStart = now - periodMs;
          const previousPeriodStart = now - (periodMs * 2);
          
          const currentPeriodVolume = sales
            .filter(s => s.timestamp >= currentPeriodStart)
            .reduce((sum, s) => sum + s.price, 0);
            
          const previousPeriodVolume = sales
            .filter(s => s.timestamp >= previousPeriodStart && s.timestamp < currentPeriodStart)
            .reduce((sum, s) => sum + s.price, 0);
          
          if (previousPeriodVolume > 0) {
            const change = ((currentPeriodVolume - previousPeriodVolume) / previousPeriodVolume) * 100;
            setVolumeChange(change);
          } else if (currentPeriodVolume > 0) {
            setVolumeChange(100); // New activity where there was none
          } else {
            setVolumeChange(null);
          }
        } else {
          setHasData(false);
          setVolumeChange(null);
        }
      } catch (err) {
        console.error('Error in fetchSalesData:', err);
        setHasData(false);
      }
      setIsLoading(false);
    };

    fetchSalesData();
  }, [collectionAddress, timeframe]);

  // If no data, show "No data" message
  if (!hasData && !isLoading) {
    return (
      <div className="flex items-center gap-2">
        <div className="w-20 h-[30px] flex items-center justify-center">
          <Minus className="w-4 h-4 text-muted-foreground/50" />
        </div>
        <span className="text-xs text-muted-foreground">No data</span>
      </div>
    );
  }

  // Generate chart from sales data or show flat line
  const chartData = hasData && salesData.length > 1 
    ? salesData.map(s => s.price)
    : [currentPrice, currentPrice]; // Flat line if no sales data
  
  const minPrice = Math.min(...chartData);
  const maxPrice = Math.max(...chartData);
  const priceRange = maxPrice - minPrice || 1;
  
  // Generate SVG path
  const width = 80;
  const height = 30;
  const points_array = chartData.map((price, i) => {
    const x = (i / Math.max(chartData.length - 1, 1)) * width;
    const y = height - ((price - minPrice) / priceRange) * height;
    return `${x},${y}`;
  });
  
  const pathData = `M ${points_array.join(' L ')}`;
  
  // Determine display
  const isPositive = volumeChange !== null && volumeChange >= 0;
  const showChange = volumeChange !== null && Math.abs(volumeChange) > 0.1;
  
  return (
    <div className="flex items-center gap-2">
      <svg width={width} height={height} className="overflow-visible">
        <path
          d={pathData}
          fill="none"
          stroke={!showChange ? "#6b7280" : isPositive ? "#10b981" : "#ef4444"}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showChange ? (
        <div className={`flex items-center gap-1 text-xs font-medium ${isPositive ? 'text-green-500' : 'text-red-500'}`}>
          {isPositive ? (
            <TrendingUp className="w-3 h-3" />
          ) : (
            <TrendingDown className="w-3 h-3" />
          )}
          {Math.abs(volumeChange!).toFixed(1)}%
        </div>
      ) : (
        <span className="text-xs text-muted-foreground">No data</span>
      )}
    </div>
  );
}
