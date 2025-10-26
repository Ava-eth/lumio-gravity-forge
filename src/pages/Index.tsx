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

// --- CSS for the Breathing Animation ---
const breathingAnimationCss = `
  @keyframes breathe {
    0%, 100% {
      transform: scale(1);
      opacity: 0.9;
    }
    50% {
      transform: scale(1.03);
      opacity: 1;
    }
  }
`;

// --- Onboarding Data (unchanged) ---
const onboardingData = [
  {
    title: "How to Mint",
    description: "Our step-by-step guide to minting your first NFT securely and cheaply.",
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
    title: "Mint an NFT",
    description: "Turn your digital art into a unique, verifiable asset on the blockchain.",
    circularImgUrl: "https://i.imgur.com/eYh0sBw.jpeg",
    colSpan: "md:col-span-1",
    rowSpan: "md:row-span-1",
  },
  {
    title: "Buy Your First NFT",
    description: "Explore the marketplace and discover trending collections to buy.",
    circularImgUrl: "https://i.imgur.com/7XqYtFm.jpeg",
    colSpan: "md:col-span-1",
    rowSpan: "md:row-span-1",
  },
  {
    title: "Sell & Trade",
    description: "Learn how to list your NFTs, accept offers, and manage your portfolio.",
    circularImgUrl: "https://i.imgur.com/9bNqJjA.jpeg",
    colSpan: "md:col-span-2",
    rowSpan: "md:row-span-1",
  },
];

// --- Data for the small NFT Carousel (unchanged) ---
const trendingNfts = [
  { id: 1, title: "CryptoPunk #7804", imageUrl: "https://i.imgur.com/1N5W97D.jpeg", floorPrice: "10 ETH" },
  { id: 2, title: "BAYC #3749", imageUrl: "https://i.imgur.com/d9j5gVz.jpeg", floorPrice: "8 ETH" },
  { id: 3, title: "Azuki #8928", imageUrl: "https://i.imgur.com/o1L9YvV.jpeg", floorPrice: "5 ETH" },
  { id: 4, title: "Doodles #6914", imageUrl: "https://i.imgur.com/nJg3FjH.jpeg", floorPrice: "3 ETH" },
  { id: 5, title: "CloneX #4594", imageUrl: "https://i.imgur.com/w2Y0N8a.jpeg", floorPrice: "4 ETH" },
  { id: 6, title: "Moonbirds #5668", imageUrl: "https://i.imgur.com/P4qZg1s.jpeg", floorPrice: "6 ETH" },
  { id: 7, title: "Meebit #1234", imageUrl: "https://i.imgur.com/v8tT9Xn.jpeg", floorPrice: "2.5 ETH" },
  { id: 8, title: "Pudgy Penguin #7890", imageUrl: "https://i.imgur.com/x4o7D6A.jpeg", floorPrice: "1.8 ETH" },
];

const Index = () => {
  const location = useLocation();
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(true);

  useEffect(() => {
    // Add the breathing animation styles dynamically
    const styleTag = document.createElement("style");
    styleTag.innerHTML = breathingAnimationCss;
    document.head.appendChild(styleTag);

    return () => {
      // Clean up the style tag when component unmounts
      document.head.removeChild(styleTag);
    };
  }, []); // Run only once on mount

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
        {/* --- New: NFT Carousel Section --- */}
        <div className="container mx-auto px-6 py-4">
          <h3 className="text-xl font-bold mb-4 text-center">Trending NFTs</h3>
          <div className="flex overflow-x-auto gap-4 py-2 scrollbar-hide">
            {" "}
            {/* scrollbar-hide hides default scrollbar */}
            {trendingNfts.map((nft) => (
              <div
                key={nft.id}
                className="flex-shrink-0 w-36 bg-blue-500/10 dark:bg-blue-900/20 
                           rounded-lg shadow-md overflow-hidden text-center p-2
                           transform hover:scale-105 transition-transform duration-300"
              >
                <img src={nft.imageUrl} alt={nft.title} className="w-full h-28 object-cover rounded-md mb-2" />
                <p className="text-sm font-semibold truncate">{nft.title}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">Floor: {nft.floorPrice}</p>
              </div>
            ))}
          </div>
        </div>
        {/* --- End of NFT Carousel Section --- */}

        <Spotlight />

        <div className="container px-6 mx-auto">
          <NFTSortedList />
        </div>

        {/* --- Onboarding Grid --- */}
        <div className="container mx-auto px-6 py-12">
          {/* Section Header is now a button to toggle the state */}
          <button
            onClick={() => setIsOnGboardingOpen(!isOnboardingOpen)}
            className="w-full flex justify-between items-center text-left mb-12 p-4 rounded-lg 
                       hover:bg-white/10 transition-colors cursor-pointer"
            // --- 1. Removed animation style from the button ---
            aria-expanded={isOnboardingOpen}
            aria-controls="onboarding-grid"
          >
            <div>
              <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Get Started in Minutes</h2>
              <p className="mt-4 text-lg text-gray-600 dark:text-gray-400">Redefining ART</p>
            </div>

            {/* --- 2. Added animation style to the icon --- */}
            <ChevronDown
              className={`w-10 h-10 transition-transform duration-500 ease-in-out ${
                isOnboardingOpen ? "rotate-180" : "rotate-0"
              }`}
              style={{ animation: "breathe 3s infinite ease-in-out" }} // Apply breathing here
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
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6 md:gap-8 grid-auto-flow dense">
                {onboardingData.map((item) => (
                  <div
                    key={item.title}
                    className={`
                      bg-blue-500/20 
                      dark:bg-blue-900/30
                      border border-blue-500/30
                      rounded-2xl shadow-xl 
                      transform hover:-translate-y-2 transition-transform duration-300 ease-in-out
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
                            className="w-16 h-16 rounded-full object-cover mr-4 flex-shrink-0" // Removed mx-auto, added mr-4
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
                        className="mt-auto pt-4 font-semibold text-blue-600 dark:text-blue-400 hover:underline" // mt-auto pushes this to the bottom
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
