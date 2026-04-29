import { useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState, useCallback } from "react";
import { formatGAmount, getCurrencySymbol } from "@/hooks/useGTokenPrice";
import { cn } from "@/lib/utils";
import verifiedBadge from "@/assets/verified.png";
import { ChainBadge } from "@/components/ui/chain-badge";

interface FeaturedCollection {
  collection_address: string;
  collection_name: string;
  collection_image?: string;
  is_verified?: boolean;
  floor_price?: number;
  floor_change_24h?: number;
  chain_id?: number;
}

interface FeaturedCollectionsGridProps {
  collections: FeaturedCollection[];
  isLoading?: boolean;
}

export function FeaturedCollectionsGrid({ collections, isLoading }: FeaturedCollectionsGridProps) {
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
    const scrollAmount = 400;
    scrollRef.current.scrollBy({
      left: direction === "left" ? -scrollAmount : scrollAmount,
      behavior: "smooth",
    });
  };

  // Split collections into pairs for 2-row grid
  const columnPairs: [FeaturedCollection, FeaturedCollection | undefined][] = [];
  const displayCollections = collections.slice(0, 12);
  for (let i = 0; i < displayCollections.length; i += 2) {
    columnPairs.push([displayCollections[i], displayCollections[i + 1]]);
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div>
          <h2 className="text-xl font-bold text-foreground">Featured Collections</h2>
          <p className="text-sm text-muted-foreground">This week's curated collections</p>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="h-16 border border-border/50 rounded-xl animate-pulse" />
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
        <div>
          <h2 className="text-xl font-bold text-foreground">Featured Collections</h2>
          <p className="text-sm text-muted-foreground">This week's curated collections</p>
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

      {/* Scrollable 2-Row Grid Carousel */}
      <div 
        ref={scrollRef}
        className={cn(
          "flex gap-3 overflow-x-auto scrollbar-hide pb-2 -mx-4 px-4 select-none touch-pan-x",
          isDragging ? "cursor-grabbing" : "cursor-grab"
        )}
        style={{ scrollbarWidth: "none", msOverflowStyle: "none", WebkitOverflowScrolling: "touch" }}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseLeave}
        onMouseMove={handleMouseMove}
      >
        {columnPairs.map((pair, columnIndex) => (
          <div key={columnIndex} className="flex flex-col gap-3 flex-shrink-0">
            {pair.map((collection) => collection && (
              <CollectionCard
                key={collection.collection_address}
                collection={collection}
                onClick={() => !isDragging && navigate(`/collection/${collection.collection_address}`)}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

// Compact collection card component matching OpenSea style
function CollectionCard({ 
  collection, 
  onClick 
}: { 
  collection: FeaturedCollection; 
  onClick: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className="flex items-center gap-3 p-3 rounded-xl bg-transparent border border-border hover:border-border/80 transition-colors cursor-pointer w-[260px] sm:w-[280px] md:w-[300px]"
    >
      {/* Circular Image */}
      <div className="relative w-12 h-12 rounded-lg overflow-hidden flex-shrink-0 bg-muted">
        <img
          src={collection.collection_image || "/placeholder.svg"}
          alt={collection.collection_name}
          className="w-full h-full object-cover"
          decoding="async"
        />
        <ChainBadge chainId={collection.chain_id} size="sm" className="absolute -bottom-0.5 -right-0.5" />
      </div>

      {/* Collection Info */}
      <div className="flex-1 min-w-0">
        {/* Name with verified badge */}
        <div className="flex items-center gap-1.5">
          <span className="font-semibold text-foreground truncate text-sm">
            {collection.collection_name}
          </span>
          {collection.is_verified && (
            <img src={verifiedBadge} alt="" className="w-4 h-4 flex-shrink-0" />
          )}
        </div>

        {/* Floor price and change */}
        <div className="flex items-center gap-1.5 mt-0.5">
          <span className="text-sm font-medium text-foreground">
            {formatGAmount(collection.floor_price || 0, { currencySymbol: getCurrencySymbol(collection.chain_id) })}
          </span>
          {collection.floor_change_24h !== undefined && collection.floor_change_24h !== 0 && (
            <span className={cn(
              "text-xs font-medium",
              collection.floor_change_24h > 0 ? "text-green-500" : "text-red-500"
            )}>
              {collection.floor_change_24h > 0 ? "+" : ""}
              {collection.floor_change_24h.toFixed(1)}%
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
