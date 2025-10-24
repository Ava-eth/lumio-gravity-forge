import { useEffect } from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { HorizontalNFTGrid } from "@/components/collections/HorizontalNFTGrid";
import { useAllMarketplaceListings } from "@/hooks/useAllMarketplaceListings";
import { formatEther } from "viem";

const Collections = () => {
  const { listings, loading } = useAllMarketplaceListings();

  // Scroll to top on mount
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const hasListedNFTs = !loading && listings.length > 0;

  // ==============================
  // 🧱 UI
  // ==============================
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />

      <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 lg:space-y-12 flex-1">
        {/* Header */}
        <div className="text-center space-y-4">
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-foreground">Explore Collections</h1>
          <p className="text-base lg:text-lg text-muted-foreground max-w-2xl mx-auto px-4">
            Discover amazing NFTs from talented creators around the world.
          </p>
        </div>

        {/* Horizontal categories */}
        <HorizontalNFTGrid
          title={
            <span className="flex items-center gap-2">
              <img src="https://imgur.com/TZws6Z9.png" alt="Logo" className="w-10 h-10 object-contain" />
              Top Pick NFTs
            </span>
          }
          metricType="most_liked"
        />

        <HorizontalNFTGrid
          title={
            <span className="flex items-center gap-2">
              <img src="https://imgur.com/nLKYjxu.png" alt="Logo" className="w-10 h-10 object-contain" />
              Trending NFTs
            </span>
          }
          metricType="most_viewed"
        />

        <HorizontalNFTGrid
          title={
            <span className="flex items-center gap-2">
              <img src="https://imgur.com/kJNmSey.png" alt="Logo" className="w-10 h-10 object-contain" />
              Best Sellers
            </span>
          }
          metricType="most_bought"
        />

        {/* Listed NFTs */}
        <div className="space-y-6">
          <h2 className="text-xl font-semibold text-foreground">Explore All Listed NFTs</h2>

          {loading ? (
            <p className="text-center text-muted-foreground">Loading NFTs...</p>
          ) : hasListedNFTs ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {listings.map((listing) => (
                <div
                  key={`${listing.collection}-${listing.tokenId.toString()}`}
                  className="border border-border rounded-2xl overflow-hidden hover:shadow-lg transition-transform transform hover:scale-[1.02] bg-card"
                >
                  <img 
                    src={listing.metadata?.image || '/placeholder.svg'} 
                    alt={listing.metadata?.name || `NFT #${listing.tokenId.toString()}`} 
                    className="w-full h-56 object-cover" 
                  />
                  <div className="p-4 space-y-2">
                    <h3 className="font-bold text-lg truncate">
                      {listing.metadata?.name || `NFT #${listing.tokenId.toString()}`}
                    </h3>
                    <p className="text-sm text-muted-foreground truncate">
                      {listing.metadata?.description || 'No description'}
                    </p>
                    <p className="text-sm font-semibold text-primary">
                      {formatEther(listing.price)} G
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-center text-muted-foreground">No NFTs listed for sale yet.</p>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default Collections;
