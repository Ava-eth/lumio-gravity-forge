import React, { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, CheckCircle } from "lucide-react";
import { useSpotlightCollections } from "@/hooks/useSpotlightCollections";
import { useNavigate } from "react-router-dom";

export function Spotlight() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const navigate = useNavigate();
  const { data: spotlightCollections = [], isLoading } = useSpotlightCollections();

  // Transform data into card format
  const cards = spotlightCollections.map((collection) => {
    const isCustomUrl = collection.spotlight_action === "custom_url" && collection.spotlight_url;
    const link = isCustomUrl ? collection.spotlight_url! : `/profile/${collection.users?.wallet_address || "#"}`;
    
    // Check if this is an advertisement or collection
    const isAdvertisement = collection.spotlight_type === "advertisement";
    
    // Use custom fields for advertisements, fall back to collection data
    const title = isAdvertisement && collection.spotlight_title 
      ? collection.spotlight_title 
      : collection.contract_name;
    
    const description = isAdvertisement && collection.spotlight_description
      ? collection.spotlight_description
      : `${collection.total_minted} / ${collection.max_supply} minted`;
    
    const buttonText = collection.spotlight_button_text 
      || (isCustomUrl ? "Learn More" : "View Creator");

    return {
      title,
      desc: description,
      tag: "Featured",
      price: collection.users?.display_name || "Creator",
      img: collection.spotlight_image || collection.display_image || "https://i.imgur.com/H1yanNv.gif",
      btn: buttonText,
      link: link,
      collection_id: collection.id,
      contract_address: collection.contract_address,
      isVerifiedCreator: collection.users?.is_verified_creator || false,
      isVerifiedCollection: collection.is_verified || false,
      isAdvertisement: isAdvertisement,
    };
  });

  // Auto-advance carousel
  useEffect(() => {
    if (cards.length === 0) return;
    
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % cards.length);
    }, 5000);
    
    return () => clearInterval(timer);
  }, [cards.length]);

  const nextSlide = () => {
    setCurrentSlide((prev) => (prev + 1) % cards.length);
  };

  const prevSlide = () => {
    setCurrentSlide((prev) => (prev - 1 + cards.length) % cards.length);
  };

  const handleCardClick = (e: React.MouseEvent, link: string, collection_id?: string) => {
    e.preventDefault();
    e.stopPropagation();

    let target = (link || "").trim();
    if (!target) return;

    const isAbsolute = /^https?:\/\//i.test(target);
    const isInternal = target.startsWith("/");

    // Normalize bare domains (e.g., lumio.markets/abc)
    if (!isAbsolute && !isInternal) {
      target = `https://${target}`;
    }

    if (/^https?:\/\//i.test(target)) {
      window.open(target, "_blank", "noopener,noreferrer");
    } else {
      navigate(target);
    }
  };

  if (isLoading) {
    return (
      <section className="relative pb-15">
        <div className="flex items-center justify-center py-20">
          <div className="animate-pulse text-muted-foreground">Loading spotlight...</div>
        </div>
      </section>
    );
  }

  if (cards.length === 0) {
    return null; // Hide section if no spotlight items
  }

  return (
    <section className="relative mb-12 px-4 sm:px-6 lg:px-8">
      <div className="relative rounded-2xl overflow-hidden">
        <div className="relative h-[400px] md:h-[500px]">
          {cards.map((card, index) => (
            <div
              key={index}
              className={`absolute inset-0 transition-opacity duration-1000 ${
                index === currentSlide ? "opacity-100" : "opacity-0"
              }`}
            >
              {/* Background Image */}
              <div className="absolute inset-0">
                <img 
                  src={card.img} 
                  alt={card.title} 
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
              </div>

              {/* Default Content - Bottom Left */}
              <div className="absolute bottom-0 left-0 right-0 p-6 md:p-8 text-white transition-opacity duration-300 hover:opacity-0">
                {/* Featured Badge */}
                <span className="inline-block bg-yellow-500 text-black text-xs font-semibold px-3 py-1.5 rounded-full mb-3">
                  {card.tag}
                </span>

                {/* Title with Verification */}
                <div className="flex items-center gap-2 mb-2">
                  <h2 className="text-2xl md:text-4xl lg:text-5xl font-bold">{card.title}</h2>
                  {!card.isAdvertisement && card.isVerifiedCollection && (
                    <CheckCircle className="h-5 w-5 md:h-7 md:w-7 text-white shrink-0" fill="white" />
                  )}
                </div>

                {/* Creator with Verification */}
                <div className="flex items-center gap-2 mb-1">
                  <p className="text-sm md:text-lg opacity-90">{card.price}</p>
                  {card.isVerifiedCreator && (
                    <img 
                      src="https://imgur.com/XnJjBmi.png" 
                      alt="Verified Creator" 
                      className="h-4 w-4 md:h-5 md:w-5 shrink-0" 
                    />
                  )}
                </div>
              </div>

              {/* Hover Content - Bottom Left with Description & CTA */}
              <div className="absolute bottom-0 left-0 right-0 p-6 md:p-8 lg:p-10 text-white opacity-0 hover:opacity-100 transition-opacity duration-300 bg-gradient-to-t from-black/95 via-black/80 to-transparent">
                {/* Featured Badge */}
                <span className="inline-block bg-yellow-500 text-black text-xs font-semibold px-3 py-1.5 rounded-full mb-3">
                  {card.tag}
                </span>

                {/* Title with Verification */}
                <div className="flex items-center gap-2 mb-2">
                  <h2 className="text-2xl md:text-4xl lg:text-5xl font-bold">{card.title}</h2>
                  {!card.isAdvertisement && card.isVerifiedCollection && (
                    <CheckCircle className="h-5 w-5 md:h-7 md:w-7 text-white shrink-0" fill="white" />
                  )}
                </div>

                {/* Creator with Verification */}
                <div className="flex items-center gap-2 mb-4">
                  <p className="text-sm md:text-lg opacity-90">{card.price}</p>
                  {card.isVerifiedCreator && (
                    <img 
                      src="https://imgur.com/XnJjBmi.png" 
                      alt="Verified Creator" 
                      className="h-4 w-4 md:h-5 md:w-5 shrink-0" 
                    />
                  )}
                </div>

                {/* Description */}
                <p className="text-sm md:text-base lg:text-lg opacity-80 mb-4 md:mb-6 leading-relaxed max-w-2xl">
                  {card.desc}
                </p>

                {/* CTA Button */}
                <button
                  onClick={(e) => handleCardClick(e, card.link, card.collection_id)}
                  className="bg-blue-600 hover:bg-blue-700 text-white text-sm md:text-base font-semibold px-6 py-2.5 md:px-8 md:py-3 rounded-lg transition-all transform hover:scale-105 shadow-lg inline-flex items-center gap-2"
                >
                  {card.btn}
                  <span>→</span>
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Navigation Buttons */}
        <button
          onClick={prevSlide}
          className="absolute left-2 md:left-4 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white p-2 md:p-3 rounded-full transition-all z-30"
          aria-label="Previous slide"
        >
          <ChevronLeft className="w-5 h-5 md:w-6 md:h-6" />
        </button>
        <button
          onClick={nextSlide}
          className="absolute right-2 md:right-4 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white p-2 md:p-3 rounded-full transition-all z-30"
          aria-label="Next slide"
        >
          <ChevronRight className="w-5 h-5 md:w-6 md:h-6" />
        </button>

        {/* Dots Indicator */}
        <div className="absolute bottom-4 md:bottom-6 left-1/2 -translate-x-1/2 flex gap-2 z-30">
          {cards.map((_, index) => (
            <button
              key={index}
              onClick={() => setCurrentSlide(index)}
              className={`h-2 md:h-3 rounded-full transition-all ${
                index === currentSlide ? "bg-white w-6 md:w-8" : "bg-white/50 w-2 md:w-3"
              }`}
              aria-label={`Go to slide ${index + 1}`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
