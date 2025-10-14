import React, { useRef, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function Spotlight() {
  const [paused, setPaused] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);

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

  // Auto-slide to the next card (loops)
  useEffect(() => {
    if (paused) return;
    const interval = setInterval(() => {
      setCurrentIndex((prevIndex) => (prevIndex + 1) % cards.length);
    }, 4000);
    return () => clearInterval(interval);
  }, [paused, cards.length]);

  // Navigate to the previous or next card
  const navigate = (dir: "left" | "right") => {
    if (dir === "left") {
      setCurrentIndex((prevIndex) =>
        prevIndex === 0 ? cards.length - 1 : prevIndex - 1
      );
    } else {
      setCurrentIndex((prevIndex) => (prevIndex + 1) % cards.length);
    }
  };
  
  // Calculate the offset to center the current card
  // This assumes a container with some padding, adjust as needed.
  const cardWidthAndGap = 27 + 2; // 27rem card width + 2rem gap
  const offset = `calc(50% - ${currentIndex * cardWidthAndGap}rem - ${cardWidthAndGap / 2}rem)`;


  return (
    <section
      className="relative w-full py-20 overflow-hidden" // overflow-hidden is key here
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="relative">
        {/* ⬅️ Left arrow */}
        <button
          onClick={() => navigate("left")}
          className="absolute left-4 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white p-3 rounded-full z-30"
        >
          <ChevronLeft size={28} />
        </button>

        {/* ➡️ Right arrow */}
        <button
          onClick={() => navigate("right")}
          className="absolute right-4 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white p-3 rounded-full z-30"
        >
          <ChevronRight size={28} />
        </button>

        {/* 🚀 The moving track of cards */}
        <div
          className="flex space-x-8 transition-transform duration-700 ease-in-out"
          style={{ transform: `translateX(${offset})` }}
        >
          {cards.map((card, i) => (
            <div
              key={i}
              className="relative flex-shrink-0 w-[27rem] aspect-[1/1.1] rounded-3xl overflow-hidden group border border-transparent hover:border-blue-500 hover:shadow-2xl hover:shadow-blue-900/30 hover:scale-110 transition-all duration-500 z-20"
            >
              {/* Card content remains the same... */}
              <img src={card.img} alt={card.title} className="w-full h-full object-cover" />
              <span className="absolute top-4 left-4 bg-yellow-500 text-black text-xs font-semibold px-3 py-1 rounded-full transition-all duration-300 group-hover:opacity-0">
                {card.tag}
              </span>
              <div className="absolute bottom-0 left-0 right-0 p-5 text-white bg-gradient-to-t from-black/80 via-black/20 to-transparent z-10 transition-all duration-300 group-hover:opacity-0">
                <h3 className="text-xl font-bold">{card.title}</h3>
                <p className="text-sm text-gray-300">{card.price}</p>
              </div>
              <div className="absolute bottom-[-100%] left-0 w-full h-full bg-black/85 backdrop-blur-md p-8 flex flex-col justify-end text-center text-white transition-all duration-500 ease-out group-hover:bottom-0">
                <p className="text-white/80 text-base mb-6 leading-relaxed">{card.desc}</p>
                <a href={card.link} className="block w-full bg-blue-600 hover:bg-blue-700 text-white text-base font-medium px-6 py-3 rounded-lg transition">
                  {card.btn} →
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
