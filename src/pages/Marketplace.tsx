import { useState } from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { NFTMarketplaceCard } from "@/components/ui/nft-marketplace-card";
import { AuctionCard } from "@/components/ui/auction-card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Grid, List, ShoppingCart, Gavel } from "lucide-react";
import { useMarketplaceNFTs } from "@/hooks/useMarketplaceNFTs";
import { useMarketplaceListing } from "@/hooks/useMarketplaceListings";

export default function Marketplace() {
  const [sortBy, setSortBy] = useState("recent");
  const [viewMode, setViewMode] = useState("grid");
  const [activeTab, setActiveTab] = useState<"all" | "listings" | "auctions">("all");
  
  const { nfts, loading } = useMarketplaceNFTs();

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
            All Items
          </Button>
          <Button
            variant={activeTab === "listings" ? "default" : "outline"}
            onClick={() => setActiveTab("listings")}
          >
            <ShoppingCart className="w-4 h-4 mr-2" />
            Buy Now
          </Button>
          <Button
            variant={activeTab === "auctions" ? "default" : "outline"}
            onClick={() => setActiveTab("auctions")}
          >
            <Gavel className="w-4 h-4 mr-2" />
            Auctions
          </Button>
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
        ) : nfts.length > 0 ? (
          <div className={viewMode === "grid" 
            ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6" 
            : "flex flex-col gap-3 max-w-4xl mx-auto"
          }>
            {nfts.map((nft, idx) => {
              const { listing, auction } = useMarketplaceListing(nft.collection, nft.tokenId);
              
              if (activeTab === "listings" && !listing?.active) return null;
              if (activeTab === "auctions" && !auction?.active) return null;

              return listing?.active ? (
                <NFTMarketplaceCard 
                  key={`${nft.collection}-${nft.tokenId}`}
                  listing={listing}
                  collectionAddress={nft.collection}
                />
              ) : auction?.active ? (
                <AuctionCard
                  key={`${nft.collection}-${nft.tokenId}`}
                  auction={auction}
                  collectionAddress={nft.collection}
                />
              ) : null;
            })}
          </div>
        ) : (
          <div className="text-center py-12">
            <ShoppingCart className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-semibold mb-2">No NFTs Available</h3>
            <p className="text-muted-foreground">
              Check back later for new listings and auctions!
            </p>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
