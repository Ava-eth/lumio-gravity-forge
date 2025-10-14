import React, { useRef, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function Spotlight() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);

  const cards = [
    {
      title: "Join Us",
      desc: "Become a creator or collector to earn rewards and unlock new NFT experiences.",
      tag: "Featured",
      price: "Free",
      img: "https://imgur.com/8lWIraQ.gif",
      btn: "Join Now",
      link: "#",
    },
    {
      title: ".G Domain NFTs",
      desc: "Your on-chain identity. Claim your .G domain NFT and secure your digital presence.",
      tag: "Domains",
      price: "—",
      img: "https://i.imgur.com/mRFMbTG.gif",
      btn: "Notify Me",
      link: "#",
    },
    {
      title: "Abstract Dimensions",
      desc: "Dive into geometric patterns, surreal shapes, and infinite creative expressions.",
      tag: "Abstract",
      price: "0.005 ETH",
      img: "https://imgur.com/eu6fhdP.png",
      btn: "Explore",
      link: "#",
    },
    {
      title: "Become a Creator",
      desc: "Create and sell NFTs while earning platform commissions and trading rewards.",
      tag: "Rewards",
      price: "Free",
      img: "https://i.imgur.com/H1yanNv.gif",
      btn: "Launch",
      link: "#",
    },
    {
      title: "Become a Tester",
      desc: "Get early access to features and earn special rewards for feedback.",
      tag: "Beta",
      price: "Free",
      img: "https://i.imgur.com/H1yanNv.gif",
      btn: "Apply",
      link: "#",
    },
  ];

  // 🔁 Auto-scroll every few seconds (pauses when hovered)
  useEffect(() => {
    if (paused) return;
    const interval = setInterval(() => {
      if (scrollRef.current) {
        scrollRef.current.scrollBy({ left: 400, behavior: "smooth" });
        if (
          scrollRef.current.scrollLeft + scrollRef.current.clientWidth >=
          scrollRef.current.scrollWidth
        ) {
          scrollRef.current.scrollTo({ left: 0, behavior: "smooth" });
        }
      }
    }, 4000);
    return () => clearInterval(interval);
  }, [paused]);

  const scroll = (dir: "left" | "right") => {
    if (scrollRef.current) {
      scrollRef.current.scrollBy({
        left: dir === "left" ? -400 : 400,
        behavior: "smooth",
      });
    }
  };

  return (
    <section
      className="relative py-20 overflow-visible" // ✅ allows hover pop to show fully
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="relative w-full px-8 overflow-visible"> {/* ✅ no clipping */}
        {/* ⬅️ Left arrow */}
        <button
          onClick={() => scroll("left")}
          className="absolute left-4 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white p-3 rounded-full z-30"
        >
          <ChevronLeft size={28} />
        </button>

        {/* 🧭 Scrollable row */}
        <div
          ref={scrollRef}
          className="flex space-x-8 px-6 overflow-x-auto overflow-visible snap-x snap-mandatory scrollbar-hide scroll-smooth relative z-10"
        >
          {cards.map((card, i) => (
            <div
              key={i}
              className="relative flex-shrink-0 w-[27rem] aspect-[1/1.1] rounded-3xl overflow-hidden group border border-transparent hover:border-blue-500 hover:shadow-2xl hover:shadow-blue-900/30 hover:scale-110 transition-all duration-500 snap-center z-20"
            >
              {/* 🖼 Image */}
              <img
                src={card.img}
                alt={card.title}
                className="w-full h-full object-cover"
              />

              {/* 🏷 Tag */}
              <span className="absolute top-4 left-4 bg-yellow-500 text-black text-xs font-semibold px-3 py-1 rounded-full transition-all duration-300 group-hover:opacity-0">
                {card.tag}
              </span>

              {/* 💰 Title + Price */}
              <div className="absolute bottom-0 left-0 right-0 p-5 text-white bg-gradient-to-t from-black/80 via-black/20 to-transparent z-10 transition-all duration-300 group-hover:opacity-0">
                <h3 className="text-xl font-bold">{card.title}</h3>
                <p className="text-sm text-gray-300">{card.price}</p>
              </div>

              {/* 🌌 Full overlay */}
              <div className="absolute bottom-[-100%] left-0 w-full h-full overflow-visible bg-black/85 backdrop-blur-md p-8 flex flex-col justify-end text-center text-white transition-all duration-500 ease-out group-hover:bottom-0">
                <p className="text-white/80 text-base mb-6 leading-relaxed">
                  {card.desc}
                </p>
                <a
                  href={card.link}
                  className="block w-full bg-blue-600 hover:bg-blue-700 text-white text-base font-medium px-6 py-3 rounded-lg transition"
                >
                  {card.btn} →
                </a>
              </div>
            </div>
          ))}
        </div>

        {/* ➡️ Right arrow */}
        <button
          onClick={() => scroll("right")}
          className="absolute right-4 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white p-3 rounded-full z-30"
        >
          <ChevronRight size={28} />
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
