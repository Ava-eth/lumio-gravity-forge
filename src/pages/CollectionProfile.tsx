import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { useAllCollectionStats } from "@/hooks/useAllCollectionStats";
import { useExternalCollection } from "@/hooks/useExternalCollectionStats";
import { useCollectionNFTs } from "@/hooks/useCollectionNFTs";
import { NFTMarketplaceCard } from "@/components/ui/nft-marketplace-card";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ArrowLeft,
  Users,
  Package,
  TrendingUp,
  Eye,
  RefreshCw,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  UserPlus,
  UserMinus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ShimmerGrid } from "@/components/ui/shimmer-card";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useCollectionFollow } from "@/hooks/useCollectionFollow";
import { useWallet } from "@/hooks/useWallet";
import { convertImgurUrl } from "@/lib/imgurUtils";

const ITEMS_PER_PAGE = 8;

const CollectionProfile = () => {
  const { collectionAddress } = useParams<{ collectionAddress: string }>();
  const navigate = useNavigate();
  const { address } = useWallet();
  
  // Try to get collection from both sources
  const { data: allCollections, isLoading: statsLoading } = useAllCollectionStats();
  const { data: externalCollection } = useExternalCollection(collectionAddress);
  
  const {
    data: collectionNFTs = [],
    isLoading: nftsLoading,
    refetch: refetchNFTs,
  } = useCollectionNFTs(collectionAddress);
  const { followCollection, unfollowCollection, isFollowingCollection, isFollowingMutation, isUnfollowing } =
    useCollectionFollow();

  const [collection, setCollection] = useState<any>(null);
  const [imageError, setImageError] = useState(false);
  const [filterMode, setFilterMode] = useState<"all" | "listed" | "unlisted">("all");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [collectionImage, setCollectionImage] = useState<string>("");
  const [currentPage, setCurrentPage] = useState(1);

  const isFollowing = collectionAddress ? isFollowingCollection(collectionAddress) : false;

  const handleFollowToggle = () => {
    if (!collectionAddress) return;

    if (isFollowing) {
      unfollowCollection.mutate(collectionAddress);
    } else {
      followCollection.mutate(collectionAddress);
    }
  };

  useEffect(() => {
    if (!collectionAddress) return;

    const fetchCollectionData = async () => {
      console.log('🔍 CollectionProfile - Fetching data for:', collectionAddress);
      console.log('📊 AllCollections loaded:', allCollections?.length || 0);
      console.log('⏳ Stats loading:', statsLoading);
      
      // Try to fetch from user_contracts first (Lumio Factory collections)
      const { data: contractData, error } = await supabase
        .from("user_contracts")
        .select("display_image, contract_name")
        .eq("contract_address", collectionAddress.toLowerCase())
        .maybeSingle();

      if (error) {
        console.error("Error fetching contract data:", error);
      }

      let foundCollection = null;
      let foundImage = "";

      // Find the collection from unified stats (Lumio + External)
      if (allCollections && allCollections.length > 0) {
        const found = allCollections.find(
          (c) => c.collection_address.toLowerCase() === collectionAddress.toLowerCase(),
        );
        console.log('🔎 Found in allCollections:', !!found, found?.collection_name);
        if (found) {
          foundCollection = found;
          
          const displayImg = convertImgurUrl(contractData?.display_image);
          const collectionImg = convertImgurUrl(found.collection_image);
          
          if (displayImg) {
            foundImage = displayImg;
          } else if (collectionImg) {
            foundImage = collectionImg;
          }
        }
      }
      
      // If not found in unified stats, try external collection API
      console.log('🌐 ExternalCollection loaded:', !!externalCollection, externalCollection?.collection_name);
      if (!foundCollection && externalCollection) {
        console.log('✅ Using external collection data');
        foundCollection = externalCollection;
        if (externalCollection.collection_image) {
          foundImage = convertImgurUrl(externalCollection.collection_image);
        }
      }

      // Update state only after all checks
      if (foundCollection) {
        setCollection(foundCollection);
        if (foundImage) {
          setCollectionImage(foundImage);
          setImageError(false);
        }
      } else if (!statsLoading) {
        // Only set to null if we're done loading and still nothing found
        console.log('❌ No collection data found');
        setCollection(null);
      }
    };

    fetchCollectionData();
  }, [collectionAddress, allCollections, externalCollection, statsLoading]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refetchNFTs();
    setIsRefreshing(false);
  };

  // Filter NFTs based on mode
  const filteredNFTs = collectionNFTs.filter((nft) => {
    if (filterMode === "listed") return nft.isListed || nft.isAuction;
    if (filterMode === "unlisted") return !nft.isListed && !nft.isAuction;
    return true; // "all"
  });

  const listedCount = collectionNFTs.filter((nft) => nft.isListed || nft.isAuction).length;
  const isLoading = statsLoading || nftsLoading;

  // Calculate floor price directly from listed NFTs
  const listedNFTs = collectionNFTs.filter((nft) => (nft.isListed || nft.isAuction) && nft.price > 0);
  const calculatedFloorPrice = listedNFTs.length > 0 ? Math.min(...listedNFTs.map((nft) => Number(nft.price) / 1e18)) : 0;

  // Pagination
  const totalPages = Math.ceil(filteredNFTs.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const paginatedNFTs = filteredNFTs.slice(startIndex, endIndex);

  // Reset to page 1 when filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [filterMode]);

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
        <Button onClick={() => navigate(-1)} variant="ghost" className="mb-4">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </Button>

        {/* Collection Header */}
        <div className="relative rounded-2xl overflow-hidden bg-gradient-to-br from-primary/20 via-accent/20 to-background border border-border">
          <div className="p-8 sm:p-12">
            <div className="flex flex-col md:flex-row gap-8 items-start">
              {/* Collection Image */}
              <div className="w-32 h-32 rounded-2xl overflow-hidden border-4 border-background shadow-2xl flex-shrink-0 bg-accent/50">
                {collectionImage && !imageError ? (
                  <img
                    src={collectionImage}
                    alt={collection.collection_name}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      console.error("Failed to load collection image:", collectionImage);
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
                <div className="flex items-center gap-3 flex-wrap">
                  <h1 className="text-4xl font-bold text-foreground">{collection.collection_name}</h1>
                  {collection.is_verified && (
                    <img src="https://imgur.com/2OGgRaf.png" alt="Verified Collection" className="h-8 w-8 shrink-0" />
                  )}
                  {'collection_type' in collection && collection.collection_type === 'external' && (
                    <Badge variant="outline" className="text-sm px-3 py-1 border-blue-500/30 bg-blue-500/10 text-blue-400">
                      Gravity NFT Collection
                    </Badge>
                  )}
                </div>
                <p className="text-sm text-muted-foreground font-mono break-all">{collectionAddress}</p>

                {/* Follow Button */}
                {address && (
                  <Button
                    variant={isFollowing ? "outline" : "default"}
                    size="default"
                    onClick={handleFollowToggle}
                    disabled={isFollowingMutation || isUnfollowing}
                    className="mt-4"
                  >
                    {isFollowing ? (
                      <>
                        <UserMinus className="w-4 h-4 mr-2" />
                        Unfollow Collection
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-4 h-4 mr-2" />
                        Follow Collection
                      </>
                    )}
                  </Button>
                )}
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
              {calculatedFloorPrice > 0 ? `${calculatedFloorPrice.toFixed(3)} G` : "Not Listed"}
            </div>
          </Card>

          <Card className="p-6 space-y-2 bg-card/50 backdrop-blur">
            <div className="flex items-center gap-2 text-muted-foreground text-sm">
              <Users className="w-4 h-4" />
              Holders
            </div>
            <div className="text-2xl font-bold text-foreground">{collection.total_holders ?? 0}</div>
          </Card>

          <Card className="p-6 space-y-2 bg-card/50 backdrop-blur">
            <div className="flex items-center gap-2 text-muted-foreground text-sm">
              <Package className="w-4 h-4" />
              Total Supply
            </div>
            <div className="text-2xl font-bold text-foreground">{collection.total_supply ?? 0}</div>
          </Card>

          <Card className="p-6 space-y-2 bg-card/50 backdrop-blur">
            <div className="flex items-center gap-2 text-muted-foreground text-sm">
              <Eye className="w-4 h-4" />
              Listed
            </div>
            <div className="text-2xl font-bold text-foreground">{listedCount}</div>
          </Card>
        </div>

        {/* NFTs Section */}
        <Card className="p-6 space-y-6 bg-card/50 backdrop-blur">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold text-foreground">Collection NFTs</h2>
              <span className="text-muted-foreground text-sm">
                Showing {filteredNFTs.length === 0 ? 0 : startIndex + 1}-{Math.min(endIndex, filteredNFTs.length)} of{" "}
                {filteredNFTs.length} {filteredNFTs.length === 1 ? "item" : "items"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Filter buttons */}
              <div className="flex gap-1 border border-border rounded-lg p-1">
                <Button
                  variant={filterMode === "all" ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => setFilterMode("all")}
                >
                  All ({collectionNFTs.length})
                </Button>
                <Button
                  variant={filterMode === "listed" ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => setFilterMode("listed")}
                >
                  Listed ({listedCount})
                </Button>
                <Button
                  variant={filterMode === "unlisted" ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => setFilterMode("unlisted")}
                >
                  Unlisted ({collectionNFTs.length - listedCount})
                </Button>
              </div>

              {/* Refresh button */}
              <Button variant="outline" size="sm" onClick={handleRefresh} disabled={isRefreshing}>
                <RefreshCw className={`w-4 h-4 mr-2 ${isRefreshing ? "animate-spin" : ""}`} />
                Refresh
              </Button>
            </div>
          </div>

          {nftsLoading ? (
            <ShimmerGrid count={8} variant="nft" columns={4} />
          ) : filteredNFTs.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Package className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p className="text-lg font-medium">
                {filterMode === "listed"
                  ? "No NFTs currently listed for sale"
                  : filterMode === "unlisted"
                    ? "No unlisted NFTs in this collection"
                    : "No NFTs in this collection"}
              </p>
              <p className="text-sm mt-2">{filterMode !== "all" && "Try changing the filter to see more NFTs."}</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {paginatedNFTs.map((nft) => (
                  <div key={`${nft.collection_address}-${nft.token_id}`} className="relative">
                    {!nft.isListed && !nft.isAuction && (
                      <div className="absolute top-4 right-4 z-10">
                        <Badge variant="secondary">Not Listed</Badge>
                      </div>
                    )}
                    {nft.isAuction && (
                      <div className="absolute top-4 right-4 z-10">
                        <Badge variant="default">Auction</Badge>
                      </div>
                    )}
                    <NFTMarketplaceCard
                      listing={{
                        collection: nft.collection_address,
                        tokenId: BigInt(nft.token_id),
                        seller: nft.seller || nft.owner_address,
                        price: BigInt(Math.floor(Number(nft.price || 0))),
                        active: nft.isListed || nft.isAuction,
                        isPrivate: nft.isPrivate || false,
                        allowedBuyer: nft.allowedBuyer || "",
                      }}
                      collectionAddress={nft.collection_address}
                      collectionImage={collectionImage}
                      metadata={{
                        name: nft.name || `NFT #${nft.token_id}`,
                        description: nft.description || "",
                        image: nft.image_url || "",
                        attributes: Array.isArray(nft.attributes) ? nft.attributes : [],
                      }}
                    />
                  </div>
                ))}
              </div>

              {/* Pagination Controls */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between pt-6 border-t border-border">
                  <div className="text-sm text-muted-foreground">
                    Page {currentPage} of {totalPages}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                    >
                      <ChevronLeft className="w-4 h-4 mr-1" />
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      disabled={currentPage === totalPages}
                    >
                      Next
                      <ChevronRight className="w-4 h-4 ml-1" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </Card>
      </main>

      <Footer />
    </div>
  );
};

export default CollectionProfile;
