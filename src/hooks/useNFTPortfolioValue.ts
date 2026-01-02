import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useReadContract } from 'wagmi';
import { STATS_HELPER_ADDRESS, STATS_HELPER_ABI } from '@/config/stats-helper';
import { formatEther } from 'viem';
import { useEffect, useRef } from 'react';

const DEBUG = import.meta.env.DEV && false;

// Cache TTL: 5 minutes for portfolio value
const PORTFOLIO_CACHE_TTL = 5 * 60 * 1000;

interface PortfolioValueResult {
  totalValue: number;
  nftCount: number;
  collectionsWithValue: number;
  isLoading: boolean;
}

interface CachedPortfolioValue {
  totalValue: number;
  nftCount: number;
  collectionsWithValue: number;
  cachedAt: number;
}

/**
 * Get cached portfolio value from localStorage
 */
function getCachedPortfolioValue(walletAddress: string): CachedPortfolioValue | null {
  try {
    const key = `portfolio-value-${walletAddress.toLowerCase()}`;
    const cached = localStorage.getItem(key);
    if (!cached) return null;
    
    const data: CachedPortfolioValue = JSON.parse(cached);
    const now = Date.now();
    
    // Check if cache is still valid (5 minute TTL)
    if (now - data.cachedAt > PORTFOLIO_CACHE_TTL) {
      localStorage.removeItem(key);
      return null;
    }
    
    DEBUG && console.log('📊 Using cached portfolio value:', data.totalValue, 'G (cached', Math.round((now - data.cachedAt) / 1000), 's ago)');
    return data;
  } catch {
    return null;
  }
}

/**
 * Set cached portfolio value in localStorage
 */
function setCachedPortfolioValue(walletAddress: string, value: CachedPortfolioValue): void {
  try {
    const key = `portfolio-value-${walletAddress.toLowerCase()}`;
    localStorage.setItem(key, JSON.stringify({
      ...value,
      cachedAt: Date.now(),
    }));
    DEBUG && console.log('📊 Cached portfolio value:', value.totalValue, 'G');
  } catch {
    // localStorage might be full or disabled
  }
}

/**
 * Calculate total NFT portfolio value based on floor prices
 * Priority 1: Cached value from users table (refreshed on-demand)
 * Priority 2: Real-time calculation (for fresh data or cache miss)
 * Priority 3: localStorage cache (for instant display while loading)
 * 
 * On-demand refresh: Triggers background refresh when profile is viewed
 * - Shows cached data immediately
 * - Refreshes in background (user can reload for fresh data)
 */
export function useNFTPortfolioValue(walletAddress: string | undefined): PortfolioValueResult {
  // Track if we've already triggered refresh for this wallet
  const refreshTriggeredRef = useRef<string | null>(null);
  
  // Step 1: Get cached stats from users table (fastest - single row query)
  const { data: cachedDbStats } = useQuery({
    queryKey: ['user-cached-stats', walletAddress?.toLowerCase()],
    queryFn: async () => {
      if (!walletAddress) return null;
      
      const { data, error } = await supabase
        .from('users')
        .select('cached_portfolio_value, cached_followers_count, stats_last_updated_at')
        .eq('wallet_address', walletAddress.toLowerCase())
        .maybeSingle();
      
      if (error || !data) return null;
      
      DEBUG && console.log('📊 DB cached portfolio:', data.cached_portfolio_value, 'G (updated', data.stats_last_updated_at, ')');
      return {
        totalValue: Number(data.cached_portfolio_value) || 0,
        cachedAt: data.stats_last_updated_at,
      };
    },
    enabled: !!walletAddress,
    staleTime: 60000, // 1 minute
  });

  // Step 1b: Trigger background refresh when viewing profile (on-demand)
  // This runs once per wallet address visit - user reloads for fresh data
  useEffect(() => {
    if (!walletAddress) return;
    
    const normalizedWallet = walletAddress.toLowerCase();
    
    // Only trigger once per wallet per session
    if (refreshTriggeredRef.current === normalizedWallet) return;
    refreshTriggeredRef.current = normalizedWallet;
    
    // Fire and forget - don't await, let it run in background
    DEBUG && console.log('🔄 Triggering background stats refresh for', normalizedWallet);
    
    supabase.rpc('refresh_user_stats', { user_wallet: normalizedWallet })
      .then(({ error }) => {
        if (error) {
          DEBUG && console.warn('⚠️ Background stats refresh failed:', error.message);
        } else {
          DEBUG && console.log('✅ Background stats refresh complete for', normalizedWallet);
        }
      });
  }, [walletAddress]);

  // Step 2: Get all NFTs owned by the wallet - use same source as profile
  const { data: nftsData, isLoading: isLoadingNFTs } = useQuery({
    queryKey: ['portfolio-nfts', walletAddress?.toLowerCase()],
    queryFn: async () => {
      if (!walletAddress) return [];
      
      // Use nft_enriched_view like the profile does for consistency
      const { data, error } = await supabase
        .from('nft_enriched_view')
        .select('collection_address, token_id')
        .eq('owner_address', walletAddress.toLowerCase());
      
      if (error) {
        DEBUG && console.error('Error fetching NFTs for portfolio:', error);
        return [];
      }
      
      DEBUG && console.log('📊 Portfolio NFTs found:', data?.length || 0, 'for wallet', walletAddress.toLowerCase());
      return data || [];
    },
    enabled: !!walletAddress,
    staleTime: 30000, // 30 seconds - sync with profile refresh
  });

  // Step 2: Get unique collection addresses
  const uniqueCollections = nftsData 
    ? [...new Set(nftsData.map(n => n.collection_address?.toLowerCase()).filter(Boolean))]
    : [];

  // Step 3a: Fetch floor prices from on-chain stats helper
  const { data: allCollectionStats, isLoading: isLoadingOnChainStats } = useReadContract({
    address: STATS_HELPER_ADDRESS,
    abi: STATS_HELPER_ABI,
    functionName: 'getAllCollectionStats',
    query: {
      enabled: uniqueCollections.length > 0,
      refetchInterval: 3600000, // 1 hour
      staleTime: 3500000,
    },
  });

  // Step 3b: Fetch floor prices from database - both cache and active marketplace items
  // Checks BOTH marketplace_items (Lumio) and external_marketplace_items (Open Market)
  const { data: dbFloorPrices, isLoading: isLoadingDbPrices } = useQuery({
    queryKey: ['portfolio-db-floor-prices', uniqueCollections.join(',')],
    queryFn: async () => {
      if (uniqueCollections.length === 0) return [];
      
      // Get floor prices from Lumio marketplace listings
      const { data: lumioListings, error: lumioError } = await supabase
        .from('marketplace_items')
        .select('contract_address, price')
        .in('contract_address', uniqueCollections)
        .eq('is_active', true)
        .gt('price', 0);
      
      if (lumioError) {
        DEBUG && console.error('Error fetching Lumio marketplace floor prices:', lumioError);
      }
      
      // Get floor prices from external marketplace listings (Open Market)
      const { data: externalListings, error: externalError } = await supabase
        .from('external_marketplace_items')
        .select('collection_address, price')
        .in('collection_address', uniqueCollections)
        .eq('is_active', true)
        .gt('price', 0);
      
      if (externalError) {
        DEBUG && console.error('Error fetching external marketplace floor prices:', externalError);
      }
      
      // Calculate floor prices from active listings - find MINIMUM price per collection
      const floorFromListings = new Map<string, number>();
      
      // Process Lumio listings
      if (lumioListings) {
        for (const item of lumioListings) {
          const addr = item.contract_address?.toLowerCase();
          if (addr && item.price) {
            const price = Number(item.price);
            const existing = floorFromListings.get(addr);
            if (!existing || price < existing) {
              floorFromListings.set(addr, price);
            }
          }
        }
      }
      
      // Process external listings
      if (externalListings) {
        for (const item of externalListings) {
          const addr = item.collection_address?.toLowerCase();
          if (addr && item.price) {
            const price = Number(item.price);
            const existing = floorFromListings.get(addr);
            if (!existing || price < existing) {
              floorFromListings.set(addr, price);
            }
          }
        }
      }
      
      // Combine both sources, preferring active listings
      const result: { collection_address: string; floor_price: number }[] = [];
      
      // Add floor prices from active listings
      for (const [addr, price] of floorFromListings) {
        result.push({ collection_address: addr, floor_price: price });
        DEBUG && console.log(`📊 Floor from listings: ${addr.slice(0, 10)}... = ${price} G`);
      }
      
      // Add cache prices for collections without listings
      if (cacheData) {
        for (const cached of cacheData) {
          const addr = cached.collection_address?.toLowerCase();
          if (addr && !floorFromListings.has(addr) && cached.floor_price) {
            result.push({ collection_address: addr, floor_price: Number(cached.floor_price) });
            DEBUG && console.log(`📊 Floor from cache: ${addr.slice(0, 10)}... = ${cached.floor_price} G`);
          }
        }
      }
      
      DEBUG && console.log('📊 Total DB floor prices found:', result.length);
      return result;
    },
    enabled: uniqueCollections.length > 0,
    staleTime: 30000,
  });

  // Step 4: Calculate portfolio value using combined floor price sources
  const hasOnChainStats = !!allCollectionStats && Array.isArray(allCollectionStats) && allCollectionStats.length > 0;
  const hasDbPrices = !!dbFloorPrices && dbFloorPrices.length > 0;
  
  const portfolioData = useQuery({
    queryKey: ['portfolio-value-calc', walletAddress?.toLowerCase(), nftsData?.length || 0, hasOnChainStats, hasDbPrices],
    queryFn: async () => {
      DEBUG && console.log('📊 Calculating portfolio value...');
      DEBUG && console.log('📊 NFTs data:', nftsData?.length || 0);
      DEBUG && console.log('📊 On-chain stats available:', hasOnChainStats);
      DEBUG && console.log('📊 DB prices available:', hasDbPrices);
      
      if (!nftsData || nftsData.length === 0) {
        DEBUG && console.log('📊 No NFTs found, returning 0');
        return { totalValue: 0, nftCount: 0, collectionsWithValue: 0 };
      }

      // Create a map of collection address -> floor price (in wei as bigint)
      const floorPriceMap = new Map<string, bigint>();
      
      // PRIORITY 1: On-chain stats are authoritative (always accurate)
      if (Array.isArray(allCollectionStats)) {
        for (const stats of allCollectionStats) {
          const addr = stats.collectionAddress?.toLowerCase();
          if (addr && stats.floorPrice && stats.floorPrice > BigInt(0)) {
            floorPriceMap.set(addr, stats.floorPrice);
            DEBUG && console.log(`📊 On-chain floor price: ${addr.slice(0, 10)}... = ${formatEther(stats.floorPrice)} G`);
          }
        }
      }
      
      // PRIORITY 2: Only use DB prices for collections NOT in on-chain stats
      // (external collections that aren't tracked by stats helper)
      if (dbFloorPrices) {
        for (const dbPrice of dbFloorPrices) {
          const addr = dbPrice.collection_address?.toLowerCase();
          if (addr && !floorPriceMap.has(addr) && dbPrice.floor_price && Number(dbPrice.floor_price) > 0) {
            // Convert decimal G to wei (multiply by 1e18)
            const priceInWei = BigInt(Math.floor(Number(dbPrice.floor_price) * 1e18));
            floorPriceMap.set(addr, priceInWei);
            DEBUG && console.log(`📊 DB floor price (external collection): ${addr.slice(0, 10)}... = ${dbPrice.floor_price} G`);
          }
        }
      }

      DEBUG && console.log('📊 Floor price map size:', floorPriceMap.size);

      // Count NFTs per collection
      const nftCountPerCollection = new Map<string, number>();
      for (const nft of nftsData) {
        const addr = nft.collection_address?.toLowerCase();
        if (addr) {
          nftCountPerCollection.set(addr, (nftCountPerCollection.get(addr) || 0) + 1);
        }
      }
      
      DEBUG && console.log('📊 Collections owned:', nftCountPerCollection.size);
      for (const [addr, count] of nftCountPerCollection) {
        DEBUG && console.log(`📊   ${addr.slice(0, 10)}...: ${count} NFTs`);
      }

      // Calculate total value
      let totalValueWei = BigInt(0);
      let collectionsWithValue = 0;

      for (const [collectionAddr, count] of nftCountPerCollection) {
        const floorPriceWei = floorPriceMap.get(collectionAddr);
        if (floorPriceWei && floorPriceWei > BigInt(0)) {
          const collectionValue = floorPriceWei * BigInt(count);
          totalValueWei += collectionValue;
          collectionsWithValue++;
          DEBUG && console.log(`📊 ✓ ${collectionAddr.slice(0, 10)}...: ${count} NFTs × ${formatEther(floorPriceWei)} G = ${formatEther(collectionValue)} G`);
        } else {
          DEBUG && console.log(`📊 ✗ ${collectionAddr.slice(0, 10)}...: ${count} NFTs - NO FLOOR PRICE`);
        }
      }

      const totalValue = Number(formatEther(totalValueWei));
      DEBUG && console.log('📊 ═══════════════════════════════════');
      DEBUG && console.log('📊 TOTAL PORTFOLIO VALUE:', totalValue.toFixed(2), 'G');
      DEBUG && console.log('📊 ═══════════════════════════════════');

      const result = {
        totalValue,
        nftCount: nftsData.length,
        collectionsWithValue,
      };
      
      // Cache the result in localStorage for instant loading on next visit
      if (walletAddress) {
        setCachedPortfolioValue(walletAddress, result);
      }

      return result;
    },
    enabled: !!nftsData && nftsData.length > 0,
    staleTime: PORTFOLIO_CACHE_TTL, // 5 minutes - matches localStorage TTL
    gcTime: 10 * 60 * 1000, // Keep in memory for 10 minutes
  });

  // Always try to get cached value from localStorage for instant display
  const localCachedValue = walletAddress ? getCachedPortfolioValue(walletAddress) : null;
  
  // Determine if we have fresh data from the query
  const hasFreshData = portfolioData.isFetched && portfolioData.data !== undefined;
  
  // Priority: DB cache > Fresh calculation > localStorage cache > 0
  const dbCacheValue = cachedDbStats?.totalValue ?? 0;
  const freshValue = hasFreshData ? (portfolioData.data?.totalValue ?? 0) : 0;
  const localCacheValue = localCachedValue?.totalValue ?? 0;
  
  // Use the best available value
  let finalValue = 0;
  if (hasFreshData && freshValue > 0) {
    finalValue = freshValue; // Fresh data is best
  } else if (dbCacheValue > 0) {
    finalValue = dbCacheValue; // DB cache is second best (updated hourly)
  } else if (localCacheValue > 0) {
    finalValue = localCacheValue; // localStorage is fallback
  }
  
  const finalNftCount = hasFreshData ? (portfolioData.data?.nftCount ?? nftsData?.length ?? 0) : (localCachedValue?.nftCount ?? 0);
  const finalCollectionsWithValue = hasFreshData ? (portfolioData.data?.collectionsWithValue ?? 0) : (localCachedValue?.collectionsWithValue ?? 0);
  
  // Only show loading if we're fetching AND have no cached data at all (neither DB nor local)
  const isActuallyLoading = portfolioData.isFetching && !localCachedValue && !cachedDbStats;
  
  return {
    totalValue: finalValue,
    nftCount: finalNftCount,
    collectionsWithValue: finalCollectionsWithValue,
    isLoading: isActuallyLoading,
  };
}
