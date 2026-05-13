import { useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState, useCallback, useEffect } from "react";
import { cn } from "@/lib/utils";
import verifiedBadge from "@/assets/verified.png";
import { ChainBadge } from "@/components/ui/chain-badge";
import { getChainCurrency } from "@/lib/chainCurrency";

interface RecentListing {
  collection_address: string;
  token_id: string;
  nft_name: string;
  nft_image: string;
  collection_name: string;
  price: number;
  rarity_rank?: number;
  is_verified?: boolean;
  chain_id?: number;
}

interface RecentListingsCarouselProps {
  listings: RecentListing[];
  isLoading?: boolean;
}

export function RecentListingsCarousel({ listings, isLoading }: RecentListingsCarouselProps) {
  const navigate = useNavigate();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [scrollLeft, setScrollLeft] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const isResettingRef = useRef(false);

  // Auto-scroll effect
  useEffect(() => {
    if (!scrollRef.current || listings.length === 0 || isPaused || isDragging) return;

    const container = scrollRef.current;
    const scrollSpeed = 1; // pixels per frame
    const intervalMs = 30; // ~33fps

    const autoScroll = setInterval(() => {
      if (!container || isResettingRef.current) return;
      
      const maxScroll = container.scrollWidth - container.clientWidth;
      
      if (container.scrollLeft >= maxScroll - 5) {
        // Reset to beginning - prevent further scrolling during reset
        isResettingRef.current = true;
        container.scrollTo({ left: 0, behavior: 'smooth' });
        
        // Wait for smooth scroll to complete before resuming
        setTimeout(() => {
          isResettingRef.current = false;
        }, 500);
      } else {
        container.scrollLeft += scrollSpeed;
      }
    }, intervalMs);

    return () => clearInterval(autoScroll);
  }, [listings.length, isPaused, isDragging]);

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
        <h2 className="text-xl font-bold text-foreground">Recent Listings</h2>
        <div className="flex gap-4 overflow-hidden">
          {[...Array(6)].map((_, i) => (
            <div 
              key={i} 
              className="flex-shrink-0 w-[180px] h-[260px] border border-border/50 rounded-xl animate-pulse" 
            />
          ))}
        </div>
      </div>
    );
  }

  if (!listings.length) return null;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-foreground">Recent Listings</h2>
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
        onMouseLeave={() => { handleMouseLeave(); setIsPaused(false); }}
        onMouseMove={handleMouseMove}
        onMouseEnter={() => setIsPaused(true)}
      >
        {listings.map((listing) => (
          <div
            key={`${listing.collection_address}-${listing.token_id}`}
            className="flex-shrink-0 w-[180px] bg-transparent border border-border rounded-xl overflow-hidden cursor-pointer group hover:border-border/80 transition-all relative"
          >
            {/* NFT Image */}
            <div 
              className="relative aspect-square overflow-hidden"
              onClick={() => navigate(`/nft/${listing.collection_address}/${listing.token_id}`)}
            >
              <img
                src={listing.nft_image}
                alt={listing.nft_name}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                loading="lazy"
              />
              {/* Verified Badge */}
              {listing.is_verified && (
                <div className="absolute top-2 right-2">
                  <img src={verifiedBadge} alt="" className="w-4 h-4" />
                </div>
              )}
              {/* Chain Badge (Monad/Base) */}
              {listing.chain_id && listing.chain_id !== 1625 && (
                <div className="absolute top-2 left-2">
                  <ChainBadge chainId={listing.chain_id} size="sm" />
                </div>
              )}
              
              {/* Buy Now Overlay - appears on hover */}
              <div className="absolute inset-x-0 bottom-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(`/nft/${listing.collection_address}/${listing.token_id}`);
                  }}
                  className="w-full py-2 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm transition-colors"
                >
                  Buy now
                </button>
              </div>
            </div>

            {/* Info */}
            <div 
              className="p-3 space-y-1"
              onClick={() => navigate(`/nft/${listing.collection_address}/${listing.token_id}`)}
            >
              {/* NFT Name */}
              <p className="text-sm font-semibold text-foreground truncate">
                {listing.nft_name}
              </p>

              {/* Price & Rarity */}
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-foreground">
                  {listing.price.toLocaleString(undefined, { maximumFractionDigits: 4 })} {getChainCurrency(listing.chain_id)}
                </span>
                {listing.rarity_rank && (
                  <span className="text-xs text-orange-400">
                    Rarity: {listing.rarity_rank}
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
