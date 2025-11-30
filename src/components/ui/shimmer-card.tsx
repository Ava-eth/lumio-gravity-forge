import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

interface ShimmerCardProps {
  variant?: "nft" | "creator" | "collection" | "auction" | "list-item" | "nft-compact" | "auction-compact";
  className?: string;
}

export function ShimmerCard({ variant = "nft", className = "" }: ShimmerCardProps) {
  if (variant === "nft-compact") {
    return (
      <Card className={`overflow-hidden rounded-xl ${className}`}>
        <Skeleton className="w-full h-32" />
        <CardContent className="p-3 space-y-1">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
        </CardContent>
      </Card>
    );
  }

  if (variant === "auction-compact") {
    return (
      <Card className={`overflow-hidden rounded-lg ${className}`}>
        <Skeleton className="w-full h-32" />
      </Card>
    );
  }

  if (variant === "nft") {
    return (
      <Card className={`overflow-hidden ${className}`}>
        <Skeleton className="w-full aspect-square" />
        <CardContent className="p-4 space-y-3">
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-1/2" />
        </CardContent>
      </Card>
    );
  }

  if (variant === "creator") {
    return (
      <Card className={`overflow-hidden ${className}`}>
        <Skeleton className="w-full h-32" />
        <CardContent className="p-6 space-y-4">
          <div className="flex items-center gap-4">
            <Skeleton className="w-16 h-16 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-4 w-24" />
            </div>
          </div>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-10 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (variant === "collection") {
    return (
      <Card className={`overflow-hidden ${className}`}>
        <Skeleton className="w-full aspect-square" />
        <CardContent className="p-4 space-y-3">
          <Skeleton className="h-6 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <div className="flex justify-between items-center">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-6 w-16" />
          </div>
          <Skeleton className="h-10 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (variant === "auction") {
    return (
      <Card className={`overflow-hidden ${className}`}>
        <Skeleton className="w-full aspect-square" />
        <CardContent className="p-4 space-y-3">
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-4 w-full" />
          <div className="flex justify-between">
            <div className="space-y-1">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-5 w-24" />
            </div>
            <div className="space-y-1">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-5 w-20" />
            </div>
          </div>
          <Skeleton className="h-10 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (variant === "list-item") {
    return (
      <div className={`flex items-center gap-4 p-4 border border-border rounded-lg ${className}`}>
        <Skeleton className="w-16 h-16 rounded" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-4 w-32" />
        </div>
        <Skeleton className="h-10 w-24" />
      </div>
    );
  }

  return <Skeleton className={`h-32 ${className}`} />;
}

export function ShimmerGrid({ 
  count = 6, 
  variant = "nft",
  columns = 4,
  compact = false
}: { 
  count?: number;
  variant?: "nft" | "creator" | "collection" | "auction" | "nft-compact" | "auction-compact";
  columns?: number;
  compact?: boolean;
}) {
  const gridCols = compact 
    ? "grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6"
    : {
        1: "grid-cols-1",
        2: "grid-cols-1 sm:grid-cols-2",
        3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
        4: "grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4",
      }[columns] || "grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4";

  return (
    <div className={`grid ${gridCols} gap-3`}>
      {Array.from({ length: count }).map((_, i) => (
        <ShimmerCard key={i} variant={variant} />
      ))}
    </div>
  );
}

export function ShimmerList({ count = 5 }: { count?: number }) {
  return (
    <div className="space-y-4">
      {Array.from({ length: count }).map((_, i) => (
        <ShimmerCard key={i} variant="list-item" />
      ))}
    </div>
  );
}
