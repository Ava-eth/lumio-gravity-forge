import { useEffect, useState, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { useAllCollectionStats } from "@/hooks/useAllCollectionStats";
import { useExternalCollection } from "@/hooks/useExternalCollectionStats";
import { useCollectionNFTsWithMarketplace } from "@/hooks/useCollectionNFTsWithMarketplace";
import { useExternalCollectionStats, useExternalCollectionMarketplaceItems } from "@/hooks/useExternalMarketplaceItems";
import { useLumioCollectionMarketplaceItems } from "@/hooks/useLumioMarketplaceItems";
import { NFTMarketplaceCard } from "@/components/ui/nft-marketplace-card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ArrowLeft,
  Users,
  Package,
  TrendingUp,
  RefreshCw,
  UserPlus,
  UserMinus,
  Copy,
  Share2,
  Info,
  Search,
  LayoutGrid,
  List,
  SlidersHorizontal,
  Activity,
  Tag,
  BarChart3,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ShimmerGrid } from "@/components/ui/shimmer-card";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useCollectionFollow } from "@/hooks/useCollectionFollow";
import { useWallet } from "@/hooks/useWallet";
import { convertImgurUrl } from "@/lib/imgurUtils";
import { BuyNFTDialog } from "@/components/marketplace/BuyNFTDialog";
import { ShoppingCart, Check } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { ActivityFeed } from "@/components/ui/activity-feed";
import verifiedBadge from "@/assets/verified.png";
import { useIsLumioCollection } from "@/hooks/useIsLumioCollection";

const CollectionProfile = () => {
  const { collectionAddress } = useParams<{ collectionAddress: string }>();
  const navigate = useNavigate();
  const { address } = useWallet();
  
  // Check if this is a Lumio Factory collection
  const { isLumioCollection } = useIsLumioCollection(collectionAddress);
  
  // Try to get collection from both sources
  const { data: allCollections, isLoading: statsLoading } = useAllCollectionStats();
  const { data: externalCollection } = useExternalCollection(collectionAddress);
  
  // Get NFTs enriched with marketplace data (pass isLumioCollection to avoid stale indexer data)
  const {
    data: collectionNFTs = [],
    isLoading: nftsLoading,
    isLoadingMore,
    refetch: refetchNFTs,
  } = useCollectionNFTsWithMarketplace(collectionAddress, isLumioCollection);
  
  // Get external marketplace stats for floor price
  const { data: externalMarketplaceStats } = useExternalCollectionStats(collectionAddress);
  // Get external marketplace items directly for floor buying
  const { data: externalMarketplaceItems = [] } = useExternalCollectionMarketplaceItems(collectionAddress || '');
  
  // Get Lumio marketplace items for this collection (dedicated hook with auto-refresh)
  const { data: lumioMarketplaceItems = [] } = useLumioCollectionMarketplaceItems(collectionAddress || '');

  // Get collection activity (limited for display)
  const { data: collectionActivity = [] } = useQuery({
    queryKey: ['collection-activity', collectionAddress],
    queryFn: async () => {
      if (!collectionAddress) return [];
      const { data, error } = await supabase
        .from('activities')
        .select('id, user_id, nft_id, activity_type, from_address, to_address, price, currency, transaction_hash, created_at, nft_name, nft_image_url, collection_address, token_id, buyer_address, seller_address')
        .eq('collection_address', collectionAddress.toLowerCase())
        .order('created_at', { ascending: false })
        .limit(50);
      
      if (error) throw error;
      return data || [];
    },
    enabled: !!collectionAddress,
    staleTime: 60 * 1000,
  });

  // Get total volume from ALL sales (not limited)
  const { data: totalVolume = 0 } = useQuery({
    queryKey: ['collection-total-volume', collectionAddress],
    queryFn: async () => {
      if (!collectionAddress) return 0;
      const { data, error } = await supabase
        .from('activities')
        .select('price')
        .eq('collection_address', collectionAddress.toLowerCase())
        .in('activity_type', ['sale', 'bought']);
      
      if (error) throw error;
      return (data || []).reduce((sum, a) => sum + (a.price || 0), 0);
    },
    enabled: !!collectionAddress,
    staleTime: 60 * 1000,
  });

  const { followCollection, unfollowCollection, isFollowingCollection, isFollowingMutation, isUnfollowing } =
    useCollectionFollow();

  // Fetch collection creator info (for Lumio Factory collections)
  const { data: creatorData } = useQuery({
    queryKey: ['collection-creator', collectionAddress],
    queryFn: async () => {
      if (!collectionAddress) return null;
      
      // First get the user_id from user_contracts
      const { data: contractData, error: contractError } = await supabase
        .from('user_contracts')
        .select('user_id')
        .eq('contract_address', collectionAddress.toLowerCase())
        .maybeSingle();
      
      if (contractError || !contractData?.user_id) {
        console.log('Creator lookup: No user_id found for collection', collectionAddress);
        return null;
      }
      
      // Then get the user's profile info
      const { data: userData, error: userError } = await supabase
        .from('users')
        .select('display_name, avatar_url, is_verified_creator, wallet_address, has_g_domain')
        .eq('id', contractData.user_id)
        .maybeSingle();
      
      if (userError || !userData) {
        console.log('Creator lookup: No user found for user_id', contractData.user_id, userError);
        return null;
      }
      
      console.log('Creator found:', userData);
      return userData;
    },
    enabled: !!collectionAddress,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch deployer profile info for external collections
  const { data: deployerData } = useQuery({
    queryKey: ['collection-deployer', externalCollection?.deployer_address],
    queryFn: async () => {
      const deployerAddress = externalCollection?.deployer_address;
      if (!deployerAddress) return null;
      
      const { data: userData, error } = await supabase
        .from('users')
        .select('display_name, avatar_url, is_verified_creator, wallet_address, has_g_domain')
        .eq('wallet_address', deployerAddress.toLowerCase())
        .maybeSingle();
      
      if (error || !userData) {
        console.log('Deployer lookup: No profile found for', deployerAddress);
        // Return a minimal object with just the wallet address so we can display it
        return { wallet_address: deployerAddress };
      }
      
      console.log('Deployer found:', userData);
      return userData;
    },
    enabled: !!externalCollection?.deployer_address,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  const [collection, setCollection] = useState<any>(null);
  const [imageError, setImageError] = useState(false);
  const [filterMode, setFilterMode] = useState<"all" | "listed" | "unlisted">("all");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [collectionImage, setCollectionImage] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("price_low");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [activeTab, setActiveTab] = useState("items");
  const [copied, setCopied] = useState(false);

  const isFollowing = collectionAddress ? isFollowingCollection(collectionAddress) : false;

  const handleFollowToggle = () => {
    if (!collectionAddress) return;

    if (isFollowing) {
      unfollowCollection.mutate(collectionAddress);
    } else {
      followCollection.mutate(collectionAddress);
    }
  };

  const handleCopyAddress = async () => {
    if (!collectionAddress) return;
    await navigator.clipboard.writeText(collectionAddress);
    setCopied(true);
    toast.success("Address copied to clipboard");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      await navigator.share({ title: collection?.collection_name, url });
    } else {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied to clipboard");
    }
  };

  useEffect(() => {
    if (!collectionAddress) return;

    const fetchCollectionData = async () => {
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
      if (!foundCollection && externalCollection) {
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

  // Filter and sort NFTs
  const filteredNFTs = useMemo(() => {
    let nfts = collectionNFTs.filter((nft) => {
      if (filterMode === "listed") return nft.hasActiveListing;
      if (filterMode === "unlisted") return !nft.hasActiveListing;
      return true;
    });

    // Search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      nfts = nfts.filter(nft => 
        nft.name?.toLowerCase().includes(query) ||
        String(nft.token_id).includes(query)
      );
    }

    // Sort - always prioritize listed items first, then apply secondary sort
    return nfts.sort((a, b) => {
      // Primary sort: listed items first
      const aListed = a.hasActiveListing ? 1 : 0;
      const bListed = b.hasActiveListing ? 1 : 0;
      if (bListed !== aListed) {
        return bListed - aListed; // Listed items come first
      }
      
      // Secondary sort based on sortBy
      switch (sortBy) {
        case "price_low":
          return Number(a.price || 0) - Number(b.price || 0);
        case "price_high":
          return Number(b.price || 0) - Number(a.price || 0);
        case "token_id":
          return Number(a.token_id) - Number(b.token_id);
        default:
          return 0;
      }
    });
  }, [collectionNFTs, filterMode, searchQuery, sortBy]);

  // Calculate floor price and floor listing from BOTH sources
  const { calculatedFloorPrice, floorListing, floorListingSource } = useMemo(() => {
    console.log('🔍 Calculating floor price for:', collectionAddress);
    console.log('  External items:', externalMarketplaceItems.length);
    console.log('  Lumio items:', lumioMarketplaceItems.length);
    
    // External marketplace floor
    const externalFloor = externalMarketplaceItems
      .filter((item) => item.is_active)
      .sort((a, b) => parseFloat(String(a.price)) - parseFloat(String(b.price)))[0];
    const externalFloorPrice = externalFloor ? parseFloat(String(externalFloor.price)) : Infinity;

    // Lumio marketplace floor - price is stored in G units directly (not Wei)
    const lumioFloor = lumioMarketplaceItems[0]; // Already sorted by price ascending
    const lumioFloorPrice = lumioFloor ? parseFloat(String(lumioFloor.price)) : Infinity;

    console.log('  External floor:', externalFloorPrice, externalFloor);
    console.log('  Lumio floor:', lumioFloorPrice, lumioFloor);

    // Determine which is cheaper
    if (externalFloorPrice <= lumioFloorPrice && externalFloor) {
      console.log('  ✅ Using external floor:', externalFloorPrice);
      return {
        calculatedFloorPrice: externalFloorPrice,
        floorListing: externalFloor,
        floorListingSource: 'external' as const,
      };
    } else if (lumioFloor) {
      console.log('  ✅ Using Lumio floor:', lumioFloorPrice);
      return {
        calculatedFloorPrice: lumioFloorPrice,
        floorListing: lumioFloor,
        floorListingSource: 'lumio' as const,
      };
    }

    // Fallback to external stats if no active listings
    console.log('  ⚠️ No active listings, using stats fallback');
    return {
      calculatedFloorPrice: externalMarketplaceStats?.floor_price 
        ? Number(externalMarketplaceStats.floor_price) 
        : 0,
      floorListing: null,
      floorListingSource: null,
    };
  }, [externalMarketplaceItems, lumioMarketplaceItems, externalMarketplaceStats, collectionAddress]);

  // Listed count from both sources
  const listedCount = (externalMarketplaceStats?.total_listed 
    ? Number(externalMarketplaceStats.total_listed) 
    : 0) + lumioMarketplaceItems.length || collectionNFTs.filter((nft) => nft.hasActiveListing).length;

  const isLoading = statsLoading || nftsLoading;

  // Calculate unique holders percentage
  const holdersPercentage = collection?.total_supply && collection?.total_holders 
    ? ((collection.total_holders / collection.total_supply) * 100).toFixed(1)
    : null;

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col bg-background bg-gradient-hero" style={{ backgroundAttachment: 'fixed' }}>
        <Navbar />
        <main className="flex-1">
          <Skeleton className="h-48 w-full" />
          <div className="container mx-auto px-4 -mt-16 relative z-10">
            <Skeleton className="h-32 w-32 rounded-xl" />
            <Skeleton className="h-8 w-64 mt-4" />
            <div className="flex gap-8 mt-6">
              <Skeleton className="h-16 w-32" />
              <Skeleton className="h-16 w-32" />
              <Skeleton className="h-16 w-32" />
              <Skeleton className="h-16 w-32" />
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (!collection) {
    return (
      <div className="min-h-screen flex flex-col bg-background bg-gradient-hero" style={{ backgroundAttachment: 'fixed' }}>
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
    <div className="min-h-screen flex flex-col bg-background bg-gradient-hero" style={{ backgroundAttachment: 'fixed' }}>
      <Navbar />

      <main className="flex-1">
        {/* Banner Section */}
        <div className="relative h-48 md:h-64 w-full overflow-hidden">
          {collectionImage && !imageError ? (
            <img
              src={collectionImage}
              alt="Banner"
              className="w-full h-full object-cover blur-sm scale-110 opacity-60"
              onError={() => setImageError(true)}
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-primary/30 via-accent/20 to-background" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/50 to-transparent" />
        </div>

        {/* Sticky Collection Info + Tabs Section */}
        <div className="sticky top-16 z-40 bg-background border-b border-border/50">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className="flex flex-col md:flex-row gap-4 items-start">
              {/* Collection Avatar */}
              <div className="w-24 h-24 md:w-28 md:h-28 rounded-xl overflow-hidden border-2 border-border shadow-lg flex-shrink-0 bg-card">
                {collectionImage && !imageError ? (
                  <img
                    src={collectionImage}
                    alt={collection.collection_name}
                    className="w-full h-full object-cover"
                    onError={() => setImageError(true)}
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center">
                    <Package className="w-10 h-10 text-muted-foreground" />
                  </div>
                )}
              </div>

              {/* Collection Details */}
              <div className="flex-1 min-w-0">
                {/* Name and Actions Row */}
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl md:text-3xl font-bold text-foreground truncate">
                    {collection.collection_name}
                  </h1>
                  {collection.is_verified && (
                    <img src="https://imgur.com/2OGgRaf.png" alt="Verified" className="h-6 w-6" />
                  )}
                  <div className="flex items-center gap-1 ml-auto">
                    <Button variant="ghost" size="icon" onClick={handleCopyAddress} className="h-8 w-8">
                      {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                    </Button>
                    <Button variant="ghost" size="icon" onClick={handleShare} className="h-8 w-8">
                      <Share2 className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <Info className="w-4 h-4" />
                    </Button>
                  </div>
                </div>

                {/* Creator Row */}
                <div className="flex items-center gap-1.5 mt-0.5">
                  {creatorData ? (
                    <>
                      <span 
                        className="text-foreground font-medium text-sm hover:text-lumio-primary cursor-pointer transition-colors"
                        onClick={() => navigate(`/profile/${creatorData.wallet_address}`)}
                      >
                        {creatorData.display_name || `${creatorData.wallet_address?.slice(0, 6)}...${creatorData.wallet_address?.slice(-4)}`}
                      </span>
                      {creatorData.is_verified_creator && (
                        <img src={verifiedBadge} alt="Verified Creator" className="h-4 w-4" />
                      )}
                    </>
                  ) : deployerData ? (
                    <>
                      <span 
                        className="text-foreground font-medium text-sm hover:text-lumio-primary cursor-pointer transition-colors"
                        onClick={() => navigate(`/profile/${deployerData.wallet_address}`)}
                      >
                        {'display_name' in deployerData && deployerData.display_name 
                          ? deployerData.display_name 
                          : `${deployerData.wallet_address?.slice(0, 6)}...${deployerData.wallet_address?.slice(-4)}`}
                      </span>
                      {'is_verified_creator' in deployerData && deployerData.is_verified_creator && (
                        <img src={verifiedBadge} alt="Verified Creator" className="h-4 w-4" />
                      )}
                    </>
                  ) : externalCollection?.deployer_address ? (
                    <span 
                      className="text-foreground font-medium text-sm hover:text-lumio-primary cursor-pointer transition-colors"
                      onClick={() => navigate(`/profile/${externalCollection.deployer_address}`)}
                    >
                      {externalCollection.deployer_address.slice(0, 6)}...{externalCollection.deployer_address.slice(-4)}
                    </span>
                  ) : (
                    <span className="text-foreground font-medium text-sm">
                      {'collection_type' in collection && collection.collection_type === 'external' ? 'Unknown Creator' : 'Lumio Collection'}
                    </span>
                  )}
                </div>

                {/* Tags Row */}
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <Badge variant="secondary" className="text-xs px-2 py-0.5 bg-foreground/10 border-foreground/20">
                    <Package className="w-3 h-3 mr-1" />
                    {collection.total_supply?.toLocaleString() || 0}
                  </Badge>
                  <Badge variant="secondary" className="text-xs px-2 py-0.5 bg-foreground/10 border-foreground/20">
                    <Tag className="w-3 h-3 mr-1" />
                    {listedCount} Listed
                  </Badge>
                </div>

                {/* Stats Row */}
                <div className="flex flex-wrap items-center gap-4 md:gap-8 mt-3">
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Floor Price</p>
                    <div className="flex items-center gap-1.5">
                      <span className="text-lg font-bold text-foreground">
                        {calculatedFloorPrice > 0 ? `${calculatedFloorPrice.toFixed(3)}` : "—"}
                      </span>
                      <span className="text-xs text-muted-foreground">G</span>
                      {floorListing && (
                        <>
                          {floorListingSource === 'external' && 'list_id' in floorListing && floorListing.list_id && (
                            <BuyNFTDialog
                              listId={String(floorListing.list_id)}
                              price={String(floorListing.price)}
                              payToken="0x0000000000000000000000000000000000000000"
                              maxAmount={1}
                              sellerAddress={floorListing.seller_address}
                            >
                              <Button size="sm" variant="secondary" className="ml-1 h-6 text-xs">
                                <ShoppingCart className="w-3 h-3 mr-1" />
                                Buy Floor
                              </Button>
                            </BuyNFTDialog>
                          )}
                          {floorListingSource === 'external' && !floorListing.list_id && 'token_id' in floorListing && (
                            <Button 
                              size="sm" 
                              variant="secondary"
                              className="ml-1 h-6 text-xs"
                              onClick={() => navigate(`/nft/${floorListing.collection_address}/${floorListing.token_id}`)}
                            >
                              <ShoppingCart className="w-3 h-3 mr-1" />
                              Buy Floor
                            </Button>
                          )}
                          {floorListingSource === 'lumio' && 'contract_address' in floorListing && (
                            <Button 
                              size="sm" 
                              variant="secondary"
                              className="ml-1 h-6 text-xs"
                              onClick={() => navigate(`/nft/${floorListing.contract_address}/${floorListing.token_id}`)}
                            >
                              <ShoppingCart className="w-3 h-3 mr-1" />
                              Buy Floor
                            </Button>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Total Volume</p>
                    <div className="flex items-center gap-1.5">
                      <span className="text-lg font-bold text-foreground">
                        {totalVolume > 0 ? totalVolume.toFixed(2) : "—"}
                      </span>
                      <span className="text-xs text-muted-foreground">G</span>
                    </div>
                  </div>

                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Owners (Unique)</p>
                    <div className="flex items-center gap-1.5">
                      <span className="text-lg font-bold text-foreground">
                        {collection.total_holders?.toLocaleString() || "—"}
                      </span>
                      {holdersPercentage && (
                        <span className="text-xs text-muted-foreground">({holdersPercentage}%)</span>
                      )}
                    </div>
                  </div>

                  {/* Follow Button */}
                  {address && (
                    <Button
                      variant={isFollowing ? "outline" : "default"}
                      size="sm"
                      onClick={handleFollowToggle}
                      disabled={isFollowingMutation || isUnfollowing}
                      className="ml-auto h-8"
                    >
                      {isFollowing ? (
                        <>
                          <UserMinus className="w-4 h-4 mr-1" />
                          Following
                        </>
                      ) : (
                        <>
                          <UserPlus className="w-4 h-4 mr-1" />
                          Follow
                        </>
                      )}
                    </Button>
                  )}
                </div>
              </div>
            </div>

            {/* Tabs */}
            <div className="mt-4 pt-3 border-t border-border/30">
              <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList className="bg-transparent rounded-none w-full justify-start gap-2 h-auto p-0">
                  {[
                    { value: 'items', icon: LayoutGrid, label: 'Items' },
                    { value: 'activity', icon: Activity, label: 'Activity' },
                    { value: 'analytics', icon: BarChart3, label: 'Analytics' },
                  ].map(tab => (
                    <button
                      key={tab.value}
                      onClick={() => setActiveTab(tab.value)}
                      className={cn(
                        "flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-lg transition-colors",
                        activeTab === tab.value
                          ? "bg-foreground text-background"
                          : "border border-border hover:bg-muted/50 text-foreground"
                      )}
                    >
                      <tab.icon className="w-4 h-4" />
                      {tab.label}
                    </button>
                  ))}
                </TabsList>
              </Tabs>
            </div>
          </div>
        </div>

        {/* Content Section */}
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            {/* Items Tab */}
            <TabsContent value="items" className="mt-0">
              {/* Filter Bar */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 mb-6">
                {/* Filter Toggle */}
                <div className="flex items-center gap-1 bg-card border border-border rounded-xl p-1">
                  {(['all', 'listed', 'unlisted'] as const).map(mode => (
                    <button
                      key={mode}
                      onClick={() => setFilterMode(mode)}
                      className={cn(
                        "px-3 py-1.5 text-sm font-medium rounded-lg transition-colors capitalize",
                        filterMode === mode
                          ? "bg-foreground text-background"
                          : "hover:bg-muted/50 text-foreground"
                      )}
                    >
                      {mode === 'all' ? 'All' : mode === 'listed' ? 'Listed' : 'Unlisted'}
                    </button>
                  ))}
                </div>

                {/* Search */}
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder="Search by name or token ID"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9 h-10"
                  />
                </div>

                <div className="flex items-center gap-2 ml-auto">
                  {/* Sort */}
                  <Select value={sortBy} onValueChange={setSortBy}>
                    <SelectTrigger className="w-40 h-10">
                      <SelectValue placeholder="Sort by" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="price_low">Price: Low to High</SelectItem>
                      <SelectItem value="price_high">Price: High to Low</SelectItem>
                      <SelectItem value="token_id">Token ID</SelectItem>
                    </SelectContent>
                  </Select>

                  {/* View Mode */}
                  <div className="flex items-center border border-border rounded-xl overflow-hidden">
                    <button
                      onClick={() => setViewMode("grid")}
                      className={cn(
                        "h-10 w-10 flex items-center justify-center transition-colors",
                        viewMode === "grid"
                          ? "bg-foreground text-background"
                          : "hover:bg-muted/50 text-foreground"
                      )}
                    >
                      <LayoutGrid className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setViewMode("list")}
                      className={cn(
                        "h-10 w-10 flex items-center justify-center transition-colors",
                        viewMode === "list"
                          ? "bg-foreground text-background"
                          : "hover:bg-muted/50 text-foreground"
                      )}
                    >
                      <List className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Refresh */}
                  <Button variant="outline" size="icon" onClick={handleRefresh} disabled={isRefreshing} className="h-10 w-10">
                    <RefreshCw className={`w-4 h-4 ${isRefreshing ? "animate-spin" : ""}`} />
                  </Button>
                </div>
              </div>

              {/* Item Count */}
              <p className="text-sm text-muted-foreground mb-4">
                {filteredNFTs.length} / {collectionNFTs.length} items
              </p>

              {/* NFT Grid */}
              {nftsLoading ? (
                <ShimmerGrid count={8} variant="nft" columns={4} />
              ) : filteredNFTs.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Package className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p className="text-lg font-medium">
                    {searchQuery ? "No NFTs match your search" : 
                     filterMode === "listed" ? "No NFTs currently listed" :
                     filterMode === "unlisted" ? "No unlisted NFTs" : "No NFTs in this collection"}
                  </p>
                </div>
              ) : (
                <>
                  <div className={viewMode === "grid" 
                    ? "grid grid-cols-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3" 
                    : "flex flex-col gap-2"
                  }>
                    {filteredNFTs.map((nft) => {
                      const hasExternalListing = !!nft.externalListing;
                      const isAnyAuction = nft.isAuction || (hasExternalListing && nft.externalListing?.listing_type === 'auction');
                      
                      return (
                        <div key={`${nft.collection_address}-${nft.token_id}`} className="relative">
                          {!nft.hasActiveListing && (
                            <div className="absolute top-3 right-3 z-10">
                              <Badge variant="secondary" className="text-xs">Not Listed</Badge>
                            </div>
                          )}
                          {isAnyAuction && (
                            <div className="absolute top-3 right-3 z-10">
                              <Badge variant="default" className="text-xs">Auction</Badge>
                            </div>
                          )}
                          {hasExternalListing && (
                            <div className="absolute top-3 left-3 z-10">
                              <Badge variant="outline" className="bg-primary/20 border-primary/50 text-primary text-xs">
                                Gravity
                              </Badge>
                            </div>
                          )}
                          <NFTMarketplaceCard
                            listing={{
                              collection: nft.collection_address,
                              tokenId: BigInt(nft.token_id),
                              seller: nft.externalListing?.seller_address || nft.seller || nft.owner_address,
                              price: hasExternalListing 
                                ? (() => {
                                    // External listings: price is already in wei format from blockchain
                                    const priceStr = String(nft.externalListing!.price);
                                    // If price looks like a decimal (contains '.'), it's in G and needs conversion
                                    if (priceStr.includes('.')) {
                                      return BigInt(Math.floor(parseFloat(priceStr) * 1e18));
                                    }
                                    // Otherwise it's already in wei
                                    return BigInt(priceStr);
                                  })()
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
                          />
                        </div>
                      );
                    })}
                  </div>

                  {isLoadingMore && (
                    <div className="flex items-center justify-center py-8 text-muted-foreground">
                      <RefreshCw className="w-5 h-5 mr-2 animate-spin" />
                      <span>Loading more NFTs...</span>
                    </div>
                  )}
                </>
              )}
            </TabsContent>

            {/* Activity Tab */}
            <TabsContent value="activity" className="mt-6">
              {collectionActivity.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Activity className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p className="text-lg font-medium">No activity recorded yet</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {collectionActivity.map((activity) => (
                    <div 
                      key={activity.id} 
                      className="flex items-center gap-4 p-4 bg-card rounded-lg border border-border hover:bg-accent/5 transition-colors cursor-pointer"
                      onClick={() => activity.token_id && navigate(`/nft/${activity.collection_address}/${activity.token_id}`)}
                    >
                      {activity.nft_image_url && (
                        <img src={activity.nft_image_url} alt="" className="w-12 h-12 rounded-lg object-cover" />
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-foreground truncate">{activity.nft_name || `#${activity.token_id}`}</p>
                        <p className="text-sm text-muted-foreground capitalize">{activity.activity_type}</p>
                      </div>
                      {activity.price && (
                        <div className="text-right">
                          <p className="font-medium text-foreground">{activity.price} G</p>
                        </div>
                      )}
                      <p className="text-xs text-muted-foreground">
                        {new Date(activity.created_at || '').toLocaleDateString()}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* Analytics Tab */}
            <TabsContent value="analytics" className="mt-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-card rounded-lg border border-border p-6">
                  <div className="flex items-center gap-2 text-muted-foreground text-sm mb-2">
                    <TrendingUp className="w-4 h-4" />
                    Floor Price
                  </div>
                  <p className="text-3xl font-bold text-foreground">
                    {calculatedFloorPrice > 0 ? `${calculatedFloorPrice.toFixed(3)} G` : "—"}
                  </p>
                </div>
                <div className="bg-card rounded-lg border border-border p-6">
                  <div className="flex items-center gap-2 text-muted-foreground text-sm mb-2">
                    <Users className="w-4 h-4" />
                    Total Holders
                  </div>
                  <p className="text-3xl font-bold text-foreground">
                    {collection.total_holders?.toLocaleString() || "—"}
                  </p>
                </div>
                <div className="bg-card rounded-lg border border-border p-6">
                  <div className="flex items-center gap-2 text-muted-foreground text-sm mb-2">
                    <BarChart3 className="w-4 h-4" />
                    Total Volume
                  </div>
                  <p className="text-3xl font-bold text-foreground">
                    {totalVolume > 0 ? `${totalVolume.toFixed(2)} G` : "—"}
                  </p>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default CollectionProfile;
