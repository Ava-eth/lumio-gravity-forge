import { useEffect, useState } from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { HorizontalNFTGrid } from "@/components/collections/HorizontalNFTGrid";
import { useAllMarketplaceListings } from "@/hooks/useAllMarketplaceListings";
import { useAllMarketplaceListingsFast, useAllAuctionsFast } from "@/hooks/useAllMarketplaceListingsFast";
import { useOpenMarketListings } from "@/hooks/useOpenMarketListings";
import { useOpenMarketAuctions } from "@/hooks/useOpenMarketAuctions";
import { useAllCollectionStats } from "@/hooks/useAllCollectionStats";
import { formatEther } from "viem";
import { Button } from "@/components/ui/button";
import { Gavel, ShoppingCart, Clock, TrendingUp } from "lucide-react";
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
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";
const Collections = () => {
  const navigate = useNavigate();
  
  // ⚡ OPTIMIZED: Use fast database queries
  const { data: listingsFast = [], isLoading: listingsFastLoading } = useAllMarketplaceListingsFast(100);
  const { data: auctionsFast = [], isLoading: auctionsFastLoading } = useAllAuctionsFast(50);
  
  // Keep old hooks as fallback
  const {
    listings,
    auctions,
    loading
  } = useAllMarketplaceListings();
  const {
    listings: openMarketListings,
    loading: openMarketLoading
  } = useOpenMarketListings();
  const {
    auctions: openMarketAuctions,
    loading: openAuctionsLoading
  } = useOpenMarketAuctions();
  const { data: allCollections, isLoading: collectionsLoading } = useAllCollectionStats();
  const marketplace = useMarketplace();
  const openMarketplace = useOpenMarketplace();

  // ⚡ OPTIMIZED: Combine listings - prefer fast data when available
  const combinedListings = listingsFast.length > 0 
    ? listingsFast.map(listing => ({
        collection: listing.collection_address,
        tokenId: BigInt(listing.token_id),
        seller: listing.seller_address,
        price: BigInt(listing.price || '0'),
        metadata: {
          name: listing.nft_name || '',
          image: listing.nft_image_url || '',
          description: listing.nft_description || '',
          attributes: listing.nft_attributes || []
        },
        collectionName: listing.nft_name || '',
        verified: false,
        isPrivate: false,
        allowedBuyer: listing.buyer_address || ''
      }))
    : [...listings, ...openMarketListings.filter(listing => listing.isActive).map(listing => ({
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
        allowedBuyer: listing.allowedBuyer || ''
      }))];

  // ⚡ OPTIMIZED: Combine auctions - prefer fast data when available
  const combinedAuctions = auctionsFast.length > 0
    ? auctionsFast.map(auction => ({
        collection: auction.collection_address,
        tokenId: BigInt(auction.token_id),
        seller: auction.seller_address,
        minBid: BigInt(auction.price || '0'),
        highestBid: BigInt(auction.price || '0'),
        highestBidder: auction.buyer_address || '0x0000000000000000000000000000000000000000',
        endTime: BigInt(Math.floor(new Date(auction.created_at).getTime() / 1000) + 86400),
        metadata: {
          name: auction.nft_name || '',
          image: auction.nft_image_url || '',
          description: auction.nft_description || '',
          attributes: auction.nft_attributes || []
        },
        collectionName: auction.nft_name || '',
        verified: false,
        marketplace: auction.marketplace_name || 'openmarket',
        auctionId: auction.list_id || 0
      }))
    : [...auctions.map(a => ({
        ...a,
        marketplace: 'lumio' as const
      })), ...openMarketAuctions.filter(auction => auction.isActive).map(auction => ({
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
        auctionId: auction.auctionId
      }))];
  
  const isLoadingAll = listingsFastLoading || auctionsFastLoading;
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
      const minBidRequired = selectedAuction.highestBid > 0n ? selectedAuction.highestBid : selectedAuction.minBid;
      if (bidInWei <= minBidRequired) {
        toast.error(`Bid must be higher than ${formatEther(minBidRequired)} G`);
        return;
      }

      // Use the appropriate marketplace based on where the auction is listed
      if (selectedAuction.marketplace === 'openmarket') {
        await openMarketplace.placeBid(BigInt(selectedAuction.auctionId), bidInWei);
      } else {
        await marketplace.placeBid(selectedAuction.collection, selectedAuction.tokenId, bidInWei);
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
  return <div className="min-h-screen flex flex-col
                 bg-[url('https://imgur.com/2EkoEgp.png')] 
                 bg-cover bg-center bg-fixed bg-no-repeat">
      <Navbar />

      <main className="container mx-auto px-4 py-12 space-y-12 flex-1">
        {/* Header */}
        <div className="text-center space-y-4">
          
          
        </div>

        {/* Horizontal categories */}
        <HorizontalNFTGrid title={<span className="flex items-center gap-2">
              <img src="https://imgur.com/TZws6Z9.png" alt="Logo" className="w-10 h-10 object-contain" />
              Top Pick NFTs
            </span>} metricType="most_liked" />

        <HorizontalNFTGrid title={<span className="flex items-center gap-2">
              <img src="https://imgur.com/nLKYjxu.png" alt="Logo" className="w-10 h-10 object-contain" />
              Trending NFTs
            </span>} metricType="most_viewed" />

        <HorizontalNFTGrid title={<span className="flex items-center gap-2">
              <img src="https://imgur.com/kJNmSey.png" alt="Logo" className="w-10 h-10 object-contain" />
              Best Sellers
            </span>} metricType="most_bought" />

        {/* Listed NFTs */}
        <div className="space-y-6">
          <h2 className="text-xl font-semibold text-foreground flex items-center gap-2 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
            <ShoppingCart className="w-5 h-5" />
            Buy Now Listings
          </h2>

          {isLoadingAll ? <ShimmerGrid count={8} variant="nft" columns={4} /> : hasListedNFTs ? <Carousel opts={{
          align: "start",
          loop: true
        }} className="w-full">
              <CarouselContent className="-ml-4">
                {combinedListings.map(listing => <CarouselItem key={`${listing.collection}-${listing.tokenId.toString()}`} className="pl-4 md:basis-1/2 lg:basis-1/3 xl:basis-1/4">
                    <div className="border border-border rounded-2xl overflow-hidden hover:shadow-lg transition-transform transform hover:scale-[1.02] bg-card">
                      <img src={listing.metadata?.image || '/placeholder.svg'} alt={listing.metadata?.name || `NFT #${listing.tokenId.toString()}`} className="w-full h-56 object-cover" />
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
                  </CarouselItem>)}
              </CarouselContent>
              <CarouselPrevious className="left-0 bg-background/60 backdrop-blur-sm border-white/20 hover:bg-background/80" />
              <CarouselNext className="right-0 bg-background/60 backdrop-blur-sm border-white/20 hover:bg-background/80" />
            </Carousel> : <p className="text-center text-muted-foreground">No NFTs listed for sale yet.</p>}
        </div>

        {/* Auctions */}
        <div className="space-y-6">
          <h2 className="text-xl font-semibold text-foreground flex items-center gap-2 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
            <Gavel className="w-5 h-5" />
            Active Auctions
          </h2>

          {loading ? <ShimmerGrid count={6} variant="auction" columns={4} /> : hasAuctions ? <Carousel opts={{
          align: "start",
          loop: true
        }} className="w-full">
              <CarouselContent className="-ml-4">
                {combinedAuctions.map(auction => <CarouselItem key={`${auction.marketplace}-${auction.collection}-${auction.tokenId.toString()}`} className="pl-4 md:basis-1/2 lg:basis-1/3 xl:basis-1/4">
                    <AuctionCardWithTimer auction={auction} onBidClick={auction => {
                setSelectedAuction(auction);
                setBidDialogOpen(true);
              }} bidDialogOpen={bidDialogOpen} selectedAuction={selectedAuction} setBidDialogOpen={setBidDialogOpen} setSelectedAuction={setSelectedAuction} bidAmount={bidAmount} setBidAmount={setBidAmount} handlePlaceBid={handlePlaceBid} isPending={marketplace.isPending || openMarketplace.isPending} />
                  </CarouselItem>)}
              </CarouselContent>
              <CarouselPrevious className="left-0 bg-background/60 backdrop-blur-sm border-white/20 hover:bg-background/80" />
              <CarouselNext className="right-0 bg-background/60 backdrop-blur-sm border-white/20 hover:bg-background/80" />
            </Carousel> : <p className="text-center text-muted-foreground">No active auctions yet.</p>}
        </div>

        {/* Popular Collections */}
        <div className="space-y-6">
          <h2 className="text-xl font-semibold text-foreground flex items-center gap-2 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
            <TrendingUp className="w-5 h-5" />
            Popular Collections
          </h2>

          {collectionsLoading ? <ShimmerGrid count={8} variant="nft" columns={4} /> : allCollections && allCollections.length > 0 ? <Carousel opts={{
          align: "start",
          loop: true
        }} className="w-full">
              <CarouselContent className="-ml-4">
                {allCollections.map(collection => <CarouselItem key={collection.collection_address} className="pl-4 md:basis-1/2 lg:basis-1/3 xl:basis-1/4">
                    <div onClick={() => navigate(`/collection/${collection.collection_address}`)} className="border border-border rounded-2xl overflow-hidden hover:shadow-lg transition-transform transform hover:scale-[1.02] bg-card cursor-pointer">
                      {collection.collection_image ? <img src={collection.collection_image} alt={collection.collection_name} className="w-full h-56 object-cover" /> : <div className="w-full h-56 bg-primary/20 flex items-center justify-center">
                          <TrendingUp className="w-12 h-12 text-muted-foreground" />
                        </div>}
                      <div className="p-6 space-y-2">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-bold text-lg truncate flex-1">
                            {collection.collection_name}
                          </h3>
                          {collection.is_verified && <img src="https://imgur.com/2OGgRaf.png" alt="Verified Collection" className="h-5 w-5 shrink-0" />}
                          {'collection_type' in collection && collection.collection_type === 'external' && <Badge variant="outline" className="text-[8px] px-1.5 py-0 h-4 border-blue-500/30 bg-blue-500/10 text-blue-400">
                              Gravity
                            </Badge>}
                        </div>
                        <div className="flex justify-between items-center text-sm">
                          <span className="text-muted-foreground">Floor Price:</span>
                          <span className="font-semibold text-primary">
                            {typeof collection.floor_price === "number" && collection.floor_price > 0 ? `${collection.floor_price.toFixed(2)} G` : "—"}
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-sm">
                          <span className="text-muted-foreground">Total Supply:</span>
                          <span className="font-semibold">{collection.total_supply || 0}</span>
                        </div>
                      </div>
                    </div>
                  </CarouselItem>)}
              </CarouselContent>
              <CarouselPrevious className="left-0 bg-background/60 backdrop-blur-sm border-white/20 hover:bg-background/80" />
              <CarouselNext className="right-0 bg-background/60 backdrop-blur-sm border-white/20 hover:bg-background/80" />
            </Carousel> : <p className="text-center text-muted-foreground">No collections found.</p>}
        </div>
      </main>

      <Footer />
    </div>;
};
export default Collections;