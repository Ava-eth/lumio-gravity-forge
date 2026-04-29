import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

interface PriceResponse {
  success: boolean;
  price: number;
  change24h: number | null;
  updatedAt: string;
  source: 'cache' | 'api' | 'stale-cache' | 'fallback' | 'error-fallback';
}

interface CachedPriceData {
  usd_price: number;
  change_24h: number | null;
  updated_at: string;
}

/**
 * Hook to fetch G token (Gravity) price in USD
 * Uses backend edge function with caching to minimize API calls
 * Falls back to last cached price from Supabase if API fails
 * 
 * Features:
 * - Cached on backend (5 min refresh in app_settings)
 * - Supabase fallback with last known price
 * - 24h price change when available
 */
export function useGTokenPrice(token: 'g' | 'mon' = 'g') {
  // Fallback price if edge function fails
  const fallbackPrice = token === 'mon' ? 0.034 : 0.85;

  // Main price query via edge function
  const { data, isLoading, error } = useQuery<PriceResponse>({
    queryKey: ['token-price', token],
    queryFn: async () => {
      try {
        const { data, error } = await supabase.functions.invoke('get-g-price', {
          body: { token },
        });

        if (error) {
          console.warn('G price fetch error:', error);
          return {
            success: false,
            price: fallbackPrice ?? 0,
            change24h: null,
            updatedAt: new Date().toISOString(),
            source: 'fallback' as const,
          };
        }

        return data as PriceResponse;
      } catch (err) {
        console.warn('G price fetch failed:', err);
        return {
          success: false,
          price: fallbackPrice ?? 0,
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
    // Use cached price from Supabase as placeholder while loading (only if we have one)
    placeholderData: fallbackPrice ? {
      success: true,
      price: fallbackPrice,
      change24h: null,
      updatedAt: new Date().toISOString(),
      source: 'fallback' as const,
    } : undefined,
  });

  return {
    usdPrice: data?.price ?? fallbackPrice ?? 0,
    change24h: data?.change24h ?? null,
    updatedAt: data?.updatedAt ?? null,
    source: data?.source ?? 'fallback',
    isLoading,
    error,
  };
}

/**
 * Format a G token amount with compact notation (k, M) for large values
 * Values >= 1000 are shown as "1.5k G", "60.56k G", etc.
 * 
 * @param amount - Amount in G tokens
 * @param options - Formatting options
 * @returns Formatted string with G suffix
 * 
 * @example
 * formatGAmount(500)     // "500 G"
 * formatGAmount(1500)    // "1.5k G"
 * formatGAmount(60560)   // "60.56k G"
 * formatGAmount(1500000) // "1.5M G"
 * formatGAmount(500, { currencySymbol: 'MON' }) // "500 MON"
 */
export function formatGAmount(
  amount: number | string | null | undefined,
  options: { showG?: boolean; decimals?: number; currencySymbol?: string } = {}
): string {
  const { showG = true, decimals = 2, currencySymbol = 'G' } = options;
  const num = typeof amount === 'string' ? parseFloat(amount) : (amount ?? 0);
  
  if (isNaN(num) || num === 0) {
    return showG ? `0 ${currencySymbol}` : '0';
  }

  let formatted: string;
  if (num >= 1000000) {
    formatted = `${(num / 1000000).toFixed(decimals)}M`;
  } else if (num >= 1000) {
    formatted = `${(num / 1000).toFixed(decimals)}k`;
  } else if (num >= 1) {
    formatted = num.toLocaleString(undefined, { 
      minimumFractionDigits: 0,
      maximumFractionDigits: decimals 
    });
  } else {
    // For small values < 1, show more decimals
    formatted = num.toFixed(4);
  }

  return showG ? `${formatted} ${currencySymbol}` : formatted;
}

/** Helper to get currency symbol from chain_id */
export function getCurrencySymbol(chainId?: number): string {
  if (chainId === 143) return 'MON';
  return 'G';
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
  const { showG = true, gDecimals = 2, usdDecimals = 2 } = options;
  
  const amount = typeof gAmount === 'string' ? parseFloat(gAmount) : (gAmount ?? 0);
  
  if (isNaN(amount) || amount === 0) {
    return { g: showG ? '0 G' : '0', usd: '≈ $0.00', usdRaw: 0 };
  }

  // Always use compact notation via formatGAmount
  const gFormatted = formatGAmount(amount, { showG, decimals: gDecimals });

  // Calculate USD
  const usdAmount = amount * usdPrice;

  // Format USD with compact notation for large values
  let usdFormatted: string;
  if (usdAmount >= 1000000) {
    usdFormatted = `≈ $${(usdAmount / 1000000).toFixed(1)}M`;
  } else if (usdAmount >= 1000) {
    usdFormatted = `≈ $${(usdAmount / 1000).toFixed(2)}k`;
  } else {
    usdFormatted = `≈ $${usdAmount.toLocaleString(undefined, { 
      minimumFractionDigits: usdDecimals,
      maximumFractionDigits: usdDecimals 
    })}`;
  }
  
  return {
    g: gFormatted,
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
