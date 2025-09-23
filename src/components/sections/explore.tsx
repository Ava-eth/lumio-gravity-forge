import { Filter, Grid, List } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { NFTCard } from "@/components/ui/nft-card";
import { useState } from "react";
import nft1 from "@/assets/nft-1.jpg";
import nft2 from "@/assets/nft-2.jpg";
import nft3 from "@/assets/nft-3.jpg";
import nft4 from "@/assets/nft-4.jpg";

const nfts = [
  {
    id: 1,
    image: nft1,
    title: "Cyberpunk Cityscape #001",
    creator: "NeonArtist",
    price: "5.2",
    likes: 234,
    views: 1256,
  },
  {
    id: 2,
    image: nft2,
    title: "Abstract Geometry",
    creator: "DigitalMind",
    price: "3.8",
    likes: 189,
    views: 892,
  },
  {
    id: 3,
    image: nft3,
    title: "Mystical Forest",
    creator: "FantasyCreator",
    price: "7.1",
    likes: 456,
    views: 2134,
  },
  {
    id: 4,
    image: nft4,
    title: "Cosmic Dreams",
    creator: "SpaceArtist",
    price: "4.5",
    likes: 321,
    views: 1678,
  },
  {
    id: 5,
    image: nft1,
    title: "Urban Lights #002",
    creator: "NeonArtist",
    price: "6.3",
    likes: 567,
    views: 2890,
  },
  {
    id: 6,
    image: nft2,
    title: "Digital Patterns",
    creator: "DigitalMind",
    price: "2.9",
    likes: 145,
    views: 734,
  },
];

export function Explore() {
  const [sortBy, setSortBy] = useState("recent");
  const [viewMode, setViewMode] = useState("grid");
  const [filteredNfts, setFilteredNfts] = useState(nfts);

  const handleSort = (value: string) => {
    setSortBy(value);
    let sorted = [...nfts];
    
    switch (value) {
      case "price-low":
        sorted.sort((a, b) => parseFloat(a.price) - parseFloat(b.price));
        break;
      case "price-high":
        sorted.sort((a, b) => parseFloat(b.price) - parseFloat(a.price));
        break;
      case "popular":
        sorted.sort((a, b) => b.likes - a.likes);
        break;
      case "recent":
      default:
        // Keep original order for recent
        break;
    }
    
    setFilteredNfts(sorted);
  };
  return (
    <section className="py-16 bg-background">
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
            <p className="text-muted-foreground">Discover amazing digital art from creators on Gravity</p>
          </div>
          
          {/* Filters and View Controls */}
          <div className="flex items-center gap-4 mt-4 lg:mt-0">
            <Select value={sortBy} onValueChange={handleSort}>
              <SelectTrigger className="w-40 bg-background border-border">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-background border-border shadow-lg z-50">
                <SelectItem value="recent">Recently Added</SelectItem>
                <SelectItem value="price-low">Price: Low to High</SelectItem>
                <SelectItem value="price-high">Price: High to Low</SelectItem>
                <SelectItem value="popular">Most Popular</SelectItem>
              </SelectContent>
            </Select>
            
            <Button variant="outline" size="sm" className="border-border hover:bg-lumio-surface">
              <Filter className="w-4 h-4 mr-2" />
              Filters
            </Button>
            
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

        {/* NFT Grid */}
        <div className={`${
          viewMode === "grid" 
            ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6" 
            : "flex flex-col gap-3 max-w-4xl mx-auto"
        }`}>
          {filteredNfts.map((nft) => (
            <NFTCard
              key={nft.id}
              image={nft.image}
              title={nft.title}
              creator={nft.creator}
              price={nft.price}
              likes={nft.likes}
              views={nft.views}
              className={viewMode === "list" ? "!flex !flex-row !h-32 !max-w-none" : ""}
              isListView={viewMode === "list"}
            />
          ))}
        </div>

        {/* Load More */}
        <div className="text-center mt-12">
          <Button variant="outline" size="lg" className="border-lumio-primary text-lumio-primary hover:bg-lumio-primary hover:text-background">
            Load More NFTs
          </Button>
        </div>
      </div>
    </section>
  );
}