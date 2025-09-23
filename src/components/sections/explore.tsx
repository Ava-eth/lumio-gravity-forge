import { Filter, Grid, List } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { NFTCard } from "@/components/ui/nft-card";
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
            <Select defaultValue="recent">
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="recent">Recently Added</SelectItem>
                <SelectItem value="price-low">Price: Low to High</SelectItem>
                <SelectItem value="price-high">Price: High to Low</SelectItem>
                <SelectItem value="popular">Most Popular</SelectItem>
              </SelectContent>
            </Select>
            
            <Button variant="outline" size="sm">
              <Filter className="w-4 h-4 mr-2" />
              Filters
            </Button>
            
            <div className="flex border border-border rounded-lg p-1">
              <Button variant="ghost" size="sm" className="p-2">
                <Grid className="w-4 h-4" />
              </Button>
              <Button variant="ghost" size="sm" className="p-2">
                <List className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* NFT Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {nfts.map((nft) => (
            <NFTCard
              key={nft.id}
              image={nft.image}
              title={nft.title}
              creator={nft.creator}
              price={nft.price}
              likes={nft.likes}
              views={nft.views}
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