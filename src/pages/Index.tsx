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

// --- 1. Replaced featuresData with onboardingData ---
// We add 'colSpan' and 'rowSpan' to control the grid layout
const onboardingData = [
  {
    title: "How to Mint",
    description: "Our step-by-step guide to minting your first NFT securely and cheaply.",
    colSpan: "md:col-span-2",
    // This item will be 2 columns wide
    rowSpan: "md:row-span-1",
  },
  {
    title: "Deploy a Collection",
    description:
      "For creators: Launch your own ERC-721 or ERC-1155 smart contract in minutes. \n - Connect your wallet. \n - Go to your Profile from the Circular Avatar. \n - Complete the Galxe Passport Verification. \n - This grants you access to Deploy a collection. \n - Deploying a collection costs 1500 G token. \n - 1000G Deployment fee, 500 Mint Fee afterwhich admin can mint freely from his collection. \n - This is paid once by Deployer",
    colSpan: "md:col-span-2",
    rowSpan: "md:row-span-2", // This item will be 2 columns wide AND 2 rows tall
  },
  {
    title: "Mint an NFT",
    description: "Turn your digital art into a unique, verifiable asset on the blockchain.",
    colSpan: "md:col-span-1",
    rowSpan: "md:row-span-1",
  },
  {
    title: "Buy Your First NFT",
    description: "Explore the marketplace and discover trending collections to buy.",
    colSpan: "md:col-span-1",
    rowSpan: "md:row-span-1",
  },
  {
    title: "Sell & Trade",
    description: "Learn how to list your NFTs, accept offers, and manage your portfolio.",
    colSpan: "md:col-span-2",
    rowSpan: "md:row-span-1",
  },
  {
    title: "Sell & Trade",
    description: "Learn how to list your NFTs, accept offers, and manage your portfolio.",
    colSpan: "md:col-span-2",
    rowSpan: "md:row-span-1",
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
        element.scrollIntoView({
          behavior: "smooth",
        });
      }
    } else {
      // If there's NO hash, *then* scroll to the top
      window.scrollTo(0, 0);
    }

    // 4. Run this effect every time the location (and hash) changes
  }, [location]);
  return (
    <div
      className="min-h-screen flex flex-col
                 bg-[url('https://i.imgur.com/1eO90Xx.gif')] 
                 bg-cover bg-center bg-fixed bg-no-repeat"
    >
      <Navbar />
      <div className="flex-1 space-y-16">
        <Spotlight />

        <div className="container px-6 mx-auto">
          <NFTSortedList />
        </div>

        {/* --- 2. Replaced the features section with this new Onboarding Grid --- */}
        <div className="container mx-auto px-6 py-12">
          {/* Section Header */}
          <div className="text-center mb-12">
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Get Started in Minutes</h2>
            <p className="mt-4 text-lg text-gray-600 dark:text-gray-400">Redefining ART</p>
          </div>

          {/* Onboarding Masonry Grid
            - We use 'grid-cols-4' for a 4-column base
            - 'grid-auto-flow: dense' tells the grid to fill in empty spots, creating the masonry/stacked look
           */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 md:gap-8 grid-auto-flow dense">
            {onboardingData.map((item) => (
              <div
                key={item.title}
                // Apply the dynamic col/row spans from our data object
                className={`
      p-8 
      bg-blue-500/20                  // Light mode: 20% opacity blue
      dark:bg-blue-900/30             // Dark mode: 30% opacity dark blue
      border border-blue-500/30       // Replaced 'border' with a subtle, transparent blue border
      rounded-2xl shadow-xl 
      transform hover:-translate-y-2 transition-transform duration-300 ease-in-out
      flex flex-col justify-between
      ${item.colSpan} ${item.rowSpan}
    `}
              >
                {/* We can add icons later, for now just text */}
                <div>
                  <h3 className="text-2xl font-bold mb-3">{item.title}</h3>
                  <p className="text-gray-600 dark:text-gray-400">{item.description}</p>
                </div>
                {/* You can add a "Learn More ->" link here */}
                <a href="#" className="mt-6 font-semibold text-blue-600 dark:text-blue-400 hover:underline">
                  Learn more &rarr;
                </a>
              </div>
            ))}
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
