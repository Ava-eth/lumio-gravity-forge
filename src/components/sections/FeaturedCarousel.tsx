import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Music, Palette, Box, Video, Flame, Clock, Crown, ChevronRight } from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselPrevious,
  CarouselNext,
} from "@/components/ui/carousel";
import { useAllCollectionStats } from "@/hooks/useAllCollectionStats";
import { useMarketplaceLeaderboard } from "@/hooks/useMarketplaceAPI";

// Collection type categories with icons
const COLLECTION_TYPES = [
  { id: "art", label: "Art", icon: Palette, color: "text-pink-500" },
  { id: "music", label: "Music", icon: Music, color: "text-purple-500" },
  { id: "2d", label: "2D", icon: Box, color: "text-blue-500" },
  { id: "3d", label: "3D", icon: Box, color: "text-green-500" },
  { id: "video", label: "Video", icon: Video, color: "text-orange-500" },
];

function CollectionTypeCard({ type }: { type: typeof COLLECTION_TYPES[0] }) {
  const navigate = useNavigate();
  const Icon = type.icon;
  
  return (
    <div 
      onClick={() => navigate(`/collections?type=${type.id}`)}
      className="relative h-40 rounded-xl overflow-hidden cursor-pointer group border border-primary/20 bg-gradient-to-br from-primary/10 to-primary/5 hover:from-primary/20 hover:to-primary/10 transition-all duration-300"
    >
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
        <div className={`p-4 rounded-full bg-background/50 backdrop-blur-sm ${type.color}`}>
          <Icon className="w-8 h-8" />
        </div>
        <span className="font-semibold text-lg text-foreground">{type.label}</span>
      </div>
      <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
    </div>
  );
}

function CollectionCard({ collection, rank }: { collection: any; rank?: number }) {
  const navigate = useNavigate();
  
  return (
    <div 
      onClick={() => navigate(`/collection/${collection.collection_address}`)}
      className="border border-border rounded-2xl overflow-hidden hover:shadow-lg transition-transform transform hover:scale-[1.02] bg-card cursor-pointer"
    >
      <div className="relative">
        {collection.collection_image ? (
          <img 
            src={collection.collection_image} 
            alt={collection.collection_name} 
            className="w-full h-48 object-cover" 
          />
        ) : (
          <div className="w-full h-48 bg-primary/20 flex items-center justify-center">
            <Palette className="w-12 h-12 text-muted-foreground" />
          </div>
        )}
        {rank && rank <= 3 && (
          <div className="absolute top-3 left-3">
            <Badge className={`${rank === 1 ? 'bg-yellow-500' : rank === 2 ? 'bg-gray-400' : 'bg-amber-600'} text-black border-0`}>
              <Crown className="w-3 h-3 mr-1" />
              #{rank}
            </Badge>
          </div>
        )}
      </div>
      <div className="p-4 space-y-2">
        <div className="flex items-center gap-2">
          <h3 className="font-bold text-base truncate flex-1">{collection.collection_name}</h3>
          {collection.is_verified && (
            <img src="https://imgur.com/2OGgRaf.png" alt="Verified" className="h-4 w-4 shrink-0" />
          )}
        </div>
        <div className="flex justify-between items-center text-sm">
          <span className="text-muted-foreground">Floor</span>
          <span className="font-semibold text-primary">
            {typeof collection.floor_price === "number" && collection.floor_price > 0 
              ? `${collection.floor_price.toFixed(2)} G` 
              : "—"}
          </span>
        </div>
      </div>
    </div>
  );
}

function TopSellerCard({ seller, rank }: { seller: any; rank: number }) {
  const navigate = useNavigate();
  
  const truncateAddress = (addr: string) => `${addr.slice(0, 6)}...${addr.slice(-4)}`;
  
  return (
    <div 
      onClick={() => navigate(`/profile/${seller.wallet_address}`)}
      className="border border-border rounded-2xl overflow-hidden hover:shadow-lg transition-transform transform hover:scale-[1.02] bg-card cursor-pointer p-4"
    >
      <div className="flex items-center gap-3 mb-3">
        <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
          rank === 1 ? 'bg-yellow-500/20 text-yellow-500' : 
          rank === 2 ? 'bg-gray-400/20 text-gray-400' : 
          rank === 3 ? 'bg-amber-600/20 text-amber-600' : 
          'bg-primary/20 text-primary'
        }`}>
          {rank <= 3 ? <Crown className="w-5 h-5" /> : <span className="font-bold">#{rank}</span>}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-bold text-sm truncate">{seller.display_name || truncateAddress(seller.wallet_address)}</h3>
          <p className="text-xs text-muted-foreground truncate">{truncateAddress(seller.wallet_address)}</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="bg-primary/10 rounded-lg p-2 text-center">
          <p className="text-muted-foreground">Sales</p>
          <p className="font-bold text-foreground">{seller.total_sales || 0}</p>
        </div>
        <div className="bg-primary/10 rounded-lg p-2 text-center">
          <p className="text-muted-foreground">Earned</p>
          <p className="font-bold text-foreground">{(seller.total_earned || 0).toFixed(1)} G</p>
        </div>
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="border border-border rounded-2xl overflow-hidden bg-card">
      <Skeleton className="w-full h-48" />
      <div className="p-4 space-y-2">
        <Skeleton className="h-5 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
      </div>
    </div>
  );
}

export function FeaturedCarousel() {
  const [activeTab, setActiveTab] = useState("types");
  const navigate = useNavigate();
  
  const { data: collections, isLoading: collectionsLoading } = useAllCollectionStats();
  const { data: leaderboardData, isLoading: leaderboardLoading } = useMarketplaceLeaderboard("earned", 12);
  const leaderboard = leaderboardData?.leaderboard || [];

  // New collections - sort by most recent (placeholder: use all and take first 12)
  const newCollections = useMemo(() => {
    if (!collections) return [];
    return collections.slice(0, 12);
  }, [collections]);

  // Hot collections - sort by floor price (highest first)
  const hotCollections = useMemo(() => {
    if (!collections) return [];
    return [...collections]
      .filter(c => typeof c.floor_price === 'number' && c.floor_price > 0)
      .sort((a, b) => (b.floor_price || 0) - (a.floor_price || 0))
      .slice(0, 12);
  }, [collections]);

  return (
    <section className="relative py-6 px-4 max-w-7xl mx-auto">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <div className="flex items-center justify-between mb-6">
          <TabsList className="bg-primary/10 border border-primary/20">
            <TabsTrigger value="types" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <Palette className="w-4 h-4 mr-2" />
              Types
            </TabsTrigger>
            <TabsTrigger value="new" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <Clock className="w-4 h-4 mr-2" />
              New
            </TabsTrigger>
            <TabsTrigger value="hot" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <Flame className="w-4 h-4 mr-2" />
              Hot
            </TabsTrigger>
            <TabsTrigger value="sellers" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <Crown className="w-4 h-4 mr-2" />
              Top Sellers
            </TabsTrigger>
          </TabsList>
          
          <button 
            onClick={() => navigate(activeTab === 'sellers' ? '/top-traders' : '/collections')}
            className="text-sm text-primary hover:text-primary/80 flex items-center gap-1 transition-colors"
          >
            View All <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Collection Types - Banner Height */}
        <TabsContent value="types" className="mt-0">
          <Carousel opts={{ align: "start", loop: true }} className="w-full">
            <CarouselContent className="-ml-4">
              {COLLECTION_TYPES.map((type) => (
                <CarouselItem key={type.id} className="pl-4 basis-1/2 md:basis-1/3 lg:basis-1/5">
                  <CollectionTypeCard type={type} />
                </CarouselItem>
              ))}
            </CarouselContent>
            <CarouselPrevious className="left-0 bg-background/60 backdrop-blur-sm border-white/20 hover:bg-background/80" />
            <CarouselNext className="right-0 bg-background/60 backdrop-blur-sm border-white/20 hover:bg-background/80" />
          </Carousel>
        </TabsContent>

        {/* New Collections */}
        <TabsContent value="new" className="mt-0">
          {collectionsLoading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {[...Array(4)].map((_, i) => <SkeletonCard key={i} />)}
            </div>
          ) : newCollections.length > 0 ? (
            <Carousel opts={{ align: "start", loop: true }} className="w-full">
              <CarouselContent className="-ml-4">
                {newCollections.map((collection) => (
                  <CarouselItem key={collection.collection_address} className="pl-4 basis-1/2 md:basis-1/3 lg:basis-1/4">
                    <CollectionCard collection={collection} />
                  </CarouselItem>
                ))}
              </CarouselContent>
              <CarouselPrevious className="left-0 bg-background/60 backdrop-blur-sm border-white/20 hover:bg-background/80" />
              <CarouselNext className="right-0 bg-background/60 backdrop-blur-sm border-white/20 hover:bg-background/80" />
            </Carousel>
          ) : (
            <p className="text-center text-muted-foreground py-8">No new collections found.</p>
          )}
        </TabsContent>

        {/* Hot Collections */}
        <TabsContent value="hot" className="mt-0">
          {collectionsLoading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {[...Array(4)].map((_, i) => <SkeletonCard key={i} />)}
            </div>
          ) : hotCollections.length > 0 ? (
            <Carousel opts={{ align: "start", loop: true }} className="w-full">
              <CarouselContent className="-ml-4">
                {hotCollections.map((collection, index) => (
                  <CarouselItem key={collection.collection_address} className="pl-4 basis-1/2 md:basis-1/3 lg:basis-1/4">
                    <CollectionCard collection={collection} rank={index + 1} />
                  </CarouselItem>
                ))}
              </CarouselContent>
              <CarouselPrevious className="left-0 bg-background/60 backdrop-blur-sm border-white/20 hover:bg-background/80" />
              <CarouselNext className="right-0 bg-background/60 backdrop-blur-sm border-white/20 hover:bg-background/80" />
            </Carousel>
          ) : (
            <p className="text-center text-muted-foreground py-8">No hot collections found.</p>
          )}
        </TabsContent>

        {/* Top Sellers */}
        <TabsContent value="sellers" className="mt-0">
          {leaderboardLoading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {[...Array(4)].map((_, i) => <SkeletonCard key={i} />)}
            </div>
          ) : leaderboard && leaderboard.length > 0 ? (
            <Carousel opts={{ align: "start", loop: true }} className="w-full">
              <CarouselContent className="-ml-4">
                {leaderboard.map((seller) => (
                  <CarouselItem key={seller.wallet_address} className="pl-4 basis-1/2 md:basis-1/3 lg:basis-1/4">
                    <TopSellerCard seller={seller} rank={seller.rank} />
                  </CarouselItem>
                ))}
              </CarouselContent>
              <CarouselPrevious className="left-0 bg-background/60 backdrop-blur-sm border-white/20 hover:bg-background/80" />
              <CarouselNext className="right-0 bg-background/60 backdrop-blur-sm border-white/20 hover:bg-background/80" />
            </Carousel>
          ) : (
            <p className="text-center text-muted-foreground py-8">No top sellers data available.</p>
          )}
        </TabsContent>
      </Tabs>
    </section>
  );
}
