import { useEffect, useState, useMemo, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { useMarketplaceCollection } from "@/hooks/useMarketplaceCollections";
import { useCollectionNFTsWithMarketplace } from "@/hooks/useCollectionNFTsWithMarketplace";
import { useListedNFTsOnly } from "@/hooks/useListedNFTsOnly";
import { NFTMarketplaceCard } from "@/components/ui/nft-marketplace-card";
import { useClientPagination, LoadMoreTrigger } from "@/hooks/useClientPagination";
import { Skeleton } from "@/components/ui/skeleton";
import { InstantSellPanel } from "@/components/marketplace/InstantSellPanel";
import { OpenMarketInstantSellPanel } from "@/components/marketplace/OpenMarketInstantSellPanel";
import { InstantSellCard } from "@/components/marketplace/InstantSellCard";
import { CollectionOffersTab } from "@/components/marketplace/CollectionOffersTab";
import { OpenMarketCollectionOffers } from "@/components/marketplace/OpenMarketCollectionOffers";
import { CollectionSidebar } from "@/components/collections/CollectionSidebar";
import { CollectionHoldersTab } from "@/components/collections/CollectionHoldersTab";
import { SweepBar, SweepItem } from "@/components/collections/SweepBar";
import { useMarketplace } from "@/hooks/useMarketplace";
import { useOpenMarketplace } from "@/hooks/useOpenMarketplace";
import { proxyImageUrl } from "@/lib/ipfs-resolver";
import { parseEther } from "viem";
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
  Globe,
  ExternalLink,
  Filter,
  Gavel,
  PieChart,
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
import gravityLogo from "@/assets/gravity-logo.png";
import monadLogo from "@/assets/monad-logo.png";
import { useGTokenPrice, formatGWithUSD, formatGAmount } from "@/hooks/useGTokenPrice";
import { useCollectionChain } from "@/hooks/useCollectionChain";
import { PhaseManager } from "@/components/collection/PhaseManager";
import { Settings } from "lucide-react";

// Debug mode - set to false in production for performance
const DEBUG = import.meta.env.DEV && false;

const CollectionProfile = () => {
  const { collectionAddress } = useParams<{ collectionAddress: string }>();
  const navigate = useNavigate();
  const { address, isConnected } = useWallet();
  
  // Detect collection chain (Monad vs Gravity)
  const { isMonad, currencySymbol, chainName, getAddressUrl, chainId: collectionChainId } = useCollectionChain(collectionAddress);
  const chainLogo = isMonad ? monadLogo : gravityLogo;
  
  // G token USD price for conversions
  const { usdPrice: gTokenUsdPrice } = useGTokenPrice();
  
  // Marketplace hooks for sweep buying
  const lumioMarketplace = useMarketplace();
  const openMarketplace = useOpenMarketplace();
  const [isSweeping, setIsSweeping] = useState(false);
  // Default to "all" mode to show all NFTs on page load
  const [filterMode, setFilterMode] = useState<"all" | "listed" | "my">("all");
  
  // PRIMARY SOURCE OF TRUTH: Get collection from unified marketplace_collections table
  // This table is pre-populated and updated by edge functions - NO blockchain calls needed
  const { data: marketplaceCollection, isLoading: marketplaceLoading } = useMarketplaceCollection(collectionAddress);
  
  // Derive isLumioCollection from database - instant, no blockchain calls
  // collection_type: 'lumio_factory' | 'external' is synced by edge functions
  const isLumioCollection = marketplaceCollection?.collection_type === 'lumio_factory';
  
  // Get NFTs enriched with marketplace data (also returns raw marketplace items)
  // Uses Indexer API for external collections, Supabase for Lumio Factory collections
  const {
    data: collectionNFTs = [],
    isLoading: nftsLoading,
    isLoadingMore,
    hasMore: hasMoreNFTsFromAPI,
    loadMore: loadMoreNFTsFromAPI,
    refetch: refetchNFTs,
    externalMarketplaceItems = [],
    lumioMarketplaceItems = [],
  } = useCollectionNFTsWithMarketplace(
    collectionAddress, // Always fetch all NFTs
    // Pass isLumioCollection - defaults to external if collection not in database yet
    isLumioCollection
  );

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

  // Use pre-computed volume from marketplace_collections, fallback to live query only if needed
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
      
      // First get the user_id, factory_version, and social_links from user_contracts
      const { data: contractData, error: contractError } = await supabase
        .from('user_contracts')
        .select('user_id, factory_version, social_links')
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
      return { 
        ...userData, 
        factory_version: contractData.factory_version,
        social_links: contractData.social_links as { twitter?: string; discord?: string; website?: string; telegram?: string } | null
      };
    },
    enabled: !!collectionAddress,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch deployer profile info - use deployer_address from marketplace_collections (unified source)
  const { data: deployerData } = useQuery({
    queryKey: ['collection-deployer', marketplaceCollection?.deployer_address],
    queryFn: async () => {
      const deployerAddress = marketplaceCollection?.deployer_address;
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
    enabled: !!marketplaceCollection?.deployer_address,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Check if current user is the collection owner (for V3 phase management)
  const isCollectionOwner = useMemo(() => {
    if (!address || !creatorData?.wallet_address) return false;
    return address.toLowerCase() === creatorData.wallet_address.toLowerCase();
  }, [address, creatorData?.wallet_address]);

  // Check if this is a V3 collection (for phase management)
  const isV3Collection = creatorData?.factory_version === 'V3';

  const [collection, setCollection] = useState<any>(null);
  const [imageError, setImageError] = useState(false);
  const [bannerError, setBannerError] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [collectionImage, setCollectionImage] = useState<string>("");
  const [bannerImage, setBannerImage] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("price_low");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [activeTab, setActiveTab] = useState("items");
  const [copied, setCopied] = useState(false);
  
  // Hide sidebar by default on mobile (< 1024px), show on desktop
  const [showSidebar, setShowSidebar] = useState(
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [selectedTraits, setSelectedTraits] = useState<Record<string, string[]>>({});

  // Optimized hook: fetch ONLY listed NFTs when "Only Listed" filter is active
  // This avoids loading all 999 NFTs just to show 7 listed items
  // Always enabled so data is ready when switching to "listed" mode
  const {
    data: listedNFTsOnly = [],
    isLoading: listedNFTsLoading,
  } = useListedNFTsOnly(
    collectionAddress,
    isLumioCollection
  );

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

  // Initialize collection state from marketplace_collections (unified source of truth)
  // NO external API calls - everything comes from pre-populated database
  useEffect(() => {
    if (!collectionAddress) return;

    // Use marketplace_collections as the ONLY source of truth
    if (marketplaceCollection) {
      const foundCollection = {
        collection_address: marketplaceCollection.collection_address,
        collection_name: marketplaceCollection.collection_name || "Unknown Collection",
        collection_image: marketplaceCollection.collection_image || "",
        total_supply: marketplaceCollection.total_supply || 0,
        total_holders: marketplaceCollection.total_holders || 0,
        is_verified: marketplaceCollection.is_verified || false,
        floor_price: marketplaceCollection.floor_price || 0,
        deployer_address: marketplaceCollection.deployer_address,
        is_external: marketplaceCollection.is_external || false,
      };
      setCollection(foundCollection);
      if (marketplaceCollection.collection_image) {
        const displayImg = convertImgurUrl(marketplaceCollection.collection_image);
        if (displayImg) {
          setCollectionImage(displayImg);
          setImageError(false);
        }
      }
      // Set banner image - use custom banner if available, fallback to collection image
      if (marketplaceCollection.banner_image) {
        setBannerImage(marketplaceCollection.banner_image);
        setBannerError(false);
      } else if (marketplaceCollection.collection_image) {
        setBannerImage(convertImgurUrl(marketplaceCollection.collection_image) || "");
        setBannerError(false);
      }
    } else if (!marketplaceLoading) {
      // Collection not found in marketplace_collections
      setCollection(null);
    }
  }, [collectionAddress, marketplaceCollection, marketplaceLoading]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refetchNFTs();
    setIsRefreshing(false);
  };

  // Extract all traits from NFTs for filtering
  const allTraits = useMemo(() => {
    const traitMap: Record<string, Record<string, number>> = {};
    // Use listedNFTsOnly when in "listed" mode, otherwise use collectionNFTs
    const nftsToAnalyze = filterMode === "listed" ? listedNFTsOnly : collectionNFTs;
    
    nftsToAnalyze.forEach((nft) => {
      if (Array.isArray(nft.attributes)) {
        nft.attributes.forEach((attr: any) => {
          const traitType = attr.trait_type || 'Unknown';
          const value = String(attr.value || 'None');
          if (!traitMap[traitType]) traitMap[traitType] = {};
          traitMap[traitType][value] = (traitMap[traitType][value] || 0) + 1;
        });
      }
    });
    // Convert to array format
    const traits: Array<{ trait_type: string; value: string; count: number }> = [];
    Object.entries(traitMap).forEach(([traitType, values]) => {
      Object.entries(values).forEach(([value, count]) => {
        traits.push({ trait_type: traitType, value, count });
      });
    });
    return traits;
  }, [collectionNFTs, filterMode, listedNFTsOnly]);

  // Filter and sort NFTs
  const filteredNFTs = useMemo(() => {
    // ⚡ OPTIMIZATION: Use listedNFTsOnly when "Only Listed" filter is active
    // This fetches ONLY listed items from DB instead of loading all NFTs
    if (filterMode === "listed") {
      let nfts = listedNFTsOnly.filter((nft) => {
        // Gravity spam often has empty metadata; Monad factory mints should still render with fallbacks.
        if ((!nft.image_url || nft.image_url.trim() === '') && !isMonad) return false;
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

      // Price filter
      if (minPrice) {
        const min = parseFloat(minPrice);
        nfts = nfts.filter(nft => {
          const price = parseFloat(nft.listing_price);
          return price >= min;
        });
      }
      if (maxPrice) {
        const max = parseFloat(maxPrice);
        nfts = nfts.filter(nft => {
          const price = parseFloat(nft.listing_price);
          return price <= max;
        });
      }

      // Trait filter
      const activeTraitFilters = Object.entries(selectedTraits).filter(([_, values]) => values.length > 0);
      if (activeTraitFilters.length > 0) {
        nfts = nfts.filter(nft => {
          if (!Array.isArray(nft.attributes)) return false;
          return activeTraitFilters.every(([traitType, selectedValues]) => {
            return nft.attributes.some((attr: any) => 
              attr.trait_type === traitType && selectedValues.includes(String(attr.value))
            );
          });
        });
      }

      // Sort by price
      return nfts.sort((a, b) => {
        const priceA = parseFloat(a.listing_price);
        const priceB = parseFloat(b.listing_price);
        
        switch (sortBy) {
          case "price_low":
            return priceA - priceB;
          case "price_high":
            return priceB - priceA;
          case "token_id":
            return Number(a.token_id) - Number(b.token_id);
          default:
            return priceA - priceB; // Default to price low
        }
      });
    }

    // ⚡ FOR "ALL" MODE: Start with listedNFTsOnly (with prices), then add unlisted collectionNFTs
    // This ensures listed items ALWAYS show prices immediately, even before pagination loads them
    
    // Step 1: Convert listedNFTsOnly to unified format
    const listedWithPrices = listedNFTsOnly.map(nft => ({
      token_id: nft.token_id,
      name: nft.name || `#${nft.token_id}`,
      image_url: nft.image_url, // Will be proxied by NFT card component
      collection_address: nft.collection_address,
      owner_address: nft.owner_address,
      attributes: nft.attributes || [],
      hasActiveListing: true,
      listingPrice: nft.listing_price,
      price: nft.price,
      seller: nft.seller_address,
      seller_address: nft.seller_address,
      externalListing: nft.externalListing,
      list_id: nft.list_id,
      marketplace_contract: nft.marketplace_contract,
      isLumioListing: nft.isLumioListing,
      description: '',
    }));
    
    // Step 2: Get unlisted NFTs from collectionNFTs (exclude those already in listedWithPrices)
    const listedTokenIds = new Set(listedWithPrices.map(nft => String(nft.token_id)));
    const unlistedNFTs = collectionNFTs.filter(nft => 
      !listedTokenIds.has(String(nft.token_id))
    );
    
    // Step 3: Combine - listed items first, then unlisted
    const allNFTs = [...listedWithPrices, ...unlistedNFTs];
    
    console.log('🎯 All NFTs Mode:', {
      listedCount: listedWithPrices.length,
      unlistedCount: unlistedNFTs.length,
      totalCount: allNFTs.length
    });
    
    let nfts = allNFTs.filter((nft) => {
      // Gravity spam often has empty metadata; Monad factory mints should still render with fallbacks.
      if ((!nft.image_url || nft.image_url.trim() === '') && !isMonad) return false;
      
      // Status filter
      if (filterMode === "my" && address) {
        return nft.owner_address?.toLowerCase() === address.toLowerCase();
      }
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

    // Price filter
    if (minPrice) {
      const min = parseFloat(minPrice);
      nfts = nfts.filter(nft => {
        const price = nft.listingPrice ? parseFloat(nft.listingPrice) : (nft.price ? Number(nft.price) / 1e18 : 0);
        return price >= min;
      });
    }
    if (maxPrice) {
      const max = parseFloat(maxPrice);
      nfts = nfts.filter(nft => {
        const price = nft.listingPrice ? parseFloat(nft.listingPrice) : (nft.price ? Number(nft.price) / 1e18 : 0);
        return price <= max;
      });
    }

    // Trait filter
    const activeTraitFilters = Object.entries(selectedTraits).filter(([_, values]) => values.length > 0);
    if (activeTraitFilters.length > 0) {
      nfts = nfts.filter(nft => {
        if (!Array.isArray(nft.attributes)) return false;
        return activeTraitFilters.every(([traitType, selectedValues]) => {
          return nft.attributes.some((attr: any) => 
            attr.trait_type === traitType && selectedValues.includes(String(attr.value))
          );
        });
      });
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
  }, [collectionNFTs, listedNFTsOnly, filterMode, searchQuery, sortBy, address, minPrice, maxPrice, selectedTraits, nftsLoading, listedNFTsLoading, isMonad]);

  // Get listed items for sweep feature - include marketplace source info
  const listedItems: SweepItem[] = useMemo(() => {
    // ⚡ ALWAYS use listedNFTsOnly for sweep bar - it contains ALL listed NFTs with complete data
    // This is the optimized hook that fetches ONLY listed items from the database
    if (listedNFTsOnly.length > 0) {
      return listedNFTsOnly
        .map(nft => ({
          tokenId: String(nft.token_id),
          price: parseFloat(nft.listing_price),
          name: nft.name ?? undefined,
          image: nft.image_url ?? undefined,
          isLumioListing: nft.isLumioListing,
          listId: nft.list_id ?? null,
          collectionAddress: nft.collection_address || collectionAddress,
          marketplaceContract: nft.marketplace_contract ?? undefined,
        }))
        .filter(item => item.price > 0)
        .sort((a, b) => a.price - b.price);
    }

    return [];
  }, [listedNFTsOnly, collectionAddress]);

  // Client-side pagination for NFT grid - show 20 at a time from loaded NFTs
  // Cast to any to handle union type (EnrichedCollectionNFT | ListedNFT)
  const { visibleItems: paginatedNFTs, hasMore: hasMoreClientNFTs, loadMoreRef: nftsLoadMoreRef } = useClientPagination({
    items: filteredNFTs as any[],
    pageSize: 20,
  });

  // Combined "hasMore" - true if either client pagination has more OR API has more pages
  // For "Only Listed" mode, no API pagination needed (all listed items loaded instantly)
  const hasMoreNFTs = filterMode === "listed" ? hasMoreClientNFTs : (hasMoreClientNFTs || hasMoreNFTsFromAPI);

  // Trigger API load when client pagination reaches end but API has more
  useEffect(() => {
    // Skip API loading for "Only Listed" mode (uses optimized hook)
    if (filterMode === "listed") return;
    if (!hasMoreClientNFTs && hasMoreNFTsFromAPI && !isLoadingMore && !nftsLoading) {
      loadMoreNFTsFromAPI();
    }
  }, [hasMoreClientNFTs, hasMoreNFTsFromAPI, isLoadingMore, nftsLoading, loadMoreNFTsFromAPI, filterMode]);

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

    // Fallback to marketplace_collections pre-computed floor price
    return {
      calculatedFloorPrice: marketplaceCollection?.floor_price 
        ? Number(marketplaceCollection.floor_price) 
        : 0,
      floorListing: null,
      floorListingSource: null,
    };
  }, [externalMarketplaceItems, lumioMarketplaceItems, marketplaceCollection, collectionAddress]);

  // Listed count - use marketplace_collections pre-computed value
  // Or calculate from actual data depending on filter mode
  const validLumioListingsCount = lumioMarketplaceItems.filter(item => parseFloat(String(item.price)) > 0).length;
  const calculatedListedCount = filterMode === "listed" && listedNFTsOnly.length > 0
    ? listedNFTsOnly.length
    : (externalMarketplaceItems.filter(item => item.is_active).length + validLumioListingsCount)
      || collectionNFTs.filter((nft) => nft.hasActiveListing).length;
  
  const listedCount = marketplaceCollection?.listed_count || calculatedListedCount;

  // Show shimmer only while we have NO data at all
  // Once we have ANY data (collection info OR nfts), show the page with progressive loading
  // For "listed" mode, check listedNFTsLoading instead of nftsLoading
  const isLoading = marketplaceLoading && 
    (filterMode === "listed" 
      ? listedNFTsLoading && listedNFTsOnly.length === 0
      : nftsLoading && collectionNFTs.length === 0
    );

  // Get holders count - use marketplace_collections (unified source of truth)
  const holdersCount = marketplaceCollection?.total_holders 
    || collection?.total_holders 
    || 0;
  const supplyCount = marketplaceCollection?.total_supply 
    || collection?.total_supply 
    || 0;

  // Calculate unique holders percentage
  const holdersPercentage = supplyCount && holdersCount 
    ? ((holdersCount / supplyCount) * 100).toFixed(1)
    : null;

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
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
      <div className="min-h-screen flex flex-col bg-background">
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
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />

      <main className={cn(
        "flex-1",
        // Add extra bottom padding when sweep bar is visible
        listedItems.length > 0 && activeTab === 'items' && isConnected ? "pb-24" : "pb-16"
      )}>
        {/* Banner Section - Scrolls away */}
        <div className="relative h-40 md:h-48 w-full overflow-hidden">
          {bannerImage && !bannerError ? (
            <img
              src={bannerImage}
              alt="Banner"
              className="w-full h-full object-cover"
              onError={() => setBannerError(true)}
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-primary/30 via-accent/20 to-background" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/30 to-transparent" />
        </div>

        {/* Collection Header - Sticky after banner scrolls away */}
        <div className="sticky top-0 z-20 bg-background/95 backdrop-blur-lg border-b border-border/30">
          <div className="px-4 sm:px-6 lg:px-8 py-3">
          <div className="flex items-center gap-3">
            {/* Collection Logo - Smaller in sticky header */}
            <div className="w-12 h-12 md:w-14 md:h-14 rounded-full overflow-hidden border-2 border-border shadow-lg flex-shrink-0 bg-card">
              {collectionImage && !imageError ? (
                <img
                  src={collectionImage}
                  alt={collection.collection_name}
                  className="w-full h-full object-cover"
                  onError={() => setImageError(true)}
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center">
                  <Package className="w-5 h-5 text-muted-foreground" />
                </div>
              )}
            </div>

            {/* Collection Name and Social Links */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg md:text-xl font-bold text-foreground truncate">
                  {collection.collection_name}
                </h1>
                {collection.is_verified && (
                  <Badge className="bg-green-500/20 text-green-400 border-green-500/30 text-xs px-1.5">
                    ✓ {((marketplaceCollection?.volume_change_24h || 0) >= 0 ? '+' : '')}{(marketplaceCollection?.volume_change_24h || 0).toFixed(2)}%
                  </Badge>
                )}
                {/* Social Links */}
                <div className="flex items-center gap-1 ml-2">
                  {/* Twitter/X - Show configured link or share button */}
                  {creatorData?.social_links?.twitter ? (
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="h-7 w-7" 
                      onClick={() => window.open(creatorData.social_links!.twitter!, '_blank')}
                      title="Twitter/X"
                    >
                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                      </svg>
                    </Button>
                  ) : (
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleShare} title="Share">
                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                      </svg>
                    </Button>
                  )}
                  {/* Website */}
                  {creatorData?.social_links?.website && (
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="h-7 w-7" 
                      onClick={() => window.open(creatorData.social_links!.website!, '_blank')}
                      title="Website"
                    >
                      <Globe className="w-4 h-4" />
                    </Button>
                  )}
                  {/* Discord */}
                  {creatorData?.social_links?.discord && (
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="h-7 w-7" 
                      onClick={() => window.open(creatorData.social_links!.discord!, '_blank')}
                      title="Discord"
                    >
                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/>
                      </svg>
                    </Button>
                  )}
                  {/* Explorer - Chain-aware */}
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-7 w-7" 
                    onClick={() => window.open(getAddressUrl(collectionAddress!), '_blank')}
                    title={`View on ${chainName} Explorer`}
                  >
                    <img src={chainLogo} alt={chainName} className="w-4 h-4" />
                  </Button>
                </div>
              </div>
              {/* Creator Row */}
              <div className="flex items-center gap-1 text-sm text-muted-foreground mt-0.5">
                <span>by</span>
                {creatorData ? (
                  <span 
                    className="text-foreground font-medium hover:text-lumio-primary cursor-pointer transition-colors"
                    onClick={() => navigate(`/profile/${creatorData.wallet_address}`)}
                  >
                    {creatorData.display_name || `${creatorData.wallet_address?.slice(0, 6)}...${creatorData.wallet_address?.slice(-4)}`}
                  </span>
                ) : deployerData ? (
                  <span 
                    className="text-foreground font-medium hover:text-lumio-primary cursor-pointer transition-colors"
                    onClick={() => navigate(`/profile/${deployerData.wallet_address}`)}
                  >
                    {'display_name' in deployerData && deployerData.display_name 
                      ? deployerData.display_name 
                      : `${deployerData.wallet_address?.slice(0, 6)}...${deployerData.wallet_address?.slice(-4)}`}
                  </span>
                ) : (
                  <span className="text-foreground font-medium">Unknown</span>
                )}
                {(creatorData?.is_verified_creator || (deployerData && 'is_verified_creator' in deployerData && deployerData.is_verified_creator)) && (
                  <img src={verifiedBadge} alt="Verified" className="h-4 w-4" />
                )}
              </div>
            </div>
          </div>

          {/* Stats Bar - Krown Style */}
          <div className="flex flex-wrap items-center gap-6 md:gap-10 py-3 mb-4">
            {/* Floor Price */}
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-lg md:text-xl font-bold text-lumio-primary">
                  {calculatedFloorPrice > 0 ? calculatedFloorPrice.toFixed(2) : "—"}
                </span>
                <img src={chainLogo} alt={currencySymbol} className="w-4 h-4" />
              </div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Floor Price</p>
            </div>

            {/* Listed/Supply */}
            <div>
              <div className="flex items-center gap-1">
                <span className="text-lg md:text-xl font-bold text-foreground">
                  {listedCount}/{supplyCount.toLocaleString()}
                </span>
                <span className="text-xs text-muted-foreground">
                  ({supplyCount > 0 ? ((listedCount / supplyCount) * 100).toFixed(2) : 0}%)
                </span>
              </div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Listed/Supply</p>
            </div>

            {/* Owners */}
            <div>
              <span className="text-lg md:text-xl font-bold text-foreground">
                {holdersCount > 0 ? holdersCount.toLocaleString() : "—"}
              </span>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Owners</p>
            </div>

            {/* Volume */}
            <div>
              <span className="text-lg md:text-xl font-bold text-foreground">
                {totalVolume > 0 ? formatGAmount(totalVolume) : "—"}
              </span>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Volume</p>
            </div>

            {/* Sales */}
            <div>
              <span className="text-lg md:text-xl font-bold text-foreground">
                {marketplaceCollection?.total_sales?.toLocaleString() || "—"}
              </span>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Sales</p>
            </div>

            {/* Follow Button - positioned at end */}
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

          {/* Tab Navigation - Krown Style */}
          <div className="flex items-center gap-1 overflow-x-auto pb-px mt-2">
            {[
              { value: 'items', label: 'ITEMS' },
              { value: 'offers', label: 'OFFERS' },
              { value: 'activity', label: 'ACTIVITY' },
              { value: 'holders', label: 'HOLDERS' },
              { value: 'analytics', label: 'STATS' },
              // Show PHASES tab only for V3 collection owners
              ...(isV3Collection && isCollectionOwner ? [{ value: 'phases', label: 'PHASES', icon: Settings }] : []),
            ].map(tab => (
              <button
                key={tab.value}
                onClick={() => setActiveTab(tab.value)}
                className={cn(
                  "px-4 py-2.5 text-sm font-medium tracking-wide transition-colors border-b-2 -mb-px whitespace-nowrap flex items-center gap-1.5",
                  activeTab === tab.value
                    ? "border-foreground text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                {'icon' in tab && tab.icon && <tab.icon className="w-4 h-4" />}
                {tab.label}
              </button>
            ))}
          </div>
          </div>
        </div>

        {/* Content Section */}
        <div className="px-4 sm:px-6 lg:px-8 py-4">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            {/* Items Tab */}
            <TabsContent value="items" className="mt-0">
              {/* Filter Bar - Krown Style */}
              <div className="flex flex-wrap items-center gap-2 sm:gap-3 mb-4">
                {/* Filters Toggle Button */}
                <Button
                  variant={showSidebar ? "default" : "outline"}
                  size="sm"
                  onClick={() => setShowSidebar(!showSidebar)}
                  className="h-9 text-xs sm:text-sm"
                >
                  <Filter className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-1.5" />
                  <span className="hidden xs:inline">Filters</span>
                  <span className="xs:hidden">Filter</span>
                </Button>

                {/* Sort Dropdown */}
                <Select value={sortBy} onValueChange={setSortBy}>
                  <SelectTrigger className="w-32 sm:w-44 h-9 text-xs sm:text-sm">
                    <SelectValue placeholder="Sort by" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="price_low">Price: Low to High</SelectItem>
                    <SelectItem value="price_high">Price: High to Low</SelectItem>
                    <SelectItem value="token_id">Token ID</SelectItem>
                  </SelectContent>
                </Select>

                {/* View Mode Toggle */}
                <div className="flex items-center border border-border rounded-lg overflow-hidden ml-auto">
                  <button
                    onClick={() => setViewMode("grid")}
                    className={cn(
                      "h-8 w-8 sm:h-9 sm:w-9 flex items-center justify-center transition-colors",
                      viewMode === "grid"
                        ? "bg-foreground text-background"
                        : "hover:bg-muted/50 text-foreground"
                    )}
                  >
                    <LayoutGrid className="w-3 h-3 sm:w-4 sm:h-4" />
                  </button>
                  <button
                    onClick={() => setViewMode("list")}
                    className={cn(
                      "h-8 w-8 sm:h-9 sm:w-9 flex items-center justify-center transition-colors",
                      viewMode === "list"
                        ? "bg-foreground text-background"
                        : "hover:bg-muted/50 text-foreground"
                    )}
                  >
                    <List className="w-3 h-3 sm:w-4 sm:h-4" />
                  </button>
                </div>

                {/* Refresh */}
                <Button variant="outline" size="icon" onClick={handleRefresh} disabled={isRefreshing} className="h-8 w-8 sm:h-9 sm:w-9">
                  <RefreshCw className={`w-3 h-3 sm:w-4 sm:h-4 ${isRefreshing ? "animate-spin" : ""}`} />
                </Button>
              </div>

              {/* Main Content with Sidebar - Krown Style */}
              <div className="flex gap-6">
                {/* Left Sidebar - Filters (Sticky below header on desktop, full-screen modal on mobile) */}
                {showSidebar && (
                  <>
                    {/* Mobile overlay backdrop */}
                    <div 
                      className="fixed inset-0 bg-background/80 backdrop-blur-sm z-40 lg:hidden"
                      onClick={() => setShowSidebar(false)}
                    />
                    
                    {/* Sidebar */}
                    <div className={cn(
                      "lg:sticky lg:top-[220px] lg:self-start lg:max-h-[calc(100vh-240px)] lg:overflow-y-auto",
                      "fixed inset-y-0 left-0 z-50 w-[280px] bg-background border-r lg:border-0 lg:w-auto",
                      "overflow-y-auto lg:overflow-visible",
                      "lg:relative lg:z-auto lg:inset-auto"
                    )}>
                      {/* Mobile close button */}
                      <div className="lg:hidden flex items-center justify-between p-4 border-b">
                        <h3 className="font-semibold text-lg">Filters</h3>
                        <Button variant="ghost" size="icon" onClick={() => setShowSidebar(false)}>
                          <span className="sr-only">Close</span>
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </Button>
                      </div>
                      
                      <CollectionSidebar
                        filterMode={filterMode}
                        setFilterMode={setFilterMode}
                        minPrice={minPrice}
                        setMinPrice={setMinPrice}
                        maxPrice={maxPrice}
                        setMaxPrice={setMaxPrice}
                        traits={allTraits}
                        selectedTraits={selectedTraits}
                        setSelectedTraits={setSelectedTraits}
                        isConnected={isConnected}
                      />
                    </div>
                  </>
                )}

                {/* NFT Grid Area */}
                <div className="flex-1 min-w-0">
                  {/* Item Count */}
                  <p className="text-xs sm:text-sm text-muted-foreground mb-3 sm:mb-4">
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
                         filterMode === "my" ? "You don't own any NFTs from this collection" : "No NFTs in this collection"}
                      </p>
                    </div>
                  ) : (
                <>
                  {/* List View Container with Header */}
                  {viewMode === "list" && (
                    <div className="border border-border rounded-lg overflow-hidden">
                      {/* Scrollable container for mobile */}
                      <div className="overflow-x-auto">
                        {/* Table Header */}
                        <div className="flex items-center p-3 gap-4 border-b border-border bg-muted/30 min-w-max">
                          <div className="w-[200px] flex-shrink-0">
                            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Item</span>
                          </div>
                          <div className="w-[80px] flex-shrink-0 text-center">
                            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Rarity</span>
                          </div>
                          <div className="w-[120px] flex-shrink-0">
                            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Price</span>
                          </div>
                          <div className="w-[100px] flex-shrink-0">
                            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Top Offer</span>
                          </div>
                          <div className="w-[100px] flex-shrink-0">
                            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Last Sale</span>
                          </div>
                          <div className="w-[120px] flex-shrink-0">
                            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Owner</span>
                          </div>
                          <div className="w-[80px] flex-shrink-0 text-right">
                            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Listed</span>
                          </div>
                        </div>
                        {/* Table Body */}
                        <div className="[&>*:last-child>*]:border-b-0">
                          {paginatedNFTs.map((nft) => (
                            <NFTMarketplaceCard
                              key={`${nft.collection_address}-${nft.token_id}`}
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
                                image: proxyImageUrl(nft.image_url || ""),
                                attributes: Array.isArray(nft.attributes) ? nft.attributes : [],
                              }}
                              externalListing={nft.externalListing ? {
                                ...nft.externalListing,
                                price: String(nft.externalListing.price)
                              } : undefined}
                              variant="list"
                              listData={{
                                ownerAddress: nft.owner_address,
                                listedAt: nft.externalListing?.created_at || nft.listed_at,
                              }}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Grid View Container */}
                  {viewMode === "grid" && (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-2 sm:gap-3">
                    {/* Instant Sell Card - First item in grid */}
                    {filterMode !== "my" && (
                      <div className="relative">
                        <InstantSellCard
                          collectionAddress={collectionAddress!}
                          isLumioCollection={isLumioCollection}
                          userNFTs={userNFTs}
                          onViewAllOffers={() => setActiveTab('offers')}
                        />
                      </div>
                    )}
                    {paginatedNFTs.map((nft) => {
                      const hasExternalListing = !!nft.externalListing;
                      const isAnyAuction = nft.isAuction || (hasExternalListing && nft.externalListing?.listing_type === 'auction');
                      
                      return (
                        <div key={`${nft.collection_address}-${nft.token_id}`} className="relative">
                          {isAnyAuction && (
                            <div className="absolute top-3 right-3 z-10">
                              <Badge variant="default" className="text-xs">Auction</Badge>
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
                              image: proxyImageUrl(nft.image_url || ""),
                              attributes: Array.isArray(nft.attributes) ? nft.attributes : [],
                            }}
                            externalListing={nft.externalListing ? {
                              ...nft.externalListing,
                              price: String(nft.externalListing.price)
                            } : undefined}
                            variant="grid"
                          />
                        </div>
                      );
                    })}
                  </div>
                  )}

                  {/* Load more trigger */}
                  <LoadMoreTrigger
                    loadMoreRef={nftsLoadMoreRef}
                    hasMore={hasMoreNFTs}
                    isLoading={isLoadingMore}
                    loadingText="Loading more NFTs..."
                  />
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
                  collectionName={collection?.collection_name || marketplaceCollection?.collection_name}
                  floorPrice={calculatedFloorPrice}
                  userNFTs={userNFTs}
                />
              )}
              {!isLumioCollection && collectionAddress && (
                <OpenMarketCollectionOffers
                  collectionAddress={collectionAddress}
                  collectionName={collection?.collection_name || marketplaceCollection?.collection_name}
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
              <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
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
                    <Package className="w-4 h-4" />
                    Listed / Supply
                  </div>
                  <p className="text-3xl font-bold text-foreground">
                    {listedCount} / {supplyCount.toLocaleString()}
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
                <div className="bg-card rounded-lg border border-border p-6">
                  <div className="flex items-center gap-2 text-muted-foreground text-sm mb-2">
                    <Tag className="w-4 h-4" />
                    Total Sales
                  </div>
                  <p className="text-3xl font-bold text-foreground">
                    {marketplaceCollection?.total_sales?.toLocaleString() || "—"}
                  </p>
                </div>
              </div>
            </TabsContent>

            {/* Holders Tab */}
            <TabsContent value="holders" className="mt-6">
              {collectionAddress && (
                <CollectionHoldersTab
                  collectionAddress={collectionAddress}
                  totalSupply={supplyCount}
                />
              )}
            </TabsContent>

            {/* Phases Tab - V3 Collection Owners Only */}
            {isV3Collection && isCollectionOwner && collectionAddress && (
              <TabsContent value="phases" className="mt-6">
                <PhaseManager 
                  collectionAddress={collectionAddress as `0x${string}`}
                  currencySymbol={currencySymbol}
                  chainId={collectionChainId}
                />
              </TabsContent>
            )}
          </Tabs>
        </div>

        {/* Sweep Bar - Sticky above footer on collection pages */}
        {listedItems.length > 0 && activeTab === 'items' && isConnected && (
          <SweepBar
            listedItems={listedItems}
            maxSweepCount={20}
            isLoading={isSweeping}
            floorPrice={calculatedFloorPrice}
            onBuyFloor={async () => {
              if (!address) {
                toast.error("Please connect your wallet to buy");
                return;
              }
              
              // Get the floor item (cheapest listed item)
              const floorItem = listedItems[0];
              if (!floorItem) {
                toast.error("No floor item available");
                return;
              }
              
              setIsSweeping(true);
              try {
                const priceInWei = parseEther(floorItem.price.toString());
                
                if (floorItem.isLumioListing) {
                  await lumioMarketplace.buyNFT(
                    floorItem.collectionAddress || collectionAddress || '',
                    BigInt(floorItem.tokenId),
                    priceInWei
                  );
                } else if (floorItem.listId != null) {
                  await openMarketplace.buyItem(
                    BigInt(floorItem.listId),
                    1n,
                    priceInWei,
                    floorItem.marketplaceContract
                  );
                } else {
                  throw new Error("Invalid floor listing");
                }
                
                toast.success(`Purchased floor NFT ${floorItem.name || `#${floorItem.tokenId}`} for ${floorItem.price.toFixed(2)} G`);
                refetchNFTs();
              } catch (error: any) {
                console.error("Failed to buy floor:", error);
                if (error?.message?.includes('User rejected') || error?.message?.includes('denied')) {
                  toast.error("Transaction cancelled");
                } else {
                  toast.error(error?.shortMessage || error?.message || "Failed to buy floor NFT");
                }
              } finally {
                setIsSweeping(false);
              }
            }}
            onSweep={async (items) => {
              if (!address) {
                toast.error("Please connect your wallet to sweep");
                return;
              }
              
              setIsSweeping(true);
              let successCount = 0;
              let failCount = 0;
              
              toast.info(`Starting sweep of ${items.length} NFTs...`);
              
              for (const item of items) {
                try {
                  const priceInWei = parseEther(item.price.toString());
                  
                  if (item.isLumioListing) {
                    // Buy from Lumio Marketplace (V1/V2)
                    await lumioMarketplace.buyNFT(
                      item.collectionAddress || collectionAddress || '',
                      BigInt(item.tokenId),
                      priceInWei
                    );
                    successCount++;
                    toast.success(`Purchased ${item.name || `#${item.tokenId}`}`);
                  } else if (item.listId != null) {
                    // Buy from Open Market (uses list_id)
                    await openMarketplace.buyItem(
                      BigInt(item.listId),
                      1n, // quantity
                      priceInWei,
                      item.marketplaceContract
                    );
                    successCount++;
                    toast.success(`Purchased ${item.name || `#${item.tokenId}`}`);
                  } else {
                    console.warn('Skipping item - no valid marketplace source:', item);
                    failCount++;
                  }
                } catch (error: any) {
                  console.error(`Failed to buy ${item.name || `#${item.tokenId}`}:`, error);
                  failCount++;
                  // Continue with next item even if one fails
                  if (error?.message?.includes('User rejected') || error?.message?.includes('denied')) {
                    toast.error("Transaction cancelled by user");
                    break; // Stop if user rejects
                  }
                }
              }
              
              setIsSweeping(false);
              
              if (successCount > 0) {
                toast.success(`Sweep complete! Purchased ${successCount} NFTs${failCount > 0 ? `, ${failCount} failed` : ''}`);
                // Refresh the NFT list
                refetchNFTs();
              } else if (failCount > 0) {
                toast.error(`Sweep failed. ${failCount} items could not be purchased.`);
              }
            }}
          />
        )}
      </main>

      <Footer />
    </div>
  );
};

export default CollectionProfile;
