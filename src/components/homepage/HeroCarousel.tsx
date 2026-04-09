import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatGAmount, getCurrencySymbol } from "@/hooks/useGTokenPrice";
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
  chain_id?: number;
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

  // Handle click to navigate (only if not dragging)
  const handleClick = useCallback(() => {
    if (!isDragging && collections[currentIndex]) {
      navigate(`/collection/${collections[currentIndex].collection_address}`);
    }
  }, [isDragging, collections, currentIndex, navigate]);

  if (isLoading) {
    return (
      <div className="relative w-full h-[260px] md:h-[320px] lg:h-[400px] border border-border/50 rounded-2xl animate-pulse" />
    );
  }

  if (!collections.length) return null;

  const collection = collections[currentIndex];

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
          backgroundImage: `url(${collection.banner_image || collection.collection_image})`,
        }}
      />
      
      {/* Subtle gradient overlay - less aggressive for cleaner look */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

      {/* Content - Bottom aligned (pointer-events-none so clicks pass through to carousel) */}
      <div className="relative z-10 h-full flex flex-col justify-end p-4 md:p-6 lg:p-8 pointer-events-none">
        {/* Bottom bar with collection info */}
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

          {/* Stats - vertically stacked */}
          <div className="flex items-start gap-6 text-white">
            <div className="flex flex-col">
              <span className="text-[9px] uppercase tracking-widest text-white/60">Total Vol</span>
              <span className="font-bold text-base md:text-lg">
                {formatGAmount(collection.total_volume || 0, { currencySymbol: getCurrencySymbol(collection.chain_id) })}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="text-[9px] uppercase tracking-widest text-white/60">Floor Price</span>
              <span className="font-bold text-base md:text-lg">
                {formatGAmount(collection.floor_price || 0, { currencySymbol: getCurrencySymbol(collection.chain_id) })}
              </span>
            </div>
          </div>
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
