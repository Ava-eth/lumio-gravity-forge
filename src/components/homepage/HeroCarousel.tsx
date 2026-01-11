import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatGAmount } from "@/hooks/useGTokenPrice";
import verifiedBadge from "@/assets/verified.png";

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
}

interface HeroCarouselProps {
  collections: HeroCollection[];
  isLoading?: boolean;
}

export function HeroCarousel({ collections, isLoading }: HeroCarouselProps) {
  const navigate = useNavigate();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartX = useRef(0);
  const dragThreshold = 50;

  // Auto-advance carousel
  useEffect(() => {
    if (!isAutoPlaying || collections.length <= 1) return;
    
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % collections.length);
    }, 5000);

    return () => clearInterval(timer);
  }, [isAutoPlaying, collections.length]);

  const handlePrev = () => {
    setIsAutoPlaying(false);
    setCurrentIndex((prev) => (prev - 1 + collections.length) % collections.length);
  };

  const handleNext = () => {
    setIsAutoPlaying(false);
    setCurrentIndex((prev) => (prev + 1) % collections.length);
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
        setCurrentIndex((prev) => (prev + 1) % collections.length);
      } else {
        setCurrentIndex((prev) => (prev - 1 + collections.length) % collections.length);
      }
    }
  }, [isDragging, collections.length]);

  const handleMouseDown = (e: React.MouseEvent) => handleDragStart(e.clientX);
  const handleMouseUp = (e: React.MouseEvent) => handleDragEnd(e.clientX);
  const handleMouseLeave = (e: React.MouseEvent) => { if (isDragging) handleDragEnd(e.clientX); };
  const handleTouchStart = (e: React.TouchEvent) => handleDragStart(e.touches[0].clientX);
  const handleTouchEnd = (e: React.TouchEvent) => handleDragEnd(e.changedTouches[0].clientX);

  if (isLoading) {
    return (
      <div className="relative w-full h-[260px] md:h-[320px] lg:h-[400px] bg-card/50 rounded-2xl animate-pulse" />
    );
  }

  if (!collections.length) return null;

  const collection = collections[currentIndex];

  return (
    <div 
      className={cn(
        "relative w-full h-[260px] md:h-[320px] lg:h-[400px] rounded-2xl overflow-hidden group select-none",
        isDragging ? "cursor-grabbing" : "cursor-grab"
      )}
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
          backgroundImage: `url(${collection.banner_image || collection.collection_image})`,
        }}
      />
      
      {/* Subtle gradient overlay - less aggressive for cleaner look */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

      {/* Content - Bottom aligned */}
      <div className="relative z-10 h-full flex flex-col justify-end p-4 md:p-6 lg:p-8">
        {/* Bottom bar with info on left and button on right */}
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
          {/* Left side - Collection info */}
          <div className="flex flex-col gap-2">
            {/* Collection name with verified badge */}
            <div className="flex items-center gap-2">
              {collection.collection_image && (
                <img 
                  src={collection.collection_image}
                  alt={collection.collection_name}
                  className="w-10 h-10 md:w-12 md:h-12 rounded-lg object-cover border-2 border-white/30 shadow-lg"
                />
              )}
              <div className="flex items-center gap-2">
                <h2 className="text-xl md:text-2xl lg:text-3xl font-bold text-white drop-shadow-lg">
                  {collection.collection_name}
                </h2>
                {collection.is_verified && (
                  <img src={verifiedBadge} alt="Verified" className="w-4 h-4 md:w-5 md:h-5" />
                )}
              </div>
            </div>

            {/* Stats - vertically stacked like Krown */}
            <div className="flex items-start gap-6 text-white">
              <div className="flex flex-col">
                <span className="text-[9px] uppercase tracking-widest text-white/60">Total Vol</span>
                <span className="font-bold text-base md:text-lg">
                  {formatGAmount(collection.total_volume || 0)}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-[9px] uppercase tracking-widest text-white/60">Floor Price</span>
                <span className="font-bold text-base md:text-lg">
                  {formatGAmount(collection.floor_price || 0)}
                </span>
              </div>
            </div>
          </div>

          {/* Right side - CTA Button */}
          <Button 
            onClick={() => navigate(`/collection/${collection.collection_address}`)}
            className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-6 py-4 text-sm uppercase tracking-wider rounded-lg shadow-lg w-full md:w-auto"
          >
            View Collection
          </Button>
        </div>
      </div>

      {/* Navigation Arrows */}
      {collections.length > 1 && (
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
      {collections.length > 1 && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex gap-2">
          {collections.map((_, idx) => (
            <button
              key={idx}
              onClick={() => {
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
