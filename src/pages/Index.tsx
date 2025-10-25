import { Navbar } from "@/components/layout/navbar";
import { Spotlight } from "@/components/sections/spotlight";
import { UpcomingProjects } from "@/components/sections/upcoming-projects";
import { Footer } from "@/components/layout/footer";
import { ChatBubble } from "@/components/chat/ChatBubble";
import TrendingCollectionsChart from "@/components/sections/TrendingCollectionsChart";
import { StakingSection } from "@/components/sections/StakingSection";
import { NFTSortedList } from "@/components/collections/NFTSortedList";
import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const featuresData = [
  {
    imgSrc: "https://via.placeholder.com/500x300?text=Secure+Platform",
    caption: "Secure & Audited",
    description: "Stake your assets on our fully audited and secure smart contracts.",
  },
  {
    imgSrc: "https://via.placeholder.com/500x300?text=Instant+Rewards",
    caption: "Instant Rewards",
    description: "Earn rewards in real-time. No waiting periods, just instant results.",
  },
  {
    imgSrc: "https://via.placeholder.com/500x300?text=Exclusive+Access",
    caption: "Exclusive Access",
    description: "Staking grants you exclusive access to upcoming mints and events.",
  },
];

const Index = () => {
  const location = useLocation();

  useEffect(() => {
    if (location.hash) {
      const id = location.hash.substring(1);
      const element = document.getElementById(id);

      if (element) {
        element.scrollIntoView({ behavior: "smooth" });
      }
    } else {
      window.scrollTo(0, 0);
    }
  }, [location]);

  return (
    <div className="min-h-screen flex flex-col py-12 px-4">
      <Navbar />
      <div className="flex-1 space-y-16">
        <Spotlight />

        <div className="container px-6 mx-auto">
          <NFTSortedList />
        </div>

        {/* --- Start of Finer Features Section --- */}
        <div className="py-12">
          {/* Section Header */}
          <div className="text-center mb-12">
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Redefining Art</h2>
            <p className="mt-4 text-lg text-gray-600 dark:text-gray-400">Everything you need, all in one place.</p>
          </div>

          {/* Features Grid - Only images in perfect squares */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 container mx-auto px-6">
            {" "}
            {/* Added container for consistent spacing */}
            {featuresData.map((feature) => (
              <div
                key={feature.caption}
                // Removed bg, border, shadow, rounded. Added aspect-square and hover effect for the whole card.
                className="relative group aspect-square overflow-hidden transform hover:-translate-y-2 transition-transform duration-300 ease-in-out"
              >
                {/* Image takes up full space of the square container */}
                <img
                  src={feature.imgSrc}
                  alt={feature.caption}
                  className="w-full h-full object-cover" // Image fills the aspect-square div
                />

                {/* Centered Caption & Description - Overlay or fixed position */}
                {/* This div creates a subtle overlay effect for the text for better readability */}
                <div className="absolute inset-x-0 bottom-0 p-4 text-center bg-gradient-to-t from-black/80 to-transparent text-white opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                  <h3 className="text-xl font-bold mb-1">{feature.caption}</h3>
                  <p className="text-sm">{feature.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
        {/* --- End of Finer Features Section --- */}

        <UpcomingProjects />

        {/* 5. Add the ID here so the code can find it */}
        <div id="StakeNFT">
          <StakingSection />
        </div>

        {/* <TrendingCollectionsChart /> */}
      </div>
      <Footer />
      <ChatBubble />
    </div>
  );
};
export default Index;
