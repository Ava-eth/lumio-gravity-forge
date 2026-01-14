import { useEffect, useRef, useState } from 'react';

interface UseInViewportOptions {
  threshold?: number;
  rootMargin?: string;
  triggerOnce?: boolean;
}

/**
 * Hook to detect when an element is in the viewport
 * Used for lazy loading components - only fetch data when visible
 * 
 * @param threshold - Percentage of element that must be visible (0-1)
 * @param rootMargin - Margin around viewport for early triggering (e.g., "200px")
 * @param triggerOnce - If true, only triggers once when element enters viewport
 * 
 * @example
 * const { ref, inView } = useInViewport({ threshold: 0.1, rootMargin: "200px" });
 * return <div ref={ref}>{inView && <ExpensiveComponent />}</div>
 */
export function useInViewport(options: UseInViewportOptions = {}) {
  const {
    threshold = 0.1,
    rootMargin = '200px',
    triggerOnce = true
  } = options;

  const [inView, setInView] = useState(false);
  const [hasTriggered, setHasTriggered] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    // If already triggered and triggerOnce is true, don't set up observer
    if (triggerOnce && hasTriggered) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        const isInView = entry.isIntersecting;
        
        if (isInView) {
          setInView(true);
          setHasTriggered(true);
          
          // If triggerOnce, disconnect observer after first trigger
          if (triggerOnce) {
            observer.disconnect();
          }
        } else if (!triggerOnce) {
          setInView(false);
        }
      },
      {
        threshold,
        rootMargin,
      }
    );

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, [threshold, rootMargin, triggerOnce, hasTriggered]);

  return { ref, inView: triggerOnce ? hasTriggered : inView };
}
