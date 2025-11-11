import { Navbar } from "@/components/layout/navbar";
import { Spotlight } from "@/components/sections/spotlight";
import { UpcomingProjects } from "@/components/sections/upcoming-projects-enhanced";
import { Footer } from "@/components/layout/footer";
import { ChatBubble } from "@/components/chat/ChatBubble";
import TrendingCollectionsChart from "@/components/sections/TrendingCollectionsChart";
import { FunctionalStakingSection } from "@/components/staking/FunctionalStakingSection";
import { NFTSortedList } from "@/components/collections/NFTSortedList";
import { OnboardingDialog } from "@/components/onboarding/OnboardingDialog";
import { useEffect } from "react";
import { useLocation } from "react-router-dom";
const Index = () => {
  const location = useLocation();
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
                 bg-[url('https://imgur.com/2EkoEgp.png')] 
                 bg-cover bg-center bg-fixed bg-no-repeat"
    >
      <Navbar />

      {/* Onboarding Dialog for new users */}
      <OnboardingDialog />

      <div className="flex-1 space-y-16">
        <Spotlight />

        {/* Two-column layout: Explore NFTs + Collection Stats */}
        <div className="container px-4 mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
            {/* Left: Explore NFTs (2 columns on large screens) */}
            <div className="lg:col-span-2">
              <NFTSortedList />
            </div>

            {/* Right: Collection Statistics (1 column on large screens) */}
            <div className="lg:col-span-1">
              <TrendingCollectionsChart />
            </div>
          </div>
        </div>

        <div id="StakeNFT">
          <FunctionalStakingSection className="bg-transparent" />
        </div>
      </div>
      <Footer />
      <ChatBubble />
    </div>
  );
};
export default Index;
