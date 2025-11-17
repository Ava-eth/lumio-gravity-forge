import { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight, TrendingUp } from "lucide-react";
import { useBlockchainCollectionStats } from "@/hooks/useBlockchainCollectionStats";
import { useNavigate } from "react-router-dom";
import { FloorPriceChart } from "@/components/charts/FloorPriceChart";

type Timeframe = '24h' | '3d' | '7d';

export function CreatorsCarousel() {
  const { data: collections, isLoading } = useBlockchainCollectionStats();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [timeframe] = useState<Timeframe>('24h');
  const navigate = useNavigate();

  // Auto-advance carousel
  useEffect(() => {
    if (!collections || collections.length === 0) return;
    const timer = setInterval(() => {
      setCurrentIndex(prev => (prev + 1) % collections.length);
    }, 4000);
    return () => clearInterval(timer);
  }, [collections?.length]);

  const nextSlide = () => {
    if (collections) {
      setCurrentIndex(prev => (prev + 1) % collections.length);
    }
  };

  const prevSlide = () => {
    if (collections) {
      setCurrentIndex(prev => (prev - 1 + collections.length) % collections.length);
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

  // Show multiple collections in a horizontal scroll with deduplication
  const visibleCollections = collections
    .slice(currentIndex, currentIndex + 6)
    .concat(collections.slice(0, Math.max(0, currentIndex + 6 - collections.length)))
    .filter((collection, index, self) => 
      index === self.findIndex(c => c.collection_address === collection.collection_address)
    );

  return (
    <section className="relative py-6 bg-gradient-to-r from-background via-accent/5 to-background border-b border-border">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-[5px]">
        {/* Title */}
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
            <TrendingUp className="w-5 h-5" />
            Trending Collections
          </h2>
          
          {/* Navigation */}
          <div className="flex items-center gap-2">
            <button
              onClick={prevSlide}
              className="bg-background hover:bg-accent/10 border border-border text-foreground p-1.5 rounded-lg transition-all"
              aria-label="Previous collections"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={nextSlide}
              className="bg-background hover:bg-accent/10 border border-border text-foreground p-1.5 rounded-lg transition-all"
              aria-label="Next collections"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Carousel - Single Row */}
        <div className="overflow-hidden">
          <div className="flex gap-3">
            {visibleCollections.map((collection, idx) => (
              <div
                key={`${collection.collection_address}-${idx}`}
                onClick={() => navigate(`/collection/${collection.collection_address}`)}
                className="flex-shrink-0 w-full sm:w-[calc(50%-6px)] lg:w-[calc(33.333%-8px)] bg-card border border-border rounded-xl overflow-hidden hover:border-primary/50 transition-all cursor-pointer hover:shadow-lg group"
              >
                {/* Two Column Layout */}
                <div className="flex items-center p-3 gap-3">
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
                        Floor: {collection.floor_price > 0 ? `${collection.floor_price.toFixed(3)} G` : "—"}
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
          {Array.from({ length: Math.ceil(collections.length / 3) }).map((_, index) => (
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