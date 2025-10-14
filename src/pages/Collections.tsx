import { useEffect } from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { HorizontalNFTGrid } from "@/components/collections/HorizontalNFTGrid";
import { NFTSortedList } from "@/components/collections/NFTSortedList";
import { useMarketplaceNFTs } from "@/hooks/useMarketplaceNFTs";

const Collections = () => {
  const { nfts, loading } = useMarketplaceNFTs();
  
  // Scroll to top when component mounts
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  
  // Check if there are any listed NFTs
  const hasListedNFTs = !loading && nfts.length > 0 && nfts.some(nft => nft.active);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />
      
      <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 lg:space-y-12 flex-1">
        {/* Header */}
        <div className="text-center space-y-4">
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-foreground">Explore Collections</h1>
          <p className="text-base lg:text-lg text-muted-foreground max-w-2xl mx-auto px-4">
            Discover amazing NFTs from talented creators around the world
          </p>
        </div>

        {/* Top Picks Horizontal Scroll */}
        <HorizontalNFTGrid 
          title={
            <span className="flex items-center gap-2">
              <img 
                src="https://imgur.com/TZws6Z9.png" 
                alt="Logo" 
                className="w-10 h-10 object-contain" 
              />
              Top Pick NFTs
            </span>
          } 
          metricType="most_liked" 
        />
        
        {/* Trending Horizontal Scroll */}
        <HorizontalNFTGrid 
          title={
            <span className="flex items-center gap-2">
              <img 
                src="https://imgur.com/nLKYjxu.png" 
                alt="Logo" 
                className="w-10 h-10 object-contain" 
              />
              Trending NFTs
            </span>
          } 
          metricType="most_viewed" 
        />
        
        {/* Best Sellers Horizontal Scroll */}
        <HorizontalNFTGrid 
          title={
            <span className="flex items-center gap-2">
              <img 
                src="https://imgur.com/kJNmSey.png" 
                alt="Logo" 
                className="w-10 h-10 object-contain" 
              />
              Best Sellers
            </span>
          } 
          metricType="most_bought" 
        />

        {/* Explore Section - Only show when NFTs are listed */}
        {hasListedNFTs && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-foreground">Explore Marketplace</h2>
            </div>
            <NFTSortedList />
          </div>
        )}

      </main>
      
      <Footer />
    </div>
  );
};

export default Collections;
