import { Navbar } from "@/components/layout/navbar";
import { Spotlight } from "@/components/sections/spotlight";
import { UpcomingProjects } from "@/components/sections/upcoming-projects";
import { Footer } from "@/components/layout/footer";
import { ChatBubble } from "@/components/chat/ChatBubble";
import TrendingCollectionsChart from "@/components/sections/TrendingCollectionsChart";
import { StakingSection } from "@/components/sections/StakingSection";
import { NFTSortedList } from "@/components/collections/NFTSortedList";
import { useEffect } from "react";
import { useLocation } from "react-router-dom"; // 1. Import useLocation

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
  {
    imgSrc: "https://via.placeholder.com/500x300?text=Exclusive+Access",
    caption: "Exclusive Access",
    description: "Staking grants you exclusive access to upcoming mints and events.",
  },
  {
    imgSrc: "https://via.placeholder.com/500x300?text=Exclusive+Access",
    caption: "Exclusive Access",
    description: "Staking grants you exclusive access to upcoming mints and events.",
  },
];
const Index = () => {
  // 2. Get the current location object
  const location = useLocation();

  useEffect(() => {
    // 3. Check if there's a hash in the URL
    if (location.hash) {
      // If there is, get the ID from it (e.g., "#StakeNFT" -> "StakeNFT")
      const id = location.hash.substring(1);
      const element = document.getElementById(id);

      // If the element exists, scroll to it smoothly
      if (element) {
        element.scrollIntoView({ behavior: "smooth" });
      }
    } else {
      // If there's NO hash, *then* scroll to the top
      window.scrollTo(0, 0);
    }

    // 4. Run this effect every time the location (and hash) changes
  }, [location]);

  return (
    <div className="min-h-screen flex flex-col py-12 px-4">
      <Navbar />
      <div className="flex-1 space-y-16">
        <Spotlight />

        <div className="container px-6 mx-auto">
          <NFTSortedList />
        </div>

        <div className="py-12">
          {/* Section Header */}
          <div className="text-center mb-12">
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Redefining Art</h2>
            <p className="mt-4 text-lg text-gray-600 dark:text-gray-400">Everything you need, all in one place.</p>
          </div>

          {/* Features Grid */}
          <div className="grid grid-cols-1 md:grid-cols-5 aspect-square gap-8">
            {featuresData.map((feature) => (
              <div
                key={feature.caption}
                className="bg-blue dark:bg-gray-800 rounded-2xl shadow-xl overflow-hidden transform hover:-translate-y-2 transition-transform duration-300 ease-in-out"
              >
                {/* Image */}
                <img
                  src={feature.imgSrc}
                  alt={feature.caption}
                  className="w-full h-56 object-cover" // Ensures all images are the same height
                />
                {/* Centered Caption & Description */}
                <div className="p-6 text-center">
                  <h3 className="text-xl font-bold mb-2">{feature.caption}</h3>
                  <p className="text-gray-600 dark:text-gray-400 text-sm">{feature.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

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
