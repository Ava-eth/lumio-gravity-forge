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
      <div className="relative w-full h-[300px] md:h-[400px] bg-card/50 rounded-2xl animate-pulse" />
    );
  }

  if (!collections.length) return null;

  const collection = collections[currentIndex];
  const listedPercent = collection.total_items && collection.listed_count 
    ? ((collection.listed_count / collection.total_items) * 100).toFixed(1)
    : "0";

  return (
    <div 
      className={cn(
        "relative w-full h-[300px] md:h-[400px] rounded-2xl overflow-hidden group select-none",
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
      
      {/* Gradient Overlay */}
      <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/50 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />

      {/* Content */}
      <div className="relative z-10 h-full flex items-end p-6 md:p-10">
        <div className="flex-1">
          {/* Collection Image */}
          <div className="flex items-center gap-4 mb-4">
            {collection.collection_image && (
              <img 
                src={collection.collection_image}
                alt={collection.collection_name}
                className="w-16 h-16 md:w-20 md:h-20 rounded-xl object-cover border-2 border-white/20"
              />
            )}
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-2xl md:text-4xl font-bold text-white">
                  {collection.collection_name}
                </h2>
                {collection.is_verified && (
                  <img src={verifiedBadge} alt="Verified" className="w-5 h-5 md:w-6 md:h-6" />
                )}
              </div>
            </div>
          </div>

          {/* Stats */}
          <div className="flex flex-wrap gap-4 md:gap-8 mb-6">
            <div>
              <p className="text-xs text-white/60 uppercase tracking-wider">Floor Price</p>
              <p className="text-lg md:text-xl font-bold text-white">
                {formatGAmount(collection.floor_price || 0)}
              </p>
            </div>
            <div>
              <p className="text-xs text-white/60 uppercase tracking-wider">Items</p>
              <p className="text-lg md:text-xl font-bold text-white">
                {collection.total_items?.toLocaleString() || "0"}
              </p>
            </div>
            <div>
              <p className="text-xs text-white/60 uppercase tracking-wider">Total Volume</p>
              <p className="text-lg md:text-xl font-bold text-white">
                {formatGAmount(collection.total_volume || 0)}
              </p>
            </div>
            <div>
              <p className="text-xs text-white/60 uppercase tracking-wider">Listed</p>
              <p className="text-lg md:text-xl font-bold text-white">
                {listedPercent}%
              </p>
            </div>
          </div>

          {/* CTA */}
          <Button 
            onClick={() => navigate(`/collection/${collection.collection_address}`)}
            className="bg-white text-black hover:bg-white/90 font-semibold px-6"
          >
            View Collection
          </Button>
        </div>

        {/* Collection Logo on right (desktop only) */}
        <div className="hidden lg:flex items-center justify-center">
          {collection.collection_image && (
            <img 
              src={collection.collection_image}
              alt=""
              className="w-48 h-48 xl:w-64 xl:h-64 rounded-2xl object-cover opacity-80"
            />
          )}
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
