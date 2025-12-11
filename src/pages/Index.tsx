import { Navbar } from "@/components/layout/navbar";
import { Spotlight } from "@/components/sections/spotlight";
import { FeaturedCarousel } from "@/components/sections/FeaturedCarousel";
import { UpcomingProjects } from "@/components/sections/upcoming-projects-enhanced";
import { Footer } from "@/components/layout/footer";
import TrendingCollectionsChart from "@/components/sections/TrendingCollectionsChart";
import { NFTSortedList } from "@/components/collections/NFTSortedList";
import { OnboardingDialog } from "@/components/onboarding/OnboardingDialog";
import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

// Staggered loading delays (ms) - each section loads after the previous
const LOAD_DELAYS = {
  spotlight: 0,        // Load immediately
  carousel: 100,       // Load after 100ms
  nftList: 300,        // Load after 300ms  
  trendingChart: 500,  // Load after 500ms
};

const Index = () => {
  const location = useLocation();
  
  // Staggered loading state - sections load progressively
  const [sectionsReady, setSectionsReady] = useState({
    spotlight: false,
    carousel: false,
    nftList: false,
    trendingChart: false,
  });

  // Progressive section loading - prevents API overload
  useEffect(() => {
    const timers: NodeJS.Timeout[] = [];
    
    // Spotlight - immediate
    timers.push(setTimeout(() => {
      setSectionsReady(prev => ({ ...prev, spotlight: true }));
    }, LOAD_DELAYS.spotlight));
    
    // Featured Carousel - slight delay
    timers.push(setTimeout(() => {
      setSectionsReady(prev => ({ ...prev, carousel: true }));
    }, LOAD_DELAYS.carousel));
    
    // NFT List - medium delay
    timers.push(setTimeout(() => {
      setSectionsReady(prev => ({ ...prev, nftList: true }));
    }, LOAD_DELAYS.nftList));
    
    // Trending Chart - last to load
    timers.push(setTimeout(() => {
      setSectionsReady(prev => ({ ...prev, trendingChart: true }));
    }, LOAD_DELAYS.trendingChart));

    return () => timers.forEach(t => clearTimeout(t));
  }, []);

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
      className="min-h-screen flex flex-col bg-background bg-gradient-hero"
      style={{ backgroundAttachment: 'fixed' }}
    >
      <Navbar />

      {/* Onboarding Dialog for new users */}
      <OnboardingDialog />

      <div className="flex-1 space-y-4 md:space-y-6">
        {/* Spotlight - loads first */}
        <div className={`transition-opacity duration-300 ${sectionsReady.spotlight ? 'opacity-100' : 'opacity-0'}`}>
          {sectionsReady.spotlight && <Spotlight />}
        </div>

        {/* Featured Carousel - Types, New, Hot, Top Sellers - loads second */}
        <div className={`transition-opacity duration-300 ${sectionsReady.carousel ? 'opacity-100' : 'opacity-0'}`}>
          {sectionsReady.carousel && <FeaturedCarousel />}
        </div>

        {/* Two-column layout: Explore NFTs + Collection Stats */}
        <div className="container px-3 sm:px-4 mx-auto pb-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-5 lg:gap-6">
            {/* Left: Explore NFTs - loads third */}
            <div className={`md:col-span-2 order-2 md:order-1 transition-opacity duration-300 ${sectionsReady.nftList ? 'opacity-100' : 'opacity-0'}`}>
              {sectionsReady.nftList && <NFTSortedList />}
            </div>

            {/* Right: Collection Statistics - loads last */}
            <div className={`md:col-span-1 order-1 md:order-2 transition-opacity duration-300 ${sectionsReady.trendingChart ? 'opacity-100' : 'opacity-0'}`}>
              {sectionsReady.trendingChart && <TrendingCollectionsChart />}
            </div>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
};
export default Index;
