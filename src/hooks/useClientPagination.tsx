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

  const loadMoreRef = useRef<HTMLDivElement>(null);

  // Intersection observer for infinite scroll
  useEffect(() => {
    const element = loadMoreRef.current;
    if (!element || !hasMore) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          loadMore();
        }
      },
      { threshold: 0.1, rootMargin: '200px' }
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, [hasMore, loadMore]);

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
}: {
  loadMoreRef: React.RefObject<HTMLDivElement>;
  hasMore: boolean;
  isLoading?: boolean;
  loadingText?: string;
}) {
  if (!hasMore) return null;

  return (
    <div ref={loadMoreRef} className="py-4 col-span-full">
      {isLoading ? (
        <div className="flex items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span className="text-sm">{loadingText}</span>
        </div>
      ) : (
        <div className="flex items-center justify-center gap-2 text-muted-foreground">
          <span className="text-sm">Scroll for more...</span>
        </div>
      )}
    </div>
  );
}
