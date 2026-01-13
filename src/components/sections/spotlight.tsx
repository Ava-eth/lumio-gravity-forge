import React, { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useSpotlightItems } from "@/hooks/useSpotlightCollections";
import { useNavigate } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";

export function Spotlight() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const navigate = useNavigate();
  const { data: spotlightItems = [], isLoading } = useSpotlightItems();

  // Auto-advance carousel
  useEffect(() => {
    if (spotlightItems.length === 0) return;

    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % spotlightItems.length);
    }, 5000);

    return () => clearInterval(timer);
  }, [spotlightItems.length]);

  const nextSlide = () => {
    setCurrentSlide((prev) => (prev + 1) % spotlightItems.length);
  };

  const prevSlide = () => {
    setCurrentSlide((prev) => (prev - 1 + spotlightItems.length) % spotlightItems.length);
  };

  const handleCardClick = (e: React.MouseEvent, link: string) => {
    e.preventDefault();
    e.stopPropagation();

    let target = (link || "").trim();
    if (!target) return;

    const isAbsolute = /^https?:\/\//i.test(target);
    const isInternal = target.startsWith("/");

    // Normalize bare domains (e.g., lumio.markets/abc)
    if (!isAbsolute && !isInternal) {
      target = `https://${target}`;
    }

    if (/^https?:\/\//i.test(target)) {
      window.open(target, "_blank", "noopener,noreferrer");
    } else {
      navigate(target);
    }
  };

  if (isLoading) {
    return (
      <section className="container px-3 sm:px-4 mx-auto pt-1 pb-4 sm:pb-6">
        <div className="relative rounded-xl sm:rounded-2xl overflow-hidden">
          <Skeleton className="aspect-[2.5/1] sm:aspect-[21/9] md:aspect-[3/1] w-full" />
          {/* Shimmer overlay content placeholders */}
          <div className="absolute bottom-0 left-0 right-0 p-3 sm:p-6 md:p-8 lg:p-10">
            <Skeleton className="h-4 sm:h-5 w-16 sm:w-20 rounded-full mb-2 sm:mb-3" />
            <Skeleton className="h-6 sm:h-8 md:h-10 lg:h-12 w-3/4 max-w-md mb-2" />
            <Skeleton className="hidden sm:block h-4 sm:h-5 w-1/2 max-w-xs mb-4" />
            <Skeleton className="h-8 sm:h-10 md:h-12 w-full sm:w-32 rounded-lg" />
          </div>
        </div>
      </section>
    );
  }

  if (spotlightItems.length === 0) {
    return null; // Hide section if no spotlight items
  }

  return (
    <section className="container px-3 sm:px-4 mx-auto pt-1 pb-4 sm:pb-6">
      <div className="relative rounded-xl sm:rounded-2xl overflow-hidden" style={{ boxShadow: '0 0 20px hsl(35 100% 57% / 0.3), 0 0 40px hsl(35 100% 57% / 0.15)' }}>
        <div className="relative aspect-[2.5/1] sm:aspect-[21/9] md:aspect-[3/1] w-full">
          {spotlightItems.map((item, index) => (
            <div
              key={item.id}
              onClick={(e) => handleCardClick(e, item.target_url)}
              className={`absolute inset-0 transition-opacity duration-1000 cursor-pointer ${
                index === currentSlide ? "opacity-100 z-10" : "opacity-0 z-0"
              }`}
            >
              {/* Background Image */}
              <div className="absolute inset-0">
                <img src={item.image_url} alt={item.title} className="w-full h-full object-cover object-center" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />
              </div>

              {/* Hover Content - Bottom Left with Full Details */}
              <div className="absolute bottom-0 left-0 right-0 p-3 sm:p-6 md:p-8 lg:p-10 text-white opacity-100 sm:opacity-0 sm:hover:opacity-100 transition-opacity duration-300 bg-gradient-to-t from-black/95 via-black/80 to-transparent">
                {/* Featured Badge - hidden on mobile to save space */}
                <span className="hidden sm:inline-block bg-yellow-500 text-black text-[10px] sm:text-xs font-semibold px-2 sm:px-3 py-1 sm:py-1.5 rounded-full mb-2 sm:mb-3">
                  Featured
                </span>

                {/* Title */}
                <h2 className="text-base sm:text-2xl md:text-4xl lg:text-5xl font-bold mb-1 sm:mb-2 line-clamp-1">
                  {item.title}
                </h2>

                {/* Subtitle - hidden on mobile to save space */}
                {item.subtitle && (
                  <p className="hidden sm:block text-xs sm:text-sm md:text-lg opacity-90 mb-2 sm:mb-4">
                    {item.subtitle}
                  </p>
                )}

                {/* Description - hidden on mobile */}
                {item.description && (
                  <p className="hidden sm:block text-sm md:text-base lg:text-lg opacity-80 mb-4 md:mb-6 leading-relaxed max-w-2xl line-clamp-2">
                    {item.description}
                  </p>
                )}

                {/* Stats row on mobile */}
                <div className="flex items-center gap-3 text-[10px] sm:hidden mb-1.5 text-white/80">
                  <span>TOTAL VOL: <strong className="text-white">0 G</strong></span>
                  <span>FLOOR: <strong className="text-white">0 G</strong></span>
                </div>

                {/* CTA Button */}
                <button
                  onClick={(e) => {
                    e.stopPropagation(); // Prevent double navigation
                    handleCardClick(e, item.target_url);
                  }}
                  className="bg-primary hover:bg-primary/90 text-white text-[11px] sm:text-sm md:text-base font-semibold px-3 py-1.5 sm:px-6 sm:py-2.5 md:px-8 md:py-3 rounded-lg transition-all transform hover:scale-105 shadow-lg inline-flex items-center gap-1 sm:gap-2 w-full sm:w-auto justify-center"
                >
                  {item.button_text}
                  <span className="hidden sm:inline">→</span>
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Navigation Buttons */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            prevSlide();
          }}
          className="absolute left-2 md:left-4 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white p-2 md:p-3 rounded-full transition-all z-30"
          aria-label="Previous slide"
        >
          <ChevronLeft className="w-5 h-5 md:w-6 md:h-6" />
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            nextSlide();
          }}
          className="absolute right-2 md:right-4 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white p-2 md:p-3 rounded-full transition-all z-30"
          aria-label="Next slide"
        >
          <ChevronRight className="w-5 h-5 md:w-6 md:h-6" />
        </button>

        {/* Dots Indicator - positioned above the content area on mobile */}
        <div className="absolute bottom-16 sm:bottom-4 md:bottom-6 left-1/2 -translate-x-1/2 flex gap-1.5 sm:gap-2 z-30">
          {spotlightItems.map((_, index) => (
            <button
              key={index}
              onClick={(e) => {
                e.stopPropagation();
                setCurrentSlide(index);
              }}
              className={`h-1.5 sm:h-2 md:h-3 rounded-full transition-all ${
                index === currentSlide ? "bg-white w-4 sm:w-6 md:w-8" : "bg-white/50 w-1.5 sm:w-2 md:w-3"
              }`}
              aria-label={`Go to slide ${index + 1}`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
