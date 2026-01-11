import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { OnboardingDialog } from "@/components/onboarding/OnboardingDialog";
import { useEffect, useState, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useHomepageCollections } from "@/hooks/useHomepagePriority";
import { useGlobalCollectionStats } from "@/hooks/useGlobalCollectionStats";
import { useAllMarketplaceListingsFast } from "@/hooks/useAllMarketplaceListingsFast";
import { useOpenMarketListings } from "@/hooks/useOpenMarketListings";
import { HeroCarousel, RecentListingsCarousel, FeaturedCollectionsGrid, TrendingCollectionsTable, HotCollectionsCarousel } from "@/components/homepage";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

const Index = () => {
  const location = useLocation();
  const navigate = useNavigate();
  
  // ⚡ Global stats sync - only runs on homepage
  useGlobalCollectionStats();
  
  // Collection data
  const { statsCollections, newCollections, hotCollections, allCollections, isLoading: collectionsLoading } = useHomepageCollections();
  
  // Recent listings from marketplace
  const { data: lumioListings = [], isLoading: lumioListingsLoading } = useAllMarketplaceListingsFast(20);
  const { listings: openMarketListings = [], loading: openMarketLoading } = useOpenMarketListings();

  // Hero carousel - featured/hot collections
  const heroCollections = useMemo(() => {
    // Use hot collections for hero, or fall back to top stats collections
    const source = hotCollections?.length ? hotCollections : (statsCollections || []).slice(0, 5);
    return source.map(col => ({
      collection_address: col.collection_address,
      collection_name: col.collection_name,
      collection_image: col.collection_image,
      banner_image: col.collection_image, // Use collection image as banner if no dedicated banner
      is_verified: col.is_verified,
      floor_price: col.floor_price,
      total_volume: col.total_volume,
      total_items: col.total_supply,
      listed_count: col.listed_count,
    }));
  }, [hotCollections, statsCollections]);

  // Recent listings for carousel
  const recentListings = useMemo(() => {
    // Combine Lumio and Open Market listings
    const lumio = lumioListings.map(listing => ({
      collection_address: listing.collection_address,
      token_id: String(listing.token_id),
      nft_name: listing.nft_name || `#${listing.token_id}`,
      nft_image: listing.nft_image_url || '',
      collection_name: listing.collection_name || 'Unknown Collection',
      price: Number(listing.price) || 0,
      is_verified: listing.is_verified,
    }));

    const openMarket = openMarketListings
      .filter(listing => listing.isActive && listing.image)
      .slice(0, 10)
      .map(listing => ({
        collection_address: listing.token,
        token_id: String(listing.tokenId),
        nft_name: listing.name || `#${listing.tokenId}`,
        nft_image: listing.image || '',
        collection_name: listing.collectionName || 'Unknown Collection',
        price: Number(listing.pricePerUnit) / 1e18 || 0,
        is_verified: listing.verified,
      }));

    // Merge and sort by most recent (just interleave for now)
    return [...lumio, ...openMarket].slice(0, 20);
  }, [lumioListings, openMarketListings]);

  // Featured collections - new collections or curated
  const featuredCollections = useMemo(() => {
    const source = newCollections?.length ? newCollections : (allCollections || []).slice(0, 4);
    return source.slice(0, 4).map(col => ({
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
      volume_24h: col.volume_24h,
      change_24h: col.volume_change_24h,
      sales_24h: col.sales_24h,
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

  const isLoading = collectionsLoading || lumioListingsLoading || openMarketLoading;

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      <OnboardingDialog />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="container mx-auto px-4 py-6">
          <HeroCarousel 
            collections={heroCollections}
            isLoading={isLoading}
          />
        </section>

        {/* Recent Listings */}
        <section className="container mx-auto px-4 py-6">
          <RecentListingsCarousel 
            listings={recentListings}
            isLoading={lumioListingsLoading || openMarketLoading}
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
