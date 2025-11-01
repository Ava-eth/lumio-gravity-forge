import { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight, TrendingUp, TrendingDown } from "lucide-react";
import { useCreatorsWithStats } from "@/hooks/useCreatorsWithStats";
import { useNavigate } from "react-router-dom";

export function CreatorsCarousel() {
  const { creators, loading } = useCreatorsWithStats();
  const [currentIndex, setCurrentIndex] = useState(0);
  const navigate = useNavigate();

  // Auto-advance carousel
  useEffect(() => {
    if (creators.length === 0) return;

    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % creators.length);
    }, 4000);

    return () => clearInterval(timer);
  }, [creators.length]);

  const nextSlide = () => {
    setCurrentIndex((prev) => (prev + 1) % creators.length);
  };

  const prevSlide = () => {
    setCurrentIndex((prev) => (prev - 1 + creators.length) % creators.length);
  };

  const renderSparkline = (prices: number[], trend: "up" | "down" | "neutral") => {
    if (prices.length < 2) {
      return (
        <div className="flex items-center justify-center h-8">
          <span className="text-xs text-muted-foreground">No data</span>
        </div>
      );
    }

    const max = Math.max(...prices);
    const min = Math.min(...prices);
    const range = max - min || 1;

    const points = prices
      .map((price, i) => {
        const x = (i / (prices.length - 1)) * 100;
        const y = 100 - ((price - min) / range) * 80 - 10;
        return `${x},${y}`;
      })
      .join(" ");

    const color = trend === "up" ? "#22c55e" : trend === "down" ? "#ef4444" : "#6b7280";

    return (
      <svg viewBox="0 0 100 100" className="w-full h-8" preserveAspectRatio="none">
        <polyline
          points={points}
          fill="none"
          stroke={color}
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  };

  if (loading) {
    return (
      <section className="relative mb-8 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-center py-10">
          <div className="animate-pulse text-muted-foreground">Loading featured creators...</div>
        </div>
      </section>
    );
  }

  if (creators.length === 0) {
    return null;
  }

  // Show 4 creators at a time on desktop, 2 on tablet, 1 on mobile
  const visibleCreators = [
    creators[currentIndex % creators.length],
    creators[(currentIndex + 1) % creators.length],
    creators[(currentIndex + 2) % creators.length],
    creators[(currentIndex + 3) % creators.length],
  ];

  return (
    <section className="relative mb-8 px-4 sm:px-6 lg:px-8 pt-6">
      <div className="relative">
        {/* Navigation Buttons */}
        <button
          onClick={prevSlide}
          className="absolute -left-2 md:left-0 top-1/2 -translate-y-1/2 bg-background/80 hover:bg-background border border-border text-foreground p-2 rounded-full transition-all z-10 shadow-lg"
          aria-label="Previous creators"
        >
          <ChevronLeft className="w-4 h-4 md:w-5 md:h-5" />
        </button>

        <div className="overflow-hidden">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
            {visibleCreators.map((creator, idx) => (
              <div
                key={`${creator.id}-${idx}`}
                onClick={() => navigate(`/profile/${creator.wallet_address}`)}
                className="bg-card border border-border rounded-xl p-4 hover:border-primary/50 transition-all cursor-pointer hover:shadow-lg group"
              >
                {/* Avatar and Name */}
                <div className="flex items-center gap-3 mb-3">
                  <div className="relative">
                    <img
                      src={creator.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${creator.wallet_address}`}
                      alt={creator.display_name}
                      className="w-12 h-12 rounded-full border-2 border-border group-hover:border-primary/50 transition-colors object-cover"
                    />
                    {creator.is_verified_creator && (
                      <img
                        src="https://imgur.com/XnJjBmi.png"
                        alt="Verified"
                        className="absolute -bottom-1 -right-1 w-4 h-4"
                      />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-sm truncate group-hover:text-primary transition-colors">
                      {creator.display_name}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {creator.collection_count} {creator.collection_count === 1 ? "collection" : "collections"}
                    </p>
                  </div>
                </div>

                {/* Floor Price Chart */}
                <div className="bg-muted/30 rounded-lg p-2 mb-2">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-muted-foreground">Floor Price Trend</span>
                    {creator.floor_price_trend !== "neutral" && (
                      <div className={`flex items-center gap-1 ${
                        creator.floor_price_trend === "up" ? "text-green-500" : "text-red-500"
                      }`}>
                        {creator.floor_price_trend === "up" ? (
                          <TrendingUp className="w-3 h-3" />
                        ) : (
                          <TrendingDown className="w-3 h-3" />
                        )}
                      </div>
                    )}
                  </div>
                  {renderSparkline(creator.floor_prices, creator.floor_price_trend)}
                </div>

                {/* View Profile Link */}
                <div className="text-xs text-primary font-medium group-hover:underline">
                  View Profile →
                </div>
              </div>
            ))}
          </div>
        </div>

        <button
          onClick={nextSlide}
          className="absolute -right-2 md:right-0 top-1/2 -translate-y-1/2 bg-background/80 hover:bg-background border border-border text-foreground p-2 rounded-full transition-all z-10 shadow-lg"
          aria-label="Next creators"
        >
          <ChevronRight className="w-4 h-4 md:w-5 md:h-5" />
        </button>
      </div>

      {/* Dots Indicator */}
      <div className="flex justify-center gap-1.5 mt-4">
        {Array.from({ length: Math.ceil(creators.length / 4) }).map((_, index) => (
          <button
            key={index}
            onClick={() => setCurrentIndex(index * 4)}
            className={`h-1.5 rounded-full transition-all ${
              Math.floor(currentIndex / 4) === index ? "bg-primary w-6" : "bg-muted w-1.5"
            }`}
            aria-label={`Go to group ${index + 1}`}
          />
        ))}
      </div>
    </section>
  );
}
