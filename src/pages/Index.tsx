import { Navbar } from "@/components/layout/navbar";
import { Hero } from "@/components/sections/hero";
import { Spotlight } from "@/components/sections/spotlight";
import { Explore } from "@/components/sections/explore";
import { UpcomingProjects } from "@/components/sections/upcoming-projects";
import { Footer } from "@/components/layout/footer";
import { ChatBubble } from "@/components/chat/ChatBubble";
import { useEffect } from "react";

const Index = () => {
  // Scroll to top when component mounts
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />
      <div className="flex-1">
        <Hero />
        <Spotlight />
         <UpcomingProjects />
        <Explore />
      </div>
      <Footer />
      <ChatBubble />
    </div>
  );
};

export default Index;
