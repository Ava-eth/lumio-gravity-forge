import { useState, useMemo } from "react";
import { useTopNFTs } from "@/hooks/useTopNFTs";
import { useAllMarketplaceListingsFast, useAllAuctionsFast } from "@/hooks/useAllMarketplaceListingsFast";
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
import { parseEther } from "viem";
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
  
  // ⚡ OPTIMIZED: Use fast database queries only (removed blockchain fallback hooks)
  const { data: listingsFast = [], isLoading: listingsFastLoading } = useAllMarketplaceListingsFast(100);
  const { data: auctionsFast = [], isLoading: auctionsFastLoading } = useAllAuctionsFast(50);
  
  const { placeBid: placeLumioAuctionBid, isPending: isLumioPending } = useMarketplace();
  const openMarketplace = useOpenMarketplace();

  const isLoading = topNFTsLoading || listingsFastLoading || auctionsFastLoading;

  // Combine top NFTs and marketplace listings (separate auctions from listings)
  const { allListings, allAuctions } = useMemo(() => {
    // Filter out NFTs from useTopNFTs that don't have images
    const displayNFTs = nfts?.length 
      ? nfts
          .filter((nft) => {
            const hasImage = nft.nft_image_url && nft.nft_image_url.trim() !== '';
            if (!hasImage) {
              console.warn('[NFTSortedList] Filtering out NFT without valid image:', {
                id: nft.nft_id,
                name: nft.nft_name,
                image_url: nft.nft_image_url,
                collection: nft.collection_address,
                token_id: nft.token_id
              });
            }
            return hasImage;
          })
          .map((nft, index) => ({ 
            ...nft, 
            sortOrder: index,
            listingTime: null as number | null,
          })) 
      : [];
    
    // ⚡ OPTIMIZED: Use fast database listings only (no blockchain fallback)
    // Filter out listings without images to prevent white cards
    const listingsFastAsNFTs = listingsFast
      .filter((listing) => {
        const hasImage = listing.nft_image_url && listing.nft_image_url.trim() !== '';
        if (!hasImage) {
          console.warn('[NFTSortedList] Filtering out listing without valid image:', {
            collection: listing.collection_address,
            token_id: listing.token_id,
            image_url: listing.nft_image_url,
            seller: listing.seller_address
          });
        }
        return hasImage;
      })
      .map((listing) => ({
        nft_id: `listing-fast-${listing.collection_address}-${listing.token_id}`,
        nft_name: listing.nft_name || `NFT #${listing.token_id}`,
        nft_image_url: listing.nft_image_url, // Guaranteed to exist due to filter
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
    
    // ⚡ OPTIMIZED: Use fast database auctions only (no blockchain fallback)
    // Filter out auctions without images to prevent white cards
    const auctionsFastFormatted = auctionsFast
      .filter((auction) => auction.nft_image_url) // Only include auctions with images
      .map((auction) => {
        // Parse price - database stores as string in G, convert to wei for consistent handling
        const priceInWei = BigInt(Math.floor(parseFloat(auction.price || '0') * 1e18));
        return {
          collection: auction.collection_address,
          tokenId: BigInt(auction.token_id),
          seller: auction.seller_address,
          minBid: priceInWei, // Starting bid in wei
          highestBid: priceInWei, // Current highest bid in wei
          highestBidder: auction.buyer_address || '0x0000000000000000000000000000000000000000',
          endTime: BigInt(Math.floor(new Date(auction.created_at).getTime() / 1000) + 86400), // 24h default
          metadata: {
            name: auction.nft_name || `NFT #${auction.token_id}`,
            image: auction.nft_image_url, // Guaranteed to exist due to filter
            description: auction.nft_description || "",
            attributes: auction.nft_attributes || [],
          },
          marketplace: auction.marketplace_name || 'openmarket',
          auctionId: auction.list_id || 0,
        };
      });
    
    // Deduplicate: combine listings and displayNFTs, prioritizing marketplace listings
    // Use Map to track unique collection_address + token_id combinations
    const uniqueNFTsMap = new Map<string, any>();
    
    // First add marketplace listings (higher priority - these have live price data)
    listingsFastAsNFTs.forEach((nft) => {
      const key = `${nft.collection_address.toLowerCase()}-${nft.token_id}`;
      uniqueNFTsMap.set(key, nft);
    });
    
    // Then add displayNFTs only if not already present
    displayNFTs.forEach((nft) => {
      const key = `${nft.collection_address?.toLowerCase()}-${nft.token_id}`;
      if (!uniqueNFTsMap.has(key)) {
        uniqueNFTsMap.set(key, nft);
      }
    });
    
    const combinedListings = Array.from(uniqueNFTsMap.values());
    
    console.log(`[NFTSortedList] Deduplication: ${listingsFastAsNFTs.length} listings + ${displayNFTs.length} display NFTs = ${combinedListings.length} unique NFTs`);
    
    return {
      allListings: combinedListings,
      allAuctions: auctionsFastFormatted,
    };
  }, [nfts, listingsFast, auctionsFast]);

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

  // Pagination calculations - filter out any items without images AFTER sorting
  const listingsWithImages = sortedListings.filter((nft: any) => {
    const hasValidImage = nft.nft_image_url && nft.nft_image_url.trim() !== '';
    if (!hasValidImage) {
      console.warn('[NFTSortedList] Post-sort filter: NFT has no valid image', {
        id: nft.nft_id,
        name: nft.nft_name,
        image: nft.nft_image_url,
        collection: nft.collection_address,
        token_id: nft.token_id
      });
    }
    return hasValidImage;
  });
  const totalPages = Math.ceil(listingsWithImages.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const paginatedListings = listingsWithImages.slice(startIndex, endIndex);
  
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
      // Scroll to the Explore NFTs section, not the page top
      const exploreSection = document.querySelector('[data-explore-nfts]');
      if (exploreSection) {
        exploreSection.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    }
  };

  const handlePrevPage = () => {
    if (currentPage > 1) {
      setCurrentPage((prev) => prev - 1);
      // Scroll to the Explore NFTs section, not the page top
      const exploreSection = document.querySelector('[data-explore-nfts]');
      if (exploreSection) {
        exploreSection.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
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
    <div className="space-y-6 w-full" data-explore-nfts>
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
              {paginatedListings.map((nft: any) => {
                // Extra safety check - skip if no image
                if (!nft.nft_image_url) {
                  console.warn('[NFTSortedList] Skipping NFT without image:', nft);
                  return null;
                }
                
                return (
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
                );
              })}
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
