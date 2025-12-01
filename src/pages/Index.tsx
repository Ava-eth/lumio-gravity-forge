import { Navbar } from "@/components/layout/navbar";
import { Spotlight } from "@/components/sections/spotlight";
import { FeaturedCarousel } from "@/components/sections/FeaturedCarousel";
import { UpcomingProjects } from "@/components/sections/upcoming-projects-enhanced";
import { Footer } from "@/components/layout/footer";
import TrendingCollectionsChart from "@/components/sections/TrendingCollectionsChart";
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
                 bg-[url('')] 
                 bg-cover bg-center bg-fixed bg-no-repeat"
    >
      <Navbar />

      {/* Onboarding Dialog for new users */}
      <OnboardingDialog />

      <div className="flex-1 space-y-4 md:space-y-6">
        <Spotlight />

        {/* Featured Carousel - Types, New, Hot, Top Sellers */}
        <FeaturedCarousel />

        {/* Two-column layout: Explore NFTs + Collection Stats */}
        <div className="container px-3 sm:px-4 mx-auto pb-6">
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 md:gap-6">
            {/* Left: Explore NFTs (2 columns on xl screens) */}
            <div className="xl:col-span-2 order-1">
              <NFTSortedList />
            </div>

            {/* Right: Collection Statistics - shows below on mobile/tablet, beside on xl */}
            <div className="xl:col-span-1 order-2">
              <TrendingCollectionsChart />
            </div>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
};
export default Index;
