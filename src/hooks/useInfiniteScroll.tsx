import { useEffect, useRef, useCallback } from 'react';

/**
 * Custom hook to detect when an element enters the viewport
 * Used for infinite scroll and lazy loading
 * 
 * @param callback - Function to call when element is visible
 * @param options - IntersectionObserver options
 * @returns ref to attach to the trigger element
 * 
 * Usage:
 * ```tsx
 * const loadMoreRef = useInfiniteScroll(() => {
 *   if (hasNextPage && !isFetching) fetchNextPage();
 * });
 * 
 * return (
 *   <>
 *     {items.map(item => <Item key={item.id} {...item} />)}
 *     <div ref={loadMoreRef} /> // Trigger element
 *   </>
 * );
 * ```
 */
export function useInfiniteScroll(
  callback: () => void,
  options: {
    threshold?: number;
    rootMargin?: string;
    enabled?: boolean;
  } = {}
) {
  const { threshold = 0.1, rootMargin = '200px', enabled = true } = options;
  const ref = useRef<HTMLDivElement>(null);

  const handleObserver = useCallback(
    (entries: IntersectionObserverEntry[]) => {
      const [target] = entries;
      if (target.isIntersecting && enabled) {
        callback();
      }
    },
    [callback, enabled]
  );

  useEffect(() => {
    const element = ref.current;
    if (!element || !enabled) return;

    const observer = new IntersectionObserver(handleObserver, {
      threshold,
      rootMargin,
    });

    observer.observe(element);
    return () => observer.disconnect();
  }, [handleObserver, threshold, rootMargin, enabled]);

  return ref;
}

/**
 * Lazy loading image component with placeholder
 * Images only load when they enter the viewport
 */
export function LazyImage({
  src,
  alt,
  className,
  fallback,
  ...props
}: {
  src?: string | null;
  alt: string;
  className?: string;
  fallback?: React.ReactNode;
} & Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src' | 'alt'>) {
  if (!src) {
    return fallback ? <>{fallback}</> : null;
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      loading="lazy"
      decoding="async"
      {...props}
    />
  );
}

/**
 * Infinite scroll trigger component
 * Place at the end of your list to trigger loading more items
 */
export function InfiniteScrollTrigger({
  onLoadMore,
  hasMore,
  isLoading,
  loadingText = 'Loading more...',
  className,
}: {
  onLoadMore: () => void;
  hasMore: boolean;
  isLoading: boolean;
  loadingText?: string;
  className?: string;
}) {
  const ref = useInfiniteScroll(onLoadMore, {
    enabled: hasMore && !isLoading,
  });

  return (
    <div ref={ref} className={className}>
      {isLoading && (
        <div className="flex items-center justify-center gap-2 py-4 text-muted-foreground">
          <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
          <span className="text-sm">{loadingText}</span>
        </div>
      )}
    </div>
  );
}
