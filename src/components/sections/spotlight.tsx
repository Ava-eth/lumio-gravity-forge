import React from "react";

export function Spotlight() {
  const cards = [
    {
      title: "Join Us",
      desc: "Become a creator or collector to earn rewards.",
      tag: "Featured",
      img: "https://imgur.com/8lWIraQ.gif",
      btn: "Join Now",
    },
    {
      title: ".G Domain NFTs",
      desc: "Coming Q3 2026.",
      tag: "Domains",
      img: "https://i.imgur.com/mRFMbTG.gif",
      btn: "Notify Me",
    },
    {
      title: "Abstract Dimensions",
      desc: "Geometric patterns & infinite possibilities.",
      tag: "Abstract",
      img: "https://imgur.com/eu6fhdP.png",
      btn: "Explore",
    },
    {
      title: "Become a Creator",
      desc: "Earn platform commissions and trade fees.",
      tag: "Rewards",
      img: "https://i.imgur.com/H1yanNv.gif",
      btn: "Launch",
    },
  ];

  return (
    <section className="relative py-16 bg-[#030711]">
      <div className="w-full px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 overflow-x-auto lg:overflow-visible snap-x snap-mandatory scrollbar-hide">
          {cards.map((card, i) => (
            <div
              key={i}
              className="relative aspect-square flex-shrink-0 snap-center rounded-2xl overflow-hidden group border border-transparent hover:border-blue-500 hover:shadow-xl hover:scale-[1.02] transition-all duration-300"
              style={{ minWidth: "80%" }}
            >
              {/* Background image */}
              <img
                src={card.img}
                alt={card.title}
                className="w-full h-full object-cover"
              />

              {/* Dark overlay on hover */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

              {/* Content (hidden until hover) */}
              <div className="absolute inset-0 flex flex-col justify-end p-5 text-white opacity-0 group-hover:opacity-100 transition-opacity duration-500">
                <h3 className="text-xl font-bold mb-2">{card.title}</h3>
                <p className="text-sm text-white/80 mb-4">{card.desc}</p>
                <button className="bg-blue-600 hover:bg-blue-700 text-white text-sm px-4 py-2 rounded-md w-fit">
                  {card.btn} →
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <style>{`
        .scrollbar-hide::-webkit-scrollbar { display: none; }
        .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
    </section>
  );
}
