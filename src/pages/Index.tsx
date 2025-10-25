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
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <div className="flex-1 space-y-16">
        <Spotlight />

        <div className="container px-6 mx-auto">
          <NFTSortedList />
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
