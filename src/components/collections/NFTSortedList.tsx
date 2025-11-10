import { useState, useMemo } from "react";
import { useTopNFTs } from "@/hooks/useTopNFTs";
import { useAllMarketplaceListings } from "@/hooks/useAllMarketplaceListings";
import { useOpenMarketListings } from "@/hooks/useOpenMarketListings";
import { useOpenMarketAuctions } from "@/hooks/useOpenMarketAuctions";
import { NFTCard } from "@/components/ui/nft-card";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Grid, List, ChevronRight, ChevronLeft } from "lucide-react";
import { formatEther } from "viem";
import { Clock } from "lucide-react";
import { useAuctionTimer } from "@/hooks/useAuctionTimer";
import { AuctionListItem } from "./AuctionListItem";

type SortOption = "most_liked" | "most_viewed" | "most_bought" | "recent";
type ViewMode = "grid" | "list";

const ITEMS_PER_PAGE = 15; // 3 rows × 5 columns on desktop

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
  const { data: nfts, isLoading: topNFTsLoading } = useTopNFTs(sortBy, 50);
  const { listings, auctions, loading: listingsLoading } = useAllMarketplaceListings();
  const { listings: openMarketListings, loading: openMarketLoading } = useOpenMarketListings();
  const { auctions: openMarketAuctions, loading: openAuctionsLoading } = useOpenMarketAuctions();

  const isLoading = topNFTsLoading || listingsLoading || openMarketLoading || openAuctionsLoading;

  // Combine top NFTs and marketplace listings
  const allNFTs = useMemo(() => {
    const displayNFTs = nfts?.length ? nfts : [];
    
    // Main Marketplace fixed-price listings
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
    }));
    
    // Main Marketplace auctions
    const auctionsAsNFTs = auctions.map((auction) => ({
      nft_id: `auction-${auction.collection}-${auction.tokenId.toString()}`,
      nft_name: auction.metadata?.name || `NFT #${auction.tokenId.toString()}`,
      nft_image_url: auction.metadata?.image || "",
      creator_display_name: `${auction.seller.slice(0, 6)}...${auction.seller.slice(-4)}`,
      creator_wallet: auction.seller,
      price: formatEther(auction.highestBid > 0n ? auction.highestBid : auction.minBid),
      is_listed: true,
      metric_value: 0,
      collection_address: auction.collection,
      token_id: auction.tokenId,
      seller: auction.seller,
      isMarketplaceListing: true,
      isAuction: true,
      marketplace: 'lumio' as const,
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
      }));
    
    // Open Marketplace auctions
    const openMarketAuctionsAsNFTs = openMarketAuctions
      .filter(a => a.isActive)
      .map((auction) => ({
        nft_id: `openauction-${auction.token}-${auction.tokenId}`,
        nft_name: auction.name || `NFT #${auction.tokenId}`,
        nft_image_url: auction.image || "",
        creator_display_name: `${auction.seller.slice(0, 6)}...${auction.seller.slice(-4)}`,
        creator_wallet: auction.seller,
        price: formatEther(BigInt(auction.highestBid !== '0' ? auction.highestBid : auction.minBid)),
        is_listed: true,
        metric_value: 0,
        collection_address: auction.token,
        token_id: BigInt(auction.tokenId),
        seller: auction.seller,
        isMarketplaceListing: true,
        isAuction: true,
        marketplace: 'openmarket' as const,
      }));
    
    return [...displayNFTs, ...listingsAsNFTs, ...auctionsAsNFTs, ...openMarketListingsAsNFTs, ...openMarketAuctionsAsNFTs];
  }, [nfts, listings, auctions, openMarketListings, openMarketAuctions]);

  const hasAuctions = auctions.length > 0;

  // Pagination calculations
  const totalPages = Math.ceil(allNFTs.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const currentNFTs = allNFTs.slice(startIndex, endIndex);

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
      <div className="space-y-6 container mx-auto px-6 py-12">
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
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 md:gap-6">
          {Array.from({
            length: 15, // Adjusted skeleton count for 5-column layout
          }).map((_, i) => (
            <Skeleton key={i} className="h-80 w-full rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  return (
    // Added container here to constrain content while section is full-width
    <div className="space-y-6 w-full container px-4 py-12">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-foreground">Explore</h2>
        <div className="flex items-center gap-4">
          <Select value={sortBy} onValueChange={handleSortChange}>
            <SelectTrigger className="w-40">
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
            <Button
              variant={viewMode === "grid" ? "default" : "ghost"}
              size="sm"
              onClick={() => setViewMode("grid")}
              className="rounded-r-none"
            >
              <Grid className="h-4 w-4" />
            </Button>
            <Button
              variant={viewMode === "list" ? "default" : "ghost"}
              size="sm"
              onClick={() => setViewMode("list")}
              className="rounded-l-none"
            >
              <List className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {!allNFTs?.length && !hasAuctions ? (
        <div className="text-center py-12">
          <p className="text-muted-foreground">No NFTs found</p>
        </div>
      ) : (
        <>
          {/* Paginated NFTs */}
          {currentNFTs.length > 0 && (
            <div
              className={
                viewMode === "grid"
                  ? "grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 md:gap-6"
                  : "space-y-4"
              }
            >
              {currentNFTs.map((nft: any) => (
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
                    currency={nft.isMarketplaceListing ? "G" : undefined}
                  />
                </div>
              ))}
            </div>
          )}

          {/* Auctions */}
          {hasAuctions && currentPage === 1 && (
            <div className="mt-8">
              <h3 className="text-xl font-bold text-foreground mb-4">Active Auctions</h3>
              <div
                className={
                  viewMode === "grid"
                    ? "grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 md:gap-6"
                    : "space-y-4"
                }
              >
                {auctions.slice(0, ITEMS_PER_PAGE).map((auction) => (
                  <AuctionListItem
                    key={`auction-${auction.collection}-${auction.tokenId.toString()}`}
                    auction={auction}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-4 mt-8">
              <Button
                variant="outline"
                size="lg"
                onClick={handlePrevPage}
                disabled={currentPage === 1}
                className="gap-2"
              >
                <ChevronLeft className="w-4 h-4" />
                Previous
              </Button>
              
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">
                  Page <span className="font-semibold text-foreground">{currentPage}</span> of{" "}
                  <span className="font-semibold text-foreground">{totalPages}</span>
                </span>
              </div>

              <Button
                variant="outline"
                size="lg"
                onClick={handleNextPage}
                disabled={currentPage === totalPages}
                className="gap-2"
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
