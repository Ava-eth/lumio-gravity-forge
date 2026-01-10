import { useEffect, useState, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { useExternalCollection } from "@/hooks/useExternalCollectionStats";
import { useMarketplaceCollection } from "@/hooks/useMarketplaceCollections";
import { useCollectionNFTsWithMarketplace } from "@/hooks/useCollectionNFTsWithMarketplace";
import { useExternalCollectionStats } from "@/hooks/useExternalMarketplaceItems";
import { NFTMarketplaceCard } from "@/components/ui/nft-marketplace-card";
import { Skeleton } from "@/components/ui/skeleton";
import { InstantSellPanel } from "@/components/marketplace/InstantSellPanel";
import { OpenMarketInstantSellPanel } from "@/components/marketplace/OpenMarketInstantSellPanel";
import { CollectionOffersTab } from "@/components/marketplace/CollectionOffersTab";
import { OpenMarketCollectionOffers } from "@/components/marketplace/OpenMarketCollectionOffers";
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
  Zap,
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
import { useGTokenPrice, formatGWithUSD, formatGAmount } from "@/hooks/useGTokenPrice";

// Debug mode - set to false in production for performance
const DEBUG = import.meta.env.DEV && false;

const CollectionProfile = () => {
  const { collectionAddress } = useParams<{ collectionAddress: string }>();
  const navigate = useNavigate();
  const { address } = useWallet();
  
  // G token USD price for conversions
  const { usdPrice: gTokenUsdPrice } = useGTokenPrice();
  
  // Check if this is a Lumio Factory collection
  const { isLumioCollection } = useIsLumioCollection(collectionAddress);
  
  // PRIMARY: Get collection from unified marketplace_collections table (source of truth)
  const { data: marketplaceCollection, isLoading: marketplaceLoading } = useMarketplaceCollection(collectionAddress);
  
  // FALLBACK: Get external collection info if not in marketplace_collections
  const { data: externalCollection, isLoading: externalLoading } = useExternalCollection(collectionAddress);
  
  // Get NFTs enriched with marketplace data (also returns raw marketplace items)
  const {
    data: collectionNFTs = [],
    isLoading: nftsLoading,
    isLoadingMore,
    refetch: refetchNFTs,
    externalMarketplaceItems = [],
    lumioMarketplaceItems = [],
  } = useCollectionNFTsWithMarketplace(collectionAddress, isLumioCollection);
  
  // Get external marketplace stats for floor price
  const { data: externalMarketplaceStats } = useExternalCollectionStats(collectionAddress);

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

  // Get total volume - prefer marketplace_collections (pre-computed), fallback to live query
  const { data: activityVolume = 0 } = useQuery({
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
    enabled: !!collectionAddress && !marketplaceCollection?.total_volume, // Only query if not in marketplace_collections
    staleTime: 60 * 1000,
  });
  
  // Use marketplace_collections volume if available, otherwise use live query result
  const totalVolume = marketplaceCollection?.total_volume || activityVolume;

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
        if (DEBUG) console.log('Creator lookup: No user_id found for collection', collectionAddress);
        return null;
      }
      
      // Then get the user's profile info
      const { data: userData, error: userError } = await supabase
        .from('users')
        .select('display_name, avatar_url, is_verified_creator, wallet_address, has_g_domain')
        .eq('id', contractData.user_id)
        .maybeSingle();
      
      if (userError || !userData) {
        if (DEBUG) console.log('Creator lookup: No user found for user_id', contractData.user_id, userError);
        return null;
      }
      
      if (DEBUG) console.log('Creator found:', userData);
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
        if (DEBUG) console.log('Deployer lookup: No profile found for', deployerAddress);
        // Return a minimal object with just the wallet address so we can display it
        return { wallet_address: deployerAddress };
      }
      
      if (DEBUG) console.log('Deployer found:', userData);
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
    const { shareWithPreview } = await import('@/lib/og-share');
    await shareWithPreview(
      {
        type: 'collection',
        collectionAddress: collectionAddress!,
        title: collection?.collection_name || 'Collection',
        description: `Explore this collection on Lumio Marketplace`,
      },
      (opts) => toast.success(opts.description)
    );
  };

  useEffect(() => {
    if (!collectionAddress) return;

    const fetchCollectionData = async () => {
      // PRIORITY 1: Use marketplace_collections if available (unified source of truth)
      if (marketplaceCollection) {
        const foundCollection = {
          collection_address: marketplaceCollection.collection_address,
          collection_name: marketplaceCollection.collection_name || "Unknown Collection",
          collection_image: marketplaceCollection.collection_image || "",
          total_supply: marketplaceCollection.total_supply || 0,
          total_holders: marketplaceCollection.total_holders || 0,
          is_verified: marketplaceCollection.is_verified || false,
        };
        setCollection(foundCollection);
        if (marketplaceCollection.collection_image) {
          const displayImg = convertImgurUrl(marketplaceCollection.collection_image);
          if (displayImg) {
            setCollectionImage(displayImg);
            setImageError(false);
          }
        }
        return;
      }

      // PRIORITY 2: Try to fetch from user_contracts (Lumio Factory collections)
      const { data: contractData, error } = await supabase
        .from("user_contracts")
        .select("display_image, contract_name, max_supply, total_minted")
        .eq("contract_address", collectionAddress.toLowerCase())
        .maybeSingle();

      if (error) {
        DEBUG && console.error("Error fetching contract data:", error);
      }

      let foundCollection = null;
      let foundImage = "";

      // Check if it's a Lumio Factory collection
      if (contractData) {
        foundCollection = {
          collection_address: collectionAddress,
          collection_name: contractData.contract_name || "Unknown Collection",
          collection_image: contractData.display_image || "",
          total_supply: contractData.max_supply || contractData.total_minted || 0,
        };
        const displayImg = convertImgurUrl(contractData.display_image);
        if (displayImg) {
          foundImage = displayImg;
        }
      }
      
      // PRIORITY 3: If not a Lumio collection, use external collection API data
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
      } else if (!externalLoading && !marketplaceLoading) {
        setCollection(null);
      }
    };

    fetchCollectionData();
  }, [collectionAddress, marketplaceCollection, externalCollection, externalLoading, marketplaceLoading]);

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
    // First filter: Remove NFTs with empty/null images to prevent white cards
    let nfts = collectionNFTs.filter((nft) => {
      // Skip NFTs with empty/null images
      if (!nft.image_url || nft.image_url.trim() === '') return false;
      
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

  // Get user's NFTs from this collection (for instant sell feature)
  const userNFTs = useMemo(() => {
    if (!address) return [];
    return collectionNFTs
      .filter(nft => 
        nft.owner_address?.toLowerCase() === address.toLowerCase() &&
        !nft.hasActiveListing // Only unlisted NFTs can be instant sold
      )
      .map(nft => ({
        tokenId: String(nft.token_id),
        name: nft.name || `#${nft.token_id}`,
        image: nft.image_url,
      }));
  }, [collectionNFTs, address]);

  // Calculate floor price and floor listing from BOTH sources
  const { calculatedFloorPrice, floorListing, floorListingSource } = useMemo(() => {
    // External marketplace floor - filter out invalid prices
    const externalFloor = externalMarketplaceItems
      .filter((item) => item.is_active && parseFloat(String(item.price)) > 0)
      .sort((a, b) => parseFloat(String(a.price)) - parseFloat(String(b.price)))[0];
    const externalFloorPrice = externalFloor ? parseFloat(String(externalFloor.price)) : Infinity;

    // Lumio marketplace floor - price is stored in G units directly (not Wei)
    // Filter out any listings with price 0 (invalid data)
    const validLumioItems = lumioMarketplaceItems.filter(item => parseFloat(String(item.price)) > 0);
    const lumioFloor = validLumioItems[0]; // Already sorted by price ascending
    const lumioFloorPrice = lumioFloor ? parseFloat(String(lumioFloor.price)) : Infinity;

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
  }, [externalMarketplaceItems, lumioMarketplaceItems, externalMarketplaceStats, collectionAddress]);

  // Listed count - prioritize marketplace_collections, then fallback to external stats
  const validLumioListingsCount = lumioMarketplaceItems.filter(item => parseFloat(String(item.price)) > 0).length;
  const listedCount = marketplaceCollection?.listed_count 
    || ((externalMarketplaceStats?.total_listed 
      ? Number(externalMarketplaceStats.total_listed) 
      : 0) + validLumioListingsCount) 
    || collectionNFTs.filter((nft) => nft.hasActiveListing).length;

  const isLoading = (marketplaceLoading && externalLoading) || nftsLoading;

  // Get holders count - prioritize marketplace_collections (unified source of truth)
  const holdersCount = marketplaceCollection?.total_holders 
    || externalCollection?.total_holders 
    || collection?.total_holders 
    || 0;
  const supplyCount = marketplaceCollection?.total_supply 
    || externalCollection?.total_supply 
    || collection?.total_supply 
    || 0;

  // Calculate unique holders percentage
  const holdersPercentage = supplyCount && holdersCount 
    ? ((holdersCount / supplyCount) * 100).toFixed(1)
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
                        {totalVolume > 0 ? formatGAmount(totalVolume) : "—"}
                      </span>
                    </div>
                  </div>

                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Owners (Unique)</p>
                    <div className="flex items-center gap-1.5">
                      <span className="text-lg font-bold text-foreground">
                        {holdersCount > 0 ? holdersCount.toLocaleString() : "—"}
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
                    { value: 'offers', icon: Zap, label: 'Offers' },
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

              {/* Main Content with Sidebar */}
              <div className="flex gap-6">
                {/* Instant Sell Sidebar - Show for both Lumio and external collections */}
                <div className="hidden lg:block w-48 flex-shrink-0">
                  <div className="sticky top-24 space-y-4">
                    {isLumioCollection ? (
                      <InstantSellPanel
                        collectionAddress={collectionAddress || ''}
                        userNFTs={userNFTs}
                        onViewAllOffers={() => setActiveTab('offers')}
                      />
                    ) : (
                      <OpenMarketInstantSellPanel
                        collectionAddress={collectionAddress || ''}
                        userNFTs={userNFTs}
                        onViewAllOffers={() => setActiveTab('offers')}
                      />
                    )}
                  </div>
                </div>

                {/* NFT Grid Area */}
                <div className="flex-1 min-w-0">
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
                              price: nft.listingPrice 
                                ? BigInt(Math.floor(parseFloat(nft.listingPrice) * 1e18))
                                : (nft.price || BigInt(0)),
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
                </div>
              </div>
            </TabsContent>

            {/* Offers Tab */}
            <TabsContent value="offers" className="mt-6">
              {collectionAddress && isLumioCollection && (
                <CollectionOffersTab
                  collectionAddress={collectionAddress}
                  collectionName={collection?.collection_name || externalCollection?.collection_name}
                  floorPrice={calculatedFloorPrice}
                  userNFTs={userNFTs}
                />
              )}
              {!isLumioCollection && collectionAddress && (
                <OpenMarketCollectionOffers
                  collectionAddress={collectionAddress}
                  collectionName={externalCollection?.collection_name}
                />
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
                          <p className="font-medium text-foreground">{formatGAmount(activity.price)}</p>
                          <p className="text-xs text-muted-foreground">
                            {formatGWithUSD(activity.price, gTokenUsdPrice).usd}
                          </p>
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
                    {calculatedFloorPrice > 0 ? formatGAmount(calculatedFloorPrice) : "—"}
                  </p>
                </div>
                <div className="bg-card rounded-lg border border-border p-6">
                  <div className="flex items-center gap-2 text-muted-foreground text-sm mb-2">
                    <Users className="w-4 h-4" />
                    Total Holders
                  </div>
                  <p className="text-3xl font-bold text-foreground">
                    {holdersCount > 0 ? holdersCount.toLocaleString() : "—"}
                  </p>
                </div>
                <div className="bg-card rounded-lg border border-border p-6">
                  <div className="flex items-center gap-2 text-muted-foreground text-sm mb-2">
                    <BarChart3 className="w-4 h-4" />
                    Total Volume
                  </div>
                  <p className="text-3xl font-bold text-foreground">
                    {totalVolume > 0 ? formatGAmount(totalVolume) : "—"}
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
