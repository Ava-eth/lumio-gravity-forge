import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { useBlockchainCollectionStats } from "@/hooks/useBlockchainCollectionStats";
import { useAllMarketplaceListingsOptimized } from "@/hooks/useAllMarketplaceListingsOptimized";
import { NFTMarketplaceCard } from "@/components/ui/nft-marketplace-card";
import { formatEther } from "viem";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, Users, Package, TrendingUp, Eye, Grid, List } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ShimmerGrid } from "@/components/ui/shimmer-card";

const CollectionProfile = () => {
  const { collectionAddress } = useParams<{ collectionAddress: string }>();
  const navigate = useNavigate();
  const { data: allCollections, isLoading: statsLoading } = useBlockchainCollectionStats();
  const { listings: allListings, loading: listingsLoading } = useAllMarketplaceListingsOptimized();

  const [collection, setCollection] = useState<any>(null);
  const [listedNFTs, setListedNFTs] = useState<any[]>([]);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    if (!collectionAddress) return;

    console.log(`🔍 Collection Profile - Looking for: ${collectionAddress}`);
    console.log(`📊 Total listings available: ${allListings?.length || 0}`);

    // Find the collection from stats
    if (allCollections && allCollections.length > 0) {
      const found = allCollections.find(
        (c) => c.collection_address.toLowerCase() === collectionAddress.toLowerCase()
      );
      if (found) {
        setCollection(found);
        setImageError(false);
        console.log(`✅ Found collection: ${found.collection_name}`);
      } else {
        setCollection(null);
        console.log(`❌ Collection not found in stats`);
      }
    }

    // Filter marketplace listings for this collection
    if (allListings && allListings.length > 0) {
      console.log(`🔎 Filtering listings. Sample listing addresses:`, 
        allListings.slice(0, 3).map((l: any) => ({
          collection: l.collection,
          tokenId: l.tokenId?.toString()
        }))
      );
      
      const filtered = allListings.filter(
        (listing: any) => {
          const matches = listing.collection.toLowerCase() === collectionAddress.toLowerCase();
          if (!matches && listing.collection) {
            console.log(`❌ No match: ${listing.collection} !== ${collectionAddress}`);
          }
          return matches;
        }
      );
      
      console.log(`📦 Filtered ${filtered.length} listings for collection ${collectionAddress}`);
      setListedNFTs(filtered);
    } else {
      console.log(`⚠️ No listings to filter`);
      setListedNFTs([]);
    }
  }, [collectionAddress, allCollections, allListings]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const isLoading = statsLoading || listingsLoading;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Navbar />
        <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 flex-1">
          <Skeleton className="h-64 w-full rounded-lg" />
          <Skeleton className="h-96 w-full rounded-lg" />
        </main>
        <Footer />
      </div>
    );
  }

  if (!collection) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Navbar />
        <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1">
          <div className="text-center py-12">
            <h2 className="text-2xl font-bold text-foreground mb-4">Collection Not Found</h2>
            <p className="text-muted-foreground mb-6">
              The collection you're looking for doesn't exist or hasn't been indexed yet.
            </p>
            <Button onClick={() => navigate(-1)} variant="outline">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Go Back
            </Button>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />

      <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 flex-1">
        {/* Back Button */}
        <Button
          onClick={() => navigate(-1)}
          variant="ghost"
          className="mb-4"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </Button>

        {/* Collection Header */}
        <div className="relative rounded-2xl overflow-hidden bg-gradient-to-br from-primary/20 via-accent/20 to-background border border-border">
          <div className="p-8 sm:p-12">
            <div className="flex flex-col md:flex-row gap-8 items-start">
              {/* Collection Image */}
              <div className="w-32 h-32 rounded-2xl overflow-hidden border-4 border-background shadow-2xl flex-shrink-0 bg-accent/50">
                {collection.collection_image && !imageError ? (
                  <img
                    src={collection.collection_image}
                    alt={collection.collection_name}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      console.error('Failed to load collection image:', collection.collection_image);
                      setImageError(true);
                    }}
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center">
                    <Package className="w-16 h-16 text-muted-foreground" />
                  </div>
                )}
              </div>

              {/* Collection Info */}
              <div className="flex-1 space-y-4">
                <h1 className="text-4xl font-bold text-foreground">
                  {collection.collection_name}
                </h1>
                <p className="text-sm text-muted-foreground font-mono break-all">
                  {collectionAddress}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="p-6 space-y-2 bg-card/50 backdrop-blur">
            <div className="flex items-center gap-2 text-muted-foreground text-sm">
              <TrendingUp className="w-4 h-4" />
              Floor Price
            </div>
            <div className="text-2xl font-bold text-foreground">
              {collection.floor_price && collection.floor_price > 0 
                ? `${collection.floor_price.toFixed(3)} G` 
                : "Not Listed"}
            </div>
          </Card>

          <Card className="p-6 space-y-2 bg-card/50 backdrop-blur">
            <div className="flex items-center gap-2 text-muted-foreground text-sm">
              <Users className="w-4 h-4" />
              Holders
            </div>
            <div className="text-2xl font-bold text-foreground">
              {collection.total_holders ?? 0}
            </div>
          </Card>

          <Card className="p-6 space-y-2 bg-card/50 backdrop-blur">
            <div className="flex items-center gap-2 text-muted-foreground text-sm">
              <Package className="w-4 h-4" />
              Total Supply
            </div>
            <div className="text-2xl font-bold text-foreground">
              {collection.total_supply ?? 0}
            </div>
          </Card>

          <Card className="p-6 space-y-2 bg-card/50 backdrop-blur">
            <div className="flex items-center gap-2 text-muted-foreground text-sm">
              <Eye className="w-4 h-4" />
              Listed
            </div>
            <div className="text-2xl font-bold text-foreground">
              {collection.listed_count ?? 0}
            </div>
          </Card>
        </div>

        {/* Listed NFTs Section */}
        <Card className="p-6 space-y-6 bg-card/50 backdrop-blur">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold text-foreground">Listed NFTs</h2>
              <span className="text-muted-foreground text-sm">
                {listedNFTs.length} {listedNFTs.length === 1 ? "item" : "items"}
              </span>
            </div>

            {/* View Mode Toggle */}
            <div className="flex border border-border rounded-lg p-1">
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

          {listingsLoading ? (
            <ShimmerGrid count={4} variant="nft" columns={4} />
          ) : listedNFTs.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Package className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p className="text-lg font-medium">No NFTs currently listed for sale</p>
              <p className="text-sm mt-2">Check back later for new listings in this collection.</p>
            </div>
          ) : (
            <div className={viewMode === "grid" 
              ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6" 
              : "flex flex-col gap-3"
            }>
              {listedNFTs.map((listing) => (
                <NFTMarketplaceCard 
                  key={`listing-${listing.collection}-${listing.tokenId}`}
                  listing={{
                    collection: listing.collection,
                    tokenId: listing.tokenId,
                    seller: listing.seller,
                    price: listing.price,
                    active: true,
                    isPrivate: listing.isPrivate,
                    allowedBuyer: listing.allowedBuyer,
                  }}
                  collectionAddress={listing.collection}
                  metadata={listing.metadata}
                />
              ))}
            </div>
          )}
        </Card>
      </main>

      <Footer />
    </div>
  );
};

export default CollectionProfile;
