import React, { useRef, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, CheckCircle } from "lucide-react";
import { useSpotlightCollections } from "@/hooks/useSpotlightCollections";
import { useNavigate } from "react-router-dom";

export function Spotlight() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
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

  // ✅ Duplicate the cards to create a seamless loop
  const duplicatedCards = cards.length >= 3 ? [...cards, ...cards] : cards;

  // 🔁 Auto-scroll logic
  useEffect(() => {
    if (paused || !scrollRef.current) return;
    const interval = setInterval(() => {
      if (scrollRef.current) {
        scrollRef.current.scrollBy({
          left: 400,
          behavior: "smooth",
        });
      }
    }, 4000);
    return () => clearInterval(interval);
  }, [paused]);

  // 🔄 Handle the "infinite" loop reset
  const handleScroll = () => {
    const el = scrollRef.current;
    if (el) {
      // When the scroll position passes the end of the first set of cards...
      const halfwayPoint = el.scrollWidth / 2;
      if (el.scrollLeft >= halfwayPoint) {
        // ...silently jump back to the beginning.
        el.scrollLeft -= halfwayPoint;
      }
    }
  };

  // ⬅️➡️ Manual scroll function
  const scroll = (dir: "left" | "right") => {
    if (scrollRef.current) {
      scrollRef.current.scrollBy({
        left: dir === "left" ? -400 : 400,
        behavior: "smooth",
      });
    }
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
    <section className="relative pb-15" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      {/* ✅ KEY FIX 2: A static wrapper now holds the horizontal padding */}
      <div className="relative px-[7px]">
        {/* Left arrow */}
        <button
          onClick={() => scroll("left")}
          className="absolute left-4 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white p-3 rounded-full z-30"
        >
          <ChevronLeft size={28} />
        </button>

        {/* Scrollable row NO LONGER has horizontal padding */}
        <div
          ref={scrollRef}
          onScroll={handleScroll} // The loop logic is now tied to the scroll event
          className="flex space-x-8 overflow-x-auto snap-x snap-mandatory scrollbar-hide scroll-smooth relative py-12"
        >
          {duplicatedCards.map((card, i) => (
            <div
              key={i}
              role="button"
              tabIndex={0}
              onClick={(e) => handleCardClick(e, card.link, card.collection_id)}
              className="relative flex-shrink-0 w-[27rem] aspect-[1/1.1] rounded-2xl overflow-hidden group border border-transparent hover:border-blue-500 hover:shadow-2xl hover:shadow-blue-900/30 hover:scale-110 transition-all duration-500 snap-center z-20"
            >
              {/* Card content remains the same... */}
              <img src={card.img} alt={card.title} className="w-full h-full object-cover" />
              <span className="absolute top-4 left-4 bg-yellow-500 text-black text-xs font-semibold px-3 py-1 rounded-full transition-all duration-300 group-hover:opacity-0">
                {card.tag}
              </span>
              <div className="absolute bottom-0 left-0 right-0 p-5 text-white bg-gradient-to-t from-black/80 via-black/20 to-transparent z-10 transition-all duration-300 group-hover:opacity-0">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-xl font-bold">{card.title}</h3>
                  {!card.isAdvertisement && card.isVerifiedCollection && (
                    <CheckCircle className="h-5 w-5 text-white shrink-0" fill="white" />
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <p className="text-sm text-gray-300">{card.price}</p>
                  {card.isVerifiedCreator && (
                    <img 
                      src="https://imgur.com/XnJjBmi.png" 
                      alt="Verified Creator" 
                      className="h-4 w-4 shrink-0" 
                    />
                  )}
                </div>
              </div>
              <div className="absolute bottom-[-100%] left-0 w-full h-full bg-black/85 backdrop-blur-md p-8 flex flex-col justify-end text-center text-white transition-all duration-500 ease-out group-hover:bottom-0">
                <p className="text-white/80 text-base mb-6 leading-relaxed">{card.desc}</p>
                <button
                  onClick={(e) => handleCardClick(e, card.link, card.collection_id)}
                  className="block w-full bg-blue-600 hover:bg-blue-700 text-white text-base font-medium px-6 py-3 rounded-lg transition z-50 relative"
                >
                  {card.btn} →
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Right arrow */}
        <button
          onClick={() => scroll("right")}
          className="absolute right-4 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white p-3 rounded-full z-30"
        >
          <ChevronRight size={28} />
        </button>
      </div>

      <style>{`
        .scrollbar-hide::-webkit-scrollbar { display: none; }
        .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
    </section>
  );
}
