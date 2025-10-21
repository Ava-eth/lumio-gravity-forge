import { Navbar } from "@/components/layout/navbar";
import { Hero } from "@/components/sections/hero";
import { Spotlight } from "@/components/sections/spotlight";
import { UpcomingProjects } from "@/components/sections/upcoming-projects";
import { Footer } from "@/components/layout/footer";
import { ChatBubble } from "@/components/chat/ChatBubble";
import TrendingCollectionsChart from "@/components/sections/TrendingCollectionsChart";
import { StakingSection } from "@/components/sections/StakingSection";
import { NFTSortedList } from "@/components/collections/NFTSortedList";
import { useEffect } from "react";
const Index = () => {
  // Scroll to top when component mounts
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  return (
    <div
      className="min-h-screen flex flex-col bg-cover bg-center bg-no-repeat"
      style={{
        backgroundImage: "url('')",
        backgroundAttachment: "fixed",
      }}
    >
      <Navbar />
      <div className="flex-1 space-y-1">
        <Hero />
        <Spotlight />

        <div className="space-y-6 px-[16px]">
          <div className="flex items-center justify-between"></div>
          <NFTSortedList />
        </div>
        <UpcomingProjects />

        <StakingSection />
        <TrendingCollectionsChart />
      </div>
      <Footer />
      <ChatBubble />
    </div>
  );
};
export default Index;
