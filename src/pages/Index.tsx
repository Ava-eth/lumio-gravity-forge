import { Navbar } from "@/components/layout/navbar";
import { Spotlight } from "@/components/sections/spotlight";
import { UpcomingProjects } from "@/components/sections/upcoming-projects";
import { Footer } from "@/components/layout/footer";
import { ChatBubble } from "@/components/chat/ChatBubble";
import TrendingCollectionsChart from "@/components/sections/TrendingCollectionsChart";
import { StakingSection } from "@/components/sections/StakingSection";
import { NFTSortedList } from "@/components/collections/NFTSortedList";
import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { ChevronDown } from "lucide-react"; // Icon for the collapse button

// --- Onboarding Data (unchanged) ---
const onboardingData = [
  {
    title: "How to Mint (Admin)",
    description: "Admin can mint from his collection freely after deploying.",
    circularImgUrl: "https://i.imgur.com/gYfQG3A.jpeg",
    colSpan: "md:col-span-2",
    rowSpan: "md:row-span-1",
  },
  {
    title: "Deploy a Collection",
    description: "For creators: Launch your own ERC-721 or ERC-1155 smart contract in minutes.",
    circularImgUrl: "https://i.imgur.com/3Z6lC8g.jpeg",
    listItems: [
      "Connect your wallet.",
      "Go to your Profile from the Circular Avatar.",
      "Complete the Galxe Passport Verification.",
      "This grants you access to Deploy a collection.",
      "Deploying a collection costs 1500 G token.",
      "1000G Deployment fee, 500 Mint Fee (admin mints freely after).",
      "This is paid once by Deployer.",
    ],
    colSpan: "md:col-span-2",
    rowSpan: "md:row-span-2",
  },
  {
    title: "User NFT Mint",
    description: "Users can mint from public live collection from LIVE.",
    circularImgUrl: "https://i.imgur.com/eYh0sBw.jpeg",
    colSpan: "md:col-span-1",
    rowSpan: "md:row-span-1",
  },
  {
    title: "Buy Your First NFT",
    description:
      "Explore the marketplace and discover trending community collections to buy, there is a 2.5% platform fee on all Market transactions.",
    circularImgUrl: "https://i.imgur.com/7XqYtFm.jpeg",
    colSpan: "md:col-span-1",
    rowSpan: "md:row-span-1",
  },
  {
    title: "Sell & Trade",
    description: "List your NFT from your Admin profile page.",
    circularImgUrl: "https://i.imgur.com/9bNqJjA.jpeg",
    colSpan: "md:col-span-2",
    rowSpan: "md:row-span-1",
  },
  {
    title: "NFTs Earnings.",
    description: "Earn commissions in G token when you sell, buy and when users engage an NFT(views/likes).",
    circularImgUrl: "https://i.imgur.com/9bNqJjA.jpeg",
    colSpan: "md:col-span-2",
    rowSpan: "md:row-span-1",
  },
];

const Index = () => {
  const location = useLocation();
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(true);

  // Removed the useEffect that was injecting custom CSS

  useEffect(() => {
    if (location.hash) {
      const id = location.hash.substring(1);
      const element = document.getElementById(id);

      if (element) {
        element.scrollIntoView({
          behavior: "smooth",
        });
      }
    } else {
      window.scrollTo(0, 0);
    }
  }, [location]);

  return (
    <div
      className="min-h-screen flex flex-col
                 bg-[url('https://i.imgur.com/1eO90Xx.gif')] 
                 bg-cover bg-center bg-fixed bg-no-repeat"
    >
      <Navbar />
      <div className="flex-1 space-y-16">
        {/* --- NFT Carousel Section REMOVED --- */}

        <Spotlight />

        <div className="container px-6 mx-auto">
          <NFTSortedList />
        </div>

        {/* --- Onboarding Grid --- */}
        <div className="container mx-auto px-6 py-12">
          {/* Section Header is now a button to toggle the state */}
          <button
            onClick={() => setIsOnboardingOpen(!isOnboardingOpen)}
            className="w-full flex justify-between items-center text-left mb-12 p-4 rounded-lg 
                       hover:bg-white/10 transition-colors cursor-pointer"
            aria-expanded={isOnboardingOpen}
            aria-controls="onboarding-grid"
          >
            <div>
              <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Get Started in Minutes</h2>
              <p className="mt-4 text-lg text-gray-600 dark:text-gray-400">Redefining ART</p>
            </div>

            {/* --- Replaced custom animation with animate-pulse --- */}
            <ChevronDown
              className={`w-10 h-10 transition-transform duration-500 ease-in-out animate-pulse ${
                isOnboardingOpen ? "rotate-180" : "rotate-0"
              }`}
            />
          </button>

          {/* This wrapper provides the "sweet effect" (collapsing animation) */}
          <div
            id="onboarding-grid"
            className={`grid transition-all duration-700 ease-in-out ${
              isOnboardingOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
            }`}
          >
            {/* This inner div is required for the animation to work properly */}
            <div className="overflow-hidden">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6 md:gap-4 grid-auto-flow dense">
                {onboardingData.map((item) => (
                  <div
                    key={item.title}
                    className={`
                      bg-blue-500/20 
                      dark:bg-blue-900/30
                      border border-blue-500/30
                      rounded-2xl shadow-xl 
                      transition-all duration-300 ease-in-out // Changed 'transform' to 'transition-all'
                      hover:shadow-2xl // Replaced hover:-translate-y-2
                      flex flex-col
                      overflow-hidden
                      ${item.colSpan} ${item.rowSpan}
                    `}
                  >
                    {/* Text Content Container (now includes circular image at the top) */}
                    <div className="p-8 flex flex-col flex-1">
                      {/* 1. Header Row: Image + Title */}
                      <div className="flex items-center mb-4">
                        {item.circularImgUrl && (
                          <img
                            src={item.circularImgUrl}
                            alt={`${item.title} icon`}
                            className="w-16 h-16 rounded-full object-cover mr-4 flex-shrink-0"
                          />
                        )}
                        <h3 className="text-2xl font-bold">{item.title}</h3>
                      </div>

                      {/* 2. Content Block: Description + List */}
                      <div>
                        <p className="text-gray-600 dark:text-gray-400">{item.description}</p>

                        {/* Render the List (if it exists) */}
                        {item.listItems && item.listItems.length > 0 && (
                          <ul className="mt-4 list-disc list-inside text-sm text-gray-600 dark:text-gray-400 space-y-1">
                            {item.listItems.map((listItem, index) => (
                              <li key={index}>{listItem}</li>
                            ))}
                          </ul>
                        )}
                      </div>

                      {/* "Learn More" link (pushed to the bottom) */}
                      <a
                        href="#"
                        className="mt-auto pt-4 font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        Learn more &rarr;
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
        {/* --- End of Onboarding Section --- */}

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
