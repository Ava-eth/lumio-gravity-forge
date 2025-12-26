import { Navbar } from "@/components/layout/navbar";
import { Spotlight } from "@/components/sections/spotlight";
import { FeaturedCarousel } from "@/components/sections/FeaturedCarousel";
import { Footer } from "@/components/layout/footer";
import TrendingCollectionsChart from "@/components/sections/TrendingCollectionsChart";
import { NFTSortedList } from "@/components/collections/NFTSortedList";
import { OnboardingDialog } from "@/components/onboarding/OnboardingDialog";
import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { useHomepageCollections } from "@/hooks/useHomepagePriority";
import { useGlobalCollectionStats } from "@/hooks/useGlobalCollectionStats";
import { Skeleton } from "@/components/ui/skeleton";

// Staggered loading delays (ms) - longer gaps for visible progressive effect
const LOAD_DELAYS = {
  spotlight: 0,         // Load immediately - hero section
  carousel: 200,        // Load after 200ms - carousels
  nftList: 600,         // Load after 600ms - main content
  trendingChart: 1000,  // Load after 1s - sidebar (depends on same data as carousel)
};

const Index = () => {
  const location = useLocation();
  
  // ⚡ Global stats sync - only runs on homepage (moved from App.tsx)
  // Has 1-hour localStorage cooldown to prevent excessive syncing
  useGlobalCollectionStats();
  
  // ⚡ OPTIMIZED: Single source of truth for all homepage collection data
  // This prevents duplicate useAllCollectionStats calls across components
  const { statsCollections, newCollections, hotCollections, isLoading: statsLoading } = useHomepageCollections();
  
  // Staggered loading state - sections load progressively for smooth UX
  const [sectionsReady, setSectionsReady] = useState({
    spotlight: false,
    carousel: false,
    nftList: false,
    trendingChart: false,
  });

  // Progressive section loading - creates smooth cascading effect
  useEffect(() => {
    const timers: NodeJS.Timeout[] = [];
    
    // Spotlight - immediate (hero section)
    timers.push(setTimeout(() => {
      setSectionsReady(prev => ({ ...prev, spotlight: true }));
    }, LOAD_DELAYS.spotlight));
    
    // Featured Carousel - short delay
    timers.push(setTimeout(() => {
      setSectionsReady(prev => ({ ...prev, carousel: true }));
    }, LOAD_DELAYS.carousel));
    
    // NFT List - medium delay
    timers.push(setTimeout(() => {
      setSectionsReady(prev => ({ ...prev, nftList: true }));
    }, LOAD_DELAYS.nftList));
    
    // Trending Chart - loads last (shares data with carousel)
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
        <div className={`transition-opacity duration-500 ${sectionsReady.spotlight ? 'opacity-100' : 'opacity-0'}`}>
          {sectionsReady.spotlight ? (
            <Spotlight />
          ) : (
            <div className="container px-3 sm:px-4 mx-auto py-8">
              <Skeleton className="h-64 w-full rounded-xl" />
            </div>
          )}
        </div>

        {/* Featured Carousel - Types, New, Hot, Top Sellers - loads second */}
        <div className={`transition-opacity duration-500 ${sectionsReady.carousel ? 'opacity-100' : 'opacity-0'}`}>
          {sectionsReady.carousel ? (
            <FeaturedCarousel 
              newCollections={newCollections}
              hotCollections={hotCollections}
              isLoading={statsLoading}
            />
          ) : (
            <div className="container px-3 sm:px-4 mx-auto space-y-6">
              <Skeleton className="h-24 w-full rounded-xl" />
              <Skeleton className="h-40 w-full rounded-xl" />
            </div>
          )}
        </div>

        {/* Two-column layout: Explore NFTs + Collection Stats */}
        <div className="container px-3 sm:px-4 mx-auto pb-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-5 lg:gap-6">
            {/* Left: Explore NFTs - loads third */}
            <div className={`md:col-span-2 order-2 md:order-1 transition-opacity duration-500 ${sectionsReady.nftList ? 'opacity-100' : 'opacity-0'}`}>
              {sectionsReady.nftList ? (
                <NFTSortedList />
              ) : (
                <div className="space-y-4">
                  <Skeleton className="h-8 w-48" />
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                    {[...Array(6)].map((_, i) => (
                      <Skeleton key={i} className="h-48 rounded-xl" />
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Right: Collection Statistics - loads last, uses shared data */}
            <div className={`md:col-span-1 order-1 md:order-2 transition-opacity duration-500 ${sectionsReady.trendingChart ? 'opacity-100' : 'opacity-0'}`}>
              {sectionsReady.trendingChart ? (
                <TrendingCollectionsChart 
                  statsCollections={statsCollections} 
                  isLoading={statsLoading} 
                />
              ) : (
                <div className="space-y-4">
                  <Skeleton className="h-8 w-48" />
                  <Skeleton className="h-96 rounded-xl" />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
};
export default Index;
