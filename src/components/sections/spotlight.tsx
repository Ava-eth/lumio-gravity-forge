import React from "react";

export function Spotlight() {
  const cards = [
    {
      title: "Join Us",
      desc: "Become a creator or collector to earn rewards.",
      tag: "Featured",
      price: "Free",
      img: "https://imgur.com/8lWIraQ.gif",
      btn: "Join Now",
    },
    {
      title: ".G Domain NFTs",
      desc: "Coming Q3 2026.",
      tag: "Domains",
      price: "—",
      img: "https://i.imgur.com/mRFMbTG.gif",
      btn: "Notify Me",
    },
    {
      title: "Abstract Dimensions",
      desc: "Geometric patterns & infinite possibilities.",
      tag: "Abstract",
      price: "0.005 ETH",
      img: "https://imgur.com/eu6fhdP.png",
      btn: "Explore",
    },
    {
      title: "Become a Creator",
      desc: "Earn platform commissions and trade fees.",
      tag: "Rewards",
      price: "Free",
      img: "https://i.imgur.com/H1yanNv.gif",
      btn: "Launch",
    },
     {
      title: "Become a Tester",
      desc: "Earn platform commissions and trade fees.",
      tag: "Rewards",
      price: "Free",
      img: "https://i.imgur.com/H1yanNv.gif",
      btn: "Launch",
    },
  ];

  return (
    <section className="relative py-16">
      <div className="w-full px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {cards.map((card, i) => (
            <div
              key={i}
              className="relative aspect-square rounded-2xl overflow-hidden group border border-transparent hover:border-blue-500 hover:shadow-2xl hover:scale-[1.02] transition-all duration-300"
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

              {/* 💰 Title + Price (default view) */}
              <div className="absolute bottom-0 left-0 right-0 p-4 text-white bg-gradient-to-t from-black/80 via-black/20 to-transparent">
                <h3 className="text-lg font-bold">{card.title}</h3>
                <p className="text-sm text-gray-300">{card.price}</p>
              </div>

              {/* 🧊 Hover overlay with description + button */}
              <div className="absolute inset-0 flex flex-col justify-center items-center text-center bg-black/80 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
                <p className="text-white/80 text-sm mb-4 px-4">{card.desc}</p>
                <button className="bg-blue-600 hover:bg-blue-700 text-white text-sm px-5 py-2 rounded-md transition">
                  {card.btn} →
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
