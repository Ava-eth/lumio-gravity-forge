import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Palette, Flame, Clock, Crown, ChevronRight, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { DragCarousel, DragCarouselItem } from "@/components/ui/drag-carousel";
import { useAllCollectionStats } from "@/hooks/useAllCollectionStats";
import { useMarketplaceLeaderboard } from "@/hooks/useMarketplaceAPI";

// Import collection type images
import artImage from "@/assets/collection-types/art.png";
import artHoverImage from "@/assets/collection-types/art-hover.png";
import musicImage from "@/assets/collection-types/music.png";
import musicHoverImage from "@/assets/collection-types/music-hover.png";
import badgesImage from "@/assets/collection-types/badges.png";
import badgesHoverImage from "@/assets/collection-types/badges-hover.png";
import abstractImage from "@/assets/collection-types/abstract.png";
import abstractHoverImage from "@/assets/collection-types/abstract-hover.png";
import motionImage from "@/assets/collection-types/motion.png";
import motionHoverImage from "@/assets/collection-types/motion-hover.png";

function SectionHeader({
  icon: Icon,
  title,
  viewAllLink,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  viewAllLink: string;
}) {
  const navigate = useNavigate();
  return (
    <div className="flex items-center justify-between mb-3 sm:mb-4">
      <div className="flex items-center gap-2">
        <h3 className="text-lg sm:text-2xl font-bold text-foreground drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
          {title}
        </h3>
      </div>
      <button
        onClick={() => navigate(viewAllLink)}
        className="text-xs sm:text-sm text-primary hover:text-primary/80 flex items-center gap-1 transition-colors"
      >
        View All <ChevronRight className="w-3 h-3 sm:w-4 sm:h-4" />
      </button>
    </div>
  );
}

const COLLECTION_TYPES = [
  { id: "art", label: "Art", imageUrl: artImage, hoverImageUrl: artHoverImage, glowColor: "hsl(280 90% 60% / 0.7)" },
  {
    id: "music",
    label: "Music",
    imageUrl: musicImage,
    hoverImageUrl: musicHoverImage,
    glowColor: "hsl(320 90% 60% / 0.7)",
  },
  {
    id: "2d",
    label: "Badges",
    imageUrl: badgesImage,
    hoverImageUrl: badgesHoverImage,
    glowColor: "hsl(215 90% 65% / 0.7)",
  },
  {
    id: "3d",
    label: "Abstract",
    imageUrl: abstractImage,
    hoverImageUrl: abstractHoverImage,
    glowColor: "hsl(30 95% 65% / 0.7)",
  },
  {
    id: "video",
    label: "Motion",
    imageUrl: motionImage,
    hoverImageUrl: motionHoverImage,
    glowColor: "hsl(145 80% 55% / 0.7)",
  },
];

function CollectionTypeCard({ type }: { type: (typeof COLLECTION_TYPES)[0] }) {
  const navigate = useNavigate();

  return (
    <div
      onClick={() => navigate(`/collections?type=${type.id}`)}
      className="relative h-14 sm:h-[66px] lg:h-[69px] rounded-lg sm:rounded-xl cursor-pointer group bg-transparent border-b-4 border-primary/40 hover:border-primary/70 transition-all duration-300"
      style={{
        boxShadow: `0 0 30px ${type.glowColor}, 0 0 80px ${type.glowColor}`,
      }}
    >
      {/* Default image */}
      <img
        src={type.imageUrl}
        alt={type.label}
        className="absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-300 rounded-lg sm:rounded-xl"
      />
      {/* Hover image */}
      <img
        src={type.hoverImageUrl}
        alt={`${type.label} hover`}
        className="absolute inset-0 w-full h-full object-cover object-center opacity-0 transition-opacity duration-300 group-hover:opacity-100 rounded-lg sm:rounded-xl"
      />
    </div>
  );
}

function CollectionCard({ collection, rank }: { collection: any; rank?: number }) {
  const navigate = useNavigate();
  return (
    <div
      onClick={() => navigate(`/collection/${collection.collection_address}`)}
      className="border border-border rounded-lg sm:rounded-xl overflow-hidden hover:shadow-lg transition-transform transform hover:scale-[1.02] bg-card cursor-pointer"
    >
      <div className="relative">
        {collection.collection_image ? (
          <img
            src={collection.collection_image}
            alt={collection.collection_name}
            className="w-full h-20 sm:h-28 md:h-32 lg:h-40 object-cover"
          />
        ) : (
          <div className="w-full h-20 sm:h-28 md:h-32 lg:h-40 bg-primary/20 flex items-center justify-center">
            <Palette className="w-5 h-5 sm:w-6 sm:h-6 lg:w-10 lg:h-10 text-muted-foreground" />
          </div>
        )}
        {rank && rank <= 3 && (
          <div className="absolute top-1 left-1 sm:top-1.5 sm:left-1.5">
            <Badge
              className={`${rank === 1 ? "bg-yellow-500" : rank === 2 ? "bg-gray-400" : "bg-amber-600"} text-black border-0 text-[8px] sm:text-[9px] px-1 sm:px-1.5`}
            >
              <Crown className="w-2 h-2 mr-0.5" />#{rank}
            </Badge>
          </div>
        )}
      </div>
      <div className="p-1.5 sm:p-2 md:p-2.5 space-y-0.5 sm:space-y-1">
        <div className="flex items-center gap-1">
          <h3 className="font-semibold text-[10px] sm:text-xs md:text-sm truncate flex-1">
            {collection.collection_name}
          </h3>
          {collection.is_verified && (
            <img src="https://imgur.com/2OGgRaf.png" alt="Verified" className="h-2.5 w-2.5 sm:h-3 sm:w-3 shrink-0" />
          )}
        </div>
        <div className="flex justify-between items-center text-[9px] sm:text-[10px] md:text-xs">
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
      className="relative border border-border rounded-lg sm:rounded-xl overflow-hidden hover:shadow-lg transition-transform transform hover:scale-[1.02] bg-card cursor-pointer p-2 sm:p-3"
    >
      {/* Banner background */}
      {seller.banner_url && (
        <>
          <img
            src={seller.banner_url}
            alt="User banner"
            className="absolute inset-0 w-full h-full object-cover opacity-20"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-background/80 to-background/95" />
        </>
      )}

      <div className="relative z-10">
        <div className="flex items-center gap-2 mb-2">
          {/* User Avatar */}
          <div className="relative">
            {seller.avatar_url ? (
              <img
                src={seller.avatar_url}
                alt={seller.display_name || "User"}
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full object-cover"
              />
            ) : (
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-muted flex items-center justify-center">
                <User className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-muted-foreground" />
              </div>
            )}
            {/* Rank badge overlay */}
            {rank <= 3 && (
              <div
                className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full flex items-center justify-center ${rank === 1 ? "bg-yellow-500" : rank === 2 ? "bg-gray-400" : "bg-amber-600"}`}
              >
                <Crown className="w-2 h-2 sm:w-2.5 sm:h-2.5 text-black" />
              </div>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1">
              <h3 className="font-bold text-[10px] sm:text-xs truncate">
                {seller.display_name || truncateAddress(seller.wallet_address)}
              </h3>
              {rank > 3 && <span className="text-[9px] sm:text-[10px] text-muted-foreground">#{rank}</span>}
            </div>
            <p className="text-[9px] sm:text-[10px] text-muted-foreground truncate">
              {truncateAddress(seller.wallet_address)}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-1 sm:gap-1.5 text-[9px] sm:text-[10px]">
          <div className="bg-primary/10 rounded p-1 sm:p-1.5 text-center">
            <p className="text-muted-foreground">Sales</p>
            <p className="font-bold text-foreground">{seller.total_sales || 0}</p>
          </div>
          <div className="bg-primary/10 rounded p-1 sm:p-1.5 text-center">
            <p className="text-muted-foreground">Earned</p>
            <p className="font-bold text-foreground">{(seller.total_earned || 0).toFixed(1)} G</p>
          </div>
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
  const { data: collections, isLoading: collectionsLoading } = useAllCollectionStats();
  const { data: leaderboardData, isLoading: leaderboardLoading } = useMarketplaceLeaderboard("earned", 12);
  const leaderboard = leaderboardData?.leaderboard || [];

  // Filter to only show collections with profile images on homepage
  const collectionsWithImages = useMemo(() => {
    if (!collections) return [];
    return collections.filter((c) => c.collection_image && c.collection_image.trim() !== "");
  }, [collections]);

  const newCollections = useMemo(() => {
    return collectionsWithImages.slice(0, 12);
  }, [collectionsWithImages]);

  const hotCollections = useMemo(() => {
    // First get collections with activity, sorted by score
    const activeCollections = [...collectionsWithImages]
      .filter(
        (c) => c.total_volume > 0 || c.total_sales > 0 || (typeof c.floor_price === "number" && c.floor_price > 0),
      )
      .sort((a, b) => {
        const scoreA = (a.total_volume || 0) + (a.floor_price || 0) * 10 + (a.total_sales || 0);
        const scoreB = (b.total_volume || 0) + (b.floor_price || 0) * 10 + (b.total_sales || 0);
        return scoreB - scoreA;
      });

    // If not enough active collections, fill with random collections that have images
    if (activeCollections.length < 12) {
      const activeAddresses = new Set(activeCollections.map((c) => c.collection_address));
      const remainingCollections = collectionsWithImages
        .filter((c) => !activeAddresses.has(c.collection_address))
        .sort(() => Math.random() - 0.5); // Shuffle randomly
      return [...activeCollections, ...remainingCollections].slice(0, 12);
    }

    return activeCollections.slice(0, 12);
  }, [collectionsWithImages]);

  return (
    <section className="container px-3 sm:px-4 mx-auto py-3 sm:py-4 space-y-4 sm:space-y-6">
      {/* Collection Types */}
      <div>
        {/* <div className="rounded-xl p-2" style={{ boxShadow: '0 0 20px hsl(35 100% 57% / 0.25), 0 0 40px hsl(35 100% 57% / 0.1)' }}> */}
        <DragCarousel>
          {COLLECTION_TYPES.map((type) => (
            <DragCarouselItem
              key={type.id}
              className="w-[calc(50%-8px)] md:w-[calc(33.333%-11px)] lg:w-[calc(25%-12px)]"
            >
              <CollectionTypeCard type={type} />
            </DragCarouselItem>
          ))}
        </DragCarousel>
      </div>

      {/* New Collections */}
      <div>
        <SectionHeader icon={Clock} title="New Collections" viewAllLink="/collections" />
        {collectionsLoading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : newCollections.length > 0 ? (
          <DragCarousel>
            {newCollections.map((collection) => (
              <DragCarouselItem
                key={collection.collection_address}
                className="w-[calc(50%-8px)] md:w-[calc(33.333%-11px)] lg:w-[calc(25%-12px)]"
              >
                <CollectionCard collection={collection} />
              </DragCarouselItem>
            ))}
          </DragCarousel>
        ) : (
          <p className="text-center text-muted-foreground py-8">No new collections found.</p>
        )}
      </div>

      {/* Hot Collections */}
      <div>
        <SectionHeader icon={Flame} title="Hot Collections" viewAllLink="/collections" />
        {collectionsLoading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : hotCollections.length > 0 ? (
          <DragCarousel>
            {hotCollections.map((collection, index) => (
              <DragCarouselItem
                key={collection.collection_address}
                className="w-[calc(50%-8px)] md:w-[calc(33.333%-11px)] lg:w-[calc(25%-12px)]"
              >
                <CollectionCard collection={collection} rank={index + 1} />
              </DragCarouselItem>
            ))}
          </DragCarousel>
        ) : (
          <p className="text-center text-muted-foreground py-8">No hot collections found.</p>
        )}
      </div>

      {/* Top Sellers */}
      <div>
        <SectionHeader icon={Crown} title="Top Traders" viewAllLink="/top-traders" />
        {leaderboardLoading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : leaderboard && leaderboard.length > 0 ? (
          <DragCarousel>
            {leaderboard.map((seller) => (
              <DragCarouselItem
                key={seller.wallet_address}
                className="w-[calc(50%-8px)] md:w-[calc(33.333%-11px)] lg:w-[calc(25%-12px)]"
              >
                <TopSellerCard seller={seller} rank={seller.rank} />
              </DragCarouselItem>
            ))}
          </DragCarousel>
        ) : (
          <p className="text-center text-muted-foreground py-8">No top sellers data available.</p>
        )}
      </div>
    </section>
  );
}
