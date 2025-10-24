import { useState } from "react";
import { useTopNFTs } from "@/hooks/useTopNFTs";
import { useAllMarketplaceListings } from "@/hooks/useAllMarketplaceListings";
import { NFTCard } from "@/components/ui/nft-card";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Grid, List } from "lucide-react";
import { formatEther } from "viem";
type SortOption = 'most_liked' | 'most_viewed' | 'most_bought' | 'recent';
type ViewMode = 'grid' | 'list';
const sortOptions: {
  value: SortOption;
  label: string;
}[] = [{
  value: 'recent',
  label: 'Most Recent'
}, {
  value: 'most_liked',
  label: 'Most Liked'
}, {
  value: 'most_viewed',
  label: 'Most Viewed'
}, {
  value: 'most_bought',
  label: 'Most Bought'
}];
export function NFTSortedList() {
  const [sortBy, setSortBy] = useState<SortOption>('recent');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const { data: nfts, isLoading: topNFTsLoading } = useTopNFTs(sortBy, 50);
  const { listings, auctions, loading: listingsLoading } = useAllMarketplaceListings();
  
  const isLoading = topNFTsLoading || listingsLoading;
  
  // Combine top NFTs and marketplace listings
  const displayNFTs = nfts?.length ? nfts : [];
  const hasListedNFTs = listings.length > 0;
  const hasAuctions = auctions.length > 0;
  if (isLoading) {
    return <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-foreground">All NFTs</h2>
          <div className="flex items-center gap-4">
            <Skeleton className="h-10 w-40" />
            <Skeleton className="h-10 w-20" />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {Array.from({
          length: 8
        }).map((_, i) => <Skeleton key={i} className="h-80 w-full rounded-lg" />)}
        </div>
      </div>;
  }
  return <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-foreground">Explore</h2>
        <div className="flex items-center gap-4">
          <Select value={sortBy} onValueChange={(value: SortOption) => setSortBy(value)}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {sortOptions.map(option => <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>)}
            </SelectContent>
          </Select>
          
          <div className="flex rounded-lg border">
            <Button variant={viewMode === 'grid' ? 'default' : 'ghost'} size="sm" onClick={() => setViewMode('grid')} className="rounded-r-none">
              <Grid className="h-4 w-4" />
            </Button>
            <Button variant={viewMode === 'list' ? 'default' : 'ghost'} size="sm" onClick={() => setViewMode('list')} className="rounded-l-none">
              <List className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {!displayNFTs?.length && !hasListedNFTs && !hasAuctions ? (
        <div className="text-center py-12">
          <p className="text-muted-foreground">No NFTs found</p>
        </div>
      ) : (
        <>
          {/* Top/Sorted NFTs */}
          {displayNFTs?.length > 0 && (
            <div className={viewMode === 'grid' 
              ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6" 
              : "space-y-4"
            }>
              {displayNFTs.map(nft => (
                <div key={nft.nft_id} className={viewMode === 'list' ? 'w-full' : ''}>
                  <NFTCard 
                    id={nft.nft_id} 
                    name={nft.nft_name} 
                    image={nft.nft_image_url} 
                    creator={nft.creator_display_name || nft.creator_wallet} 
                    price={nft.price} 
                    isListed={nft.is_listed} 
                    variant={viewMode === 'list' ? 'horizontal' : 'default'} 
                    showMetric={true} 
                    metricValue={nft.metric_value} 
                    metricType={sortBy} 
                  />
                </div>
              ))}
            </div>
          )}

          {/* Marketplace Listings (when no top NFTs) */}
          {!displayNFTs?.length && (hasListedNFTs || hasAuctions) && (
            <div className={viewMode === 'grid' 
              ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6" 
              : "space-y-4"
            }>
              {/* Buy Now Listings */}
              {listings.map((listing) => (
                <NFTCard
                  key={`listing-${listing.collection}-${listing.tokenId.toString()}`}
                  image={listing.metadata?.image || ''}
                  name={listing.metadata?.name || `NFT #${listing.tokenId.toString()}`}
                  creator={`${listing.seller.slice(0, 6)}...${listing.seller.slice(-4)}`}
                  price={formatEther(listing.price)}
                  currency="G"
                  variant={viewMode === 'list' ? 'horizontal' : 'default'}
                  collectionAddress={listing.collection}
                  tokenId={listing.tokenId}
                  seller={listing.seller}
                  isMarketplaceListing={true}
                />
              ))}
              
              {/* Auctions */}
              {auctions.map((auction) => (
                <div 
                  key={`auction-${auction.collection}-${auction.tokenId.toString()}`}
                  className={`border border-border rounded-2xl overflow-hidden hover:shadow-lg transition-transform transform hover:scale-[1.02] bg-card ${viewMode === 'list' ? 'flex gap-4' : ''}`}
                >
                  <div className={`relative ${viewMode === 'list' ? 'w-48' : ''}`}>
                    <img 
                      src={auction.metadata?.image || '/placeholder.svg'} 
                      alt={auction.metadata?.name || `NFT #${auction.tokenId.toString()}`} 
                      className={viewMode === 'list' ? 'w-full h-full object-cover' : 'w-full h-56 object-cover'}
                    />
                    <div className="absolute top-2 right-2">
                      <span className="bg-primary text-primary-foreground px-2 py-1 rounded-md text-xs font-medium">
                        Auction
                      </span>
                    </div>
                  </div>
                  <div className="p-4 space-y-2 flex-1">
                    <h3 className="font-bold text-lg truncate">
                      {auction.metadata?.name || `NFT #${auction.tokenId.toString()}`}
                    </h3>
                    <p className="text-sm text-muted-foreground truncate">
                      {auction.metadata?.description || 'No description'}
                    </p>
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground">
                        Min: <span className="font-semibold">{formatEther(auction.minBid)} G</span>
                      </p>
                      {auction.highestBid > 0n && (
                        <p className="text-xs text-primary font-semibold">
                          Current: {formatEther(auction.highestBid)} G
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>;
}