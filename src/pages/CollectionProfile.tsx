import { useEffect, useState, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { useAllCollectionStats } from "@/hooks/useAllCollectionStats";
import { useExternalCollection } from "@/hooks/useExternalCollectionStats";
import { useCollectionNFTsWithMarketplace } from "@/hooks/useCollectionNFTsWithMarketplace";
import { useExternalCollectionStats, useExternalCollectionMarketplaceItems } from "@/hooks/useExternalMarketplaceItems";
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
import { BuyNFTDialog } from "@/components/marketplace/BuyNFTDialog";
import { ShoppingCart } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { formatEther } from "viem";

// Removed pagination - displaying all NFTs

const CollectionProfile = () => {
  const { collectionAddress } = useParams<{ collectionAddress: string }>();
  const navigate = useNavigate();
  const { address } = useWallet();
  
  // Try to get collection from both sources
  const { data: allCollections, isLoading: statsLoading } = useAllCollectionStats();
  const { data: externalCollection } = useExternalCollection(collectionAddress);
  
  // Get NFTs enriched with marketplace data
  const {
    data: collectionNFTs = [],
    isLoading: nftsLoading,
    isLoadingMore,
    refetch: refetchNFTs,
  } = useCollectionNFTsWithMarketplace(collectionAddress);
  
  // Get external marketplace stats for floor price
  const { data: externalMarketplaceStats } = useExternalCollectionStats(collectionAddress);
  // Get external marketplace items directly for floor buying
  const { data: externalMarketplaceItems = [] } = useExternalCollectionMarketplaceItems(collectionAddress || '');
  
  // Get Lumio marketplace items for this collection
  const { data: lumioMarketplaceItems = [] } = useQuery({
    queryKey: ['lumio-marketplace-items', collectionAddress],
    queryFn: async () => {
      if (!collectionAddress) return [];
      const { data, error } = await supabase
        .from('marketplace_items')
        .select('*')
        .eq('contract_address', collectionAddress.toLowerCase())
        .eq('is_active', true)
        .eq('listing_type', 'fixed_price')
        .order('price', { ascending: true });
      
      if (error) throw error;
      return data || [];
    },
    enabled: !!collectionAddress,
    staleTime: 60 * 1000,
  });

  const { followCollection, unfollowCollection, isFollowingCollection, isFollowingMutation, isUnfollowing } =
    useCollectionFollow();

  const [collection, setCollection] = useState<any>(null);
  const [imageError, setImageError] = useState(false);
  const [filterMode, setFilterMode] = useState<"all" | "listed" | "unlisted">("all");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [collectionImage, setCollectionImage] = useState<string>("");
  // Removed pagination state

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
    if (filterMode === "listed") return nft.hasActiveListing;
    if (filterMode === "unlisted") return !nft.hasActiveListing;
    return true; // "all"
  });

  // Calculate floor price and floor listing from BOTH sources
  const { calculatedFloorPrice, floorListing, floorListingSource } = useMemo(() => {
    // External marketplace floor
    const externalFloor = externalMarketplaceItems
      .filter((item) => item.is_active)
      .sort((a, b) => parseFloat(String(a.price)) - parseFloat(String(b.price)))[0];
    const externalFloorPrice = externalFloor ? parseFloat(String(externalFloor.price)) : Infinity;

    // Lumio marketplace floor
    const lumioFloor = lumioMarketplaceItems[0]; // Already sorted by price ascending
    const lumioFloorPrice = lumioFloor ? parseFloat(formatEther(BigInt(lumioFloor.price))) : Infinity;

    // Determine which is cheaper
    if (externalFloorPrice <= lumioFloorPrice && externalFloor) {
      return {
        calculatedFloorPrice: externalFloorPrice,
        floorListing: externalFloor,
        floorListingSource: 'external' as const,
      };
    } else if (lumioFloor) {
      return {
        calculatedFloorPrice: lumioFloorPrice,
        floorListing: lumioFloor,
        floorListingSource: 'lumio' as const,
      };
    }

    // Fallback to external stats if no active listings
    return {
      calculatedFloorPrice: externalMarketplaceStats?.floor_price 
        ? Number(externalMarketplaceStats.floor_price) 
        : 0,
      floorListing: null,
      floorListingSource: null,
    };
  }, [externalMarketplaceItems, lumioMarketplaceItems, externalMarketplaceStats]);

  // Listed count from both sources
  const listedCount = (externalMarketplaceStats?.total_listed 
    ? Number(externalMarketplaceStats.total_listed) 
    : 0) + lumioMarketplaceItems.length || collectionNFTs.filter((nft) => nft.hasActiveListing).length;

  const isLoading = statsLoading || nftsLoading;

  // Display all filtered NFTs without pagination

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
            <div className="flex items-center justify-between gap-2">
              <div className="text-2xl font-bold text-foreground">
                {calculatedFloorPrice > 0 ? `${calculatedFloorPrice.toFixed(3)} G` : "Not Listed"}
              </div>
              {/* External marketplace (OpenMarket) floor listing with list_id */}
              {floorListing && floorListingSource === 'external' && 'list_id' in floorListing && floorListing.list_id && (
                <BuyNFTDialog
                  listId={String(floorListing.list_id)}
                  price={String(floorListing.price)}
                  payToken="0x0000000000000000000000000000000000000000"
                  maxAmount={1}
                  sellerAddress={floorListing.seller_address}
                >
                  <Button size="sm" className="gap-1">
                    <ShoppingCart className="w-3 h-3" />
                    Buy Floor
                  </Button>
                </BuyNFTDialog>
              )}
              {/* External marketplace without list_id - navigate to NFT page */}
              {floorListing && floorListingSource === 'external' && 'token_id' in floorListing && !floorListing.list_id && (
                <Button 
                  size="sm" 
                  className="gap-1"
                  onClick={() => {
                    navigate(`/nft/${floorListing.collection_address}/${floorListing.token_id}`);
                  }}
                >
                  <ShoppingCart className="w-3 h-3" />
                  Buy Floor
                </Button>
              )}
              {/* Lumio marketplace floor listing */}
              {floorListing && floorListingSource === 'lumio' && 'contract_address' in floorListing && (
                <Button 
                  size="sm" 
                  className="gap-1"
                  onClick={() => {
                    // Navigate to NFT page for Lumio marketplace purchase
                    navigate(`/nft/${floorListing.contract_address}/${floorListing.token_id}`);
                  }}
                >
                  <ShoppingCart className="w-3 h-3" />
                  Buy Floor
                </Button>
              )}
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
                {filteredNFTs.map((nft) => {
                  // Determine listing type and status
                  const hasExternalListing = !!nft.externalListing;
                  const hasLumioListing = nft.isListed || nft.isAuction;
                  const isAnyAuction = nft.isAuction || (hasExternalListing && nft.externalListing?.listing_type === 'auction');
                  
                  return (
                    <div key={`${nft.collection_address}-${nft.token_id}`} className="relative">
                      {!nft.hasActiveListing && (
                        <div className="absolute top-4 right-4 z-10">
                          <Badge variant="secondary">Not Listed</Badge>
                        </div>
                      )}
                      {isAnyAuction && (
                        <div className="absolute top-4 right-4 z-10">
                          <Badge variant="default">Auction</Badge>
                        </div>
                      )}
                      {hasExternalListing && (
                        <div className="absolute top-4 left-4 z-10">
                          <Badge variant="outline" className="bg-blue-500/20 border-blue-500/50 text-blue-400">
                            Gravity NFT
                          </Badge>
                        </div>
                      )}
                      <NFTMarketplaceCard
                        listing={{
                          collection: nft.collection_address,
                          tokenId: BigInt(nft.token_id),
                          seller: nft.externalListing?.seller_address || nft.seller || nft.owner_address,
                          price: hasExternalListing 
                            ? BigInt(Math.floor(parseFloat(String(nft.externalListing!.price)) * 1e18))
                            : BigInt(Math.floor(Number(nft.price || 0))),
                          active: nft.hasActiveListing,
                          isPrivate: nft.isPrivate || false,
                          allowedBuyer: nft.allowedBuyer || "",
                        }}
                        collectionAddress={nft.collection_address}
                        metadata={{
                          name: nft.name || `NFT #${nft.token_id}`,
                          description: nft.description || "",
                          image: nft.image_url || "",
                          attributes: Array.isArray(nft.attributes) ? nft.attributes : [],
                        }}
                        externalListing={nft.externalListing ? {
                          ...nft.externalListing,
                          price: String(nft.externalListing.price)
                        } : undefined}
                        key={`${nft.collection_address}-${nft.token_id}`}
                      />
                    </div>
                  );
                })}
              </div>

              {/* Loading More Indicator */}
              {isLoadingMore && (
                <div className="flex items-center justify-center py-8 text-muted-foreground">
                  <RefreshCw className="w-5 h-5 mr-2 animate-spin" />
                  <span>Loading more NFTs in background...</span>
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
