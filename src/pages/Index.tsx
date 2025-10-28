import { Navbar } from "@/components/layout/navbar";
import { Spotlight } from "@/components/sections/spotlight";
import { UpcomingProjects } from "@/components/sections/upcoming-projects";
import { Footer } from "@/components/layout/footer";
import { ChatBubble } from "@/components/chat/ChatBubble";
import TrendingCollectionsChart from "@/components/sections/TrendingCollectionsChart";
import { FunctionalStakingSection } from "@/components/staking/FunctionalStakingSection";
import { NFTSortedList } from "@/components/collections/NFTSortedList";
import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { ChevronDown } from "lucide-react"; // Icon for the collapse button

// --- Onboarding Data (unchanged) ---
const onboardingData = [
  {
    title: "How to Mint",
    description:
      "Navigate to the LIVE page from the header, there you can mint from collections that are live and public.",
    circularImgUrl: "https://imgur.com/EKyQF7E.png",
    colSpan: "md:col-span-2",
    rowSpan: "md:row-span-1",
  },
  {
    title: "Deploy a Collection",
    description: "For creators: Launch your own ERC-721 or ERC-1155 smart contract in minutes.",
    circularImgUrl: "https://imgur.com/5A49DBg.png",
    listItems: [
      "Connect your wallet.",
      "Go to your Profile from the Circular Avatar.",
      "Complete the Galxe Passport Verification.",
      "This grants you access to Deploy a collection.",
      "Deploying a collection costs 1500 G token.",
      "1000G Deployment fee, 500 Mint Fee (admin mints for free after).",
      "This is paid once by Deployer.",
    ],
    colSpan: "md:col-span-2",
    rowSpan: "md:row-span-2",
  },
  {
    title: "NFT Auctions",
    description: "Let the highest bidder win!!!.",
    circularImgUrl: "https://imgur.com/pwNm4fy.png",
    colSpan: "md:col-span-1",
    rowSpan: "md:row-span-1",
  },
  {
    title: "Earn commissions and reward",
    description: "You earn commission based on your engagement and sales with your artwork.",
    circularImgUrl: "https://imgur.com/xoa6HSG.png",
    colSpan: "md:col-span-1",
    rowSpan: "md:row-span-1",
  },
  {
    title: "Trade",
    description: "From your profile Overview, list/auction your collectibles for users and your community to acquire.",
    circularImgUrl: "https://imgur.com/4tPK4CL.png",
    colSpan: "md:col-span-2",
    rowSpan: "md:row-span-1",
  },
  {
    title: "Gaming Hub",
    description: "Gaming experience like never before, Get ready!!.",
    circularImgUrl: "https://imgur.com/F6T1cO3.png",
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
                 bg-[url('https://i.imgur.com/QurjZcO.gif')] 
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
            className="w-full flex justify-between items-center text-left mb-12 p-6 rounded-lg 
                       bg-card hover:bg-accent/10 transition-all duration-300 cursor-pointer border border-border"
            aria-expanded={isOnboardingOpen}
            aria-controls="onboarding-grid"
          >
            <div>
              <h2 className="text-4xl font-extrabold tracking-tight sm:text-5xl text-foreground">Get Started in Minutes</h2>
              <p className="mt-4 text-lg text-muted-foreground">Redefining ART</p>
            </div>

            <ChevronDown
              className={`w-10 h-10 transition-transform duration-500 ease-in-out text-primary ${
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
              <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
                {onboardingData.map((item) => (
                  <div
                    key={item.title}
                    className={`
                      bg-card/80 backdrop-blur-sm
                      border border-border
                      rounded-xl shadow-lg 
                      transition-all duration-300 ease-in-out
                      hover:shadow-2xl hover:scale-[1.02] hover:border-primary/50
                      flex flex-col
                      overflow-hidden
                      ${item.colSpan} ${item.rowSpan}
                    `}
                  >
                    {/* Text Content Container */}
                    <div className="p-8 flex flex-col flex-1 space-y-4">
                      {/* Header Row: Image + Title */}
                      <div className="flex items-center gap-4">
                        {item.circularImgUrl && (
                          <img
                            src={item.circularImgUrl}
                            alt={`${item.title} icon`}
                            className="w-16 h-16 rounded-full object-cover flex-shrink-0 ring-2 ring-primary/20"
                          />
                        )}
                        <h3 className="text-2xl font-bold text-foreground">{item.title}</h3>
                      </div>

                      {/* Content Block: Description + List */}
                      <div className="flex-1">
                        <p className="text-muted-foreground leading-relaxed">{item.description}</p>

                        {/* Render the List (if it exists) */}
                        {item.listItems && item.listItems.length > 0 && (
                          <ul className="mt-4 list-disc list-inside text-sm text-muted-foreground space-y-2">
                            {item.listItems.map((listItem, index) => (
                              <li key={index} className="leading-relaxed">{listItem}</li>
                            ))}
                          </ul>
                        )}
                      </div>

                      {/* "Learn More" link (pushed to the bottom) */}
                      <a
                        href="#"
                        className="mt-auto pt-4 font-semibold text-primary hover:text-primary/80 hover:underline transition-colors inline-flex items-center gap-2"
                      >
                        Learn more →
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
          <FunctionalStakingSection />
        </div>

        {/* <TrendingCollectionsChart /> */}
      </div>
      <Footer />
      <ChatBubble />
    </div>
  );
};
export default Index;
