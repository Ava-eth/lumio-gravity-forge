import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { Loader2 } from 'lucide-react';

interface UseClientPaginationOptions<T> {
  items: T[];
  pageSize?: number;
  getKey?: (item: T) => string;
}

/**
 * Client-side pagination for already-fetched data
 * Improves performance by only rendering visible items initially
 * Supports infinite scroll pattern for seamless UX
 */
export function useClientPagination<T>({
  items,
  pageSize = 20,
}: UseClientPaginationOptions<T>) {
  const [displayCount, setDisplayCount] = useState(pageSize);

  // Reset display count when items change significantly
  useEffect(() => {
    setDisplayCount(pageSize);
  }, [items.length > 0 ? Math.floor(items.length / 100) : 0, pageSize]);

  const visibleItems = useMemo(() => {
    return items.slice(0, displayCount);
  }, [items, displayCount]);

  const hasMore = displayCount < items.length;

  const loadMore = useCallback(() => {
    setDisplayCount((prev) => Math.min(prev + pageSize, items.length));
  }, [pageSize, items.length]);

  // Callback ref for intersection observer - attaches when element mounts
  const observerRef = useRef<IntersectionObserver | null>(null);
  const loadMoreRef = useCallback(
    (node: HTMLDivElement | null) => {
      // Disconnect previous observer
      if (observerRef.current) {
        observerRef.current.disconnect();
        observerRef.current = null;
      }

      // If no node or no more items, don't observe
      if (!node || !hasMore) return;

      // Create new observer
      observerRef.current = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) {
            loadMore();
          }
        },
        { threshold: 0.1, rootMargin: '300px' }
      );

      observerRef.current.observe(node);
    },
    [hasMore, loadMore]
  );

  // Cleanup observer on unmount
  useEffect(() => {
    return () => {
      if (observerRef.current) {
        observerRef.current.disconnect();
      }
    };
  }, []);

  return {
    visibleItems,
    hasMore,
    loadMore,
    loadMoreRef,
    totalCount: items.length,
    displayCount,
  };
}

/**
 * Load more trigger component for client-side pagination
 */
export function LoadMoreTrigger({
  loadMoreRef,
  hasMore,
  isLoading = false,
  loadingText = 'Loading more...',
  loadedCount,
  totalCount,
}: {
  loadMoreRef: (node: HTMLDivElement | null) => void;
  hasMore: boolean;
  isLoading?: boolean;
  loadingText?: string;
  loadedCount?: number;
  totalCount?: number;
}) {
  if (!hasMore) return null;

  const countText = loadedCount !== undefined && totalCount !== undefined 
    ? ` (${loadedCount}/${totalCount})`
    : '';

  return (
    <div ref={loadMoreRef} className="py-6 col-span-full">
      {isLoading ? (
        <div className="flex items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span className="text-sm">{loadingText}{countText}</span>
        </div>
      ) : (
        <div className="flex items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin opacity-50" />
          <span className="text-sm">Loading more...{countText}</span>
        </div>
      )}
    </div>
  );
}
