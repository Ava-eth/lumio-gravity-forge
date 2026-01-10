import { useInfiniteQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { MarketplaceCollection } from './useMarketplaceCollections';

const DEBUG = import.meta.env.MODE === 'development' && false;

interface UseMarketplaceCollectionsInfiniteOptions {
  sortField?: 'floor_price' | 'volume_24h' | 'volume_7d' | 'total_holders' | 'total_sales';
  sortDirection?: 'asc' | 'desc';
  filterCategory?: string | null;
  filterVerified?: boolean | null;
  pageSize?: number;
}

/**
 * Infinite scroll hook for marketplace collections
 * Loads data in pages as user scrolls - much faster initial load
 * 
 * Usage:
 * ```tsx
 * const { data, fetchNextPage, hasNextPage, isFetchingNextPage } = useMarketplaceCollectionsInfinite();
 * const collections = data?.pages.flatMap(page => page.collections) ?? [];
 * ```
 */
export function useMarketplaceCollectionsInfinite({
  sortField = 'volume_24h',
  sortDirection = 'desc',
  filterCategory = null,
  filterVerified = null,
  pageSize = 20,
}: UseMarketplaceCollectionsInfiniteOptions = {}) {
  return useInfiniteQuery({
    queryKey: ['marketplace-collections-infinite', sortField, sortDirection, filterCategory, filterVerified, pageSize],
    queryFn: async ({ pageParam = 0 }) => {
      DEBUG && console.log('🔍 Fetching collections page:', pageParam, 'pageSize:', pageSize);

      const { data, error } = await supabase.rpc('get_sorted_marketplace_collections', {
        sort_field: sortField,
        sort_direction: sortDirection,
        filter_category: filterCategory,
        filter_verified: filterVerified,
        limit_count: pageSize,
        offset_count: pageParam * pageSize,
      });

      if (error) {
        console.error('❌ Error fetching collections page:', error);
        throw error;
      }

      const collections = (data || []) as MarketplaceCollection[];
      
      DEBUG && console.log(`✅ Fetched ${collections.length} collections for page ${pageParam}`);

      return {
        collections,
        nextPage: collections.length === pageSize ? pageParam + 1 : undefined,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
    initialPageParam: 0,
    staleTime: 2 * 60 * 1000, // 2 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });
}

/**
 * Custom hook to detect when element is in viewport
 * Used for triggering "load more" when user scrolls to bottom
 */
export function useIntersectionObserver(
  ref: React.RefObject<Element>,
  options: IntersectionObserverInit = {}
): boolean {
  const [isIntersecting, setIsIntersecting] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const observer = new IntersectionObserver(([entry]) => {
      setIsIntersecting(entry.isIntersecting);
    }, {
      threshold: 0.1,
      rootMargin: '100px', // Start loading 100px before element is visible
      ...options,
    });

    observer.observe(element);

    return () => observer.disconnect();
  }, [ref, options]);

  return isIntersecting;
}

// Import useState and useEffect for the intersection observer hook
import { useState, useEffect } from 'react';
