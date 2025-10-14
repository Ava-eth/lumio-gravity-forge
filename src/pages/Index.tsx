import { Navbar } from "@/components/layout/navbar";
import { Hero } from "@/components/sections/hero";
import { Spotlight } from "@/components/sections/spotlight";
import { UpcomingProjects } from "@/components/sections/upcoming-projects";
import { Footer } from "@/components/layout/footer";
import { ChatBubble } from "@/components/chat/ChatBubble";
import { TrendingCollectionsChart } from "@/components/sections/TrendingCollectionsChart";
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
        backgroundImage: "url('https://imgur.com/daFyY2L.png')",
        backgroundAttachment: "fixed", // 👈 Keeps the image fixed
      }}
    >
      <Navbar />
      <div className="flex-1">
        <Hero />
        <Spotlight />
        <UpcomingProjects />
        <TrendingCollectionsChart />
      </div>
      <Footer />
      <ChatBubble />
    </div>
  );
};

export default Index;
