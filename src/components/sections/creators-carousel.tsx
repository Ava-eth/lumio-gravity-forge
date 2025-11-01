import { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { useCreatorsWithStats } from "@/hooks/useCreatorsWithStats";
import { useNavigate } from "react-router-dom";

// Function to extract dominant color from avatar URL (simplified version)
const getAvatarColor = (walletAddress: string): string => {
  // Generate consistent color based on wallet address
  const hash = walletAddress.split('').reduce((acc, char) => {
    return char.charCodeAt(0) + ((acc << 5) - acc);
  }, 0);
  
  const hue = Math.abs(hash) % 360;
  return `hsl(${hue}, 70%, 60%)`;
};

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

  const renderMiniSparkline = (prices: number[], trend: "up" | "down" | "neutral") => {
    if (prices.length < 2) {
      return (
        <div className="flex items-center justify-center h-6 w-16">
          <Minus className="w-4 h-4 text-muted-foreground" />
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
      <svg viewBox="0 0 100 100" className="w-16 h-6" preserveAspectRatio="none">
        <polyline
          points={points}
          fill="none"
          stroke={color}
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  };

  if (loading) {
    return (
      <section className="relative py-6 bg-gradient-to-r from-background via-accent/5 to-background">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-center py-4">
            <div className="animate-pulse text-muted-foreground text-sm">Loading featured creators...</div>
          </div>
        </div>
      </section>
    );
  }

  if (creators.length === 0) {
    return null;
  }

  // Show multiple creators in a horizontal scroll
  const visibleCreators = creators.slice(currentIndex, currentIndex + 6).concat(
    creators.slice(0, Math.max(0, (currentIndex + 6) - creators.length))
  );

  return (
    <section className="relative py-6 bg-gradient-to-r from-background via-accent/5 to-background border-b border-border">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        {/* Title */}
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
            Featured Creators
          </h1>
          
          {/* Navigation */}
          <div className="flex items-center gap-2">
            <button
              onClick={prevSlide}
              className="bg-background hover:bg-accent/10 border border-border text-foreground p-1.5 rounded-lg transition-all"
              aria-label="Previous creators"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={nextSlide}
              className="bg-background hover:bg-accent/10 border border-border text-foreground p-1.5 rounded-lg transition-all"
              aria-label="Next creators"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Slim Carousel - Single Row */}
        <div className="overflow-hidden">
          <div className="flex gap-3">
            {visibleCreators.map((creator, idx) => {
              const avatarColor = getAvatarColor(creator.wallet_address);
              
              return (
                <div
                  key={`${creator.id}-${idx}`}
                  onClick={() => navigate(`/profile/${creator.wallet_address}`)}
                  className="flex-shrink-0 w-full sm:w-[calc(50%-6px)] lg:w-[calc(33.333%-8px)] bg-card border border-border rounded-xl overflow-hidden hover:border-primary/50 transition-all cursor-pointer hover:shadow-lg group"
                  style={{
                    background: `linear-gradient(135deg, ${avatarColor}15 0%, transparent 100%)`
                  }}
                >
                  {/* Two Column Layout */}
                  <div className="flex items-center p-3 gap-3">
                    {/* Left Column - Avatar & Info */}
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div className="relative flex-shrink-0">
                        <div 
                          className="absolute inset-0 rounded-full opacity-20 blur-sm"
                          style={{ backgroundColor: avatarColor }}
                        />
                        <img
                          src={creator.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${creator.wallet_address}`}
                          alt={creator.display_name}
                          className="relative w-12 h-12 rounded-full border-2 object-cover transition-all"
                          style={{ borderColor: avatarColor }}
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

                    {/* Right Column - Trend Chart */}
                    <div className="flex-shrink-0 flex flex-col items-end gap-1">
                      <div className="flex items-center gap-1">
                        {creator.floor_price_trend === "up" ? (
                          <TrendingUp className="w-3 h-3 text-green-500" />
                        ) : creator.floor_price_trend === "down" ? (
                          <TrendingDown className="w-3 h-3 text-red-500" />
                        ) : (
                          <Minus className="w-3 h-3 text-muted-foreground" />
                        )}
                        <span className={`text-xs font-medium ${
                          creator.floor_price_trend === "up" ? "text-green-500" : 
                          creator.floor_price_trend === "down" ? "text-red-500" : 
                          "text-muted-foreground"
                        }`}>
                          {creator.floor_price_trend === "up" ? "Up" : 
                           creator.floor_price_trend === "down" ? "Down" : 
                           "Flat"}
                        </span>
                      </div>
                      {renderMiniSparkline(creator.floor_prices, creator.floor_price_trend)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Dots Indicator */}
        <div className="flex justify-center gap-1.5 mt-4">
          {Array.from({ length: Math.ceil(creators.length / 3) }).map((_, index) => (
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

