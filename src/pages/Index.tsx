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
                 bg-[url('https://i.imgur.com/QurjZcO.gif')] 
                 bg-cover bg-center bg-fixed bg-no-repeat"
    >
      <Navbar />

      {/* Onboarding Dialog for new users */}
      <OnboardingDialog />

      <div className="flex-1 space-y-16">
        <Spotlight />

        <div className="container px-4 mx-auto">
          <NFTSortedList />
        </div>

        <div className="container px-4 mx-auto">
          <UpcomingProjects />
        </div>

        <div id="StakeNFT">
          <FunctionalStakingSection />
        </div>
<div className="container px-4 mx-auto">
            <TrendingCollectionsChart />
        </div>
      
      </div>
      <Footer />
      <ChatBubble />
    </div>
  );
};
export default Index;
