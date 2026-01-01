import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

// Hardcoded fallback price - prevents NaN/0 if API fails
const FALLBACK_PRICE = 0.85;

interface PriceResponse {
  success: boolean;
  price: number;
  change24h: number | null;
  updatedAt: string;
  source: 'cache' | 'api' | 'stale-cache' | 'fallback' | 'error-fallback';
}

/**
 * Hook to fetch G token (Gravity) price in USD
 * Uses backend edge function with caching to minimize API calls
 * 
 * Features:
 * - Cached on backend (5 min refresh)
 * - Fallback price if API fails
 * - 24h price change when available
 */
export function useGTokenPrice() {
  const { data, isLoading, error } = useQuery<PriceResponse>({
    queryKey: ['g-token-price'],
    queryFn: async () => {
      try {
        const { data, error } = await supabase.functions.invoke('get-g-price');

        if (error) {
          console.warn('G price fetch error:', error);
          return {
            success: true,
            price: FALLBACK_PRICE,
            change24h: null,
            updatedAt: new Date().toISOString(),
            source: 'fallback' as const,
          };
        }

        return data as PriceResponse;
      } catch (err) {
        console.warn('G price fetch failed:', err);
        return {
          success: true,
          price: FALLBACK_PRICE,
          change24h: null,
          updatedAt: new Date().toISOString(),
          source: 'fallback' as const,
        };
      }
    },
    staleTime: 60000, // Consider stale after 1 minute (client-side)
    refetchInterval: 60000, // Refetch every minute
    retry: 1,
    refetchOnWindowFocus: false,
  });

  return {
    usdPrice: data?.price ?? FALLBACK_PRICE,
    change24h: data?.change24h ?? null,
    updatedAt: data?.updatedAt ?? null,
    source: data?.source ?? 'fallback',
    isLoading,
    error,
  };
}

/**
 * Format a G token amount with USD equivalent (Magic Eden style)
 * 
 * @param gAmount - Amount in G tokens
 * @param usdPrice - Current USD price of G token
 * @param options - Formatting options
 * @returns Object with formatted strings
 * 
 * @example
 * const { g, usd } = formatGWithUSD(100, 0.85);
 * // g: "100 G"
 * // usd: "($85.00)"
 */
export function formatGWithUSD(
  gAmount: number | string | null | undefined,
  usdPrice: number,
  options: {
    showG?: boolean;
    gDecimals?: number;
    usdDecimals?: number;
    compact?: boolean;
  } = {}
): { g: string; usd: string; usdRaw: number } {
  const { showG = true, gDecimals = 2, usdDecimals = 2, compact = false } = options;
  
  const amount = typeof gAmount === 'string' ? parseFloat(gAmount) : (gAmount ?? 0);
  
  if (isNaN(amount) || amount === 0) {
    return { g: showG ? '0 G' : '0', usd: '($0.00)', usdRaw: 0 };
  }

  // Format G amount
  let gFormatted: string;
  if (compact && amount >= 1000000) {
    gFormatted = `${(amount / 1000000).toFixed(1)}M`;
  } else if (compact && amount >= 1000) {
    gFormatted = `${(amount / 1000).toFixed(1)}K`;
  } else {
    gFormatted = amount.toLocaleString(undefined, { 
      minimumFractionDigits: 0,
      maximumFractionDigits: gDecimals 
    });
  }

  // Calculate USD
  const usdAmount = amount * usdPrice;

  // Format USD with compact notation for large values
  let usdFormatted: string;
  if (compact && usdAmount >= 1000000) {
    usdFormatted = `($${(usdAmount / 1000000).toFixed(1)}M)`;
  } else if (compact && usdAmount >= 1000) {
    usdFormatted = `($${(usdAmount / 1000).toFixed(1)}K)`;
  } else {
    usdFormatted = `($${usdAmount.toLocaleString(undefined, { 
      minimumFractionDigits: usdDecimals,
      maximumFractionDigits: usdDecimals 
    })})`;
  }

  const gWithSymbol = showG ? `${gFormatted} G` : gFormatted;
  
  return {
    g: gWithSymbol,
    usd: usdFormatted,
    usdRaw: usdAmount,
  };
}

/**
 * React component for displaying price with USD equivalent
 * Magic Eden style: Primary G price with smaller muted USD below/adjacent
 */
export function PriceWithUSD({ 
  amount, 
  usdPrice,
  size = 'md',
  layout = 'inline',
  className = '',
}: {
  amount: number | string | null | undefined;
  usdPrice: number;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  layout?: 'inline' | 'stacked';
  className?: string;
}) {
  const { g, usd } = formatGWithUSD(amount, usdPrice);

  const sizeClasses = {
    sm: { g: 'text-sm font-medium', usd: 'text-xs' },
    md: { g: 'text-base font-semibold', usd: 'text-sm' },
    lg: { g: 'text-xl font-bold', usd: 'text-sm' },
    xl: { g: 'text-4xl font-bold', usd: 'text-base' },
  };

  const classes = sizeClasses[size];

  if (layout === 'stacked') {
    return (
      <div className={className}>
        <div className={classes.g}>{g}</div>
        <div className={`${classes.usd} text-muted-foreground`}>{usd}</div>
      </div>
    );
  }

  return (
    <span className={className}>
      <span className={classes.g}>{g}</span>
      <span className={`${classes.usd} text-muted-foreground ml-1`}>{usd}</span>
    </span>
  );
}
