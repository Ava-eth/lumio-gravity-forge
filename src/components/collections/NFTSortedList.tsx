import { useState, useMemo } from "react";
import { useTopNFTs } from "@/hooks/useTopNFTs";
import { useAllMarketplaceListings } from "@/hooks/useAllMarketplaceListings";
import { useAllMarketplaceListingsFast, useAllAuctionsFast } from "@/hooks/useAllMarketplaceListingsFast";
import { useOpenMarketListings } from "@/hooks/useOpenMarketListings";
import { useOpenMarketAuctions } from "@/hooks/useOpenMarketAuctions";
import { useMarketplace } from "@/hooks/useMarketplace";
import { useOpenMarketplace } from "@/hooks/useOpenMarketplace";
import { useNFTMetrics } from "@/hooks/useNFTMetrics";
import { NFTCard } from "@/components/ui/nft-card";
import { AuctionCardWithTimer } from "./AuctionCardWithTimer";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Grid, List, ChevronRight, ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatEther, parseEther } from "viem";
import { Clock } from "lucide-react";
import { useAuctionTimer } from "@/hooks/useAuctionTimer";
import { AuctionListItem } from "./AuctionListItem";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel";

type SortOption = "most_liked" | "most_viewed" | "most_bought" | "recent";
type ViewMode = "grid" | "list";

const ITEMS_PER_PAGE = 20; // 5 rows × 4 columns on desktop (increased from 12)

const sortOptions: {
  value: SortOption;
  label: string;
}[] = [
  {
    value: "recent",
    label: "Most Recent",
  },
  {
    value: "most_liked",
    label: "Most Liked",
  },
  {
    value: "most_viewed",
    label: "Most Viewed",
  },
  {
    value: "most_bought",
    label: "Most Bought",
  },
];

export function NFTSortedList() {
  const [sortBy, setSortBy] = useState<SortOption>("recent");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [currentPage, setCurrentPage] = useState(1);
  const [bidDialogOpen, setBidDialogOpen] = useState(false);
  const [selectedAuction, setSelectedAuction] = useState<any>(null);
  const [bidAmount, setBidAmount] = useState("");
  
  const { data: nfts, isLoading: topNFTsLoading } = useTopNFTs(sortBy, 50);
  
  // ⚡ OPTIMIZED: Use fast database queries instead of blockchain loops
  const { data: listingsFast = [], isLoading: listingsFastLoading } = useAllMarketplaceListingsFast(100);
  const { data: auctionsFast = [], isLoading: auctionsFastLoading } = useAllAuctionsFast(50);
  
  // Keep old hooks as fallback (can be removed after testing)
  const { listings, auctions, loading: listingsLoading } = useAllMarketplaceListings();
  const { listings: openMarketListings, loading: openMarketLoading } = useOpenMarketListings();
  const { auctions: openMarketAuctions, loading: openAuctionsLoading } = useOpenMarketAuctions();
  const { placeBid: placeLumioAuctionBid, isPending: isLumioPending } = useMarketplace();
  const openMarketplace = useOpenMarketplace();

  const isLoading = topNFTsLoading || listingsFastLoading || auctionsFastLoading;

  // Combine top NFTs and marketplace listings (separate auctions from listings)
  const { allListings, allAuctions } = useMemo(() => {
    const displayNFTs = nfts?.length ? nfts.map((nft, index) => ({ 
      ...nft, 
      sortOrder: index,
      listingTime: null as number | null,
    })) : [];
    
    // ⚡ OPTIMIZED: Use fast database listings
    const listingsFastAsNFTs = listingsFast.map((listing) => ({
      nft_id: `listing-fast-${listing.collection_address}-${listing.token_id}`,
      nft_name: listing.nft_name || `NFT #${listing.token_id}`,
      nft_image_url: listing.nft_image_url || "",
      creator_display_name: `${listing.seller_address.slice(0, 6)}...${listing.seller_address.slice(-4)}`,
      creator_wallet: listing.seller_address,
      price: listing.price,
      is_listed: true,
      metric_value: 0,
      collection_address: listing.collection_address,
      token_id: listing.token_id,
      seller: listing.seller_address,
      isMarketplaceListing: true,
      marketplace: listing.marketplace_name || 'openmarket',
      listId: listing.list_id,
      listingTime: new Date(listing.created_at).getTime(),
    }));
    
    // Fallback to old listings if fast query returns nothing
    const listingsAsNFTs = listings.map((listing) => ({
      nft_id: `listing-${listing.collection}-${listing.tokenId.toString()}`,
      nft_name: listing.metadata?.name || `NFT #${listing.tokenId.toString()}`,
      nft_image_url: listing.metadata?.image || "",
      creator_display_name: `${listing.seller.slice(0, 6)}...${listing.seller.slice(-4)}`,
      creator_wallet: listing.seller,
      price: formatEther(listing.price),
      is_listed: true,
      metric_value: 0,
      collection_address: listing.collection,
      token_id: listing.tokenId,
      seller: listing.seller,
      isMarketplaceListing: true,
      marketplace: 'lumio' as const,
      listingTime: Date.now(), // Use current time as proxy for listing time
    }));
    
    // Open Marketplace fixed-price listings
    const openMarketListingsAsNFTs = openMarketListings
      .filter(l => l.isActive)
      .map((listing) => ({
        nft_id: `openmarket-${listing.token}-${listing.tokenId}`,
        nft_name: listing.name || `NFT #${listing.tokenId}`,
        nft_image_url: listing.image || "",
        creator_display_name: `${listing.seller.slice(0, 6)}...${listing.seller.slice(-4)}`,
        creator_wallet: listing.seller,
        price: formatEther(BigInt(listing.pricePerUnit)),
        is_listed: true,
        metric_value: 0,
        collection_address: listing.token,
        token_id: BigInt(listing.tokenId),
        seller: listing.seller,
        isMarketplaceListing: true,
        marketplace: 'openmarket' as const,
        listId: listing.listId,
        listingTime: Date.now(),
      }));
    
    // ⚡ OPTIMIZED: Use fast database auctions
    const auctionsFastFormatted = auctionsFast.map((auction) => ({
      collection: auction.collection_address,
      tokenId: BigInt(auction.token_id),
      seller: auction.seller_address,
      minBid: BigInt(auction.price || '0'),
      highestBid: BigInt(auction.price || '0'),
      highestBidder: auction.buyer_address || '0x0000000000000000000000000000000000000000',
      endTime: BigInt(Math.floor(new Date(auction.created_at).getTime() / 1000) + 86400), // 24h default
      metadata: {
        name: auction.nft_name || `NFT #${auction.token_id}`,
        image: auction.nft_image_url || "",
        description: auction.nft_description || "",
        attributes: auction.nft_attributes || [],
      },
      marketplace: auction.marketplace_name || 'openmarket',
      auctionId: auction.list_id || 0,
    }));
    
    // Main Marketplace auctions - normalize to auction card format
    const mainAuctions = auctions.map((auction) => ({
      ...auction,
      metadata: auction.metadata || { name: `NFT #${auction.tokenId.toString()}`, image: "" },
      marketplace: 'lumio' as const,
    }));
    
    // Open Marketplace auctions - normalize to auction card format
    const openAuctions = openMarketAuctions
      .filter(a => a.isActive)
      .map((auction) => ({
        collection: auction.token,
        token: auction.token,
        tokenId: BigInt(auction.tokenId),
        seller: auction.seller,
        startingPrice: BigInt(auction.minBid),  // Map OpenMarket's minBid to V2's startingPrice
        highestBid: BigInt(auction.highestBid),
        highestBidder: auction.highestBidder,
        endTime: BigInt(auction.endTime),
        metadata: {
          name: auction.name || `NFT #${auction.tokenId}`,
          image: auction.image || "",
          description: "",
        },
        marketplace: 'openmarket' as const,
        auctionId: auction.auctionId,
      }));
    
    // Combine all listings - prefer marketplace listings, only use displayNFTs as fallback
    // DON'T mix displayNFTs (from old nfts table) with marketplace listings (from nft_metadata)
    // as they can have different/outdated data for the same NFT
    let combinedListings;
    if (listingsFast.length > 0) {
      // Fast marketplace listings - already has all data from nft_metadata
      combinedListings = listingsFastAsNFTs;
    } else if (listingsAsNFTs.length > 0 || openMarketListingsAsNFTs.length > 0) {
      // Fallback to blockchain listings
      combinedListings = [...listingsAsNFTs, ...openMarketListingsAsNFTs];
    } else {
      // No marketplace listings - show top NFTs as fallback
      combinedListings = displayNFTs;
    }
    
    // Combine all auctions - prefer fast data when available
    const combinedAuctions = auctionsFast.length > 0
      ? auctionsFastFormatted
      : [...mainAuctions, ...openAuctions];
    
    return {
      allListings: combinedListings,
      allAuctions: combinedAuctions,
    };
  }, [nfts, listingsFast, auctionsFast, listings, auctions, openMarketListings, openMarketAuctions]);

  // Fetch real-time metrics for all NFTs
  const nftAddresses = useMemo(() => 
    allListings.map((nft: any) => ({
      collection_address: nft.collection_address || nft.collection,
      token_id: nft.token_id || nft.tokenId || 0,
    })),
    [allListings]
  );
  
  const { data: metricsData } = useNFTMetrics(nftAddresses);

  // Combine listings with metrics and sort
  const sortedListings = useMemo(() => {
    if (!metricsData) return allListings;

    // Create a map for quick metric lookups
    const metricsMap = new Map(
      metricsData.map(m => [`${m.collection_address}-${m.token_id}`, m])
    );

    // Attach metrics to each listing
    const listingsWithMetrics = allListings.map((listing: any) => {
      const collectionAddr = listing.collection_address || listing.collection || '';
      const tokenId = listing.token_id || listing.tokenId || 0;
      const key = `${collectionAddr}-${tokenId.toString()}`;
      const metrics = metricsMap.get(key);
      return {
        ...listing,
        likes: metrics?.likes || 0,
        views: metrics?.views || 0,
      };
    });

    // Sort based on selected option
    let sorted = [...listingsWithMetrics];
    
    switch (sortBy) {
      case 'recent':
        // Most recent listings first - sort by listingTime descending
        sorted.sort((a: any, b: any) => {
          // If both have listing times, sort by that
          if (a.listingTime && b.listingTime) {
            return b.listingTime - a.listingTime;
          }
          // Listings without time go to the end
          if (a.listingTime) return -1;
          if (b.listingTime) return 1;
          return 0;
        });
        break;
        
      case 'most_liked':
        // Sort by real-time likes count descending
        sorted.sort((a: any, b: any) => b.likes - a.likes);
        break;
        
      case 'most_viewed':
        // Sort by real-time views count descending
        sorted.sort((a: any, b: any) => b.views - a.views);
        break;
        
      case 'most_bought':
        // Sort by purchases/metric_value descending (keep original for now)
        sorted.sort((a: any, b: any) => {
          const aValue = a.metric_value || 0;
          const bValue = b.metric_value || 0;
          return bValue - aValue;
        });
        break;
        
      default:
        // Keep original order
        break;
    }
    
    return sorted;
  }, [allListings, metricsData, sortBy]);

  const hasAuctions = allAuctions.length > 0;

  // Pagination calculations
  const totalPages = Math.ceil(sortedListings.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const paginatedListings = sortedListings.slice(startIndex, endIndex);
  
  // Bid handlers
  const handleBidClick = (auction: any) => {
    setSelectedAuction(auction);
    setBidDialogOpen(true);
  };

  const handlePlaceBid = async () => {
    if (!selectedAuction || !bidAmount) return;

    try {
      if (selectedAuction.marketplace === 'lumio') {
        await placeLumioAuctionBid(
          selectedAuction.collection,
          selectedAuction.tokenId,
          parseEther(bidAmount)
        );
      } else if (selectedAuction.marketplace === 'openmarket') {
        await openMarketplace.placeBid(
          selectedAuction.auctionId,
          parseEther(bidAmount)
        );
      }
      setBidDialogOpen(false);
      setSelectedAuction(null);
      setBidAmount("");
    } catch (error) {
      console.error("Error placing bid:", error);
    }
  };

  const handleNextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage((prev) => prev + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handlePrevPage = () => {
    if (currentPage > 1) {
      setCurrentPage((prev) => prev - 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  // Reset to page 1 when sort changes
  const handleSortChange = (value: SortOption) => {
    setSortBy(value);
    setCurrentPage(1);
  };

  if (isLoading) {
    return (
      <div className="space-y-6 w-full">
        {" "}
        {/* Added container here */}
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-foreground">All NFTs</h2>
          <div className="flex items-center gap-4">
            <Skeleton className="h-full w-full" />
            <Skeleton className="h-full w-full" />
          </div>
        </div>
        {/* --- 1. UPDATED GRID COLS FOR SKELETON --- */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {Array.from({
            length: 12, // Adjusted skeleton count for 4-column layout
          }).map((_, i) => (
            <Skeleton key={i} className="h-80 w-full rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  return (
    // Removed container and px-4 to align with parent grid
    <div className="space-y-6 w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <h2 className="text-xl sm:text-2xl font-bold text-foreground drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">Explore NFTs</h2>
        <div className="flex items-center gap-2 sm:gap-4">
          <Select value={sortBy} onValueChange={handleSortChange}>
            <SelectTrigger className="w-32 sm:w-40 h-9 text-xs sm:text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {sortOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="flex rounded-lg border">
            <button
              className={cn(
                "px-2 sm:px-3 py-1.5 rounded-l-lg transition-colors",
                viewMode === "grid"
                  ? "bg-foreground text-background"
                  : "hover:bg-muted/50 text-foreground"
              )}
              onClick={() => setViewMode("grid")}
            >
              <Grid className="h-4 w-4" />
            </button>
            <button
              className={cn(
                "px-2 sm:px-3 py-1.5 rounded-r-lg transition-colors",
                viewMode === "list"
                  ? "bg-foreground text-background"
                  : "hover:bg-muted/50 text-foreground"
              )}
              onClick={() => setViewMode("list")}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {!allListings?.length && !hasAuctions ? (
        <div className="text-center py-12">
          <p className="text-muted-foreground">No NFTs found</p>
        </div>
      ) : (
        <>
          {/* Paginated Listings */}
          {paginatedListings.length > 0 && (
            <div
              className={
                viewMode === "grid"
                  ? "grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-5 lg:gap-6"
                  : "space-y-3 sm:space-y-4"
              }
            >
              {paginatedListings.map((nft: any) => (
                <div key={nft.nft_id} className={viewMode === "list" ? "w-full" : ""}>
                  <NFTCard
                    id={nft.nft_id}
                    name={nft.nft_name}
                    image={nft.nft_image_url}
                    creator={nft.creator_display_name || nft.creator_wallet}
                    price={nft.price}
                    isListed={nft.is_listed}
                    variant={viewMode === "list" ? "horizontal" : "default"}
                    showMetric={!nft.isMarketplaceListing}
                    metricValue={nft.metric_value}
                    metricType={sortBy}
                    collectionAddress={nft.collection_address}
                    tokenId={nft.token_id}
                    seller={nft.seller}
                    isMarketplaceListing={nft.isMarketplaceListing}
                    marketplace={nft.marketplace}
                    listId={nft.listId}
                    currency={nft.isMarketplaceListing ? "G" : undefined}
                  />
                </div>
              ))}
            </div>
          )}

          {/* Auctions */}
          {hasAuctions && (
            <div className="mt-8">
              <h3 className="text-xl font-bold text-foreground mb-6 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">Active Auctions</h3>
              <Carousel
                opts={{
                  align: "start",
                  loop: true,
                }}
                className="w-full"
              >
                <CarouselContent className="-ml-4">
                  {allAuctions.map((auction) => (
                    <CarouselItem key={auction.marketplace === 'openmarket' 
                      ? `openauction-${auction.auctionId}` 
                      : `auction-${auction.collection}-${auction.tokenId.toString()}`
                    } className="pl-4 md:basis-1/2 lg:basis-1/3 xl:basis-1/4">
                      <div className="bg-background/40 backdrop-blur-md rounded-lg p-1 border border-border/20">
                        <AuctionCardWithTimer
                          auction={auction}
                          onBidClick={handleBidClick}
                          bidDialogOpen={bidDialogOpen}
                          selectedAuction={selectedAuction}
                          setBidDialogOpen={setBidDialogOpen}
                          setSelectedAuction={setSelectedAuction}
                          bidAmount={bidAmount}
                          setBidAmount={setBidAmount}
                          handlePlaceBid={handlePlaceBid}
                          isPending={isLumioPending || openMarketplace.isPending}
                        />
                      </div>
                    </CarouselItem>
                  ))}
                </CarouselContent>
                <CarouselPrevious className="left-0 bg-background/60 backdrop-blur-sm border-border/40 hover:bg-background/80" />
                <CarouselNext className="right-0 bg-background/60 backdrop-blur-sm border-border/40 hover:bg-background/80" />
              </Carousel>
            </div>
          )}

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 md:gap-4 mt-8">
              <Button
                variant="outline"
                size="sm"
                onClick={handlePrevPage}
                disabled={currentPage === 1}
                className="gap-1 md:gap-2 text-xs md:text-sm px-2 md:px-4 shadow-md"
              >
                <ChevronLeft className="w-3 h-3 md:w-4 md:h-4" />
                <span className="hidden sm:inline">Previous</span>
              </Button>
              
              <div className="flex items-center gap-2">
                <span className="text-xs md:text-sm text-muted-foreground">
                  <span className="font-semibold text-foreground">{currentPage}</span>
                  <span className="hidden sm:inline"> of </span>
                  <span className="sm:hidden">/</span>
                  <span className="font-semibold text-foreground">{totalPages}</span>
                </span>
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={handleNextPage}
                disabled={currentPage === totalPages}
                className="gap-1 md:gap-2 text-xs md:text-sm px-2 md:px-4 shadow-md"
              >
                <span className="hidden sm:inline">Next</span>
                <ChevronRight className="w-3 h-3 md:w-4 md:h-4" />
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
