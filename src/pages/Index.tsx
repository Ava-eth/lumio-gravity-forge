import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { useEffect, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useHomepageCollections } from "@/hooks/useHomepagePriority";
import { useGlobalCollectionStats } from "@/hooks/useGlobalCollectionStats";
import { useRecentListings } from "@/hooks/useRecentListings";
import { HeroCarousel, RecentListingsCarousel, FeaturedCollectionsGrid, TrendingCollectionsTable, HotCollectionsCarousel } from "@/components/homepage";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

const Index = () => {
  const location = useLocation();
  const navigate = useNavigate();
  
  // ⚡ Global stats sync - only runs on homepage
  useGlobalCollectionStats();
  
  // Collection data - now includes heroCollections with custom banners
  const { heroCollections: adminHeroCollections, heroSlides, statsCollections, newCollections, hotCollections, allCollections, isLoading: collectionsLoading } = useHomepageCollections();
  
  // Recent listings - sorted by listing time (most recent first)
  const { data: recentListingsData = [], isLoading: recentListingsLoading } = useRecentListings(20);
  
  // Hero carousel - uses admin-curated collections with custom banners, or falls back to hot/stats collections
  const heroCollectionsData = useMemo(() => {
    // Use admin-curated hero collections if available
    if (adminHeroCollections?.length) {
      return adminHeroCollections.map(col => ({
        collection_address: col.collection_address,
        collection_name: col.collection_name,
        collection_image: col.collection_image,
        banner_image: col.banner_image || col.collection_image,
        is_verified: col.is_verified,
        floor_price: col.floor_price,
        total_volume: col.total_volume,
        total_items: col.total_supply,
        listed_count: col.listed_count,
      }));
    }
    
    // Fallback to hot collections or top stats collections
    const source = hotCollections?.length ? hotCollections : (statsCollections || []).slice(0, 5);
    return source.map(col => ({
      collection_address: col.collection_address,
      collection_name: col.collection_name,
      collection_image: col.collection_image,
      banner_image: col.banner_image || col.collection_image, // Use dedicated banner if available
      is_verified: col.is_verified,
      floor_price: col.floor_price,
      total_volume: col.total_volume,
      total_items: col.total_supply,
      listed_count: col.listed_count,
    }));
  }, [adminHeroCollections, hotCollections, statsCollections]);

  // Featured collections - admin curated via new_priority
  const featuredCollections = useMemo(() => {
    // Use admin-curated newCollections if available, otherwise fall back to allCollections
    const source = newCollections?.length ? newCollections : (allCollections || []).slice(0, 8);
    return source.slice(0, 12).map(col => ({
      collection_address: col.collection_address,
      collection_name: col.collection_name,
      collection_image: col.collection_image,
      is_verified: col.is_verified,
      floor_price: col.floor_price,
      floor_change_24h: col.volume_change_24h || 0,
    }));
  }, [newCollections, allCollections]);

  // Trending collections for table - sorted by volume
  const trendingCollections = useMemo(() => {
    return (statsCollections || []).slice(0, 15).map(col => ({
      collection_address: col.collection_address,
      collection_name: col.collection_name,
      collection_image: col.collection_image,
      is_verified: col.is_verified,
      floor_price: col.floor_price,
      volume_1h: (col as any).volume_1h || 0,
      volume_24h: col.volume_24h,
      volume_7d: (col as any).volume_7d || 0,
      change_24h: col.volume_change_24h,
      change_7d: (col as any).volume_change_7d || 0,
      sales_1h: (col as any).sales_1h || 0,
      sales_24h: col.sales_24h,
      sales_7d: (col as any).sales_7d || 0,
      total_sales: (col as any).total_sales || 0,
      total_volume: col.total_volume,
      listed_count: col.listed_count,
      total_items: col.total_supply,
    }));
  }, [statsCollections]);

  // Hot collections for bottom carousel
  const hotCollectionsData = useMemo(() => {
    const source = hotCollections?.length ? hotCollections : (statsCollections || []).slice(0, 10);
    return source.map(col => ({
      collection_address: col.collection_address,
      collection_name: col.collection_name,
      collection_image: col.collection_image,
      is_verified: col.is_verified,
      floor_price: col.floor_price,
      volume_24h: col.volume_24h,
      total_supply: col.total_supply,
    }));
  }, [hotCollections, statsCollections]);

  // Handle hash scrolling
  useEffect(() => {
    if (location.hash) {
      const id = location.hash.substring(1);
      const element = document.getElementById(id);
      if (element) {
        element.scrollIntoView({ behavior: "smooth" });
      }
    } else {
      window.scrollTo(0, 0);
    }
  }, [location]);

  const isLoading = collectionsLoading || recentListingsLoading;

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="container mx-auto px-4 py-6">
          <HeroCarousel 
            slides={heroSlides?.length ? heroSlides : undefined}
            collections={heroSlides?.length ? undefined : heroCollectionsData}
            isLoading={isLoading}
          />
        </section>

        {/* Recent Listings */}
        <section className="container mx-auto px-4 py-6">
          <RecentListingsCarousel 
            listings={recentListingsData}
            isLoading={recentListingsLoading}
          />
        </section>

        {/* Featured Collections */}
        <section className="container mx-auto px-4 py-6">
          <FeaturedCollectionsGrid 
            collections={featuredCollections}
            isLoading={collectionsLoading}
          />
        </section>

        {/* Trending Collections Table */}
        <section className="container mx-auto px-4 py-6">
          <TrendingCollectionsTable 
            collections={trendingCollections}
            isLoading={collectionsLoading}
          />
          
          {/* View All Button */}
          <div className="flex justify-center mt-6">
            <Button
              variant="outline"
              onClick={() => navigate('/collections')}
              className="gap-2"
            >
              View All Collections
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </section>

        {/* Hot Collections Carousel */}
        <section className="container mx-auto px-4 py-6">
          <HotCollectionsCarousel 
            collections={hotCollectionsData}
            isLoading={collectionsLoading}
          />
        </section>
      </main>

      <Footer />
    </div>
  );
};
export default Index;
