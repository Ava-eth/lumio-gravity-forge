import { useMemo, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { FaPalette, FaFire, FaClock, FaCrown, FaChevronRight, FaUser, FaTrophy, FaGem } from "react-icons/fa";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { DragCarousel, DragCarouselItem } from "@/components/ui/drag-carousel";
import { useAllCollectionStats } from "@/hooks/useAllCollectionStats";
import { useMarketplaceLeaderboard } from "@/hooks/useMarketplaceAPI";

// Import collection type 3D icons
import iconArt from "@/assets/collection-types/icon-art.png";
import iconMusic from "@/assets/collection-types/icon-music.png";
import iconBadges from "@/assets/collection-types/icon-badges.png";
import iconAbstract from "@/assets/collection-types/icon-abstract.png";
import iconMotion from "@/assets/collection-types/icon-motion.png";

// Staggered loading delays for internal sections (ms)
const SECTION_DELAYS = {
  types: 0,           // Collection types load immediately (static)
  newCollections: 50, // New collections load quickly
  hotCollections: 150, // Hot collections load after new
  topBuyers: 300,     // Top buyers load last (separate API)
};
function SectionHeader({
  icon: Icon,
  title,
  viewAllLink
}: {
  icon: React.ComponentType<{
    className?: string;
  }>;
  title: string;
  viewAllLink: string;
}) {
  const navigate = useNavigate();
  return <div className="flex items-center justify-between gap-2 mb-4 sm:mb-5">
      <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
        <div className="p-2 sm:p-2.5 md:p-3 rounded-lg bg-gradient-to-br from-primary/20 to-primary/5 border border-primary/20 flex-shrink-0">
          <Icon className="w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6 text-primary" />
        </div>
        <h3 className="text-base sm:text-lg md:text-xl font-bold text-foreground truncate">
          {title}
        </h3>
      </div>
      <button onClick={() => navigate(viewAllLink)} className="text-xs sm:text-sm text-primary/80 hover:text-primary flex items-center gap-1 transition-colors font-medium group whitespace-nowrap flex-shrink-0">
        View All <FaChevronRight className="w-2.5 h-2.5 sm:w-3 sm:h-3 group-hover:translate-x-0.5 transition-transform" />
      </button>
    </div>;
}
const COLLECTION_TYPES = [{
  id: "art",
  label: "Art",
  icon: iconArt,
  bgColor: "bg-black",
  innerBg: "bg-gradient-to-br from-orange-500 to-slate-900",
  iconScale: "scale-100",
}, {
  id: "music",
  label: "Music",
  icon: iconMusic,
  bgColor: "bg-black",
  innerBg: "bg-gradient-to-br from-orange-500 to-slate-900",
  iconScale: "scale-150",
}, {
  id: "2d",
  label: "Badges",
  icon: iconBadges,
  bgColor: "bg-black",
  innerBg: "bg-gradient-to-br from-orange-500 to-slate-900",
  iconScale: "scale-100",
}, {
  id: "3d",
  label: "Abstract",
  icon: iconAbstract,
  bgColor: "bg-black",
  innerBg: "bg-gradient-to-br from-orange-500 to-slate-900",
  iconScale: "scale-100",
}, {
  id: "video",
  label: "Motion",
  icon: iconMotion,
  bgColor: "bg-black",
  innerBg: "bg-gradient-to-br from-orange-500 to-slate-900",
  iconScale: "scale-150",
}];
function CollectionTypeCard({
  type
}: {
  type: (typeof COLLECTION_TYPES)[0];
}) {
  const navigate = useNavigate();
  return (
    <div 
      onClick={() => navigate(`/collections?type=${type.id}`)} 
      className="flex flex-col items-center cursor-pointer group"
    >
      {/* Stacked Cards Container */}
      <div className="relative w-16 h-16 sm:w-[4.5rem] sm:h-[4.5rem] md:w-20 md:h-20">
        {/* Back card - fans right on hover */}
        <div 
          className={`absolute inset-0 ${type.innerBg} rounded-lg sm:rounded-xl shadow-md 
            flex items-center justify-center
            transition-all duration-300 ease-out
            translate-x-0.5 -translate-y-0.5
            group-hover:translate-x-4 group-hover:-translate-y-1 group-hover:rotate-12`}
        >
          <img 
            src={type.icon} 
            alt={type.label} 
            className={`w-8 h-8 sm:w-9 sm:h-9 md:w-10 md:h-10 object-contain drop-shadow-md 
              opacity-0 group-hover:opacity-100 transition-opacity duration-300 ${type.iconScale}`} 
          />
        </div>
        {/* Front card - fans left on hover */}
        <div 
          className={`absolute inset-0 ${type.bgColor} rounded-lg sm:rounded-xl shadow-lg 
            flex items-center justify-center
            transition-all duration-300 ease-out
            group-hover:-translate-x-4 group-hover:-translate-y-1 group-hover:-rotate-12`}
        >
          <img 
            src={type.icon} 
            alt={type.label} 
            className={`w-8 h-8 sm:w-9 sm:h-9 md:w-10 md:h-10 object-contain drop-shadow-md ${type.iconScale}`} 
          />
        </div>
      </div>
      {/* Label */}
      <span className="mt-2 sm:mt-3 text-xs sm:text-sm font-semibold text-foreground/90 group-hover:text-foreground transition-colors">
        {type.label}
      </span>
    </div>
  );
}
function CollectionCard({
  collection,
  rank
}: {
  collection: any;
  rank?: number;
}) {
  const navigate = useNavigate();
  return <div onClick={() => navigate(`/collection/${collection.collection_address}`)} className="relative rounded-xl overflow-hidden cursor-pointer group bg-gradient-to-b from-card/80 to-card border border-border/50 hover:border-primary/30 transition-all duration-300 hover:shadow-[0_0_20px_hsl(var(--primary)/0.15)]">
      <div className="relative">
        {collection.collection_image ? <img src={collection.collection_image} alt={collection.collection_name} className="w-full h-20 sm:h-28 md:h-32 lg:h-40 object-cover group-hover:scale-105 transition-transform duration-500" /> : <div className="w-full h-20 sm:h-28 md:h-32 lg:h-40 bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center">
            <FaPalette className="w-5 h-5 sm:w-6 sm:h-6 lg:w-10 lg:h-10 text-primary/50" />
          </div>}
        {/* Gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-card via-transparent to-transparent opacity-60" />
        {rank && rank <= 3 && <div className="absolute top-1.5 left-1.5 sm:top-2 sm:left-2">
            <Badge className={`${rank === 1 ? "bg-gradient-to-r from-yellow-500 to-amber-400" : rank === 2 ? "bg-gradient-to-r from-gray-400 to-gray-300" : "bg-gradient-to-r from-amber-700 to-amber-500"} text-black border-0 text-[8px] sm:text-[9px] px-1.5 sm:px-2 py-0.5 font-bold shadow-lg`}>
              <FaTrophy className="w-2 h-2 mr-0.5" />#{rank}
            </Badge>
          </div>}
      </div>
      <div className="p-2 sm:p-2.5 md:p-3 space-y-1 sm:space-y-1.5">
        <div className="flex items-center gap-1.5">
          <h3 className="font-semibold text-[10px] sm:text-xs md:text-sm truncate flex-1 text-foreground">
            {collection.collection_name}
          </h3>
          {collection.is_verified && <img src="https://imgur.com/2OGgRaf.png" alt="Verified" className="h-2.5 w-2.5 sm:h-3 sm:w-3 shrink-0" />}
        </div>
        <div className="flex justify-between items-center text-[9px] sm:text-[10px] md:text-xs">
          <span className="text-muted-foreground flex items-center gap-1">
            <FaGem className="w-2 h-2 text-primary/60" /> Floor
          </span>
          <span className="font-bold text-primary">
            {typeof collection.floor_price === "number" && collection.floor_price > 0 ? `${collection.floor_price.toFixed(2)} G` : "—"}
          </span>
        </div>
      </div>
    </div>;
}
function TopBuyerCard({
  buyer,
  rank
}: {
  buyer: any;
  rank: number;
}) {
  const navigate = useNavigate();
  const truncateAddress = (addr: string) => `${addr.slice(0, 6)}...${addr.slice(-4)}`;
  return <div onClick={() => navigate(`/profile/${buyer.wallet_address}`)} className="relative rounded-xl overflow-hidden cursor-pointer group bg-gradient-to-b from-card/80 to-card border border-border/50 hover:border-primary/30 transition-all duration-300 hover:shadow-[0_0_20px_hsl(var(--primary)/0.15)] p-2.5 sm:p-3">
      {/* Banner background */}
      {buyer.banner_url && <>
          <img src={buyer.banner_url} alt="User banner" className="absolute inset-0 w-full h-full object-cover opacity-15 group-hover:opacity-20 transition-opacity" />
          <div className="absolute inset-0 bg-gradient-to-b from-background/70 to-background/95" />
        </>}

      <div className="relative z-10">
        <div className="flex items-center gap-2.5 mb-2.5">
          {/* User Avatar */}
          <div className="relative">
            {buyer.avatar_url ? <img src={buyer.avatar_url} alt={buyer.display_name || "User"} className="w-8 h-8 sm:w-9 sm:h-9 rounded-full object-cover ring-2 ring-primary/20" /> : <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center ring-2 ring-primary/20">
                <FaUser className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-primary/60" />
              </div>}
            {/* Rank badge overlay */}
            {rank <= 3 && <div className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 sm:w-4.5 sm:h-4.5 rounded-full flex items-center justify-center shadow-lg ${rank === 1 ? "bg-gradient-to-r from-yellow-500 to-amber-400" : rank === 2 ? "bg-gradient-to-r from-gray-400 to-gray-300" : "bg-gradient-to-r from-amber-700 to-amber-500"}`}>
                <FaCrown className="w-2 h-2 sm:w-2.5 sm:h-2.5 text-black" />
              </div>}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <h3 className="font-bold text-[10px] sm:text-xs truncate text-foreground">
                {buyer.display_name || truncateAddress(buyer.wallet_address)}
              </h3>
              {rank > 3 && <span className="text-[9px] sm:text-[10px] text-primary/60 font-medium">#{rank}</span>}
            </div>
            <p className="text-[9px] sm:text-[10px] text-muted-foreground truncate">
              {truncateAddress(buyer.wallet_address)}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-1.5 sm:gap-2 text-[9px] sm:text-[10px]">
          <div className="bg-gradient-to-br from-primary/15 to-primary/5 rounded-lg p-1.5 sm:p-2 text-center border border-primary/10">
            <p className="text-muted-foreground text-[8px] sm:text-[9px]">Purchases</p>
            <p className="font-bold text-foreground">{buyer.total_purchases || 0}</p>
          </div>
          <div className="bg-gradient-to-br from-primary/15 to-primary/5 rounded-lg p-1.5 sm:p-2 text-center border border-primary/10">
            <p className="text-muted-foreground text-[8px] sm:text-[9px]">Spent</p>
            <p className="font-bold text-primary">{(buyer.total_spent || 0).toFixed(1)} G</p>
          </div>
        </div>
      </div>
    </div>;
}
function SkeletonCard() {
  return <div className="rounded-xl overflow-hidden bg-gradient-to-b from-card/80 to-card border border-border/50">
      <Skeleton className="w-full h-32" />
      <div className="p-3 space-y-2">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-1/2" />
      </div>
    </div>;
}
export function FeaturedCarousel() {
  // Staggered section visibility state
  const [sectionsVisible, setSectionsVisible] = useState({
    types: false,
    newCollections: false,
    hotCollections: false,
    topBuyers: false,
  });

  // Progressive loading of internal sections
  useEffect(() => {
    const timers: NodeJS.Timeout[] = [];
    
    timers.push(setTimeout(() => {
      setSectionsVisible(prev => ({ ...prev, types: true }));
    }, SECTION_DELAYS.types));
    
    timers.push(setTimeout(() => {
      setSectionsVisible(prev => ({ ...prev, newCollections: true }));
    }, SECTION_DELAYS.newCollections));
    
    timers.push(setTimeout(() => {
      setSectionsVisible(prev => ({ ...prev, hotCollections: true }));
    }, SECTION_DELAYS.hotCollections));
    
    timers.push(setTimeout(() => {
      setSectionsVisible(prev => ({ ...prev, topBuyers: true }));
    }, SECTION_DELAYS.topBuyers));

    return () => timers.forEach(t => clearTimeout(t));
  }, []);

  const {
    data: collections,
    isLoading: collectionsLoading
  } = useAllCollectionStats();
  
  // Only fetch leaderboard when that section becomes visible
  const {
    data: leaderboardData,
    isLoading: leaderboardLoading
  } = useMarketplaceLeaderboard("spent", 12);
  const leaderboard = leaderboardData?.leaderboard || [];

  // Filter to only show collections with profile images on homepage
  const collectionsWithImages = useMemo(() => {
    if (!collections) return [];
    return collections.filter(c => c.collection_image && c.collection_image.trim() !== "");
  }, [collections]);
  const newCollections = useMemo(() => {
    return collectionsWithImages.slice(0, 12);
  }, [collectionsWithImages]);
  const hotCollections = useMemo(() => {
    // First get collections with activity, sorted by score
    const activeCollections = [...collectionsWithImages].filter(c => c.total_volume > 0 || c.total_sales > 0 || typeof c.floor_price === "number" && c.floor_price > 0).sort((a, b) => {
      const scoreA = (a.total_volume || 0) + (a.floor_price || 0) * 10 + (a.total_sales || 0);
      const scoreB = (b.total_volume || 0) + (b.floor_price || 0) * 10 + (b.total_sales || 0);
      return scoreB - scoreA;
    });

    // If not enough active collections, fill with random collections that have images
    if (activeCollections.length < 12) {
      const activeAddresses = new Set(activeCollections.map(c => c.collection_address));
      const remainingCollections = collectionsWithImages.filter(c => !activeAddresses.has(c.collection_address)).sort(() => Math.random() - 0.5); // Shuffle randomly
      return [...activeCollections, ...remainingCollections].slice(0, 12);
    }
    return activeCollections.slice(0, 12);
  }, [collectionsWithImages]);
  return <section className="container px-3 sm:px-4 mx-auto py-3 sm:py-4 space-y-4 sm:space-y-6">
      {/* Collection Types - loads first (static, no API) */}
      {sectionsVisible.types && (
        <div className="pt-6 pb-4">
          <DragCarousel>
            {COLLECTION_TYPES.map(type => <DragCarouselItem key={type.id} className="w-[calc(20%-10px)] sm:w-[calc(20%-12px)] md:w-[calc(20%-14px)] pt-4 pb-2 px-3">
                <CollectionTypeCard type={type} />
              </DragCarouselItem>)}
          </DragCarousel>
        </div>
      )}

      {/* New Collections - loads second */}
      {sectionsVisible.newCollections && (
        <div>
          <SectionHeader icon={FaClock} title="New Collections" viewAllLink="/collections" />
          {collectionsLoading ? <div className="grid grid-cols-3 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {[...Array(4)].map((_, i) => <SkeletonCard key={i} />)}
            </div> : newCollections.length > 0 ? <DragCarousel>
              {newCollections.map(collection => <DragCarouselItem key={collection.collection_address} className="w-[calc(33.333%-8px)] md:w-[calc(33.333%-11px)] lg:w-[calc(25%-12px)]">
                  <CollectionCard collection={collection} />
                </DragCarouselItem>)}
            </DragCarousel> : <p className="text-center text-muted-foreground py-8">No new collections found.</p>}
        </div>
      )}

      {/* Hot Collections - loads third */}
      {sectionsVisible.hotCollections && (
        <div>
          <SectionHeader icon={FaFire} title="Hot Collections" viewAllLink="/collections" />
          {collectionsLoading ? <div className="grid grid-cols-3 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {[...Array(4)].map((_, i) => <SkeletonCard key={i} />)}
            </div> : hotCollections.length > 0 ? <DragCarousel>
              {hotCollections.map((collection, index) => <DragCarouselItem key={collection.collection_address} className="w-[calc(33.333%-8px)] md:w-[calc(33.333%-11px)] lg:w-[calc(25%-12px)]">
                  <CollectionCard collection={collection} rank={index + 1} />
                </DragCarouselItem>)}
            </DragCarousel> : <p className="text-center text-muted-foreground py-8">No hot collections found.</p>}
        </div>
      )}

      {/* Top Buyers - loads last (separate API call) */}
      {sectionsVisible.topBuyers && (
        <div>
          <SectionHeader icon={FaTrophy} title="Top Buyers" viewAllLink="/top-traders" />
          {leaderboardLoading ? <div className="grid grid-cols-3 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {[...Array(4)].map((_, i) => <SkeletonCard key={i} />)}
            </div> : leaderboard && leaderboard.length > 0 ? <DragCarousel>
              {leaderboard.map(buyer => <DragCarouselItem key={buyer.wallet_address} className="w-[calc(33.333%-8px)] md:w-[calc(33.333%-11px)] lg:w-[calc(25%-12px)]">
                  <TopBuyerCard buyer={buyer} rank={buyer.rank} />
                </DragCarouselItem>)}
            </DragCarousel> : <p className="text-center text-muted-foreground py-8">No top buyers data available.</p>}
        </div>
      )}
    </section>;
}