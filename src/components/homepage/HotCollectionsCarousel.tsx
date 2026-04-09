import { useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, Flame } from "lucide-react";
import { useRef, useState, useCallback } from "react";
import { formatGAmount, getCurrencySymbol } from "@/hooks/useGTokenPrice";
import { cn } from "@/lib/utils";
import verifiedBadge from "@/assets/verified.png";
import { ChainBadge } from "@/components/ui/chain-badge";

interface HotCollection {
  collection_address: string;
  collection_name: string;
  collection_image?: string;
  is_verified?: boolean;
  floor_price?: number;
  volume_24h?: number;
  total_supply?: number;
  chain_id?: number;
}

interface HotCollectionsCarouselProps {
  collections: HotCollection[];
  isLoading?: boolean;
}

export function HotCollectionsCarousel({ collections, isLoading }: HotCollectionsCarouselProps) {
  const navigate = useNavigate();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [scrollLeft, setScrollLeft] = useState(0);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (!scrollRef.current) return;
    setIsDragging(true);
    setStartX(e.pageX - scrollRef.current.offsetLeft);
    setScrollLeft(scrollRef.current.scrollLeft);
  }, []);

  const handleMouseUp = useCallback(() => setIsDragging(false), []);
  const handleMouseLeave = useCallback(() => setIsDragging(false), []);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDragging || !scrollRef.current) return;
    e.preventDefault();
    const x = e.pageX - scrollRef.current.offsetLeft;
    const walk = (x - startX) * 1.5;
    scrollRef.current.scrollLeft = scrollLeft - walk;
  }, [isDragging, startX, scrollLeft]);

  const scroll = (direction: "left" | "right") => {
    if (!scrollRef.current) return;
    const scrollAmount = 300;
    scrollRef.current.scrollBy({
      left: direction === "left" ? -scrollAmount : scrollAmount,
      behavior: "smooth",
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Flame className="w-5 h-5 text-orange-500" />
          <h2 className="text-xl font-bold text-foreground">Hot Collections</h2>
        </div>
        <div className="flex gap-4 overflow-hidden">
          {[...Array(5)].map((_, i) => (
            <div 
              key={i} 
              className="flex-shrink-0 w-[220px] h-[280px] border border-border/50 rounded-xl animate-pulse" 
            />
          ))}
        </div>
      </div>
    );
  }

  if (!collections.length) return null;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Flame className="w-5 h-5 text-orange-500" />
          <h2 className="text-xl font-bold text-foreground">Hot Collections</h2>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => scroll("left")}
            className="w-8 h-8 rounded-full border border-border hover:bg-muted flex items-center justify-center transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => scroll("right")}
            className="w-8 h-8 rounded-full border border-border hover:bg-muted flex items-center justify-center transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Cards Carousel */}
      <div 
        ref={scrollRef}
        className={cn(
          "flex gap-4 overflow-x-auto scrollbar-hide pb-2 -mx-4 px-4 select-none",
          isDragging ? "cursor-grabbing" : "cursor-grab"
        )}
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseLeave}
        onMouseMove={handleMouseMove}
      >
        {collections.map((collection) => (
          <div
            key={collection.collection_address}
            onClick={() => navigate(`/collection/${collection.collection_address}`)}
            className="flex-shrink-0 w-[220px] bg-transparent border border-border rounded-xl overflow-hidden cursor-pointer group hover:border-border/80 transition-all"
          >
            {/* Collection Image */}
            <div className="relative aspect-square overflow-hidden">
              <img
                src={collection.collection_image || "/placeholder.svg"}
                alt={collection.collection_name}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                decoding="async"
              />
              {/* Gradient Overlay */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
              
              {/* Verified Badge */}
              {collection.is_verified && (
                <div className="absolute top-3 right-3">
                  <img src={verifiedBadge} alt="" className="w-5 h-5" />
                </div>
              )}

              {/* Chain badge */}
              <ChainBadge chainId={collection.chain_id} size="sm" className="absolute top-3 left-3" />

              {/* Collection Name on Image */}
              <div className="absolute bottom-3 left-3 right-3">
                <h3 className="font-bold text-white truncate text-lg">
                  {collection.collection_name}
                </h3>
              </div>
            </div>

            {/* Stats */}
            <div className="p-4 space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Floor</p>
                  <p className="font-bold text-foreground">
                    {formatGAmount(collection.floor_price || 0, { currencySymbol: getCurrencySymbol(collection.chain_id) })}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">24h Vol</p>
                  <p className="font-bold text-foreground">
                    {formatGAmount(collection.volume_24h || 0, { currencySymbol: getCurrencySymbol(collection.chain_id) })}
                  </p>
                </div>
              </div>
              {collection.total_supply && (
                <p className="text-xs text-muted-foreground">
                  {collection.total_supply.toLocaleString()} items
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
