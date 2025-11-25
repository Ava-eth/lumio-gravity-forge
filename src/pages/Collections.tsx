import { useEffect, useState } from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { HorizontalNFTGrid } from "@/components/collections/HorizontalNFTGrid";
import { useAllMarketplaceListings } from "@/hooks/useAllMarketplaceListings";
import { useOpenMarketListings } from "@/hooks/useOpenMarketListings";
import { useOpenMarketAuctions } from "@/hooks/useOpenMarketAuctions";
import { formatEther } from "viem";
import { Button } from "@/components/ui/button";
import { Gavel, ShoppingCart, Clock } from "lucide-react";
import { useAuctionTimer } from "@/hooks/useAuctionTimer";
import { AuctionCardWithTimer } from "@/components/collections/AuctionCardWithTimer";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useMarketplace } from "@/hooks/useMarketplace";
import { useOpenMarketplace } from "@/hooks/useOpenMarketplace";
import { parseEther } from "viem";
import { toast } from "sonner";
import { ShimmerGrid } from "@/components/ui/shimmer-card";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel";

const Collections = () => {
  const { listings, auctions, loading } = useAllMarketplaceListings();
  const { listings: openMarketListings, loading: openMarketLoading } = useOpenMarketListings();
  const { auctions: openMarketAuctions, loading: openAuctionsLoading } = useOpenMarketAuctions();
  const marketplace = useMarketplace();
  const openMarketplace = useOpenMarketplace();
  
  // Combine listings from both marketplaces
  const combinedListings = [
    ...listings,
    ...openMarketListings
      .filter(listing => listing.isActive)
      .map(listing => ({
        collection: listing.token,
        tokenId: BigInt(listing.tokenId),
        seller: listing.seller,
        price: BigInt(listing.pricePerUnit),
        metadata: {
          name: listing.name || '',
          image: listing.image || '',
          description: '',
          attributes: []
        },
        collectionName: listing.collectionName,
        verified: listing.verified,
        isPrivate: listing.isPrivate,
        allowedBuyer: listing.allowedBuyer || '',
      }))
  ];
  
  // Combine auctions from both marketplaces
  const combinedAuctions = [
    ...auctions.map(a => ({ ...a, marketplace: 'lumio' as const })),
    ...openMarketAuctions
      .filter(auction => auction.isActive)
      .map(auction => ({
        collection: auction.token,
        tokenId: BigInt(auction.tokenId),
        seller: auction.seller,
        minBid: BigInt(auction.minBid),
        highestBid: BigInt(auction.highestBid),
        highestBidder: auction.highestBidder,
        endTime: BigInt(auction.endTime),
        metadata: {
          name: auction.name || '',
          image: auction.image || '',
          description: '',
          attributes: []
        },
        collectionName: auction.collectionName,
        verified: auction.verified,
        marketplace: 'openmarket' as const,
        auctionId: auction.auctionId,
      }))
  ];
  
  const isLoadingAll = loading || openMarketLoading || openAuctionsLoading;
  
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

      // Use the appropriate marketplace based on where the auction is listed
      if (selectedAuction.marketplace === 'openmarket') {
        await openMarketplace.placeBid(
          BigInt(selectedAuction.auctionId),
          bidInWei
        );
      } else {
        await marketplace.placeBid(
          selectedAuction.collection,
          selectedAuction.tokenId,
          bidInWei
        );
      }
      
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

  const hasListedNFTs = !isLoadingAll && combinedListings.length > 0;
  const hasAuctions = !isLoadingAll && combinedAuctions.length > 0;

  // ==============================
  // 🧱 UI
  // ==============================
  return (
    <div
      className="min-h-screen flex flex-col
                 bg-[url('https://imgur.com/2EkoEgp.png')] 
                 bg-cover bg-center bg-fixed bg-no-repeat"
    >
      <Navbar />

      <main className="container mx-auto px-4 py-12 space-y-12 flex-1">
        {/* Header */}
        <div className="text-center space-y-4">
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-foreground drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">Explore Collections</h1>
          <p className="text-base lg:text-lg text-muted-foreground max-w-2xl mx-auto px-4 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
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
          <h2 className="text-xl font-semibold text-foreground flex items-center gap-2 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
            <ShoppingCart className="w-5 h-5" />
            Buy Now Listings
          </h2>

          {isLoadingAll ? (
            <ShimmerGrid count={8} variant="nft" columns={4} />
          ) : hasListedNFTs ? (
            <Carousel
              opts={{
                align: "start",
                loop: true,
              }}
              className="w-full"
            >
              <CarouselContent className="-ml-4">
                {combinedListings.map((listing) => (
                  <CarouselItem 
                    key={`${listing.collection}-${listing.tokenId.toString()}`}
                    className="pl-4 md:basis-1/2 lg:basis-1/3 xl:basis-1/4"
                  >
                    <div className="border border-border rounded-2xl overflow-hidden hover:shadow-lg transition-transform transform hover:scale-[1.02] bg-card">
                      <img 
                        src={listing.metadata?.image || '/placeholder.svg'} 
                        alt={listing.metadata?.name || `NFT #${listing.tokenId.toString()}`} 
                        className="w-full h-56 object-cover" 
                      />
                      <div className="p-6 space-y-2">
                        <h3 className="font-bold text-lg truncate">
                          {listing.metadata?.name}
                        </h3>
                        <p className="text-sm text-muted-foreground truncate">
                          {listing.metadata?.description}
                        </p>
                        <p className="text-sm font-semibold text-primary">
                          {formatEther(listing.price)} G
                        </p>
                      </div>
                    </div>
                  </CarouselItem>
                ))}
              </CarouselContent>
              <CarouselPrevious className="left-0 bg-background/60 backdrop-blur-sm border-white/20 hover:bg-background/80" />
              <CarouselNext className="right-0 bg-background/60 backdrop-blur-sm border-white/20 hover:bg-background/80" />
            </Carousel>
          ) : (
            <p className="text-center text-muted-foreground">No NFTs listed for sale yet.</p>
          )}
        </div>

        {/* Auctions */}
        <div className="space-y-6">
          <h2 className="text-xl font-semibold text-foreground flex items-center gap-2 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
            <Gavel className="w-5 h-5" />
            Active Auctions
          </h2>

          {loading ? (
            <ShimmerGrid count={6} variant="auction" columns={4} />
          ) : hasAuctions ? (
            <Carousel
              opts={{
                align: "start",
                loop: true,
              }}
              className="w-full"
            >
              <CarouselContent className="-ml-4">
                {combinedAuctions.map((auction) => (
                  <CarouselItem
                    key={`${auction.marketplace}-${auction.collection}-${auction.tokenId.toString()}`}
                    className="pl-4 md:basis-1/2 lg:basis-1/3 xl:basis-1/4"
                  >
                    <AuctionCardWithTimer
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
                      isPending={marketplace.isPending || openMarketplace.isPending}
                    />
                  </CarouselItem>
                ))}
              </CarouselContent>
              <CarouselPrevious className="left-0 bg-background/60 backdrop-blur-sm border-white/20 hover:bg-background/80" />
              <CarouselNext className="right-0 bg-background/60 backdrop-blur-sm border-white/20 hover:bg-background/80" />
            </Carousel>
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
