import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatGAmount, getCurrencySymbol } from "@/hooks/useGTokenPrice";
import verifiedBadge from "@/assets/verified.png";
import { Button } from "@/components/ui/button";

// Collection-based slide (legacy support)
interface HeroCollection {
  collection_address: string;
  collection_name: string;
  collection_image?: string;
  banner_image?: string;
  is_verified?: boolean;
  floor_price?: number;
  total_volume?: number;
  total_items?: number;
  listed_count?: number;
  chain_id?: number;
}

// New flexible slide system
interface HeroSlide {
  id: string;
  slide_type: 'collection' | 'event' | 'advert';
  priority: number;
  
  // Collection reference
  collection_address?: string;
  
  // Custom content
  title?: string;
  subtitle?: string;
  description?: string;
  
  // Images
  image_url?: string;
  banner_url: string;
  
  // Link/CTA
  link_url?: string;
  link_text?: string;
  
  // Stats
  stat1_label?: string;
  stat1_value?: string;
  stat2_label?: string;
  stat2_value?: string;
  
  // Collection data (populated if slide_type = 'collection')
  collection_name?: string;
  collection_image?: string;
  is_verified?: boolean;
  floor_price?: number;
  total_volume?: number;
  chain_id?: number;
}

interface HeroCarouselProps {
  collections?: HeroCollection[]; // Legacy support
  slides?: HeroSlide[]; // New flexible system
  isLoading?: boolean;
}

export function HeroCarousel({ collections, slides, isLoading }: HeroCarouselProps) {
  const navigate = useNavigate();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartX = useRef(0);
  const dragThreshold = 50;

  // Convert legacy collections to slides format
  const displaySlides: HeroSlide[] = slides || collections?.map((col, idx) => ({
    id: col.collection_address,
    slide_type: 'collection' as const,
    priority: idx,
    collection_address: col.collection_address,
    collection_name: col.collection_name,
    collection_image: col.collection_image,
    banner_url: col.banner_image || col.collection_image || '',
    is_verified: col.is_verified,
    floor_price: col.floor_price,
    total_volume: col.total_volume,
    chain_id: col.chain_id,
    link_url: `/collection/${col.collection_address}`,
  })) || [];

  // Auto-advance carousel
  useEffect(() => {
    if (!isAutoPlaying || displaySlides.length <= 1) return;
    
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % displaySlides.length);
    }, 5000);

    return () => clearInterval(timer);
  }, [isAutoPlaying, displaySlides.length]);

  const handlePrev = () => {
    setIsAutoPlaying(false);
    setCurrentIndex((prev) => (prev - 1 + displaySlides.length) % displaySlides.length);
  };

  const handleNext = () => {
    setIsAutoPlaying(false);
    setCurrentIndex((prev) => (prev + 1) % displaySlides.length);
  };

  const handleDragStart = useCallback((clientX: number) => {
    setIsDragging(true);
    setIsAutoPlaying(false);
    dragStartX.current = clientX;
  }, []);

  const handleDragEnd = useCallback((clientX: number) => {
    if (!isDragging) return;
    setIsDragging(false);
    const diff = dragStartX.current - clientX;
    if (Math.abs(diff) > dragThreshold) {
      if (diff > 0) {
        setCurrentIndex((prev) => (prev + 1) % displaySlides.length);
      } else {
        setCurrentIndex((prev) => (prev - 1 + displaySlides.length) % displaySlides.length);
      }
    }
  }, [isDragging, displaySlides.length]);

  const handleMouseDown = (e: React.MouseEvent) => handleDragStart(e.clientX);
  const handleMouseUp = (e: React.MouseEvent) => handleDragEnd(e.clientX);
  const handleMouseLeave = (e: React.MouseEvent) => { if (isDragging) handleDragEnd(e.clientX); };
  const handleTouchStart = (e: React.TouchEvent) => handleDragStart(e.touches[0].clientX);
  const handleTouchEnd = (e: React.TouchEvent) => handleDragEnd(e.changedTouches[0].clientX);

  // Handle click to navigate
  const handleClick = useCallback(() => {
    if (!isDragging && displaySlides[currentIndex]?.link_url) {
      const url = displaySlides[currentIndex].link_url!;
      if (url.startsWith('http')) {
        window.open(url, '_blank');
      } else {
        navigate(url);
      }
    }
  }, [isDragging, displaySlides, currentIndex, navigate]);

  if (isLoading) {
    return (
      <div className="relative w-full h-[260px] md:h-[320px] lg:h-[400px] border border-border/50 rounded-2xl animate-pulse" />
    );
  }

  if (!displaySlides.length) return null;

  const slide = displaySlides[currentIndex];

  return (
    <div 
      className={cn(
        "relative w-full h-[260px] md:h-[320px] lg:h-[400px] rounded-2xl overflow-hidden group select-none",
        isDragging ? "cursor-grabbing" : "cursor-pointer"
      )}
      onClick={handleClick}
      onMouseDown={handleMouseDown}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseLeave}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Background Image */}
      <div 
        className="absolute inset-0 bg-cover bg-center transition-all duration-700"
        style={{ 
          backgroundImage: `url(${slide.banner_url})`,
        }}
      />
      
      {/* Gradient overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

      {/* Content */}
      <div className="relative z-10 h-full flex flex-col justify-end p-4 md:p-6 lg:p-8 pointer-events-none">
        <div className="flex flex-col gap-2">
          {/* Title row with image/logo */}
          <div className="flex items-center gap-2">
            {slide.image_url && (
              <img 
                src={slide.image_url}
                alt={slide.title || slide.collection_name}
                className="w-10 h-10 md:w-12 md:h-12 rounded-lg object-cover border-2 border-white/30 shadow-lg"
              />
            )}
            {slide.collection_image && (
              <img 
                src={slide.collection_image}
                alt={slide.collection_name}
                className="w-10 h-10 md:w-12 md:h-12 rounded-lg object-cover border-2 border-white/30 shadow-lg"
              />
            )}
            <div className="flex items-center gap-2">
              <h2 className="text-xl md:text-2xl lg:text-3xl font-bold text-white drop-shadow-lg">
                {slide.title || slide.collection_name}
              </h2>
              {slide.is_verified && (
                <img src={verifiedBadge} alt="Verified" className="w-4 h-4 md:w-5 md:h-5" />
              )}
            </div>
          </div>

          {/* Subtitle */}
          {slide.subtitle && (
            <p className="text-sm md:text-base text-white/90 drop-shadow-lg max-w-2xl">
              {slide.subtitle}
            </p>
          )}

          {/* Stats row */}
          <div className="flex items-start gap-6 text-white">
            {/* Collection stats */}
            {slide.slide_type === 'collection' && (
              <>
                <div className="flex flex-col">
                  <span className="text-[9px] uppercase tracking-widest text-white/60">Total Vol</span>
                  <span className="font-bold text-base md:text-lg">
                    {formatGAmount(slide.total_volume || 0, { currencySymbol: getCurrencySymbol(slide.chain_id) })}
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[9px] uppercase tracking-widest text-white/60">Floor Price</span>
                  <span className="font-bold text-base md:text-lg">
                    {formatGAmount(slide.floor_price || 0, { currencySymbol: getCurrencySymbol(slide.chain_id) })}
                  </span>
                </div>
              </>
            )}

            {/* Custom stats for events/adverts */}
            {(slide.slide_type === 'event' || slide.slide_type === 'advert') && (
              <>
                {slide.stat1_label && slide.stat1_value && (
                  <div className="flex flex-col">
                    <span className="text-[9px] uppercase tracking-widest text-white/60">{slide.stat1_label}</span>
                    <span className="font-bold text-base md:text-lg">{slide.stat1_value}</span>
                  </div>
                )}
                {slide.stat2_label && slide.stat2_value && (
                  <div className="flex flex-col">
                    <span className="text-[9px] uppercase tracking-widest text-white/60">{slide.stat2_label}</span>
                    <span className="font-bold text-base md:text-lg">{slide.stat2_value}</span>
                  </div>
                )}
              </>
            )}
          </div>

          {/* CTA Button for events/adverts */}
          {slide.link_text && (slide.slide_type === 'event' || slide.slide_type === 'advert') && (
            <div className="mt-2 pointer-events-auto">
              <Button 
                size="lg"
                className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold"
                onClick={(e) => {
                  e.stopPropagation();
                  if (slide.link_url) {
                    if (slide.link_url.startsWith('http')) {
                      window.open(slide.link_url, '_blank');
                    } else {
                      navigate(slide.link_url);
                    }
                  }
                }}
              >
                {slide.link_text}
                {slide.link_url?.startsWith('http') && (
                  <ExternalLink className="ml-2 h-4 w-4" />
                )}
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Navigation Arrows */}
      {displaySlides.length > 1 && (
        <>
          <button
            onClick={(e) => { e.stopPropagation(); handlePrev(); }}
            className="absolute left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/50 hover:bg-black/70 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); handleNext(); }}
            className="absolute right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/50 hover:bg-black/70 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        </>
      )}

      {/* Dots Indicator */}
      {displaySlides.length > 1 && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex gap-2">
          {displaySlides.map((_, idx) => (
            <button
              key={idx}
              onClick={(e) => {
                e.stopPropagation();
                setIsAutoPlaying(false);
                setCurrentIndex(idx);
              }}
              className={cn(
                "w-2 h-2 rounded-full transition-all",
                idx === currentIndex 
                  ? "bg-white w-6" 
                  : "bg-white/40 hover:bg-white/60"
              )}
            />
          ))}
        </div>
      )}
    </div>
  );
}
