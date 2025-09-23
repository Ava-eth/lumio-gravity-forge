import { Navbar } from "@/components/layout/navbar";
import { Hero } from "@/components/sections/hero";
import { Explore } from "@/components/sections/explore";
import { UpcomingProjects } from "@/components/sections/upcoming-projects";
import { Footer } from "@/components/layout/footer";

const Index = () => {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <Hero />
      <Explore />
      <UpcomingProjects />
      <Footer />
    </div>
  );
};

export default Index;
