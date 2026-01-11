import { useNavigate } from "react-router-dom";
import { formatGAmount } from "@/hooks/useGTokenPrice";
import { cn } from "@/lib/utils";
import verifiedBadge from "@/assets/verified.png";

interface FeaturedCollection {
  collection_address: string;
  collection_name: string;
  collection_image?: string;
  is_verified?: boolean;
  floor_price?: number;
  floor_change_24h?: number;
}

interface FeaturedCollectionsGridProps {
  collections: FeaturedCollection[];
  isLoading?: boolean;
}

export function FeaturedCollectionsGrid({ collections, isLoading }: FeaturedCollectionsGridProps) {
  const navigate = useNavigate();

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div>
          <h2 className="text-xl font-bold text-foreground">Featured Collections</h2>
          <p className="text-sm text-muted-foreground">This week's curated collections</p>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="aspect-[4/5] bg-card/50 rounded-xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (!collections.length) return null;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div>
        <h2 className="text-xl font-bold text-foreground">Featured Collections</h2>
        <p className="text-sm text-muted-foreground">This week's curated collections</p>
      </div>

      {/* Grid - Show up to 8 collections (2 rows on desktop) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {collections.slice(0, 8).map((collection) => (
          <div
            key={collection.collection_address}
            onClick={() => navigate(`/collection/${collection.collection_address}`)}
            className="relative group cursor-pointer rounded-xl overflow-hidden bg-card"
          >
            {/* Collection Image */}
            <div className="aspect-[4/5] overflow-hidden">
              <img
                src={collection.collection_image || "/placeholder.svg"}
                alt={collection.collection_name}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                loading="lazy"
              />
            </div>

            {/* Gradient Overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

            {/* Content */}
            <div className="absolute bottom-0 left-0 right-0 p-4">
              {/* Collection Name */}
              <div className="flex items-center gap-1.5 mb-1">
                <h3 className="font-bold text-white truncate">
                  {collection.collection_name}
                </h3>
                {collection.is_verified && (
                  <img src={verifiedBadge} alt="" className="w-4 h-4 flex-shrink-0" />
                )}
              </div>

              {/* Floor Price */}
              <div className="flex items-center gap-2">
                <span className="text-sm text-white/70">Floor price:</span>
                <span className="text-sm font-bold text-white">
                  {formatGAmount(collection.floor_price || 0)}
                </span>
                {collection.floor_change_24h !== undefined && collection.floor_change_24h !== 0 && (
                  <span className={cn(
                    "text-xs font-medium",
                    collection.floor_change_24h > 0 ? "text-green-400" : "text-red-400"
                  )}>
                    {collection.floor_change_24h > 0 ? "+" : ""}
                    {collection.floor_change_24h.toFixed(1)}%
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
