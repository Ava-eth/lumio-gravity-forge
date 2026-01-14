import { ReactNode } from 'react';
import { useInViewport } from '@/hooks/useInViewport';
import { Skeleton } from '@/components/ui/skeleton';

interface LazyLoadSectionProps {
  children: ReactNode;
  fallback?: ReactNode;
  rootMargin?: string;
  threshold?: number;
  minHeight?: string;
}

/**
 * Lazy loading wrapper for homepage sections
 * Only renders children when section is in viewport
 * 
 * @example
 * <LazyLoadSection minHeight="400px">
 *   <ExpensiveComponent />
 * </LazyLoadSection>
 */
export function LazyLoadSection({
  children,
  fallback,
  rootMargin = '300px', // Load 300px before entering viewport
  threshold = 0.01,
  minHeight = '200px'
}: LazyLoadSectionProps) {
  const { ref, inView } = useInViewport({ 
    threshold, 
    rootMargin, 
    triggerOnce: true 
  });

  return (
    <div ref={ref} style={{ minHeight: inView ? 'auto' : minHeight }}>
      {inView ? (
        children
      ) : (
        fallback || (
          <div className="space-y-4 animate-pulse">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-64 w-full" />
          </div>
        )
      )}
    </div>
  );
}
