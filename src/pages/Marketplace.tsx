import { useState } from "react";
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
import { useMarketplace } from "@/hooks/useMarketplace";
import { formatEther, parseEther } from "viem";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";

export default function Marketplace() {
  const [sortBy, setSortBy] = useState("recent");
  const [viewMode, setViewMode] = useState("grid");
  const [activeTab, setActiveTab] = useState<"all" | "listings" | "auctions">("all");
  const [selectedAuction, setSelectedAuction] = useState<any>(null);
  const [bidAmount, setBidAmount] = useState("");
  const [bidDialogOpen, setBidDialogOpen] = useState(false);
  
  const { listings, auctions, loading, isRefreshing, refresh } = useAllMarketplaceListingsOptimized();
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
      
      <main className="flex-1 container mx-auto px-4 py-8">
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
        <div className="flex gap-4 mb-6">
          <Button
            variant={activeTab === "all" ? "default" : "outline"}
            onClick={() => setActiveTab("all")}
          >
            All Items ({listings.length + auctions.length})
          </Button>
          <Button
            variant={activeTab === "listings" ? "default" : "outline"}
            onClick={() => setActiveTab("listings")}
          >
            <ShoppingCart className="w-4 h-4 mr-2" />
            Buy Now ({listings.length})
          </Button>
          <Button
            variant={activeTab === "auctions" ? "default" : "outline"}
            onClick={() => setActiveTab("auctions")}
          >
            <Gavel className="w-4 h-4 mr-2" />
            Auctions ({auctions.length})
          </Button>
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
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="bg-muted h-64 rounded-lg mb-4" />
                <div className="bg-muted h-4 rounded mb-2" />
                <div className="bg-muted h-6 rounded" />
              </div>
            ))}
          </div>
        ) : (listings.length > 0 || auctions.length > 0) ? (
          <div className={viewMode === "grid" 
            ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6" 
            : "flex flex-col gap-3 max-w-4xl mx-auto"
          }>
            {/* Show listings */}
            {(activeTab === "all" || activeTab === "listings") && listings.map((listing) => (
              <NFTMarketplaceCard 
                key={`listing-${listing.collection}-${listing.tokenId}`}
                listing={{
                  collection: listing.collection,
                  tokenId: listing.tokenId,
                  seller: listing.seller,
                  price: listing.price,
                  active: true,
                  isPrivate: listing.isPrivate,
                  allowedBuyer: listing.allowedBuyer,
                }}
                collectionAddress={listing.collection}
                metadata={listing.metadata}
              />
            ))}
            
            {/* Show auctions */}
            {(activeTab === "all" || activeTab === "auctions") && auctions.map((auction) => (
              <Card key={`auction-${auction.collection}-${auction.tokenId}`} className="overflow-hidden">
                <div className="aspect-square relative">
                  {auction.metadata.image ? (
                    <img 
                      src={auction.metadata.image} 
                      alt={auction.metadata.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-muted flex items-center justify-center">
                      <Gavel className="w-12 h-12 text-muted-foreground" />
                    </div>
                  )}
                  <div className="absolute top-2 right-2 flex gap-2">
                    <span className="bg-primary text-primary-foreground px-2 py-1 rounded-md text-xs font-medium">
                      Auction
                    </span>
                    {auction.isPrivate && (
                      <span className="bg-yellow-500 text-yellow-950 px-2 py-1 rounded-md text-xs font-medium">
                        Private
                      </span>
                    )}
                  </div>
                </div>
                <div className="p-4">
                  <h3 className="font-semibold mb-1">
                    {auction.metadata.name || `Token #${auction.tokenId}`}
                  </h3>
                  <p className="text-sm text-muted-foreground mb-3 line-clamp-2">
                    {auction.metadata.description}
                  </p>
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Min Bid:</span>
                      <span className="font-medium">{formatEther(auction.minBid)} G</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Current:</span>
                      <span className="font-medium text-primary">
                        {auction.highestBid > 0n ? formatEther(auction.highestBid) : '0'} G
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Ends:</span>
                      <span className="font-medium">
                        {new Date(Number(auction.endTime) * 1000).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                  <Dialog open={bidDialogOpen && selectedAuction?.tokenId === auction.tokenId} onOpenChange={(open) => {
                    setBidDialogOpen(open);
                    if (!open) {
                      setSelectedAuction(null);
                      setBidAmount("");
                    }
                  }}>
                    <DialogTrigger asChild>
                      <Button 
                        className="w-full mt-4" 
                        size="sm"
                        onClick={() => {
                          setSelectedAuction(auction);
                          setBidDialogOpen(true);
                        }}
                      >
                        <Gavel className="w-4 h-4 mr-2" />
                        Place Bid
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Place Bid</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4 py-4">
                        <div className="space-y-2">
                          <p className="text-sm text-muted-foreground">
                            Minimum bid: <span className="font-semibold">{formatEther(auction.minBid)} G</span>
                          </p>
                          {auction.highestBid > 0n && (
                            <p className="text-sm text-muted-foreground">
                              Current bid: <span className="font-semibold text-primary">{formatEther(auction.highestBid)} G</span>
                            </p>
                          )}
                        </div>
                        <div className="space-y-2">
                          <label className="text-sm font-medium">Your Bid (G)</label>
                          <Input
                            type="number"
                            step="0.0001"
                            placeholder="Enter bid amount"
                            value={bidAmount}
                            onChange={(e) => setBidAmount(e.target.value)}
                          />
                        </div>
                        <Button 
                          onClick={handlePlaceBid} 
                          className="w-full"
                          disabled={marketplace.isPending || !bidAmount}
                        >
                          {marketplace.isPending ? "Placing Bid..." : "Confirm Bid"}
                        </Button>
                      </div>
                    </DialogContent>
                  </Dialog>
                </div>
              </Card>
            ))}
          </div>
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
