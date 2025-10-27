import { useEffect, useState } from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { HorizontalNFTGrid } from "@/components/collections/HorizontalNFTGrid";
import { useAllMarketplaceListings } from "@/hooks/useAllMarketplaceListings";
import { formatEther } from "viem";
import { Button } from "@/components/ui/button";
import { Gavel, ShoppingCart, Clock } from "lucide-react";
import { useAuctionTimer } from "@/hooks/useAuctionTimer";
import { AuctionCardWithTimer } from "@/components/collections/AuctionCardWithTimer";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useMarketplace } from "@/hooks/useMarketplace";
import { parseEther } from "viem";
import { toast } from "sonner";

const Collections = () => {
  const { listings, auctions, loading } = useAllMarketplaceListings();
  const marketplace = useMarketplace();
  
  const [selectedAuction, setSelectedAuction] = useState<any>(null);
  const [bidAmount, setBidAmount] = useState("");
  const [bidDialogOpen, setBidDialogOpen] = useState(false);

  const handlePlaceBid = async () => {
    if (!selectedAuction || !bidAmount) {
      toast.error("Please enter a bid amount");
      return;
    }

    try {
      const bidInWei = parseEther(bidAmount);
      const minBidRequired = selectedAuction.highestBid > 0n 
        ? selectedAuction.highestBid 
        : selectedAuction.minBid;

      if (bidInWei <= minBidRequired) {
        toast.error(`Bid must be higher than ${formatEther(minBidRequired)} G`);
        return;
      }

      await marketplace.placeBid(
        selectedAuction.collection,
        selectedAuction.tokenId,
        bidInWei
      );
      
      toast.success("Bid placed successfully!");
      setBidDialogOpen(false);
      setBidAmount("");
      setSelectedAuction(null);
    } catch (error: any) {
      console.error("Bid error:", error);
    }
  };

  // Scroll to top on mount
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const hasListedNFTs = !loading && listings.length > 0;
  const hasAuctions = !loading && auctions.length > 0;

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
          <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
            <ShoppingCart className="w-5 h-5" />
            Buy Now Listings
          </h2>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="border border-border rounded-2xl overflow-hidden bg-card">
                  <div className="w-full h-56 bg-muted animate-pulse" />
                  <div className="p-4 space-y-2">
                    <div className="h-5 bg-muted animate-pulse rounded" />
                    <div className="h-4 bg-muted animate-pulse rounded w-3/4" />
                    <div className="h-4 bg-muted animate-pulse rounded w-1/2" />
                  </div>
                </div>
              ))}
            </div>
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

        {/* Auctions */}
        <div className="space-y-6">
          <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
            <Gavel className="w-5 h-5" />
            Active Auctions
          </h2>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="border border-border rounded-2xl overflow-hidden bg-card">
                  <div className="w-full h-56 bg-muted animate-pulse" />
                  <div className="p-4 space-y-2">
                    <div className="h-5 bg-muted animate-pulse rounded" />
                    <div className="h-4 bg-muted animate-pulse rounded w-3/4" />
                    <div className="h-4 bg-muted animate-pulse rounded w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : hasAuctions ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {auctions.map((auction) => (
                <AuctionCardWithTimer
                  key={`${auction.collection}-${auction.tokenId.toString()}`}
                  auction={auction}
                  onBidClick={(auction) => {
                    setSelectedAuction(auction);
                    setBidDialogOpen(true);
                  }}
                  bidDialogOpen={bidDialogOpen}
                  selectedAuction={selectedAuction}
                  setBidDialogOpen={setBidDialogOpen}
                  setSelectedAuction={setSelectedAuction}
                  bidAmount={bidAmount}
                  setBidAmount={setBidAmount}
                  handlePlaceBid={handlePlaceBid}
                  isPending={marketplace.isPending}
                />
              ))}
            </div>
          ) : (
            <p className="text-center text-muted-foreground">No active auctions yet.</p>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default Collections;
