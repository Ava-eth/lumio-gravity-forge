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

// --- 1. Updated onboardingData structure ---
const onboardingData = [
  {
    title: "How to Mint",
    description: "Our step-by-step guide to minting your first NFT securely and cheaply.",
    imgUrl: "https://i.imgur.com/gYfQG3A.jpeg", // Added imgUrl
    colSpan: "md:col-span-2",
    rowSpan: "md:row-span-1",
  },
  {
    title: "Deploy a Collection",
    description: "For creators: Launch your own ERC-721 or ERC-1155 smart contract in minutes.",
    imgUrl: "https://i.imgur.com/3Z6lC8g.jpeg", // Added imgUrl
    // --- Here's the fix for your list ---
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
    imgUrl: "https://i.imgur.com/eYh0sBw.jpeg", // Added imgUrl
    colSpan: "md:col-span-1",
    rowSpan: "md:row-span-1",
  },
  {
    title: "Buy Your First NFT",
    description: "Explore the marketplace and discover trending collections to buy.",
    imgUrl: "https://i.imgur.com/7XqYtFm.jpeg", // Added imgUrl
    colSpan: "md:col-span-1",
    rowSpan: "md:row-span-1",
  },
  {
    title: "Sell & Trade",
    description: "Learn how to list your NFTs, accept offers, and manage your portfolio.",
    imgUrl: "https://i.imgur.com/9bNqJjA.jpeg", // Added imgUrl
    colSpan: "md:col-span-2",
    rowSpan: "md:row-span-1",
  },
  // Removed the duplicate "Sell & Trade"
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

        {/* --- Onboarding Grid --- */}
        <div className="container mx-auto px-6 py-12">
          {/* Section Header */}
          <div className="text-center mb-12">
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Get Started in Minutes</h2>
            <p className="mt-4 text-lg text-gray-600 dark:text-gray-400">Redefining ART</p>
          </div>

          {/* Onboarding Masonry Grid */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 md:gap-8 grid-auto-flow dense">
            {/* --- 2. MAPPING LOGIC UPDATED --- */}
            {onboardingData.map((item) => (
              <div
                key={item.title}
                className={`
                  bg-blue-500/20 
                  dark:bg-blue-900/30
                  border border-blue-500/30
                  rounded-2xl shadow-xl 
                  transform hover:-translate-y-2 transition-transform duration-300 ease-in-out
                  flex flex-col // Keep flex-col to stack image and text
                  overflow-hidden // This clips the image to the rounded corners
                  ${item.colSpan} ${item.rowSpan}
                `}
              >
                {/* 1. Render the Image (if it exists) */}
                {item.imgUrl && (
                  <img
                    src={item.imgUrl}
                    alt={item.title}
                    className="w-full h-48 object-cover" // Fixed height for consistency
                  />
                )}

                {/* 2. Text Content Container (grows to fill space) */}
                <div className="p-8 flex flex-col flex-1">
                  <div>
                    <h3 className="text-2xl font-bold mb-3">{item.title}</h3>
                    <p className="text-gray-600 dark:text-gray-400">{item.description}</p>

                    {/* 3. Render the List (if it exists) */}
                    {item.listItems && item.listItems.length > 0 && (
                      <ul className="mt-4 list-disc list-inside text-sm text-gray-600 dark:text-gray-400 space-y-1">
                        {item.listItems.map((listItem, index) => (
                          <li key={index}>{listItem}</li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* 4. "Learn More" link (pushed to the bottom) */}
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
