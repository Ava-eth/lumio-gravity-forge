import { useState, useMemo } from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { NFTMarketplaceCard } from "@/components/ui/nft-marketplace-card";
import { AuctionCard } from "@/components/ui/auction-card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Grid, List, ShoppingCart, Gavel } from "lucide-react";
import { useAllMarketplaceListingsOptimized } from "@/hooks/useAllMarketplaceListingsOptimized";
import { useOpenMarketListings } from "@/hooks/useOpenMarketListings";
import { useMarketplace } from "@/hooks/useMarketplace";
import { formatEther, parseEther } from "viem";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { MarketplaceAuctionCard } from "@/components/marketplace/MarketplaceAuctionCard";
import { ShimmerGrid } from "@/components/ui/shimmer-card";
import { useClientPagination, LoadMoreTrigger } from "@/hooks/useClientPagination";

export default function Marketplace() {
  const [sortBy, setSortBy] = useState("recent");
  const [viewMode, setViewMode] = useState("grid");
  const [activeTab, setActiveTab] = useState<"all" | "listings" | "auctions">("all");
  const [selectedAuction, setSelectedAuction] = useState<any>(null);
  const [bidAmount, setBidAmount] = useState("");
  const [bidDialogOpen, setBidDialogOpen] = useState(false);
  
  // Fetch from both marketplaces
  const { listings, auctions, loading, isRefreshing, refresh } = useAllMarketplaceListingsOptimized();
  const { listings: openMarketListings, loading: openMarketLoading } = useOpenMarketListings();
  
  // Combine listings from both marketplaces
  const combinedListings = useMemo(() => [
    ...listings.map(listing => ({ ...listing, marketplace: 'lumio' })),
    ...openMarketListings
      .filter(listing => listing.isActive)
      .map(listing => ({
        marketplace: 'openmarket',
        collection: listing.token,
        tokenId: BigInt(listing.tokenId),
        seller: listing.seller,
        price: BigInt(listing.pricePerUnit),
        name: listing.name,
        image: listing.image,
        collectionName: listing.collectionName,
        verified: listing.verified,
        isPrivate: listing.isPrivate,
        allowedBuyer: listing.allowedBuyer || '',
        metadata: { 
          name: listing.name || '', 
          image: listing.image || '',
          description: '',
          attributes: []
        },
      }))
  ], [listings, openMarketListings]);

  // Client-side pagination for listings and auctions
  const { visibleItems: paginatedListings, hasMore: hasMoreListings, loadMoreRef: listingsLoadMoreRef } = useClientPagination({
    items: combinedListings,
    pageSize: 20,
  });

  const { visibleItems: paginatedAuctions, hasMore: hasMoreAuctions, loadMoreRef: auctionsLoadMoreRef } = useClientPagination({
    items: auctions,
    pageSize: 20,
  });
  
  const isLoadingAll = loading || openMarketLoading;
  const marketplace = useMarketplace();

  const handlePlaceBid = async () => {
    if (!selectedAuction || !bidAmount) {
      toast.error("Please enter a bid amount");
      return;
    }

    // Check if auction is private and user is allowed
    if (selectedAuction.isPrivate && selectedAuction.allowedBidder) {
      // This check is redundant since filtered auctions shouldn't show up
      // but adding as extra safety
      toast.error("This is a private auction");
      return;
    }

    try {
      const bidInWei = parseEther(bidAmount);
      // V2 uses startingPrice instead of minBid
      const minBidRequired = selectedAuction.highestBid > 0n 
        ? selectedAuction.highestBid 
        : selectedAuction.startingPrice;

      if (bidInWei <= minBidRequired) {
        toast.error(`Bid must be higher than ${formatEther(minBidRequired)} G`);
        return;
      }

      await marketplace.placeBid(
        selectedAuction.collection,
        selectedAuction.tokenId,
        bidInWei
      );
      
      toast.success("Bid placed successfully! Marketplace will update automatically.");
      setBidDialogOpen(false);
      setBidAmount("");
      setSelectedAuction(null);
    } catch (error: any) {
      console.error("Bid error:", error);
    }
  };

  const handleSort = (value: string) => {
    setSortBy(value);
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      
      <main className="flex-1 container mx-auto px-4 py-12">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-8">
          <div>
            <h1 className="text-4xl font-bold mb-2">
              NFT{" "}
              <span className="bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
                Marketplace
              </span>
            </h1>
            <p className="text-muted-foreground">
              Discover, buy, and sell NFTs on Gravity Chain
            </p>
          </div>

          {/* Filters */}
          <div className="flex items-center gap-4 mt-4 lg:mt-0">
            <Button
              onClick={refresh}
              disabled={isRefreshing}
              variant="outline"
            >
              {isRefreshing ? "Syncing..." : "Sync from Blockchain"}
            </Button>
            <Select value={sortBy} onValueChange={handleSort}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="recent">Recently Listed</SelectItem>
                <SelectItem value="price-low">Price: Low to High</SelectItem>
                <SelectItem value="price-high">Price: High to Low</SelectItem>
              </SelectContent>
            </Select>

            <div className="flex border border-border rounded-lg p-1">
              <Button
                variant={viewMode === "grid" ? "secondary" : "ghost"}
                size="sm"
                className="p-2"
                onClick={() => setViewMode("grid")}
              >
                <Grid className="w-4 h-4" />
              </Button>
              <Button
                variant={viewMode === "list" ? "secondary" : "ghost"}
                size="sm"
                className="p-2"
                onClick={() => setViewMode("list")}
              >
                <List className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6">
          <button
            className={cn(
              "inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium transition-colors",
              activeTab === "all"
                ? "bg-foreground text-background"
                : "bg-transparent border border-border hover:bg-muted/50 text-foreground"
            )}
            onClick={() => setActiveTab("all")}
          >
            All Items ({listings.length + auctions.length})
          </button>
          <button
            className={cn(
              "inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium transition-colors",
              activeTab === "listings"
                ? "bg-foreground text-background"
                : "bg-transparent border border-border hover:bg-muted/50 text-foreground"
            )}
            onClick={() => setActiveTab("listings")}
          >
            <ShoppingCart className="w-4 h-4" />
            Buy Now ({listings.length})
          </button>
          <button
            className={cn(
              "inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium transition-colors",
              activeTab === "auctions"
                ? "bg-foreground text-background"
                : "bg-transparent border border-border hover:bg-muted/50 text-foreground"
            )}
            onClick={() => setActiveTab("auctions")}
          >
            <Gavel className="w-4 h-4" />
            Auctions ({auctions.length})
          </button>
        </div>

        {/* Auto-sync indicator */}
        <div className="flex items-center justify-between mb-4">
          <p className="text-sm text-muted-foreground">
            {loading ? "Loading marketplace..." : `${listings.length + auctions.length} items • Auto-syncing with blockchain`}
          </p>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
            <span>Live sync active</span>
          </div>
        </div>

        {/* Content */}
        {isLoadingAll ? (
          <ShimmerGrid count={8} variant="nft" columns={4} />
        ) : (combinedListings.length > 0 || auctions.length > 0) ? (
          <>
            <div className={viewMode === "grid" 
              ? "grid grid-cols-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4" 
              : "flex flex-col gap-3 max-w-4xl mx-auto"
            }>
              {/* Show listings */}
              {(activeTab === "all" || activeTab === "listings") && paginatedListings.map((listing: any) => (
                <NFTMarketplaceCard 
                  key={`listing-${listing.marketplace}-${listing.collection}-${listing.tokenId}`}
                  listing={{
                    collection: listing.collection,
                    tokenId: listing.tokenId,
                    seller: listing.seller,
                    price: listing.price,
                    active: true,
                    isPrivate: listing.isPrivate,
                    allowedBuyer: listing.allowedBuyer,
                    chainId: listing.chainId,
                    currency: listing.currency,
                  } as any}
                  collectionAddress={listing.collection}
                  metadata={listing.metadata}
                />
              ))}
              
              {/* Show auctions */}
              {(activeTab === "all" || activeTab === "auctions") && paginatedAuctions.map((auction) => (
                <MarketplaceAuctionCard
                  key={`auction-${auction.collection}-${auction.tokenId}`}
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

            {/* Load more trigger for listings */}
            {(activeTab === "all" || activeTab === "listings") && (
              <LoadMoreTrigger
                loadMoreRef={listingsLoadMoreRef}
                hasMore={hasMoreListings}
                loadedCount={paginatedListings.length}
                totalCount={combinedListings.length}
              />
            )}

            {/* Load more trigger for auctions */}
            {(activeTab === "all" || activeTab === "auctions") && (
              <LoadMoreTrigger
                loadMoreRef={auctionsLoadMoreRef}
                hasMore={hasMoreAuctions}
                loadedCount={paginatedAuctions.length}
                totalCount={auctions.length}
              />
            )}
          </>
        ) : (
          <div className="text-center py-12">
            {activeTab === "auctions" ? (
              <>
                <Gavel className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="text-lg font-semibold mb-2">No Active Auctions</h3>
                <p className="text-muted-foreground">
                  No NFTs are currently in auction. Check back later!
                </p>
              </>
            ) : (
              <>
                <ShoppingCart className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="text-lg font-semibold mb-2">No Active Listings</h3>
                <p className="text-muted-foreground">
                  No NFTs are currently listed for sale. Be the first to list one!
                </p>
              </>
            )}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
