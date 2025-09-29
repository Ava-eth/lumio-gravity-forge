import { useTopNFTs } from "@/hooks/useTopNFTs";
import { NFTCard } from "@/components/ui/nft-card";
import { Skeleton } from "@/components/ui/skeleton";
import { useRef, useEffect, ReactNode } from "react";

interface HorizontalNFTGridProps {
  title: string | ReactNode;
  metricType?: 'most_liked' | 'most_viewed' | 'most_bought' | 'recent';
}

export function HorizontalNFTGrid({ title, metricType = 'recent' }: HorizontalNFTGridProps) {
  const { data: nfts, isLoading } = useTopNFTs(metricType, 10);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll effect
  useEffect(() => {
    const scrollContainer = scrollRef.current;
    if (!scrollContainer || !nfts?.length) return;

    const scrollWidth = scrollContainer.scrollWidth;
    const clientWidth = scrollContainer.clientWidth;
    
    if (scrollWidth <= clientWidth) return;

    let scrollPosition = 0;
    const scrollSpeed = 1;
    const maxScroll = scrollWidth - clientWidth;

    const autoScroll = () => {
      scrollPosition += scrollSpeed;
      
      if (scrollPosition >= maxScroll) {
        scrollPosition = 0;
      }
      
      scrollContainer.scrollLeft = scrollPosition;
    };

    const interval = setInterval(autoScroll, 50);

    const handleMouseEnter = () => clearInterval(interval);
    const handleMouseLeave = () => {
      clearInterval(interval);
      setTimeout(() => {
        const newInterval = setInterval(autoScroll, 50);
        scrollContainer?.addEventListener('mouseenter', () => clearInterval(newInterval), { once: true });
      }, 1000);
    };

    scrollContainer.addEventListener('mouseenter', handleMouseEnter);
    scrollContainer.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      clearInterval(interval);
      scrollContainer?.removeEventListener('mouseenter', handleMouseEnter);
      scrollContainer?.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [nfts]);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <h2 className="text-2xl font-bold text-foreground">{title}</h2>
        <div className="flex gap-4 overflow-x-hidden">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-80 w-64 flex-shrink-0 rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  if (!nfts?.length) {
    return (
      <div className="space-y-4">
        <h2 className="text-2xl font-bold text-foreground">{title}</h2>
        <p className="text-muted-foreground">No NFTs found</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold text-foreground">{title}</h2>
      <div 
        ref={scrollRef}
        className="flex gap-4 overflow-x-hidden scroll-smooth"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
      >
        {nfts.map((nft) => (
          <div key={nft.nft_id} className="flex-shrink-0 w-64">
            <NFTCard
              id={nft.nft_id}
              name={nft.nft_name}
              image={nft.nft_image_url}
              creator={nft.creator_display_name || nft.creator_wallet}
              price={nft.price}
              isListed={nft.is_listed}
            />
          </div>
        ))}
      </div>
    </div>
  );
}