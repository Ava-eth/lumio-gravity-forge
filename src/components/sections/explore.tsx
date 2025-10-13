import {
  Filter,
  Grid,
  List,
  ShoppingCart,
  Gavel,
  Palette,
  Camera,
  Gamepad2,
  Music,
  Award,
  Trophy,
  ChevronDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NFTMarketplaceCard } from "@/components/ui/nft-marketplace-card";
import { NFTCard } from "@/components/ui/nft-card";
import { useMarketplaceListing } from "@/hooks/useMarketplaceListings";
import { useFollowedContent } from "@/hooks/useFollowedContent";
import { useWallet } from "@/hooks/useWallet";
import { useMarketplaceNFTs } from "@/hooks/useMarketplaceNFTs";
import { useState } from "react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
export function Explore() {
  const { address } = useWallet();
  const { listing } = useMarketplaceListing();
  const { data: followedContent } = useFollowedContent();
  const { nfts, loading } = useMarketplaceNFTs();
  const [sortBy, setSortBy] = useState("recent");
  const [viewMode, setViewMode] = useState("grid");
  const [activeTab, setActiveTab] = useState("all");
  const [openCategories, setOpenCategories] = useState<string[]>([]);

  // Demo NFT data for showcase
  const demoNFTs = [
    {
      id: "demo-1",
      image: "/api/placeholder/400/400",
      name: "Cosmic Dreams #1",
      creator: "CryptoArtist",
      price: "2.5",
      currency: "G",
      likes: 42,
      views: 128,
      category: "Digital Art",
    },
    {
      id: "demo-2",
      image: "/api/placeholder/400/400",
      name: "Neon Sunset",
      creator: "PixelMaster",
      price: "1.8",
      currency: "G",
      likes: 35,
      views: 97,
      category: "Photography",
    },
  ];
  const categories = [
    {
      name: "Digital Art",
      icon: Palette,
      color: "purple-400",
      nfts: demoNFTs.filter((nft) => nft.category === "Digital Art"),
    },
    {
      name: "Photography",
      icon: Camera,
      color: "blue-400",
      nfts: demoNFTs.filter((nft) => nft.category === "Photography"),
    },
    {
      name: "3D Art",
      icon: null,
      color: "cyan-400",
      nfts: [],
    },
    {
      name: "Abstract",
      icon: null,
      color: "pink-400",
      nfts: [],
    },
    {
      name: "Gaming",
      icon: Gamepad2,
      color: "green-400",
      nfts: [],
    },
    {
      name: "Music",
      icon: Music,
      color: "yellow-400",
      nfts: [],
    },
    {
      name: "SBT",
      icon: Award,
      color: "orange-400",
      nfts: [],
    },
    {
      name: "OATS",
      icon: Trophy,
      color: "amber-400",
      nfts: [],
    },
  ];
  const toggleCategory = (categoryName: string) => {
    setOpenCategories((prev) =>
      prev.includes(categoryName) ? prev.filter((cat) => cat !== categoryName) : [...prev, categoryName],
    );
  };
  const handleSort = (value: string) => {
    setSortBy(value);
  };
  let filteredItems = [...nfts];
  // Filtering logic for tabs (if you want to filter by activeTab)
  if (activeTab === "fixed_price") {
    filteredItems = filteredItems.filter((item) => item.active);
  }
  // Sorting logic
  filteredItems = filteredItems.sort((a, b) => {
    switch (sortBy) {
      case "price-low":
        return Number(a.price) - Number(b.price);
      case "price-high":
        return Number(b.price) - Number(a.price);
      case "recent":
      default:
        return Number(b.tokenId) - Number(a.tokenId);
    }
  });
  // Remove error block, use loading from useMarketplaceNFTs
  return (
    <section className="py-16 ">
      <div className="container mx-auto px-4">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-8">
          <div>
            <h2 className="text-3xl font-bold mb-2">
              Explore{" "}
              <span className="bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
                NFTs
              </span>
            </h2>
            <p className="text-muted-foreground">Discover, mint and trade NFTs on Gravity</p>
          </div>

          {/* Filters and View Controls */}
          <div className="flex items-center gap-4 mt-4 lg:mt-0">
            <Select value={sortBy} onValueChange={handleSort}>
              <SelectTrigger className="w-40 bg-background border-border">
                <SelectValue className="bg-lumio-surface/30 py-12 " />
              </SelectTrigger>
              <SelectContent className="bg-background border-border shadow-lg z-50">
                <SelectItem value="recent">Recently Listed</SelectItem>
                <SelectItem value="price-low">Price: Low to High</SelectItem>
                <SelectItem value="price-high">Price: High to Low</SelectItem>
                <SelectItem value="popular">Highest Bids</SelectItem>
              </SelectContent>
            </Select>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="border-border hover:bg-lumio-surface">
                  <Filter className="w-4 h-4 mr-2" />
                  Filters
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="bg-background border-border shadow-lg z-50">
                <DropdownMenuItem
                  onClick={() => setActiveTab("all")}
                  className={activeTab === "all" ? "bg-lumio-surface" : ""}
                >
                  <ShoppingCart className="w-4 h-4 mr-2" />
                  All Items
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setActiveTab("fixed_price")}
                  className={activeTab === "fixed_price" ? "bg-lumio-surface" : ""}
                >
                  <ShoppingCart className="w-4 h-4 mr-2" />
                  Buy Now
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setActiveTab("auction")}
                  className={activeTab === "auction" ? "bg-lumio-surface" : ""}
                >
                  <Gavel className="w-4 h-4 mr-2" />
                  Auctions
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <div className="flex border border-border rounded-lg p-1 bg-background">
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

        {/* Marketplace Content */}
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-semibold">
              {activeTab === "all"
                ? "All Marketplace Items"
                : activeTab === "fixed_price"
                  ? "Buy Now Items"
                  : "Active Auctions"}
            </h3>
            <span className="text-muted-foreground">
              {filteredItems.length} {activeTab === "auction" ? "auctions active" : "items available"}
            </span>
          </div>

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
          ) : filteredItems.length > 0 ? (
            <div className={
              viewMode === "grid"
                ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
                : "flex flex-col gap-3 max-w-4xl mx-auto"
            }>
              {filteredItems.map((item) => (
                <NFTCard
                  key={item.tokenId.toString()}
                  id={item.tokenId.toString()}
                  image={item.metadata?.image || "/api/placeholder/400/400"}
                  name={item.metadata?.name}
                  creator={item.owner}
                  price={item.formattedPrice}
                  isListed={item.active}
                  variant={viewMode === "list" ? "horizontal" : "default"}
                />
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              {activeTab === "auction" ? (
                <Gavel className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              ) : (
                <ShoppingCart className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              )}
              <h3 className="text-lg font-semibold mb-2">
                {activeTab === "all"
                  ? "No items available"
                  : activeTab === "fixed_price"
                    ? "No buy now items"
                    : "No active auctions"}
              </h3>
              <p className="text-muted-foreground">
                {activeTab === "all"
                  ? "Be the first to list an NFT on the marketplace!"
                  : activeTab === "fixed_price"
                    ? "Check back later for fixed-price NFTs!"
                    : "Check back later for exciting auction opportunities!"}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
