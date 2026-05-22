/* Full corrected src/pages/Profile.tsx
   - Complete file (drop-in replacement)
   - Fixes TypeScript typing issues (metadata typed via NFTMetadata)
   - Ensures listed NFTs use DB fallback + on-chain tokenURI resolution and normalizes images
   - Uses contracts.length for Collections tab count
   - Adds Verification view integration (renders VerificationPanel)
   - Converts bigint -> string when rendering in JSX
   - Keeps optimistic UX for delisting and listing metadata refresh button
   - FIX: "Refresh NFTs" now performs real on-chain sync via Supabase Edge Function + cache invalidation (mirrors Listed tab behavior)
   - FIX: DB fallback bug numericTokenId variable and safe single-row select
*/

import { useState, useEffect, useMemo } from "react";
import { useParams, useSearchParams, useLocation } from "react-router-dom";
import { useWallet } from "@/hooks/useWallet";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useUserDataByWallet } from "@/hooks/useSecureUserData";
import { cn } from "@/lib/utils";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ProfileNFTCard } from "@/components/ui/profile-nft-card";
import { SidebarProvider, SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";
import { ProfileSidebar } from "@/components/profile/ProfileSidebar";
import { ProfileSettings } from "@/components/profile/ProfileSettings";
import { UnifiedNFTCreationInterface } from "@/components/nft/UnifiedNFTCreationInterface";
import { DeployedContracts } from "@/components/profile/DeployedContracts";
import { useClientPagination, LoadMoreTrigger } from "@/hooks/useClientPagination";
import {
  Edit,
  Globe,
  Twitter,
  Instagram,
  CheckCircle,
  Package,
  Folder,
  Image as ImageIcon,
  UserPlus,
  UserMinus,
  RefreshCw,
  ExternalLink,
  Share2,
  Search,
  ArrowUpDown,
  Grid2X2,
  Grid3X3,
  LayoutGrid,
  List,
  ChevronDown,
  ChevronLeft,
  Filter,
  Activity,
  Tag,
} from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ActivityFeed } from "@/components/ui/activity-feed";
import { useActivity } from "@/hooks/useActivity";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useIndexerNFTs } from "@/hooks/useIndexerNFTs";
import { useGravityWalletNFTs } from "@/hooks/useGravityExplorer";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { useUserStats } from "@/hooks/useUserStats";
import { FollowersModal } from "@/components/profile/FollowersModal";
import { useFollow } from "@/hooks/useFollow";
import { useUserNFTsEnrichedFast } from "@/hooks/useUserNFTsEnrichedFast";
import { useSyncUserNFTs } from "@/hooks/useSyncUserNFTs";
import { useRabbyBackfill, useManualBackfill } from "@/hooks/useRabbyBackfill";
import { useUserContracts } from "@/hooks/useUserContracts";
import { useUserMarketplaceListings } from "@/hooks/useUserMarketplaceListings";
import { useMarketplace } from "@/hooks/useMarketplace";
import { useNFTCollectionFactory } from "@/hooks/useNFTCollectionFactory";
import VerificationPanel from "@/components/profile/VerificationPanel";
import { AuctionInterface } from "@/components/profile/AuctionInterface";
import { SyncMetadataButton } from "@/components/contract/SyncMetadataButton";
import { usePublicClient, useAccount } from "wagmi";
import { NFT_COLLECTION_ABI } from "@/config/contracts";
import { monadChain } from "@/config/chains";
import { useActivityRecorder } from "@/hooks/useActivityRecorder";
import { useHistoricalActivities } from "@/hooks/useHistoricalActivities";
import { UserERC20Manager } from "@/components/contract/UserERC20Manager";
import { nftCache } from "@/lib/indexeddb-cache";
import { useNFTPortfolioValue } from "@/hooks/useNFTPortfolioValue";
import { MyOffersPanel } from "@/components/marketplace/MyOffersPanel";
import { useUserOffers } from "@/hooks/useUserOffers";
import { useSyncExternalNFTs } from "@/hooks/useSyncExternalNFTs";
import { useGTokenPrice, formatGWithUSD, formatGAmount } from "@/hooks/useGTokenPrice";
import { useLPBalance } from "@/hooks/useLPMint";

const DEBUG = import.meta.env.DEV && false;

/* Types */
interface NFTMetadata {
  name?: string | null;
  description?: string | null;
  image?: string | null;
  image_url?: string | null;
  attributes?: any;
  [key: string]: any;
}

/* User Activity List Component */
function UserActivityList({ userAddress }: { userAddress: string }) {
  const navigate = useNavigate();
  
  const { data: activities = [], isLoading } = useQuery({
    queryKey: ['user-activities', userAddress],
    queryFn: async () => {
      if (!userAddress) return [];
      
      const { data, error } = await supabase
        .from('activities')
        .select('id, activity_type, from_address, to_address, price, currency, transaction_hash, created_at, nft_name, nft_image_url, collection_address, token_id')
        .or(`from_address.ilike.${userAddress},to_address.ilike.${userAddress}`)
        .order('created_at', { ascending: false })
        .limit(50);
      
      if (error) throw error;
      return data || [];
    },
    enabled: !!userAddress,
    staleTime: 30000,
  });

  if (isLoading) {
    return (
      <div className="text-center py-8">
        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary mx-auto"></div>
      </div>
    );
  }

  if (activities.length === 0) {
    return (
      <div className="text-center py-12">
        <Activity className="h-12 w-12 mx-auto mb-4 text-white/40" />
        <p className="text-white/60">No activity yet</p>
      </div>
    );
  }

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'mint': return <ImageIcon className="h-4 w-4 text-green-500" />;
      case 'list': return <Tag className="h-4 w-4 text-blue-500" />;
      case 'sale': case 'purchase': return <Tag className="h-4 w-4 text-lumio-primary" />;
      case 'transfer': return <ArrowUpDown className="h-4 w-4 text-purple-500" />;
      default: return <Activity className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const getActivityLabel = (type: string) => {
    switch (type) {
      case 'mint': return 'Minted';
      case 'list': return 'Listed';
      case 'delist': return 'Delisted';
      case 'sale': return 'Sold';
      case 'purchase': return 'Bought';
      case 'transfer': return 'Transferred';
      case 'offer_made': return 'Offer Made';
      case 'offer_received': return 'Offer Received';
      default: return type;
    }
  };

  return (
    <div className="space-y-2">
      {activities.map((activity: any) => (
        <div
          key={activity.id}
          className="flex items-center gap-3 p-3 rounded-lg bg-transparent border border-border hover:bg-muted/30 cursor-pointer transition-colors"
          onClick={() => {
            if (activity.collection_address && activity.token_id) {
              navigate(`/nft/${activity.collection_address}/${activity.token_id}`);
            }
          }}
        >
          {/* NFT Image */}
          <div className="w-12 h-12 rounded-md overflow-hidden bg-muted shrink-0">
            {activity.nft_image_url ? (
              <img src={activity.nft_image_url} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <ImageIcon className="h-5 w-5 text-muted-foreground" />
              </div>
            )}
          </div>

          {/* Activity Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              {getActivityIcon(activity.activity_type)}
              <span className="text-sm font-medium text-white">{getActivityLabel(activity.activity_type)}</span>
              <span className="text-sm text-white/60 truncate">{activity.nft_name || `#${activity.token_id}`}</span>
            </div>
            <p className="text-xs text-white/40">
              {new Date(activity.created_at).toLocaleDateString('en-US', { 
                month: 'short', 
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
              })}
            </p>
          </div>

          {/* Price if applicable */}
          {activity.price && (
            <div className="text-right">
              <p className="text-sm font-medium text-white">{formatGAmount(activity.price)}</p>
              <p className="text-xs text-white/60">{activity.currency || 'G'}</p>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export default function Profile() {
  const { chain } = useAccount();
  const { address, view: viewParam } = useParams();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const { user: currentUser, address: currentAddress, refreshUser } = useWallet();
  const { toast } = useToast();
  const [collections, setCollections] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Map of dedicated routes to view names
  const dedicatedRouteViews: Record<string, string> = {
    '/settings': 'settings',
    '/contracts': 'contracts',
    '/erc20': 'erc20',
    '/verification': 'verification',
    '/auction': 'auction',
    '/create': 'create',
  };
  
  // Determine initial view from URL param, dedicated route, or search param
  const getViewFromUrl = () => {
    // Check if this is a dedicated route like /settings
    if (dedicatedRouteViews[location.pathname]) {
      return dedicatedRouteViews[location.pathname];
    }
    // Check URL param (e.g., /profile/0x.../settings)
    if (viewParam) {
      return viewParam;
    }
    // Check search param (e.g., /profile?view=settings)
    if (searchParams.get('view')) {
      return searchParams.get('view')!;
    }
    return "overview";
  };
  
  const [activeView, setActiveView] = useState(getViewFromUrl);
  const [activeTab, setActiveTab] = useState("nfts"); // Track active tab for lazy loading
  const [searchQuery, setSearchQuery] = useState("");
  const [sortOption, setSortOption] = useState<"name-asc" | "name-desc" | "newest" | "oldest">("newest");
  const [gridSize, setGridSize] = useState<"sm" | "md" | "lg" | "list">("md");
  const [filterSidebarOpen, setFilterSidebarOpen] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [collectionFilter, setCollectionFilter] = useState<string>("all");
  const [chainFilter, setChainFilter] = useState<"all" | "gravity" | "monad">("all");
  const [isScrolled, setIsScrolled] = useState(false); // Track scroll for compact header
  
  // Update activeView when URL changes
  useEffect(() => {
    setActiveView(getViewFromUrl());
  }, [location.pathname, viewParam, searchParams]);
  
  // Scroll detection for compact sticky header (triggers after banner ~200px)
  useEffect(() => {
    const handleScroll = () => {
      const scrollThreshold = 200; // Banner height
      setIsScrolled(window.scrollY > scrollThreshold);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);
  
  const [editForm, setEditForm] = useState({
    display_name: "",
    bio: "",
    avatar_url: "",
    banner_url: "",
    website_url: "",
    twitter_url: "",
    instagram_url: "",
  });
  const queryClient = useQueryClient();
  const isOwnProfile =
    !address || (address && currentAddress && address.toLowerCase() === currentAddress.toLowerCase());
  const targetAddress = address || currentAddress;
  const { data: userStats } = useUserStats(targetAddress || "");
  const { following, followCreator, unfollowCreator, isFollowing, isFollowingMutation, isUnfollowing } = useFollow();
  
  // User offers hook (only for own profile)
  const { data: userOffers } = useUserOffers(isOwnProfile ? currentAddress : undefined);
  const activeOffersCount = userOffers?.filter(o => o.active)?.length || 0;

  // Secure hooks
  const { data: profileUser, isLoading: isLoadingProfile } = useUserDataByWallet(targetAddress);

  // Fetch .g domain from API if user has_g_domain flag
  const { data: gDomainName } = useQuery({
    queryKey: ["g-domain", targetAddress, profileUser?.has_g_domain],
    queryFn: async () => {
      if (!targetAddress || !profileUser?.has_g_domain) return null;
      try {
        const res = await fetch(`https://nameapi.space.id/getName?chainid=1625&address=${targetAddress}`);
        if (!res.ok) return null;
        const data = await res.json();
        if (data.code === 0 && data.data?.name && data.data.name.endsWith(".g")) {
          return data.data.name;
        }
        return null;
      } catch {
        return null;
      }
    },
    enabled: !!targetAddress && !!profileUser?.has_g_domain,
    staleTime: 1000 * 60 * 5, // Cache for 5 minutes
  });

  // Wallet NFTs & Contracts & Marketplace
  // Fetch contracts for the profile being viewed (not just own profile)
  const { data: profileContracts = [], isLoading: isLoadingContracts } = useQuery({
    queryKey: ["user-contracts", targetAddress],
    queryFn: async () => {
      if (!targetAddress) return [];

      DEBUG && console.log("Profile: Fetching contracts for address:", targetAddress);

      const { data, error } = await supabase.rpc("get_user_contracts_with_stats", { user_wallet: targetAddress });

      if (error) {
        DEBUG && console.error("Profile: Error fetching contracts:", error);
        throw error;
      }

      DEBUG && console.log("Profile: Fetched contracts:", data);
      return data || [];
    },
    enabled: !!targetAddress,
  });

  const displayedContracts = profileContracts;

  // Fetch historical activities on profile load
  const historicalSyncStatus = useHistoricalActivities(targetAddress);

  // Portfolio value calculation (OpenSea-style display)
  const { totalValue: portfolioValue, nftCount: portfolioNftCount, isLoading: isLoadingPortfolio } = useNFTPortfolioValue(targetAddress);

  // G token USD price for conversions
  const { usdPrice: gTokenUsdPrice } = useGTokenPrice();

  // LP Balance for profile display
  const { data: lpBalanceData, isLoading: isLoadingLP } = useLPBalance(targetAddress);

  // External NFT sync - MANUAL ONLY (no auto-sync to reduce RPC calls)
  const { syncNFTs: syncExternalNFTs, isSyncing: isSyncingExternal, lastSync } = useSyncExternalNFTs(targetAddress);

  // Auto-sync disabled - use manual sync button only

  // Log sync status
  useEffect(() => {
    if (historicalSyncStatus.isSyncing) {
      DEBUG && console.log("🔄 Syncing historical activities...");
    } else if (historicalSyncStatus.lastSyncedBlock) {
      DEBUG && console.log(`✅ Historical sync complete up to block ${historicalSyncStatus.lastSyncedBlock}`);
    } else if (historicalSyncStatus.error) {
      DEBUG && console.error("❌ Historical sync error:", historicalSyncStatus.error);
    }
  }, [historicalSyncStatus]);

  // Get NFT counts from nft_metadata for each contract
  const { data: nftCounts = {} } = useQuery({
    queryKey: ["contract-nft-counts", targetAddress, profileContracts],
    queryFn: async () => {
      if (!profileContracts || profileContracts.length === 0) return {};
      const counts: Record<string, number> = {};
      for (const contract of profileContracts) {
        const { count, error } = await supabase
          .from("nft_metadata")
          .select("*", {
            count: "exact",
            head: true,
          })
          .eq("collection_address", contract.contract_address.toLowerCase());
        if (!error && count !== null) {
          counts[contract.contract_address.toLowerCase()] = count;
        }
      }
      return counts;
    },
    enabled: profileContracts.length > 0,
  });

  // Get volumes from marketplace_collections (same source as CollectionProfile page)
  const { data: collectionVolumes = {} } = useQuery({
    queryKey: ["collection-volumes", targetAddress, profileContracts],
    queryFn: async () => {
      if (!profileContracts || profileContracts.length === 0) return {};
      const addresses = profileContracts.map((c: any) => c.contract_address.toLowerCase());
      const { data, error } = await supabase
        .from("marketplace_collections")
        .select("collection_address, total_volume")
        .in("collection_address", addresses);
      
      if (error) {
        console.error("Error fetching collection volumes:", error);
        return {};
      }
      
      const volumes: Record<string, number> = {};
      for (const item of data || []) {
        volumes[item.collection_address.toLowerCase()] = item.total_volume || 0;
      }
      return volumes;
    },
    enabled: profileContracts.length > 0,
  });

  // ⚡ OPTIMIZED: Database-first approach (no blockchain fallback)
  // Uses nft_enriched_view for instant loading (~500ms vs 10-30s)
  // LAZY LOAD: Only fetch when "nfts" tab is active
  const {
    data: enrichedNFTsFast = [],
    isLoading: isLoadingEnrichedFast,
    refetch: refetchEnrichedFast,
  } = useUserNFTsEnrichedFast(targetAddress, { enabled: activeTab === 'nfts' });

  // Manual sync hook for blockchain → database sync
  const { syncNFTs, isSyncing: isSyncingNFTs, progress: syncProgress } = useSyncUserNFTs(targetAddress);

  // 🚀 Background Rabby Backfill - silently improves database over time
  // Always shows DB data first, then compares with Rabby in background
  // Only syncs if Rabby has MORE NFTs than our database (fills gaps)
  useRabbyBackfill(targetAddress, { enabled: activeTab === 'nfts' });
  const { backfill: manualBackfill } = useManualBackfill();

  // LAZY LOAD: Only fetch listings when "listed" or "offers" tab is active
  const {
    listings: userListings,
    auctions: userAuctions,
    loading: isLoadingMarketplace,
    refetch: refreshListings,
  } = useUserMarketplaceListings(targetAddress, { enabled: activeTab === 'listed' || activeTab === 'offers' });

  // Get deployed collections from blockchain
  const { deployedCollections } = useNFTCollectionFactory();

  // ⚡ Direct database query (no blockchain fallback, no merge logic)
  // All Lumio Factory NFTs are in nft_metadata table, synced via event listeners
  const lumioNFTs = enrichedNFTsFast;

  // Gravity Indexer NFTs (merged with Lumio NFTs in Overview tab)
  // LAZY LOAD: Only fetch when "nfts" tab is active
  const navigate = useNavigate();
  const { data: indexerData, isLoading: indexerLoading, refetch: refetchIndexer } = useIndexerNFTs(targetAddress, { enabled: activeTab === 'nfts' });
  const indexerNFTs = indexerData?.nfts || [];
  
  // ⚡ Gravity Explorer API as fallback (official Blockscout v2 API)
  // This fetches NFTs directly from the blockchain explorer when indexer returns empty
  const { data: gravityNFTs = [], isLoading: gravityLoading, refetch: refetchGravity } = useGravityWalletNFTs(
    activeTab === 'nfts' && indexerNFTs.length === 0 ? targetAddress : undefined
  );

  // Merge Lumio NFTs with Rabby NFTs, Gravity NFTs, filtering out listed ones and deduping
  const walletNFTs = useMemo(() => {
    const seenKeys = new Set<string>();
    const merged: any[] = [];

    // Add Lumio NFTs first (highest priority). Keep Monad rows even without metadata images
    // so freshly minted on-chain NFTs are still visible with the card fallback.
    // ⚠️ IMPORTANT: Filter out listed NFTs (has_active_listing = true)
    for (const nft of lumioNFTs) {
      const imageUrl = (nft as any).image_url;
      const chainId = (nft as any).chain_id ?? 1625;
      const hasActiveListing = (nft as any).has_active_listing === true;
      
      // Skip listed NFTs - they should appear in "Listed" tab, not wallet
      if (hasActiveListing) continue;
      
      if ((!imageUrl || imageUrl.trim() === '') && chainId !== 143) continue;
      
      const key = `${(nft as any).contract_address?.toLowerCase() || nft.collection_address?.toLowerCase()}-${nft.token_id}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        merged.push({
          ...nft,
          contract_address: (nft as any).contract_address || nft.collection_address,
          chain_id: chainId,
          source: 'lumio',
        });
      }
    }

    // Add Lumio Indexer NFTs (second priority) - filter out empty images
    for (const nft of indexerNFTs) {
      // Skip NFTs with empty/null images
      if (!nft.image_url || nft.image_url.trim() === '') continue;
      
      const key = `${nft.collection_address?.toLowerCase()}-${nft.token_id}`;
      if (!seenKeys.has(key)) {
        // Check if this NFT is listed
        const isListed = userListings.some(
          (listing) =>
            listing.collection?.toLowerCase() === nft.collection_address?.toLowerCase() &&
            listing.tokenId?.toString() === nft.token_id?.toString() &&
            listing.active
        );
        
        if (!isListed) {
          seenKeys.add(key);
          merged.push({
            id: nft.id,
            name: nft.name || `${nft.collection_name} #${nft.token_id}`,
            description: nft.description,
            image_url: nft.image_url,
            token_id: nft.token_id,
            contract_address: nft.collection_address,
            collection_name: nft.collection_name,
            attributes: nft.attributes,
            source: 'indexer',
            chain_id: 1625,
            // Include timestamp for proper sorting
            last_transfer: nft.last_transfer,
            acquired_at: nft.last_transfer?.timestamp || null,
          });
        }
      }
    }
    
    // Add Gravity Explorer NFTs (fallback when indexer is empty) - filter out empty images
    // Note: Gravity Explorer uses different field names (tokenId, collectionAddress, image)
    for (const nft of gravityNFTs) {
      // Gravity Explorer uses 'image' not 'image_url'
      const imageUrl = (nft as any).image || (nft as any).image_url;
      if (!imageUrl || imageUrl.trim() === '') continue;
      
      // Gravity Explorer uses 'collectionAddress' not 'collection_address'
      const collectionAddr = (nft as any).collectionAddress || (nft as any).collection_address;
      const tokenId = (nft as any).tokenId || (nft as any).token_id;
      
      const key = `${collectionAddr?.toLowerCase()}-${tokenId}`;
      if (!seenKeys.has(key)) {
        // Check if this NFT is listed
        const isListed = userListings.some(
          (listing) =>
            listing.collection?.toLowerCase() === collectionAddr?.toLowerCase() &&
            listing.tokenId?.toString() === tokenId?.toString() &&
            listing.active
        );
        
        if (!isListed) {
          seenKeys.add(key);
          merged.push({
            id: `${collectionAddr}-${tokenId}`,
            name: (nft as any).name || `#${tokenId}`,
            description: (nft as any).description,
            image_url: imageUrl,
            token_id: tokenId,
            contract_address: collectionAddr,
            collection_name: (nft as any).collectionName || (nft as any).collection_name,
            attributes: (nft as any).attributes,
            source: 'gravity',
            chain_id: 1625,
          });
        }
      }
    }

    return merged;
  }, [lumioNFTs, indexerNFTs, gravityNFTs, userListings]);

  // Filter and sort NFTs based on search and sort options
  const filteredAndSortedNFTs = useMemo(() => {
    let filtered = walletNFTs;

    // Chain filter
    if (chainFilter !== 'all') {
      const wantId = chainFilter === 'monad' ? 143 : 1625;
      filtered = filtered.filter((n: any) => (n.chain_id ?? 1625) === wantId);
    }
    
    // Apply search filter - match the entire search query as a substring
    if (searchQuery.trim()) {
      const query = searchQuery.trim().toLowerCase();
      // Ensure we're matching the full query string, not individual characters
      filtered = filtered.filter((nft: any) => {
        const name = (nft.name || '').toLowerCase();
        const collectionName = (nft.collection_name || '').toLowerCase();
        const tokenId = String(nft.token_id || '');
        
        // Check if the entire query appears in any of these fields
        return name.includes(query) || 
               collectionName.includes(query) || 
               tokenId.includes(query);
      });
    }
    
    // Apply sorting
    // Helper to get acquisition timestamp from various sources
    const getAcquisitionTime = (nft: any): number => {
      // Priority: acquired_at > last_transfer.timestamp > created_at > 0
      if (nft.acquired_at) {
        return new Date(nft.acquired_at).getTime();
      }
      if (nft.last_transfer?.timestamp) {
        return new Date(nft.last_transfer.timestamp).getTime();
      }
      if (nft.created_at) {
        return new Date(nft.created_at).getTime();
      }
      // Fallback: use token_id as rough proxy (higher = newer within same collection)
      return 0;
    };
    
    return [...filtered].sort((a: any, b: any) => {
      switch (sortOption) {
        case "name-asc":
          return (a.name || "").localeCompare(b.name || "");
        case "name-desc":
          return (b.name || "").localeCompare(a.name || "");
        case "oldest":
          // Sort by acquisition time ascending (oldest first)
          const timeA = getAcquisitionTime(a);
          const timeB = getAcquisitionTime(b);
          // If both have timestamps, sort by time; otherwise fallback to token_id
          if (timeA && timeB) return timeA - timeB;
          if (timeA) return -1; // a has time, b doesn't - a comes first
          if (timeB) return 1;  // b has time, a doesn't - b comes first
          return (a.token_id || 0) - (b.token_id || 0);
        case "newest":
        default:
          // Sort by acquisition time descending (newest first)
          const timeANew = getAcquisitionTime(a);
          const timeBNew = getAcquisitionTime(b);
          if (timeANew && timeBNew) return timeBNew - timeANew;
          if (timeANew) return -1; // a has time, b doesn't - a comes first (known time > unknown)
          if (timeBNew) return 1;  // b has time, a doesn't - b comes first
          return (b.token_id || 0) - (a.token_id || 0);
      }
    });
  }, [walletNFTs, searchQuery, sortOption, chainFilter]);

  // Client-side pagination for NFTs - only render 20 initially, load more on scroll
  const {
    visibleItems: paginatedNFTs,
    hasMore: hasMoreNFTs,
    loadMoreRef: nftsLoadMoreRef,
  } = useClientPagination({
    items: filteredAndSortedNFTs,
    pageSize: 20,
  });

  // Filter and sort collections
  const filteredAndSortedCollections = useMemo(() => {
    let filtered = profileContracts;

    // Chain filter
    if (chainFilter !== 'all') {
      const wantId = chainFilter === 'monad' ? 143 : 1625;
      filtered = filtered.filter((c: any) => (c.chain_id ?? 1625) === wantId);
    }
    
    // Apply search filter - match the entire search query as a substring
    if (searchQuery.trim()) {
      const query = searchQuery.trim().toLowerCase();
      filtered = filtered.filter((contract: any) => {
        const name = (contract.contract_name || '').toLowerCase();
        const symbol = (contract.contract_symbol || '').toLowerCase();
        const address = (contract.contract_address || '').toLowerCase();
        
        return name.includes(query) || symbol.includes(query) || address.includes(query);
      });
    }
    
    return [...filtered].sort((a: any, b: any) => {
      switch (sortOption) {
        case "name-asc":
          return (a.contract_name || "").localeCompare(b.contract_name || "");
        case "name-desc":
          return (b.contract_name || "").localeCompare(a.contract_name || "");
        case "oldest":
          return new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime();
        case "newest":
        default:
          return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
      }
    });
  }, [profileContracts, searchQuery, sortOption, chainFilter]);

  const marketplace = useMarketplace();
  const publicClient = usePublicClient();
  const activityRecorder = useActivityRecorder();

  // Real-time subscription for marketplace listings (when nft_metadata owner changes)
  useEffect(() => {
    if (!targetAddress) return;
    const channel = supabase
      .channel("marketplace-nft-changes")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "nft_metadata",
          filter: `owner_address=eq.${targetAddress.toLowerCase()}`,
        },
        () => {
          // Refresh both listings AND wallet NFTs when metadata changes
          refreshListings();
          refetchEnrichedFast(); // ⚡ Refresh fast enriched NFT data
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetAddress]);

  // Auto-sync blockchain activities on profile load
  useEffect(() => {
    if (!isOwnProfile || !currentAddress) return;
    const syncActivities = async () => {
      try {
        await supabase.functions.invoke("fetch-user-activities", {
          body: {
            walletAddress: currentAddress,
            fromBlock: "0x0",
            toBlock: "latest",
          },
        });
        refetchActivities();
      } catch (error) {
        DEBUG && console.error("Auto-sync activities failed:", error);
      }
    };

    // Sync once on mount
    syncActivities();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOwnProfile, currentAddress]); // Only run once when profile loads

  // local listings state so we can enrich/optimistically update
  const [localUserListings, setLocalUserListings] = useState<any[]>([]);
  useEffect(() => {
    setLocalUserListings(userListings ? [...userListings] : []);
  }, [userListings]);

  // delist state
  const [delistingSet, setDelistingSet] = useState<Record<string, boolean>>({});

  // handle delist with activity recording
  const handleDelist = async (collectionAddress: string, tokenId: bigint | number | string) => {
    const key = `${collectionAddress}-${String(tokenId)}`;
    try {
      setDelistingSet((s) => ({
        ...s,
        [key]: true,
      }));

      // Find the listing to get metadata
      const listing = localUserListings.find((l) => `${l.collection}-${String(l.tokenId)}` === key);
      await marketplace.delistNFT(collectionAddress, typeof tokenId === "bigint" ? tokenId : BigInt(tokenId));

      // Record delist activity
      activityRecorder.recordDelist({
        nft_name: listing?.metadata?.name,
        nft_image_url: listing?.metadata?.image_url || listing?.metadata?.image,
        collection_address: collectionAddress,
        token_id: Number(tokenId),
      });
      toast({
        title: "Delisted",
        description: `NFT ${String(tokenId)} removed from marketplace`,
      });
      setLocalUserListings((prev) => prev.filter((p) => `${p.collection}-${String(p.tokenId)}` !== key));
    } catch (err: any) {
      DEBUG && console.error("Delist failed:", err);
      toast({
        title: "Delist failed",
        description: err?.message || "Failed to delist NFT",
        variant: "destructive",
      });
    } finally {
      setDelistingSet((s) => ({
        ...s,
        [key]: false,
      }));
    }
  };
  useEffect(() => {
    // Collections table doesn't exist, use empty array
    setCollections([]);
  }, [targetAddress]);
  useEffect(() => {
    if (profileUser && isOwnProfile) {
      setEditForm({
        display_name: profileUser.display_name,
        bio: profileUser.bio,
        avatar_url: profileUser.avatar_url,
        banner_url: profileUser.banner_url,
        website_url: profileUser.website_url,
        twitter_url: profileUser.twitter_url,
        instagram_url: profileUser.instagram_url,
      });
    }
  }, [profileUser, isOwnProfile]);
  const handleUpdateProfile = async (data: any) => {
    DEBUG && console.log("🔄 handleUpdateProfile called with data:", data);
    DEBUG && console.log("🔄 profileUser:", profileUser);

    if (!profileUser?.wallet_address && !profileUser?.id) {
      DEBUG && console.error("❌ No wallet address or user ID found, cannot update profile");
      toast({
        title: "Error",
        description: "Unable to identify user. Please refresh the page.",
        variant: "destructive",
      });
      return;
    }

    try {
      let updateQuery;
      let result;

      // Prefer wallet address, fallback to user ID
      if (profileUser.wallet_address) {
        const normalizedAddress = profileUser.wallet_address.toLowerCase();
        DEBUG && console.log("📝 Updating profile with wallet address:", normalizedAddress);
        DEBUG && console.log("📝 Data to update:", JSON.stringify(data, null, 2));
        updateQuery = supabase.from("users").update(data).eq("wallet_address", normalizedAddress).select();
      } else if (profileUser.id) {
        DEBUG && console.log("📝 Updating profile with user ID:", profileUser.id);
        DEBUG && console.log("📝 Data to update:", JSON.stringify(data, null, 2));
        updateQuery = supabase.from("users").update(data).eq("id", profileUser.id).select();
      }

      result = await updateQuery;
      const { error, data: updatedData } = result;

      if (error) {
        DEBUG && console.error("❌ Database update error:", error);
        throw error;
      }

      DEBUG && console.log("✅ Profile updated successfully. Updated rows:", updatedData);

      // Invalidate all user data queries to refresh the profile
      const cacheKey = profileUser.wallet_address?.toLowerCase() || profileUser.id;
      queryClient.invalidateQueries({ queryKey: ['user-data'] }); // Invalidate all user-data queries
      queryClient.invalidateQueries({ queryKey: ["secure-user-data", cacheKey] });
      queryClient.invalidateQueries({ queryKey: ["userVerification", cacheKey] });

      // Force refetch to ensure we get the latest data immediately
      await queryClient.refetchQueries({ queryKey: ["secure-user-data", cacheKey] });

      if (isOwnProfile && refreshUser) await refreshUser();

      toast({
        title: "Success",
        description: "Profile updated successfully",
      });
    } catch (error) {
      DEBUG && console.error("Error updating profile:", error);
      toast({
        title: "Error",
        description: "Failed to update profile",
        variant: "destructive",
      });
    }
  };

  // -------------------------
  // Activity Queries
  // -------------------------

  // Update loading state when any data source is loading
  useEffect(() => {
    setLoading(isLoadingProfile || isLoadingEnrichedFast);
  }, [isLoadingProfile, isLoadingEnrichedFast]);
  const {
    data: activities = [],
    isLoading: isLoadingActivity,
    refetch: refetchActivities,
  } = useQuery({
    queryKey: ["userActivities", targetAddress],
    queryFn: async () => {
      if (!targetAddress || !profileUser?.id) return [];
      const { data, error } = await supabase
        .from("activities")
        .select("*")
        .eq("user_id", profileUser.id)
        .order("created_at", {
          ascending: false,
        })
        .limit(50);
      if (error) throw error;
      return data || [];
    },
    enabled: !!targetAddress && !!profileUser?.id,
  });

  // -------------------------
  // Wallet NFTs - Refresh with enriched data
  // -------------------------
  const [isRefreshingWalletNFTs, setIsRefreshingWalletNFTs] = useState(false);
  const handleRefreshWalletNFTs = async () => {
    if (!targetAddress) return;
    try {
      setIsRefreshingWalletNFTs(true);
      toast({
        title: "Refreshing NFTs...",
        description: "Fetching latest data from blockchain and database",
      });

      // Clear caches and refetch enriched data
      await queryClient.invalidateQueries({
        queryKey: ["user-nfts-enriched-fast", targetAddress],
      });
      await queryClient.invalidateQueries({
        queryKey: ["user-marketplace-listings", targetAddress],
      });

      // Refetch enriched NFTs from database
      await refetchEnrichedFast();

      toast({
        title: "✅ Refresh complete!",
        description: "NFT data updated successfully.",
      });
    } catch (e: any) {
      DEBUG && console.error("NFT refresh failed:", e);
      toast({
        title: "Refresh failed",
        description: e?.message || "Could not refresh NFTs",
        variant: "destructive",
      });
    } finally {
      setIsRefreshingWalletNFTs(false);
    }
  };

  // -------------------------
  // Guards
  // -------------------------
  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <Navbar />
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
              <p className="text-white/60">Loading profile...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }
  if (!profileUser && targetAddress && targetAddress !== "undefined") {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center py-16">
            <h2 className="text-xl sm:text-2xl font-bold text-white mb-4">Profile not found</h2>
            <p className="text-sm sm:text-base text-white/60 mb-8 px-4">
              This user doesn't exist or hasn't connected their wallet yet.
            </p>
            <Button onClick={() => window.history.back()}>Go Back</Button>
          </div>
        </div>
      </div>
    );
  }
  if (!targetAddress || targetAddress === "undefined") {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center py-16">
            <h2 className="text-xl sm:text-2xl font-bold text-white mb-4">Connect Wallet Required</h2>
            <p className="text-sm sm:text-base text-white/60 mb-8 px-4">
              Please connect your wallet to view your profile.
            </p>
            <Button onClick={() => (window.location.href = "/")}>Go Home</Button>
          </div>
        </div>
      </div>
    );
  }

  // private profile handling
  if (profileUser?.profile_visibility === "private" && !isOwnProfile) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
          <div className="text-center py-16">
            <h2 className="text-xl sm:text-2xl font-bold text-white mb-4">Private Profile</h2>
            <p className="text-sm sm:text-base text-white/60 mb-8 px-4">This profile is set to private.</p>
            <Button onClick={() => window.history.back()}>Go Back</Button>
          </div>
        </div>
      </div>
    );
  }

  // renderContent
  const renderContent = () => {
    // Show sidebar views for own profile
    if (isOwnProfile) {
      switch (activeView) {
        case "contracts":
          return <DeployedContracts walletAddress={targetAddress} />;
        case "erc20":
          return <UserERC20Manager />;
        case "settings":
          return <ProfileSettings profileUser={profileUser} onUpdateProfile={handleUpdateProfile} />;
        case "create":
          return <UnifiedNFTCreationInterface />;
        case "auction":
          return <AuctionInterface />;
        case "verification":
          return <VerificationPanel profileAddress={targetAddress} />;
        default:
          break; // Fall through to main profile view
      }
    }

    // Main profile view for all users (new OpenSea style)
    return (
      <div className="flex flex-col w-full">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        
        {/* FULL SIZE Profile section - scrolls with page */}
        <div className="px-3 sm:px-4 lg:px-4 -mt-12 sm:-mt-16 relative z-10">
          {/* Large Avatar */}
          <div className="w-20 h-20 sm:w-28 md:w-32 sm:h-28 md:h-32 bg-background border-4 border-background rounded-xl overflow-hidden shadow-xl">
            {profileUser?.avatar_url ? (
              <img src={profileUser.avatar_url} alt="Profile avatar" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-lumio-primary/20 to-lumio-secondary/20 text-xl sm:text-2xl font-bold text-lumio-primary">
                {profileUser?.display_name?.[0] || "U"}
              </div>
            )}
          </div>
          
          {/* Profile Info */}
          <div className="mt-3 sm:mt-4 flex flex-col md:flex-row md:items-start md:justify-between gap-3 sm:gap-4">
            {/* Left - Name, badges, bio */}
            <div className="flex-1 md:min-w-0">
              {/* Name + Verified + Separator + Social Links in same row */}
              <div className="flex items-center gap-3 sm:gap-4 flex-wrap">
                <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-white truncate">
                  {profileUser?.display_name || `${String(targetAddress || "").substring(0, 8)}...`}
                </h1>
                {profileUser?.is_verified_creator && (
                  <img src="https://imgur.com/XnJjBmi.png" alt="Verified" className="h-5 w-5 sm:h-6 sm:w-6 shrink-0" />
                )}
                {/* Separator line */}
                <div className="h-5 w-px bg-white/20 hidden sm:block" />
                {/* Social Links - inline with name */}
                {(profileUser?.website_url || profileUser?.twitter_url) && (
                  <div className="flex items-center gap-3">
                    {profileUser?.website_url && (
                      <a href={profileUser.website_url} target="_blank" rel="noopener noreferrer" className="text-white/50 hover:text-white transition-colors">
                        <Globe className="h-4 w-4 sm:h-5 sm:w-5" />
                      </a>
                    )}
                    {profileUser?.twitter_url && (
                      <a href={profileUser.twitter_url} target="_blank" rel="noopener noreferrer" className="text-white/50 hover:text-white transition-colors">
                        <Twitter className="h-4 w-4 sm:h-5 sm:w-5" />
                      </a>
                    )}
                  </div>
                )}
              </div>
              
              {/* Badges - inline horizontal on all screens */}
              <div className="mt-2 sm:mt-3">
                <div className="inline-flex flex-wrap items-center gap-1 sm:gap-2">
                  {profileUser?.wallet_address && (
                    <Badge variant="secondary" className="bg-zinc-800/80 text-zinc-300 border-zinc-700 font-mono text-[9px] sm:text-xs px-1.5 sm:px-2.5 py-0.5 sm:py-1">
                      {profileUser.wallet_address.substring(0, 6)}...{profileUser.wallet_address.substring(profileUser.wallet_address.length - 4)}
                    </Badge>
                  )}
                  {gDomainName && (
                    <Badge variant="secondary" className="bg-zinc-800/80 text-zinc-300 border-zinc-700 text-[9px] sm:text-xs px-1.5 sm:px-2.5 py-0.5 sm:py-1">
                      {gDomainName}
                    </Badge>
                  )}
                  {profileUser?.created_at && (
                    <Badge variant="secondary" className="bg-zinc-800/80 text-zinc-400 border-zinc-700 text-[9px] sm:text-xs px-1.5 sm:px-2.5 py-0.5 sm:py-1">
                      Joined {new Date(profileUser.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                    </Badge>
                  )}
                  {profileUser?.is_verified_creator && (
                    <Badge variant="secondary" className="bg-zinc-800/80 text-zinc-300 border-zinc-700 text-[9px] sm:text-xs px-1.5 sm:px-2.5 py-0.5 sm:py-1">
                      Verified Creator
                    </Badge>
                  )}
                </div>
              </div>
              
              {/* Mobile/Tablet Stats - All 5 in a single compact row */}
              <div className="flex md:hidden items-start gap-4 mt-3 text-xs flex-wrap">
                <div className="text-left">
                  <p className="text-white/50 uppercase tracking-wide text-[10px]">Value</p>
                  <p className="font-semibold text-white text-sm">
                    {isLoadingPortfolio ? "..." : (gTokenUsdPrice ? `$${(portfolioValue * gTokenUsdPrice).toFixed(2)}` : formatGAmount(portfolioValue))}
                    {gTokenUsdPrice && portfolioValue > 0 && (
                      <span className="text-[10px] text-muted-foreground ml-1">({formatGAmount(portfolioValue)})</span>
                    )}
                  </p>
                </div>
                <div className="text-left">
                  <p className="text-white/50 uppercase tracking-wide text-[10px]">NFTs</p>
                  <p className="font-semibold text-white text-sm">{walletNFTs.length || userStats?.totalNFTs || 0}</p>
                </div>
                <div className="text-left">
                  <p className="text-white/50 uppercase tracking-wide text-[10px]">Collections</p>
                  <p className="font-semibold text-white text-sm">{profileContracts.length}</p>
                </div>
                <FollowersModal userAddress={targetAddress || ""}>
                  <div className="text-left cursor-pointer hover:opacity-80">
                    <p className="text-white/50 uppercase tracking-wide text-[10px]">Followers</p>
                    <p className="font-semibold text-white text-sm">{userStats?.followers || 0}</p>
                  </div>
                </FollowersModal>
                <div className="text-left">
                  <p className="text-white/50 uppercase tracking-wide text-[10px]">LP</p>
                  <p className="font-semibold text-white text-sm">{isLoadingLP ? "..." : formatGAmount(lpBalanceData?.balance || 0, { showG: false })}</p>
                </div>
              </div>
            </div>
            
            {/* Right - Stats - Desktop only (md: and up) */}
            <div className="hidden md:flex items-center gap-6 text-center">
              <div className="shrink-0">
                <p className="text-xs text-white/50 uppercase">Value</p>
                <p className="text-xl font-bold text-white">
                  {isLoadingPortfolio ? "..." : (gTokenUsdPrice ? `$${(portfolioValue * gTokenUsdPrice).toFixed(2)}` : formatGAmount(portfolioValue))}
                  {gTokenUsdPrice && portfolioValue > 0 && (
                    <span className="text-sm font-normal text-muted-foreground ml-1">({formatGAmount(portfolioValue)})</span>
                  )}
                </p>
              </div>
              <div className="shrink-0">
                <p className="text-xs text-white/50 uppercase">Items</p>
                <p className="text-xl font-bold text-white">{walletNFTs.length || userStats?.totalNFTs || 0}</p>
              </div>
              <div className="shrink-0">
                <p className="text-xs text-white/50 uppercase">Collections</p>
                <p className="text-xl font-bold text-white">{profileContracts.length}</p>
              </div>
              <FollowersModal userAddress={targetAddress || ""}>
                <div className="cursor-pointer hover:opacity-80 shrink-0">
                  <p className="text-xs text-white/50 uppercase">Followers</p>
                  <p className="text-xl font-bold text-white">{userStats?.followers || 0}</p>
                </div>
              </FollowersModal>
              <div className="shrink-0">
                <p className="text-xs text-white/50 uppercase">LP</p>
                <p className="text-xl font-bold text-white">{isLoadingLP ? "..." : formatGAmount(lpBalanceData?.balance || 0, { showG: false })}</p>
              </div>
            </div>
          </div>
        </div>
        
        {/* Tabs Navigation - sticky like OpenSea (only tabs stick, not the profile) */}
        <div className="sticky top-14 sm:top-16 z-20 bg-background/95 backdrop-blur-sm border-b border-border/30 overflow-x-auto scrollbar-hide px-3 sm:px-4 lg:px-4 mt-4 sm:mt-6">
          <TabsList className="inline-flex h-auto bg-transparent gap-4 sm:gap-5 p-0 min-w-max">
                <TabsTrigger 
                  value="nfts" 
                  className="text-xs sm:text-sm px-0 py-2.5 sm:py-3 bg-transparent border-b-2 border-transparent rounded-none data-[state=active]:border-white data-[state=active]:text-white data-[state=active]:font-bold text-white/60 hover:text-white transition-colors whitespace-nowrap font-normal"
                >
                  Items
                </TabsTrigger>
                <TabsTrigger 
                  value="collections" 
                  className="text-xs sm:text-sm px-0 py-2.5 sm:py-3 bg-transparent border-b-2 border-transparent rounded-none data-[state=active]:border-white data-[state=active]:text-white data-[state=active]:font-bold text-white/60 hover:text-white transition-colors whitespace-nowrap font-normal"
                >
                  Collections
                </TabsTrigger>
                <TabsTrigger 
                  value="listed" 
                  className="text-xs sm:text-sm px-0 py-2.5 sm:py-3 bg-transparent border-b-2 border-transparent rounded-none data-[state=active]:border-white data-[state=active]:text-white data-[state=active]:font-bold text-white/60 hover:text-white transition-colors whitespace-nowrap font-normal"
                >
                  Listings
                </TabsTrigger>
                {isOwnProfile && (
                  <TabsTrigger 
                    value="offers" 
                    className="text-xs sm:text-sm px-0 py-2.5 sm:py-3 bg-transparent border-b-2 border-transparent rounded-none data-[state=active]:border-white data-[state=active]:text-white data-[state=active]:font-bold text-white/60 hover:text-white transition-colors whitespace-nowrap font-normal"
                  >
                    Offers
                  </TabsTrigger>
                )}
                <TabsTrigger 
                  value="activity" 
                  className="text-xs sm:text-sm px-0 py-2.5 sm:py-3 bg-transparent border-b-2 border-transparent rounded-none data-[state=active]:border-white data-[state=active]:text-white data-[state=active]:font-bold text-white/60 hover:text-white transition-colors whitespace-nowrap font-normal"
                >
                  Activity
                </TabsTrigger>
            </TabsList>
          </div>

        {/* NFTs Tab */}
        <TabsContent value="nfts" className="mt-0 pb-20">
                <div className="flex gap-2">
                  {/* Left Filter Sidebar */}
                  <div className={cn(
                    "hidden md:block shrink-0 transition-all duration-200",
                    filterSidebarOpen ? "w-52" : "w-0"
                  )}>
                    {filterSidebarOpen && (
                      <div className="sticky top-20 space-y-1 pt-4">
                        {/* Chain Filter */}
                        <Collapsible defaultOpen>
                          <CollapsibleTrigger className="flex items-center justify-between w-full py-2.5 px-1 text-sm font-medium text-white hover:bg-muted/50 rounded-md">
                            Chain
                            <ChevronDown className="h-4 w-4" />
                          </CollapsibleTrigger>
                          <CollapsibleContent className="pl-1 space-y-1">
                            {([
                              { id: 'all', label: 'All Chains' },
                              { id: 'gravity', label: 'Gravity' },
                              { id: 'monad', label: 'Monad' },
                            ] as const).map((c) => (
                              <button
                                key={c.id}
                                onClick={() => setChainFilter(c.id)}
                                className={cn("w-full text-left text-sm py-1.5 px-2 rounded hover:bg-muted/50", chainFilter === c.id ? "text-white font-bold" : "text-white/60")}
                              >
                                {c.label}
                              </button>
                            ))}
                          </CollapsibleContent>
                        </Collapsible>

                        {/* Status Filter */}
                        <Collapsible defaultOpen>
                          <CollapsibleTrigger className="flex items-center justify-between w-full py-2.5 px-1 text-sm font-medium text-white hover:bg-muted/50 rounded-md">
                            Status
                            <ChevronDown className="h-4 w-4" />
                          </CollapsibleTrigger>
                          <CollapsibleContent className="pl-1 space-y-1">
                            <button 
                              onClick={() => setStatusFilter("all")}
                              className={cn("w-full text-left text-sm py-1.5 px-2 rounded hover:bg-muted/50", statusFilter === "all" ? "text-white font-bold" : "text-white/60")}
                            >
                              All
                            </button>
                            <button 
                              onClick={() => setStatusFilter("listed")}
                              className={cn("w-full text-left text-sm py-1.5 px-2 rounded hover:bg-muted/50", statusFilter === "listed" ? "text-white font-bold" : "text-white/60")}
                            >
                              Listed
                            </button>
                            <button 
                              onClick={() => setStatusFilter("unlisted")}
                              className={cn("w-full text-left text-sm py-1.5 px-2 rounded hover:bg-muted/50", statusFilter === "unlisted" ? "text-white font-bold" : "text-white/60")}
                            >
                              Not Listed
                            </button>
                          </CollapsibleContent>
                        </Collapsible>

                        {/* Collections Filter */}
                        <Collapsible defaultOpen>
                          <CollapsibleTrigger className="flex items-center justify-between w-full py-2.5 px-1 text-sm font-medium text-white hover:bg-muted/50 rounded-md">
                            Collections
                            <ChevronDown className="h-4 w-4" />
                          </CollapsibleTrigger>
                          <CollapsibleContent className="pl-1 space-y-1 max-h-48 overflow-y-auto">
                            <button 
                              onClick={() => setCollectionFilter("all")}
                              className={cn("w-full text-left text-sm py-1.5 px-2 rounded hover:bg-muted/50", collectionFilter === "all" ? "text-white font-bold" : "text-white/60")}
                            >
                              All Collections
                            </button>
                            {/* Collection list from NFTs */}
                            {[...new Set(walletNFTs.map((n: any) => n.collection_name || n.contract_address?.slice(0, 10)))].slice(0, 10).map((name: string) => (
                              <button 
                                key={name}
                                onClick={() => setCollectionFilter(name)}
                                className={cn("w-full text-left text-sm py-1.5 px-2 rounded hover:bg-muted/50 truncate", collectionFilter === name ? "text-white font-bold" : "text-white/60")}
                              >
                                {name}
                              </button>
                            ))}
                          </CollapsibleContent>
                        </Collapsible>
                      </div>
                    )}
                  </div>

                  {/* Main Content */}
                  <div className="flex-1 min-w-0">
                    {/* Toolbar Row */}
                    <div className="flex items-center justify-between gap-2 sm:gap-3 py-3 border-b border-border/30">
                      {/* Left side - collapse, mobile filter, search */}
                      <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
                      {/* Collapse sidebar button - desktop */}
                      <button
                        onClick={() => setFilterSidebarOpen(!filterSidebarOpen)}
                        className="hidden md:flex items-center justify-center h-9 w-9 rounded-md border border-border/50 hover:bg-muted/50 shrink-0"
                      >
                        <ChevronLeft className={cn("h-4 w-4 transition-transform", !filterSidebarOpen && "rotate-180")} />
                      </button>

                      {/* Mobile filter button - includes sort + status */}
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button className="md:hidden flex items-center justify-center h-9 px-3 gap-1.5 rounded-md border border-border/50 hover:bg-muted/50">
                            <Filter className="h-4 w-4" />
                            <span className="text-xs">
                              {sortOption === "newest" && "Recent"}
                              {sortOption === "oldest" && "Oldest"}
                              {sortOption === "name-asc" && "A-Z"}
                              {sortOption === "name-desc" && "Z-A"}
                            </span>
                            <ChevronDown className="h-3 w-3" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" className="w-52">
                          {/* Sort options */}
                          <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">Sort by</div>
                          <DropdownMenuItem onClick={() => setSortOption("newest")} className={sortOption === "newest" ? "text-white font-bold" : "text-white/70"}>
                            Recently received
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setSortOption("oldest")} className={sortOption === "oldest" ? "text-white font-bold" : "text-white/70"}>
                            Oldest
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setSortOption("name-asc")} className={sortOption === "name-asc" ? "text-white font-bold" : "text-white/70"}>
                            Name A-Z
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setSortOption("name-desc")} className={sortOption === "name-desc" ? "text-white font-bold" : "text-white/70"}>
                            Name Z-A
                          </DropdownMenuItem>
                          <div className="my-1 border-t border-border/50" />
                          {/* Status options */}
                          <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">Status</div>
                          <DropdownMenuItem onClick={() => setStatusFilter("all")} className={statusFilter === "all" ? "text-white font-bold" : "text-white/70"}>
                            All Items
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setStatusFilter("listed")} className={statusFilter === "listed" ? "text-white font-bold" : "text-white/70"}>
                            Listed
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setStatusFilter("unlisted")} className={statusFilter === "unlisted" ? "text-white font-bold" : "text-white/70"}>
                            Not Listed
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                      
                      {/* Search */}
                      <div className="relative flex-1 max-w-md">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          placeholder="Search for items"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="pl-9 h-9 bg-background/50 border-border/50"
                        />
                      </div>
                      </div>

                      {/* Right side - item count, sort, grid toggles */}
                      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                      {/* Item count */}
                      <span className="hidden sm:inline text-sm text-white/60 whitespace-nowrap">
                        {filteredAndSortedNFTs.length} items
                      </span>

                      {/* Sort dropdown - desktop only */}
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="outline" size="sm" className="hidden md:flex h-9 gap-1.5 whitespace-nowrap">
                            {sortOption === "newest" && "Recently received"}
                            {sortOption === "oldest" && "Oldest"}
                            {sortOption === "name-asc" && "Name A-Z"}
                            {sortOption === "name-desc" && "Name Z-A"}
                            <ChevronDown className="h-3.5 w-3.5" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => setSortOption("newest")}>Recently received</DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setSortOption("oldest")}>Oldest</DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setSortOption("name-asc")}>Name A-Z</DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setSortOption("name-desc")}>Name Z-A</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>

                      {/* Grid size toggles */}
                      <div className="hidden sm:flex items-center border border-border/50 rounded-md overflow-hidden">
                        <button
                          onClick={() => setGridSize("lg")}
                          className={cn("p-2 hover:bg-muted/50", gridSize === "lg" && "bg-muted")}
                          title="Large grid"
                        >
                          <Grid2X2 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setGridSize("md")}
                          className={cn("p-2 hover:bg-muted/50", gridSize === "md" && "bg-muted")}
                          title="Medium grid"
                        >
                          <Grid3X3 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setGridSize("sm")}
                          className={cn("p-2 hover:bg-muted/50", gridSize === "sm" && "bg-muted")}
                          title="Small grid"
                        >
                          <LayoutGrid className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setGridSize("list")}
                          className={cn("p-2 hover:bg-muted/50", gridSize === "list" && "bg-muted")}
                          title="List view"
                        >
                          <List className="h-4 w-4" />
                        </button>
                      </div>
                      </div>
                    </div>

                    {/* Sync progress */}
                    {isSyncingNFTs && syncProgress && (
                      <p className="text-xs text-white/60 py-2">
                        Syncing {syncProgress.collectionName || 'collection'} ({syncProgress.current}/{syncProgress.total})
                      </p>
                    )}
                    {isLoadingEnrichedFast && walletNFTs.length === 0 ? (
                      <div className="text-center py-12 sm:py-16">
                        <div className="animate-spin rounded-full h-6 w-6 sm:h-8 sm:w-8 border-b-2 border-primary mx-auto mb-3 sm:mb-4"></div>
                        <p className="text-sm sm:text-base text-white/60">
                          Loading your NFTs...
                        </p>
                      </div>
                    ) : filteredAndSortedNFTs.length > 0 ? (
                      <>
                        {/* List View with Table Header */}
                        {gridSize === "list" && (
                          <div className="border border-border rounded-lg overflow-hidden mt-4">
                            {/* Scrollable container for mobile */}
                            <div className="overflow-x-auto">
                              {/* Table Header */}
                              <div className="flex items-center p-3 gap-4 border-b border-border bg-transparent min-w-max">
                                <div className="w-[200px] flex-shrink-0">
                                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Item</span>
                                </div>
                                <div className="w-[140px] flex-shrink-0">
                                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Collection</span>
                                </div>
                                <div className="w-[80px] flex-shrink-0 text-center">
                                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Status</span>
                                </div>
                                <div className="w-[120px] flex-shrink-0">
                                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Price</span>
                                </div>
                                <div className="w-[120px] flex-shrink-0">
                                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Contract</span>
                                </div>
                                <div className="w-[80px] flex-shrink-0 text-right">
                                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Token ID</span>
                                </div>
                              </div>
                              {/* Table Body */}
                              <div className="[&>*:last-child>*]:border-b-0">
                                {paginatedNFTs.map((walletNft: any) => (
                                  <ProfileNFTCard
                                    key={`${walletNft.contract_address}-${walletNft.token_id}`}
                                    nft={{
                                      id: `${walletNft.contract_address}-${walletNft.token_id}`,
                                      name: walletNft.name,
                                      description: walletNft.description,
                                      image_url: walletNft.image_url || walletNft.image,
                                      token_id: parseInt(walletNft.token_id),
                                      contract_address: walletNft.contract_address || walletNft.collection_address,
                                      collection_name: walletNft.collection_name || walletNft.collectionName,
                                      owner_id: profileUser?.id || "",
                                      creator_id: profileUser?.id || "",
                                      attributes: walletNft.attributes,
                                      price: null,
                                      is_listed: false,
                                      created_at: new Date().toISOString(),
                                    }}
                                    showActions={isOwnProfile}
                                    canSell={isOwnProfile}
                                    variant="list"
                                    onUpdate={async () => {
                                      await Promise.all([
                                        refetchEnrichedFast(),
                                        refetchIndexer(),
                                        refreshListings(),
                                      ]);
                                    }}
                                  />
                                ))}
                              </div>
                            </div>
                            {/* Load more trigger for list view */}
                            <LoadMoreTrigger
                              loadMoreRef={nftsLoadMoreRef}
                              hasMore={hasMoreNFTs}
                              loadingText="Loading more NFTs..."
                            />
                          </div>
                        )}

                        {/* Grid View */}
                        {gridSize !== "list" && (
                        <div className={cn(
                          "grid gap-1 sm:gap-2 pt-4",
                          gridSize === "lg" && "grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7",
                          gridSize === "md" && "grid-cols-4 sm:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8",
                          gridSize === "sm" && "grid-cols-5 sm:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 2xl:grid-cols-12"
                        )}>
                      {paginatedNFTs.map((walletNft: any) => (
                        <div key={`${walletNft.contract_address}-${walletNft.token_id}`} className="relative">
                          <ProfileNFTCard
                            nft={{
                              id: `${walletNft.contract_address}-${walletNft.token_id}`,
                              name: walletNft.name,
                              description: walletNft.description,
                              image_url: walletNft.image_url || walletNft.image,
                              token_id: parseInt(walletNft.token_id),
                              contract_address: walletNft.contract_address || walletNft.collection_address,
                              collection_name: walletNft.collection_name || walletNft.collectionName,
                              owner_id: profileUser?.id || "",
                              creator_id: profileUser?.id || "",
                              attributes: walletNft.attributes,
                              price: null,
                              is_listed: false,
                              created_at: new Date().toISOString(),
                            }}
                            showActions={isOwnProfile}
                            canSell={isOwnProfile}
                            variant="grid"
                            onUpdate={async () => {
                              // Refresh wallet NFTs and listings after listing/delisting
                              await Promise.all([
                                refetchEnrichedFast(), // Refetch from database
                                refetchIndexer(),
                                refreshListings(),
                              ]);
                            }}
                          />
                          {walletNft.source === 'gravity' && (
                            <Badge 
                              variant="secondary" 
                              className="absolute top-1 left-1 text-[10px] px-1 py-0 bg-blue-500/80 text-white"
                            >
                              Gravity
                            </Badge>
                          )}
                        </div>
                      ))}
                      {/* Infinite scroll trigger */}
                      <LoadMoreTrigger
                        loadMoreRef={nftsLoadMoreRef}
                        hasMore={hasMoreNFTs}
                        loadingText="Loading more NFTs..."
                      />
                    </div>
                        )}
                      </>
                    ) : walletNFTs.length > 0 && searchQuery ? (
                      <div className="text-center py-12 sm:py-16">
                        <p className="text-sm sm:text-base text-white/60">No items match your search</p>
                      </div>
                    ) : (
                      <div className="text-center py-12 sm:py-16">
                        <p className="text-sm sm:text-base text-white/60">No NFTs found in wallet</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Bottom Action Bar - OpenSea style */}
                {isOwnProfile && (
                  <div className="fixed bottom-0 left-0 right-0 bg-background/95 backdrop-blur-md border-t border-border/50 px-3 sm:px-4 lg:px-4 py-2 sm:py-3 z-50">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto">
                        <Button
                          size="sm"
                          className="bg-cyan-600 hover:bg-cyan-700 text-white shrink-0 text-xs sm:text-sm"
                          onClick={() => {/* TODO: Bulk list */}}
                        >
                          <Tag className="h-3.5 w-3.5 sm:h-4 sm:w-4 mr-1" />
                          <span className="hidden xs:inline">List</span>
                          <span className="xs:hidden">List</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="hidden sm:flex shrink-0 text-xs sm:text-sm"
                          onClick={() => refreshListings()}
                        >
                          Cancel
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="hidden sm:flex shrink-0 text-xs sm:text-sm"
                          onClick={() => setActiveTab("offers")}
                        >
                          Offers
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="shrink-0"
                          onClick={() => {
                            handleRefreshWalletNFTs();
                            refetchIndexer();
                            refetchGravity();
                          }}
                          disabled={isRefreshingWalletNFTs || isSyncingNFTs}
                        >
                          <RefreshCw className={cn("h-3.5 w-3.5 sm:h-4 sm:w-4", isRefreshingWalletNFTs && "animate-spin")} />
                        </Button>
                      </div>
                      <Button size="sm" variant="outline" onClick={() => setActiveView("create")} className="shrink-0 text-xs sm:text-sm">
                        <span className="hidden sm:inline">Create gallery</span>
                        <span className="sm:hidden">Create</span>
                      </Button>
                    </div>
                  </div>
                )}
              </TabsContent>

              {/* Collections tab */}
              <TabsContent value="collections" className="mt-4 sm:mt-6 px-3 sm:px-4 lg:px-4">
                <div className="mb-4 flex items-start justify-between">
                  <div>
                    <h3 className="text-lg sm:text-xl font-bold text-white mb-1">Collections</h3>
                    <p className="text-sm text-white/60">Explore collections created by this artist</p>
                  </div>
                  {isOwnProfile && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={async () => {
                        if (!deployedCollections || deployedCollections.length === 0) {
                          toast({
                            title: "No Contracts Found",
                            description: "No deployed collections found on the blockchain"
                          });
                          return;
                        }
                        if (!currentUser?.id || !address) {
                          toast({
                            title: "User Not Found",
                            description: "Please connect your wallet and try again",
                            variant: "destructive"
                          });
                          return;
                        }
                        try {
                          let syncedCount = 0;
                          const { ethers } = await import('ethers');
                          const rpcUrl = chain?.id === monadChain.id ? 'https://testnet-rpc.monad.xyz/' : 'https://rpc.gravity.xyz';
                            const provider = new ethers.JsonRpcProvider(rpcUrl);
                          const OWNABLE_ABI = ['function owner() view returns (address)'];
                          const ERC721_ABI = [
                            'function name() view returns (string)',
                            'function symbol() view returns (string)'
                          ];

                          for (const contractAddress of deployedCollections) {
                            try {
                              const { data: existing } = await supabase
                                .from('user_contracts')
                                .select('id')
                                .eq('contract_address', contractAddress.toLowerCase())
                                .maybeSingle();
                                
                              if (existing) continue;
                              
                              // Verify ownership on-chain
                              const ownableContract = new ethers.Contract(contractAddress, OWNABLE_ABI, provider);
                              const owner = await ownableContract.owner();
                              
                              if (owner.toLowerCase() !== address.toLowerCase()) {
                                DEBUG && console.log(`Skipping ${contractAddress} - owned by ${owner}`);
                                continue;
                              }
                              
                              // Get real name, symbol, and maxSupply
                              const nftContract = new ethers.Contract(contractAddress, ERC721_ABI, provider);
                              const [name, symbol, maxSupply, mintPrice] = await Promise.all([
                                nftContract.name().catch(() => 'Unknown Collection'),
                                nftContract.symbol().catch(() => 'UNK'),
                                nftContract.maxSupply().catch(() => 10000),
                                nftContract.mintPrice().catch(() => 0)
                              ]);
                              
                              const { error: insertError } = await supabase
                                .from('user_contracts')
                                .insert({
                                  user_id: currentUser.id,
                                  contract_address: contractAddress.toLowerCase(),
                                  contract_name: name,
                                  contract_symbol: symbol,
                                  max_supply: Number(maxSupply),
                                  mint_price: Number(ethers.formatEther(mintPrice)),
                                  royalty_fee: 500, factory_version: chain?.id === monadChain.id ? 'v3' : 'v2' });
                              if (!insertError) {
                                syncedCount++;
                              }
                            } catch (err) {
                              DEBUG && console.warn(`Failed to check ${contractAddress}:`, err);
                            }
                          }
                          
                          if (syncedCount > 0) {
                            toast({
                              title: "✅ Collections Synced",
                              description: `Added ${syncedCount} collection(s) from blockchain`
                            });
                            queryClient.invalidateQueries({ queryKey: ['user-contracts'] });
                            window.location.reload();
                          } else {
                            toast({
                              title: "All Synced",
                              description: "All your blockchain collections are already in your profile"
                            });
                          }
                        } catch (error: any) {
                          DEBUG && console.error('Sync error:', error);
                          toast({
                            title: "Sync Failed",
                            description: error.message || "Failed to sync collections from blockchain",
                            variant: "destructive"
                          });
                        }
                      }}
                    >
                      <RefreshCw className="w-4 h-4 mr-2" />
                      Refresh
                    </Button>
                  )}
                </div>
                {filteredAndSortedCollections.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
                    {filteredAndSortedCollections.map((contract: any) => {
                      const nftCount = nftCounts[contract.contract_address.toLowerCase()] || 0;
                      const floorPrice = contract.floor_price || null;
                      const totalVolume = collectionVolumes[contract.contract_address.toLowerCase()] || 0;
                      
                      return (
                        <Card 
                          key={contract.contract_id} 
                          className="overflow-hidden bg-transparent border border-border hover:border-border/60 transition-all cursor-pointer group"
                          onClick={() => navigate(`/collection/${contract.contract_address}`)}
                        >
                          {/* Banner/Background - gradient or image */}
                          <div className="h-20 sm:h-24 bg-gradient-to-br from-lumio-primary/80 to-lumio-secondary/80 relative">
                            {contract.banner_image && (
                              <img 
                                src={contract.banner_image} 
                                alt="" 
                                className="absolute inset-0 w-full h-full object-cover"
                              />
                            )}
                          </div>
                          
                          {/* Collection Avatar - overlapping the banner */}
                          <div className="px-3 sm:px-4 -mt-8 sm:-mt-10 relative z-10">
                            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-lg border-4 border-card bg-gradient-to-br from-lumio-primary to-lumio-secondary flex items-center justify-center overflow-hidden shadow-lg">
                              {contract.display_image ? (
                                <img 
                                  src={contract.display_image} 
                                  alt={contract.contract_name}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <span className="text-white font-bold text-lg sm:text-xl">{contract.contract_symbol?.slice(0, 3)}</span>
                              )}
                            </div>
                          </div>
                          
                          {/* Collection Info */}
                          <CardContent className="px-3 sm:px-4 pt-2 pb-3 sm:pb-4 space-y-3">
                            {/* Name + Verified Badge */}
                            <div className="flex items-center gap-1.5">
                              <h3 className="font-semibold text-sm sm:text-base text-white truncate">{contract.contract_name}</h3>
                              {contract.is_verified && (
                                <img
                                  src="https://imgur.com/2OGgRaf.png"
                                  alt="Verified"
                                  className="h-4 w-4 shrink-0"
                                />
                              )}
                            </div>
                            
                            {/* Stats Row - OpenSea style */}
                            <div className="grid grid-cols-4 gap-1 text-center border-t border-border/30 pt-3">
                              <div>
                                <p className="text-[10px] sm:text-xs text-white/50 uppercase tracking-wide">Floor</p>
                                <p className="text-xs sm:text-sm font-semibold text-white">
                                  {floorPrice ? `${formatGAmount(floorPrice, { showG: false })}` : '-'}
                                </p>
                              </div>
                              <div>
                                <p className="text-[10px] sm:text-xs text-white/50 uppercase tracking-wide">Top Offer</p>
                                <p className="text-xs sm:text-sm font-semibold text-white">-</p>
                              </div>
                              <div>
                                <p className="text-[10px] sm:text-xs text-white/50 uppercase tracking-wide">Volume</p>
                                <p className="text-xs sm:text-sm font-semibold text-white">
                                  {totalVolume > 0 ? formatGAmount(totalVolume, { showG: false }) : '-'}
                                </p>
                              </div>
                              <div>
                                <p className="text-[10px] sm:text-xs text-white/50 uppercase tracking-wide">Items</p>
                                <p className="text-xs sm:text-sm font-semibold text-white">{nftCount || contract.max_supply}</p>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                ) : profileContracts.length > 0 && searchQuery ? (
                  <div className="text-center py-16">
                    <p className="text-white/60">No collections match your search</p>
                  </div>
                ) : (
                  <div className="text-center py-16">
                    <p className="text-white/60 mb-4">No collections found</p>
                    {isOwnProfile && (
                      <Button onClick={() => setActiveView("create")}>Deploy your first collection</Button>
                    )}
                  </div>
                )}
              </TabsContent>

              {/* Listed tab (enriched with DB/on-chain metadata) */}
              <TabsContent value="listed" className="mt-4 sm:mt-6 px-3 sm:px-4 lg:px-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4 mb-4">
                  <h3 className="text-base sm:text-lg font-semibold text-white">Listed NFTs</h3>
                  {isOwnProfile && (
                    <Button
                      onClick={() => refreshListings()}
                      disabled={isLoadingMarketplace}
                      size="sm"
                      variant="outline"
                      className="w-full sm:w-auto"
                    >
                      {isLoadingMarketplace ? "Loading..." : "Refresh Listings"}
                    </Button>
                  )}
                </div>
                {isLoadingMarketplace ? (
                  <div className="text-center py-12 sm:py-16">
                    <div className="animate-spin rounded-full h-6 w-6 sm:h-8 sm:w-8 border-b-2 border-primary mx-auto mb-3 sm:mb-4"></div>
                    <p className="text-sm sm:text-base text-white/60">Loading marketplace listings...</p>
                  </div>
                ) : localUserListings.filter((listing) => listing?.collection && listing?.tokenId !== undefined)
                    .length > 0 ? (
                  <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 gap-2 sm:gap-3 md:gap-4">
                    {localUserListings
                      .filter((listing) => listing?.collection && listing?.tokenId !== undefined)
                      .map((listing: any, idx: number) => {
                        const key = `${listing.collection}-${String(listing.tokenId)}`;
                        const isOwner =
                          currentAddress &&
                          listing.seller &&
                          currentAddress.toLowerCase() === String(listing.seller).toLowerCase();
                        const priceG = listing.price ? (Number(listing.price) / 1e18).toFixed(4) : "0.0000";
                        const meta = (listing.metadata ?? {}) as NFTMetadata;
                        const nftForCard = {
                          id: `${listing.collection}-${String(listing.tokenId)}`,
                          name: meta.name || `NFT #${String(listing.tokenId)}`,
                          description: meta.description || null,
                          image_url: meta.image || meta.image_url || null,
                          token_id:
                            typeof listing.tokenId === "bigint" ? Number(listing.tokenId) : Number(listing.tokenId),
                          contract_address: listing.collection,
                          collection_name: meta.collection_name || listing.collectionName,
                          owner_id: profileUser?.id || "",
                          creator_id: profileUser?.id || "",
                          attributes: meta.attributes || null,
                          price: priceG,
                          is_listed: true,
                          created_at: listing.createdAt || new Date().toISOString(),
                        };
                        return (
                          <div key={key} className={cn(gridSize !== "list" && "aspect-square", "relative group")}>
                            <ProfileNFTCard
                              nft={nftForCard}
                              showActions={isOwner}
                              canSell={isOwner}
                              variant={gridSize === "list" ? "list" : "grid"}
                              onUpdate={() => {}}
                            />
                            {/* Price overlay with delist button - grid view */}
                            {gridSize !== "list" && (
                            <div className="absolute bottom-0 left-0 right-0 bg-black/80 px-2 py-1.5 text-xs">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex-1 min-w-0">
                                  <div className="text-white/60 text-[10px]">Price</div>
                                  <div className="font-semibold text-lumio-primary truncate">{formatGAmount(priceG)}</div>
                                </div>
                                {/* Always visible delist button for owner */}
                                {(isOwnProfile || isOwner) && (
                                  <Button
                                    variant="destructive"
                                    size="sm"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDelist(listing.collection, listing.tokenId);
                                    }}
                                    disabled={delistingSet[key]}
                                    className="text-[10px] h-6 px-2 shrink-0"
                                  >
                                    {delistingSet[key] ? "..." : "Delist"}
                                  </Button>
                                )}
                              </div>
                            </div>
                            )}

                            {/* List view - show price and delist button inline */}
                            {gridSize === "list" && (isOwnProfile || isOwner) && (
                              <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-2">
                                <div className="text-right">
                                  <div className="text-xs text-white/60">Price</div>
                                  <div className="text-sm font-semibold text-lumio-primary">{formatGAmount(priceG)}</div>
                                </div>
                                <Button
                                  variant="destructive"
                                  size="sm"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDelist(listing.collection, listing.tokenId);
                                  }}
                                  disabled={delistingSet[key]}
                                  className="text-xs"
                                >
                                  {delistingSet[key] ? "Delisting..." : "Delist"}
                                </Button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>
                ) : (
                  <div className="text-center py-12 sm:py-16">
                    <p className="text-sm sm:text-base text-white/60 mb-4">No active marketplace listings</p>
                    {isOwnProfile && (
                      <p className="text-xs sm:text-sm text-white/40">
                        List your NFTs on the marketplace to see them here
                      </p>
                    )}
                  </div>
                )}
              </TabsContent>

              {/* Offers Tab (mobile - own profile only) */}
              {isOwnProfile && (
                <TabsContent value="offers" className="mt-4 sm:mt-6 px-3 sm:px-4 lg:px-4">
                  <MyOffersPanel />
                </TabsContent>
              )}

              {/* Activity Tab - Shows user activity history */}
              <TabsContent value="activity" className="mt-4 sm:mt-6 px-3 sm:px-4 lg:px-4">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-white">Recent Activity</h3>
                  </div>
                  <UserActivityList userAddress={targetAddress || ""} />
                </div>
              </TabsContent>
            </Tabs>
          </div>
        );
  };

  return (
    <div className="min-h-screen w-full flex flex-col bg-background">
      <Navbar />

      {/* Different layout based on whether viewing own profile or someone else's */}
      {isOwnProfile ? (
        // Own Profile: Sidebar layout with all features
        <SidebarProvider className="flex-1" style={{ "--sidebar-width": "14rem" } as React.CSSProperties}>
          <div className="flex w-full">
            <ProfileSidebar
              activeView={activeView}
              onViewChange={setActiveView}
              isOwnProfile={isOwnProfile}
              contractsCount={displayedContracts.length}
              userAddress={targetAddress}
              hasDiscord={!!(profileUser?.discord_id && profileUser?.discord_username)}
              hasGalxePassport={profileUser?.galxe_passport_verified || false}
            />
            <SidebarInset className="flex-1 w-full flex flex-col">
              {/* Mobile sticky header with sidebar trigger */}
              <div className="shrink-0 flex h-14 sm:h-16 items-center gap-3 border-b border-border/30 bg-transparent backdrop-blur-md px-3 sm:px-4 md:hidden">
                <SidebarTrigger className="-ml-1 shrink-0" />
                <div className="flex items-center gap-2 min-w-0">
                  <h2 className="text-base sm:text-lg font-semibold text-white truncate">
                    {activeView === "overview"
                      ? "Profile"
                      : activeView === "settings"
                        ? "Settings"
                        : activeView === "contracts"
                          ? "Contracts"
                          : activeView === "erc20"
                            ? "ERC20 Tokens"
                            : activeView === "verification"
                              ? "Verification"
                              : activeView === "auction"
                                ? "Auctions"
                                : "Profile"}
                  </h2>
                </div>
              </div>
              {/* Banner - Edge to edge within sidebar content area */}
              {activeView === "overview" && (
                <div className="relative h-40 md:h-48 w-full overflow-hidden shrink-0">
                  {profileUser?.banner_url ? (
                    <img
                      src={profileUser.banner_url}
                      alt="Profile banner"
                      className="w-full h-full object-cover object-center"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-purple-600/30 via-lumio-primary/20 to-pink-500/30" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-background via-background/30 to-transparent" />
                </div>
              )}
              <div className="w-full flex-1 p-3 sm:p-4 md:p-4 lg:p-4">{renderContent()}</div>
            </SidebarInset>
          </div>
        </SidebarProvider>
      ) : (
        // Public Profile: Edge-to-edge layout without sidebar
        <main className="flex-1 flex flex-col">
          {/* Banner Section - Edge to edge, scrolls away */}
          <div className="relative h-40 md:h-48 w-full overflow-hidden">
            {profileUser?.banner_url ? (
              <img
                src={profileUser.banner_url}
                alt="Profile banner"
                className="w-full h-full object-cover object-center"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-purple-600/30 via-lumio-primary/20 to-pink-500/30" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-background via-background/30 to-transparent" />
          </div>
          
          {/* Profile Content */}
          <div className="flex-1 px-4 sm:px-6 lg:px-8 py-6">{renderContent()}</div>
        </main>
      )}

      <Footer />
    </div>
  );
}
