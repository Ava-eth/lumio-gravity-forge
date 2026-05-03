import { useState, useEffect } from "react";
import { TrendingUp } from "lucide-react";
import { useAllCollectionStatsDB } from "@/hooks/useAllCollectionStatsDB";
import { useNavigate } from "react-router-dom";
import { FloorPriceChart } from "@/components/charts/FloorPriceChart";

type Timeframe = '24h' | '3d' | '7d';

export function CreatorsCarousel() {
  // ⚡ OPTIMIZED: Use database-only hook to avoid RPC spam
  const { data: collections, isLoading } = useAllCollectionStatsDB();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [timeframe] = useState<Timeframe>('24h');
  const navigate = useNavigate();

  // Auto-advance carousel
  useEffect(() => {
    if (!collections || collections.length === 0) return;
    
    // Remove duplicates by collection address
    const uniqueCount = new Set(collections.map(c => c.collection_address)).size;
    
    const timer = setInterval(() => {
      setCurrentIndex(prev => (prev + 1) % uniqueCount);
    }, 4000);
    return () => clearInterval(timer);
  }, [collections]);

  const nextSlide = () => {
    if (collections) {
      const uniqueCount = new Set(collections.map(c => c.collection_address)).size;
      setCurrentIndex(prev => (prev + 1) % uniqueCount);
    }
  };

  const prevSlide = () => {
    if (collections) {
      const uniqueCount = new Set(collections.map(c => c.collection_address)).size;
      setCurrentIndex(prev => (prev - 1 + uniqueCount) % uniqueCount);
    }
  };

  if (isLoading) {
    return (
      <section className="relative py-6 bg-gradient-to-r from-background via-accent/5 to-background">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-center py-4">
            <div className="animate-pulse text-muted-foreground text-sm">Loading collections...</div>
          </div>
        </div>
      </section>
    );
  }

  if (!collections || collections.length === 0) {
    return null;
  }

  // Remove duplicates by collection address
  const uniqueCollections = Array.from(
    new Map(collections.map(c => [c.collection_address, c])).values()
  );

  // Show multiple collections in a horizontal scroll (max 6 visible at a time)
  const itemsPerView = 6;
  const startIndex = currentIndex % uniqueCollections.length;
  const visibleCollections = [];
  
  // Build visible collections without duplicates
  for (let i = 0; i < Math.min(itemsPerView, uniqueCollections.length); i++) {
    const index = (startIndex + i) % uniqueCollections.length;
    visibleCollections.push(uniqueCollections[index]);
  }

  return (
    <section className="relative py-6 bg-gradient-to-r from-background via-accent/5 to-background border-b border-border">
      <div className="container mx-auto px-4">
        {/* Carousel - Single Row */}
        <div className="overflow-hidden">
          <div className="flex gap-3">
            {visibleCollections.map((collection) => (
              <div
                key={collection.collection_address}
                onClick={() => navigate(`/collection/${collection.collection_address}`)}
                className="flex-shrink-0 w-[calc(33.333%-6px)] sm:w-[calc(33.333%-6px)] lg:w-[calc(33.333%-8px)] bg-transparent border border-border rounded-xl overflow-hidden hover:border-border/80 transition-all cursor-pointer group"
              >
                {/* Two Column Layout */}
                <div className="flex items-center p-4 gap-3">
                  {/* Left Column - Image & Info */}
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="relative flex-shrink-0">
                      {collection.collection_image ? (
                        <img
                          src={collection.collection_image}
                          alt={collection.collection_name}
                          className="w-12 h-12 rounded-lg border border-border object-cover"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-lg border border-border bg-accent flex items-center justify-center">
                          <TrendingUp className="w-6 h-6 text-muted-foreground" />
                        </div>
                      )}
                      {collection.is_verified && (
                        <img
                          src="https://imgur.com/2OGgRaf.png"
                          alt="Verified"
                          className="absolute -bottom-1 -right-1 w-4 h-4"
                        />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-sm truncate group-hover:text-primary transition-colors">
                        {collection.collection_name}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        Floor: {collection.floor_price > 0 ? `${collection.floor_price.toFixed(3)} ${collection.chain_id === 8453 ? 'ETH' : collection.chain_id === 143 ? 'MON' : 'G'}` : "—"}
                      </p>
                    </div>
                  </div>

                  {/* Right Column - Price Chart */}
                  <div className="flex-shrink-0">
                    {collection.floor_price > 0 ? (
                      <FloorPriceChart
                        currentPrice={collection.floor_price}
                        timeframe={timeframe}
                        collectionAddress={collection.collection_address}
                      />
                    ) : (
                      <div className="text-xs text-muted-foreground">No data</div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Dots Indicator */}
        <div className="flex justify-center gap-1.5 mt-4">
          {Array.from({ length: Math.ceil(uniqueCollections.length / 3) }).map((_, index) => (
            <button
              key={index}
              onClick={() => setCurrentIndex(index * 3)}
              className={`h-1 rounded-full transition-all ${
                Math.floor(currentIndex / 3) === index ? "bg-primary w-6" : "bg-muted w-1"
              }`}
              aria-label={`Go to group ${index + 1}`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}