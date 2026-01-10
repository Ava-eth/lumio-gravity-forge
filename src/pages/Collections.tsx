import { useEffect, useState, useMemo } from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { useAllCollectionStats } from "@/hooks/useAllCollectionStats";
import { useCollectionPriceChanges } from "@/hooks/useCollectionPriceChanges";
import { usePrioritySortedCollections } from "@/hooks/usePrioritySorted";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";
import { Star, Trophy, Flame, ChevronUp, ChevronDown, X, LayoutGrid, List } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { formatGAmount } from "@/hooks/useGTokenPrice";

// Unique category names
const CATEGORIES = [
  "All",
  "Digital Art",
  "GameFi",
  "Access Passes",
  "Audio",
  "Avatars",
  "Captures",
  "Name Services",
  "Sports",
  "Metaverse",
];

// Time period filters - limited to what we have price change data for
const TIME_PERIODS = [
  { label: "1h", value: "1h" },
  { label: "24h", value: "24h" },
  { label: "7d", value: "7d" },
];

// Tabs
const TABS = [
  { label: "Top", icon: Trophy, value: "top" },
  { label: "Trending", icon: Flame, value: "trending" },
  { label: "Watchlist", icon: Star, value: "watchlist" },
];

type SortField = "floor_price" | "change" | "volume" | "sales" | "owners";
type SortDirection = "asc" | "desc";

const Collections = () => {
  const navigate = useNavigate();
  const { data: allCollections, isLoading: collectionsLoading } = useAllCollectionStats();
  const { data: priceChangesMap } = useCollectionPriceChanges();
  const { data: priorityCollections, isLoading: priorityLoading } = usePrioritySortedCollections(100, 0); // Reduced from 200 to 100

  // Create a priority map for quick lookup (only recalculate when priority data changes)
  const priorityMap = useMemo(() => {
    if (!priorityCollections) return new Map<string, number>();
    const map = new Map<string, number>();
    priorityCollections.forEach(col => {
      map.set(col.contract_address.toLowerCase(), col.collection_page_priority);
    });
    return map;
  }, [priorityCollections]);

  // Filters state
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<string>("top");
  const [timePeriod, setTimePeriod] = useState<string>("24h");
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [sortField, setSortField] = useState<SortField>("volume");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [watchlist, setWatchlist] = useState<Set<string>>(new Set());

  // Load watchlist from localStorage
  useEffect(() => {
    const saved = localStorage.getItem("collection-watchlist");
    if (saved) {
      setWatchlist(new Set(JSON.parse(saved)));
    }
  }, []);

  // Save watchlist to localStorage
  const toggleWatchlist = (address: string) => {
    setWatchlist((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(address)) {
        newSet.delete(address);
      } else {
        newSet.add(address);
      }
      localStorage.setItem("collection-watchlist", JSON.stringify([...newSet]));
      return newSet;
    });
  };

  // Category toggle
  const toggleCategory = (category: string) => {
    if (category === "All") {
      setSelectedCategories([]);
      return;
    }
    setSelectedCategories((prev) =>
      prev.includes(category)
        ? prev.filter((c) => c !== category)
        : [...prev, category]
    );
  };

  // Remove category chip
  const removeCategory = (category: string) => {
    setSelectedCategories((prev) => prev.filter((c) => c !== category));
  };

  // Handle sort
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDirection("desc");
    }
  };

  // Filter and sort collections
  const filteredCollections = useMemo(() => {
    let filtered = allCollections || [];

    // Filter by watchlist if on watchlist tab
    if (activeTab === "watchlist") {
      filtered = filtered.filter((c) => watchlist.has(c.collection_address));
    }

    // Filter by selected categories
    if (selectedCategories.length > 0) {
      filtered = filtered.filter((c) => {
        const collectionCategory = (c as any).category;
        return collectionCategory && selectedCategories.includes(collectionCategory);
      });
    }

    // Skip sorting if priority data is still loading (prevents unnecessary re-sorts)
    if (priorityLoading) {
      return filtered;
    }

    // Sort collections with 3-tier system:
    // 1. Activity tier: floor_price > 0 AND owners > 5
    // 2. Priority: Higher priority collections first
    // 3. Selected sort field: User's chosen sort column
    const DEBUG_SORT = import.meta.env.DEV && false; // Enable for debugging
    filtered = [...filtered].sort((a, b) => {
      // Tier 1: ACTIVITY TIER - Collections with floor price > 0 AND owners > 5 appear first
      const aOwners = (a as any).total_holders || (a as any).unique_holders || 0;
      const bOwners = (b as any).total_holders || (b as any).unique_holders || 0;
      const aIsActive = (a.floor_price || 0) > 0 && aOwners > 5;
      const bIsActive = (b.floor_price || 0) > 0 && bOwners > 5;
      
      if (DEBUG_SORT) {
        console.log(`🔍 Comparing:
          A: ${a.collection_name} | Active: ${aIsActive} | Floor: ${a.floor_price} | Owners: ${aOwners}
          B: ${b.collection_name} | Active: ${bIsActive} | Floor: ${b.floor_price} | Owners: ${bOwners}`);
      }
      
      // Active collections always come before inactive ones
      if (aIsActive !== bIsActive) {
        DEBUG_SORT && console.log(`  ↳ Activity tier win: ${aIsActive ? 'A' : 'B'}`);
        return aIsActive ? -1 : 1;
      }
      
      // Tier 2: PRIORITY - Within same activity tier, sort by priority
      // Get priority values from the priority map (higher priority number = higher priority)
      const aPriority = priorityMap.get(a.collection_address.toLowerCase()) || 0;
      const bPriority = priorityMap.get(b.collection_address.toLowerCase()) || 0;
      
      // If priorities are different, sort by priority first (higher priority first)
      if (aPriority !== bPriority) {
        DEBUG_SORT && console.log(`  ↳ Priority tier win: ${aPriority > bPriority ? 'A' : 'B'} (A:${aPriority} vs B:${bPriority})`);
        return bPriority - aPriority;
      }
      
      // Tier 3: SELECTED SORT FIELD - Within same priority tier, sort by selected field
      let aVal = 0;
      let bVal = 0;

      switch (sortField) {
        case "floor_price":
          aVal = a.floor_price || 0;
          bVal = b.floor_price || 0;
          break;
        case "volume":
          // Use time-period specific volume for sorting
          switch (timePeriod) {
            case "1h":
              aVal = (a as any).volume_1h || 0;
              bVal = (b as any).volume_1h || 0;
              break;
            case "24h":
              aVal = (a as any).volume_24h || 0;
              bVal = (b as any).volume_24h || 0;
              break;
            case "7d":
              aVal = (a as any).volume_7d || 0;
              bVal = (b as any).volume_7d || 0;
              break;
            default:
              aVal = a.total_volume || 0;
              bVal = b.total_volume || 0;
          }
          break;
        case "owners":
          aVal = aOwners;
          bVal = bOwners;
          break;
        default:
          aVal = a.floor_price || 0;
          bVal = b.floor_price || 0;
      }

      return sortDirection === "asc" ? aVal - bVal : bVal - aVal;
    });

    return filtered;
  }, [allCollections, selectedCategories, activeTab, watchlist, sortField, sortDirection, timePeriod, priorityMap, priorityLoading]);

  // Scroll to top on mount
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) return null;
    return sortDirection === "asc" ? (
      <ChevronUp className="w-3 h-3" />
    ) : (
      <ChevronDown className="w-3 h-3" />
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-background bg-gradient-hero" style={{ backgroundAttachment: 'fixed' }}>
      <Navbar />

      <main className="flex-1">
        <div className="container mx-auto px-4 py-6">
          <div className="flex gap-6">
            {/* Left Sidebar */}
            <div className="w-64 shrink-0 hidden lg:block">
              <div className="sticky top-24">
                {/* Category Section */}
                <div className="bg-muted/5 backdrop-blur-xl border border-border/20 rounded-2xl p-5 shadow-xl">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold text-foreground">Explore</h3>
                      <ChevronUp className="w-4 h-4 text-muted-foreground" />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {CATEGORIES.map((category) => {
                        const isActive = (category === "All" && selectedCategories.length === 0) ||
                          selectedCategories.includes(category);
                        return (
                          <button
                            key={category}
                            className={cn(
                              "h-9 px-4 text-xs font-medium rounded-full transition-all duration-300",
                              isActive
                                ? "bg-gradient-to-r from-primary/90 to-primary text-primary-foreground shadow-lg shadow-primary/30 scale-105"
                                : "bg-muted/10 backdrop-blur-md border border-border/40 text-foreground hover:bg-muted/20 hover:border-border/60 hover:shadow-lg"
                            )}
                            onClick={() => toggleCategory(category)}
                          >
                            {category}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Main Content */}
            <div className="flex-1 min-w-0">
              {/* Top Controls */}
              <div className="flex flex-col gap-4 mb-6">
                {/* Tabs and Time Period Row */}
                <div className="flex flex-wrap items-center justify-between gap-4">
                  {/* Tabs */}
                  <div className="flex items-center gap-2">
                    {TABS.map((tab) => (
                      <button
                        key={tab.value}
                        className={cn(
                          "inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium transition-colors",
                          activeTab === tab.value
                            ? "bg-foreground text-background"
                            : "bg-transparent border border-border hover:bg-muted/50 text-foreground"
                        )}
                        onClick={() => setActiveTab(tab.value)}
                      >
                        <tab.icon className="w-4 h-4" />
                        <span>{tab.label}</span>
                      </button>
                    ))}
                  </div>

                  {/* Time Period + View Toggle */}
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-1 bg-muted/50 rounded-lg p-1">
                      {TIME_PERIODS.map((period) => (
                        <button
                          key={period.value}
                          className={cn(
                            "h-7 px-2 text-xs font-medium rounded-md transition-colors",
                            timePeriod === period.value
                              ? "bg-foreground text-background"
                              : "hover:bg-muted/50 text-foreground"
                          )}
                          onClick={() => setTimePeriod(period.value)}
                        >
                          {period.label}
                        </button>
                      ))}
                    </div>

                    {/* View Toggle */}
                    <div className="flex items-center gap-1 bg-muted/50 rounded-lg p-1">
                      <button
                        className={cn(
                          "h-7 w-7 flex items-center justify-center rounded-md transition-colors",
                          viewMode === "table"
                            ? "bg-foreground text-background"
                            : "hover:bg-muted/50 text-foreground"
                        )}
                        onClick={() => setViewMode("table")}
                      >
                        <List className="w-4 h-4" />
                      </button>
                      <button
                        className={cn(
                          "h-7 w-7 flex items-center justify-center rounded-md transition-colors",
                          viewMode === "grid"
                            ? "bg-foreground text-background"
                            : "hover:bg-muted/50 text-foreground"
                        )}
                        onClick={() => setViewMode("grid")}
                      >
                        <LayoutGrid className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Active Filter Chips */}
                {selectedCategories.length > 0 && (
                  <div className="flex items-center gap-2 flex-wrap">
                    {selectedCategories.map((category) => (
                      <Badge
                        key={category}
                        variant="secondary"
                        className="gap-1 pr-1 cursor-pointer"
                        onClick={() => removeCategory(category)}
                      >
                        {category}
                        <X className="w-3 h-3" />
                      </Badge>
                    ))}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 text-xs text-muted-foreground"
                      onClick={() => setSelectedCategories([])}
                    >
                      Clear
                    </Button>
                  </div>
                )}
              </div>

              {/* Collections Table */}
              {viewMode === "table" ? (
                <div className="border border-border rounded-xl overflow-hidden bg-card">
                  {/* Table Header */}
                  <div className="grid grid-cols-[40px_1fr_120px_100px_120px_100px_100px] gap-4 px-4 py-3 bg-muted/30 border-b border-border text-xs font-medium text-muted-foreground">
                    <div></div>
                    <div>COLLECTION</div>
                    <button
                      className="flex items-center gap-1 hover:text-foreground transition-colors"
                      onClick={() => handleSort("floor_price")}
                    >
                      FLOOR PRICE <SortIcon field="floor_price" />
                    </button>
                    <div className="text-center">{timePeriod.toUpperCase()} CHANGE</div>
                    <button
                      className="flex items-center gap-1 hover:text-foreground transition-colors"
                      onClick={() => handleSort("volume")}
                    >
                      {timePeriod.toUpperCase()} VOL <SortIcon field="volume" />
                    </button>
                    <div className="text-center">{timePeriod.toUpperCase()} SALES</div>
                    <button
                      className="flex items-center gap-1 hover:text-foreground transition-colors"
                      onClick={() => handleSort("owners")}
                    >
                      OWNERS <SortIcon field="owners" />
                    </button>
                  </div>

                  {/* Table Body */}
                  {collectionsLoading ? (
                    <div className="divide-y divide-border">
                      {Array.from({ length: 10 }).map((_, i) => (
                        <div
                          key={i}
                          className="grid grid-cols-[40px_1fr_120px_100px_120px_100px_100px] gap-4 px-4 py-4 items-center"
                        >
                          <Skeleton className="w-5 h-5" />
                          <div className="flex items-center gap-3">
                            <Skeleton className="w-10 h-10 rounded-lg" />
                            <Skeleton className="w-32 h-4" />
                          </div>
                          <Skeleton className="w-16 h-4" />
                          <Skeleton className="w-12 h-4 mx-auto" />
                          <Skeleton className="w-16 h-4" />
                          <Skeleton className="w-10 h-4 mx-auto" />
                          <Skeleton className="w-14 h-4" />
                        </div>
                      ))}
                    </div>
                  ) : filteredCollections.length > 0 ? (
                    <div className="divide-y divide-border">
                      {filteredCollections.map((collection) => {
                        const collectionPriceData = priceChangesMap?.get(collection.collection_address.toLowerCase());
                        
                        // Get price change based on selected time period
                        let priceChange = 0;
                        if (collectionPriceData) {
                          switch (timePeriod) {
                            case "1h":
                              priceChange = collectionPriceData.price_change_1h || 0;
                              break;
                            case "24h":
                              priceChange = collectionPriceData.price_change_24h || 0;
                              break;
                            case "7d":
                              priceChange = collectionPriceData.price_change_7d || 0;
                              break;
                          }
                        }
                        
                        const isPositive = priceChange > 0;
                        const isWatchlisted = watchlist.has(collection.collection_address);

                        return (
                          <div
                            key={collection.collection_address}
                            onClick={() => navigate(`/collection/${collection.collection_address}`)}
                            className="grid grid-cols-[40px_1fr_120px_100px_120px_100px_100px] gap-4 px-4 py-3 items-center hover:bg-muted/30 transition-colors cursor-pointer group"
                          >
                            {/* Watchlist Star */}
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleWatchlist(collection.collection_address);
                              }}
                              className="flex items-center justify-center"
                            >
                              <Star
                                className={cn(
                                  "w-4 h-4 transition-colors",
                                  isWatchlisted
                                    ? "fill-yellow-400 text-yellow-400"
                                    : "text-muted-foreground hover:text-yellow-400"
                                )}
                              />
                            </button>

                            {/* Collection Info */}
                            <div className="flex items-center gap-3 min-w-0">
                              {collection.collection_image ? (
                                <img
                                  src={collection.collection_image}
                                  alt={collection.collection_name}
                                  className="w-10 h-10 rounded-lg object-cover"
                                />
                              ) : (
                              <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center">
                                  <LayoutGrid className="w-5 h-5 text-muted-foreground" />
                                </div>
                              )}
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-medium truncate">{collection.collection_name}</span>
                                {collection.is_verified && (
                                  <img
                                    src="https://imgur.com/2OGgRaf.png"
                                    alt="Verified"
                                    className="w-4 h-4 shrink-0"
                                  />
                                )}
                                {"collection_type" in collection && collection.collection_type === "external" && (
                                  <Badge
                                    variant="outline"
                                    className="text-[8px] px-1.5 py-0 h-4 border-primary/30 bg-primary/10 text-primary"
                                  >
                                    Gravity
                                  </Badge>
                                )}
                              </div>
                            </div>

                            {/* Floor Price */}
                            <div className="font-medium">
                              {collection.floor_price && collection.floor_price > 0
                                ? formatGAmount(collection.floor_price)
                                : "—"}
                            </div>

                            {/* Price Change */}
                            <div
                              className={cn(
                                "text-center font-medium",
                                priceChange === 0 ? "text-muted-foreground" : isPositive ? "text-green-500" : "text-red-500"
                              )}
                            >
                              {priceChange === 0 ? "—" : `${isPositive ? "+" : ""}${priceChange.toFixed(1)}%`}
                            </div>

                            {/* Volume */}
                            <div className="font-medium">
                              {(() => {
                                let volume = 0;
                                switch (timePeriod) {
                                  case "1h":
                                    volume = (collection as any).volume_1h || 0;
                                    break;
                                  case "24h":
                                    volume = (collection as any).volume_24h || 0;
                                    break;
                                  case "7d":
                                    volume = (collection as any).volume_7d || 0;
                                    break;
                                  default:
                                    volume = collection.total_volume || 0;
                                }
                                return volume > 0 ? formatGAmount(volume) : "—";
                              })()}
                            </div>

                            {/* Sales */}
                            <div className="text-center">
                              {(() => {
                                let salesCount = 0;
                                switch (timePeriod) {
                                  case "1h":
                                    salesCount = (collection as any).sales_1h || 0;
                                    break;
                                  case "24h":
                                    salesCount = (collection as any).sales_24h || 0;
                                    break;
                                  case "7d":
                                    salesCount = (collection as any).sales_7d || 0;
                                    break;
                                  default:
                                    salesCount = (collection as any).total_sales || 0;
                                }
                                return salesCount > 0 ? salesCount : "—";
                              })()}
                            </div>

                            {/* Owners */}
                            <div>
                              {"unique_holders" in collection 
                                ? (collection as any).unique_holders?.toLocaleString() 
                                : "total_holders" in collection 
                                  ? (collection as any).total_holders?.toLocaleString()
                                  : "—"}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="py-16 text-center text-muted-foreground">
                      {activeTab === "watchlist"
                        ? "No collections in your watchlist. Click the star to add collections."
                        : "No collections found."}
                    </div>
                  )}
                </div>
              ) : (
                /* Grid View */
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {collectionsLoading
                    ? Array.from({ length: 12 }).map((_, i) => (
                        <div key={i} className="border border-border rounded-xl overflow-hidden bg-card">
                          <Skeleton className="w-full h-48" />
                          <div className="p-4 space-y-2">
                            <Skeleton className="w-3/4 h-5" />
                            <Skeleton className="w-1/2 h-4" />
                          </div>
                        </div>
                      ))
                    : filteredCollections.map((collection) => (
                        <div
                          key={collection.collection_address}
                          onClick={() => navigate(`/collection/${collection.collection_address}`)}
                          className="border border-border rounded-xl overflow-hidden hover:shadow-lg transition-all hover:scale-[1.02] bg-card cursor-pointer group"
                        >
                          {collection.collection_image ? (
                            <img
                              src={collection.collection_image}
                              alt={collection.collection_name}
                              className="w-full h-48 object-cover"
                            />
                          ) : (
                            <div className="w-full h-48 bg-primary/20 flex items-center justify-center">
                              <LayoutGrid className="w-12 h-12 text-muted-foreground" />
                            </div>
                          )}
                          <div className="p-4 space-y-2">
                            <div className="flex items-center gap-2">
                              <h3 className="font-semibold truncate flex-1">{collection.collection_name}</h3>
                              {collection.is_verified && (
                                <img
                                  src="https://imgur.com/2OGgRaf.png"
                                  alt="Verified"
                                  className="w-4 h-4"
                                />
                              )}
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleWatchlist(collection.collection_address);
                                }}
                              >
                                <Star
                                  className={cn(
                                    "w-4 h-4",
                                    watchlist.has(collection.collection_address)
                                      ? "fill-yellow-400 text-yellow-400"
                                      : "text-muted-foreground"
                                  )}
                                />
                              </button>
                            </div>
                            <div className="flex justify-between text-sm">
                              <span className="text-muted-foreground">Floor</span>
                              <span className="font-medium">
                                {collection.floor_price && collection.floor_price > 0
                                  ? formatGAmount(collection.floor_price)
                                  : "—"}
                              </span>
                            </div>
                            <div className="flex justify-between text-sm">
                              <span className="text-muted-foreground">Owners</span>
                              <span>{collection.unique_holders?.toLocaleString() || "—"}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default Collections;
