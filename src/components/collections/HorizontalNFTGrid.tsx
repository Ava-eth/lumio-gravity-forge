import { useTopNFTs } from "@/hooks/useTopNFTs";
import { NFTCard } from "@/components/ui/nft-card";
import { Skeleton } from "@/components/ui/skeleton";
import { ReactNode } from "react";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel";

interface HorizontalNFTGridProps {
  title: string | ReactNode;
  metricType?: 'most_liked' | 'most_viewed' | 'most_bought' | 'recent';
}

export function HorizontalNFTGrid({ title, metricType = 'recent' }: HorizontalNFTGridProps) {
  const { data: nfts, isLoading } = useTopNFTs(metricType, 20); // Increased to 20 for better carousel

  // Filter out NFTs with empty/null images
  const validNFTs = nfts?.filter(nft => nft.nft_image_url && nft.nft_image_url.trim() !== '') || [];

  if (isLoading) {
    return (
      <div className="space-y-4">
        <h2 className="text-2xl font-bold text-foreground drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">{title}</h2>
        <div className="flex gap-4 overflow-x-hidden">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-80 w-64 flex-shrink-0 rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  // Hide section completely if no valid NFTs
  if (!validNFTs.length) {
    return null;
  }

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold text-foreground drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">{title}</h2>
      <Carousel
        opts={{
          align: "start",
          loop: true,
        }}
        className="w-full"
      >
        <CarouselContent className="-ml-4">
          {validNFTs.map((nft) => (
            <CarouselItem 
              key={nft.nft_id} 
              className="pl-4 md:basis-1/2 lg:basis-1/3 xl:basis-1/4"
            >
              <NFTCard
                id={nft.nft_id}
                name={nft.nft_name}
                image={nft.nft_image_url}
                creator={nft.creator_display_name || nft.creator_wallet}
                price={nft.price}
                isListed={nft.is_listed}
              />
            </CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious className="left-0 bg-background/60 backdrop-blur-sm border-border/40 hover:bg-background/80" />
        <CarouselNext className="right-0 bg-background/60 backdrop-blur-sm border-border/40 hover:bg-background/80" />
      </Carousel>
    </div>
  );
}