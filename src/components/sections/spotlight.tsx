import React, { useRef, useEffect } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function Spotlight() {
  const scrollRef = useRef<HTMLDivElement>(null);

  const cards = [
    {
      title: "Join Us",
      desc: "Become a creator or collector to earn rewards and unlock new NFT experiences.",
      tag: "Featured",
      price: "Free",
      img: "https://imgur.com/8lWIraQ.gif",
      btn: "Join Now",
    },
    {
      title: ".G Domain NFTs",
      desc: "Your on-chain identity. Claim your .G domain NFT and secure your digital presence.",
      tag: "Domains",
      price: "—",
      img: "https://i.imgur.com/mRFMbTG.gif",
      btn: "Notify Me",
    },
    {
      title: "Abstract Dimensions",
      desc: "Dive into geometric patterns, surreal shapes, and infinite creative expressions.",
      tag: "Abstract",
      price: "0.005 ETH",
      img: "https://imgur.com/eu6fhdP.png",
      btn: "Explore",
    },
    {
      title: "Become a Creator",
      desc: "Create and sell NFTs while earning platform commissions and trading rewards.",
      tag: "Rewards",
      price: "Free",
      img: "https://i.imgur.com/H1yanNv.gif",
      btn: "Launch",
    },
    {
      title: "Become a Tester",
      desc: "Get early access to features and earn special rewards for feedback.",
      tag: "Beta",
      price: "Free",
      img: "https://i.imgur.com/H1yanNv.gif",
      btn: "Apply",
    },
  ];

  // 🔁 Auto-scroll every few seconds
  useEffect(() => {
    const interval = setInterval(() => {
      if (scrollRef.current) {
        scrollRef.current.scrollBy({
          left: 300,
          behavior: "smooth",
        });
        if (
          scrollRef.current.scrollLeft + scrollRef.current.clientWidth >=
          scrollRef.current.scrollWidth
        ) {
          scrollRef.current.scrollTo({ left: 0, behavior: "smooth" });
        }
      }
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  const scroll = (dir: "left" | "right") => {
    if (scrollRef.current) {
      scrollRef.current.scrollBy({
        left: dir === "left" ? -300 : 300,
        behavior: "smooth",
      });
    }
  };

  return (
    <section className="relative py-16 bg-[#030711]">
      <div className="relative w-full px-6">
        {/* ⬅️ Left arrow */}
        <button
          onClick={() => scroll("left")}
          className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white p-2 rounded-full z-20"
        >
          <ChevronLeft size={24} />
        </button>

        {/* 🧭 Scrollable row */}
        <div
          ref={scrollRef}
          className="flex space-x-6 overflow-x-auto snap-x snap-mandatory scrollbar-hide scroll-smooth"
        >
          {cards.map((card, i) => (
            <div
              key={i}
              className="relative flex-shrink-0 w-72 aspect-square rounded-2xl overflow-hidden group border border-transparent hover:border-blue-500 hover:shadow-2xl hover:scale-[1.02] transition-all duration-300 snap-center"
            >
              {/* 🖼 Image */}
              <img
                src={card.img}
                alt={card.title}
                className="w-full h-full object-cover"
              />

              {/* 🏷 Tag */}
              <span className="absolute top-3 left-3 bg-yellow-500 text-black text-xs font-semibold px-3 py-1 rounded-full">
                {card.tag}
              </span>

              {/* 💰 Title + Price */}
              <div className="absolute bottom-0 left-0 right-0 p-4 text-white bg-gradient-to-t from-black/80 via-black/20 to-transparent">
                <h3 className="text-lg font-bold">{card.title}</h3>
                <p className="text-sm text-gray-300">{card.price}</p>
              </div>

              {/* 🧊 Hover overlay — slides up */}
              <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/90 via-black/70 to-transparent opacity-0 group-hover:opacity-100 translate-y-10 group-hover:translate-y-0 transition-all duration-500 ease-out">
                <div className="p-5 text-center">
                  <p className="text-white/80 text-sm mb-4 px-3">{card.desc}</p>
                  <button className="w-full bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-5 py-2 rounded-lg transition">
                    {card.btn} →
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* ➡️ Right arrow */}
        <button
          onClick={() => scroll("right")}
          className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white p-2 rounded-full z-20"
        >
          <ChevronRight size={24} />
        </button>
      </div>

      {/* Hide scrollbar */}
      <style>{`
        .scrollbar-hide::-webkit-scrollbar { display: none; }
        .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
    </section>
  );
}
