import { useRef, useCallback } from "react";
import { useHomepageSpotlight } from "@/hooks/useHomepageSpotlight";
import { Skeleton } from "@/components/ui/skeleton";
import { ChevronLeft, ChevronRight } from "lucide-react";
import useEmblaCarousel from "embla-carousel-react";
import Autoplay from "embla-carousel-autoplay";
import { cn } from "@/lib/utils";

export function HomepageSpotlight() {
  const { data: items, isLoading } = useHomepageSpotlight();

  const autoplayPlugin = useRef(
    Autoplay({ delay: 5000, stopOnInteraction: true, stopOnMouseEnter: true })
  );

  const [emblaRef, emblaApi] = useEmblaCarousel(
    { loop: true, align: "center" },
    [autoplayPlugin.current]
  );

  const scrollPrev = useCallback(() => emblaApi?.scrollPrev(), [emblaApi]);
  const scrollNext = useCallback(() => emblaApi?.scrollNext(), [emblaApi]);

  if (isLoading) {
    return (
      <div className="relative rounded-xl sm:rounded-2xl overflow-hidden">
        <Skeleton className="aspect-[16/9] sm:aspect-[21/9] md:aspect-[3/1] w-full" />
      </div>
    );
  }

  if (!items || items.length === 0) return null;

  const handleClick = (targetUrl: string) => {
    // Internal links navigate, external links open in new tab
    if (targetUrl.startsWith('/') || targetUrl.includes(window.location.hostname)) {
      window.location.href = targetUrl;
    } else {
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
    }
  };

  // Single item — no carousel needed
  if (items.length === 1) {
    const item = items[0];
    return (
      <SpotlightSlide item={item} onClick={() => handleClick(item.target_url)} />
    );
  }

  return (
    <div className="relative group">
      <div className="overflow-hidden rounded-xl sm:rounded-2xl" ref={emblaRef}>
        <div className="flex">
          {items.map((item) => (
            <div key={item.id} className="flex-[0_0_100%] min-w-0">
              <SpotlightSlide
                item={item}
                onClick={() => handleClick(item.target_url)}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Navigation arrows */}
      <button
        onClick={scrollPrev}
        className="absolute left-2 top-1/2 -translate-y-1/2 z-10 
                   bg-black/40 hover:bg-black/60 backdrop-blur-sm 
                   rounded-full p-1.5 opacity-0 group-hover:opacity-100 transition-opacity"
        aria-label="Previous"
      >
        <ChevronLeft className="w-4 h-4 text-white" />
      </button>
      <button
        onClick={scrollNext}
        className="absolute right-2 top-1/2 -translate-y-1/2 z-10 
                   bg-black/40 hover:bg-black/60 backdrop-blur-sm 
                   rounded-full p-1.5 opacity-0 group-hover:opacity-100 transition-opacity"
        aria-label="Next"
      >
        <ChevronRight className="w-4 h-4 text-white" />
      </button>
    </div>
  );
}

function SpotlightSlide({
  item,
  onClick,
}: {
  item: { title: string; subtitle: string | null; description: string | null; image_url: string; button_text: string | null };
  onClick: () => void;
}) {
  return (
    <div
      className="relative rounded-xl sm:rounded-2xl overflow-hidden cursor-pointer group/slide"
      style={{
        boxShadow: '0 0 20px hsl(var(--primary) / 0.3)',
      }}
      onClick={onClick}
    >
      <div className="relative aspect-[16/9] sm:aspect-[21/9] md:aspect-[3/1] w-full">
        <img
          src={item.image_url}
          alt={item.title}
          className="w-full h-full object-cover object-center transition-transform duration-500 group-hover/slide:scale-[1.02]"
          loading="lazy"
          decoding="async"
        />

        {/* Gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

        {/* Content */}
        <div className="absolute inset-x-0 bottom-3 sm:bottom-4 md:bottom-6 flex flex-col items-center text-center px-4 gap-1 sm:gap-2">
          {item.subtitle && (
            <span className="text-[10px] sm:text-xs uppercase tracking-wider text-white/70 font-medium">
              {item.subtitle}
            </span>
          )}
          <h3 className="text-sm sm:text-lg md:text-xl font-bold text-white drop-shadow-lg line-clamp-1">
            {item.title}
          </h3>
          {item.description && (
            <p className="text-[10px] sm:text-xs text-white/80 max-w-md line-clamp-1 hidden sm:block">
              {item.description}
            </p>
          )}
          {item.button_text && (
            <button
              className="mt-1 text-xs sm:text-sm font-semibold px-4 py-1.5 sm:px-5 sm:py-2
                         rounded-md transition-all transform hover:scale-105 shadow-lg"
              style={{
                background: 'linear-gradient(180deg, #f5e6c8 0%, #d4a855 100%)',
                color: '#1a1a1a',
                border: '1px solid #d4a855',
              }}
              onClick={(e) => {
                e.stopPropagation();
                onClick();
              }}
            >
              {item.button_text}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
