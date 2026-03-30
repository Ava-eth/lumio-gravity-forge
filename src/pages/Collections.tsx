import { useEffect, useState, useMemo, useRef, useCallback } from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { useMarketplaceCollectionsInfinite } from "@/hooks/useMarketplaceCollectionsInfinite";
// Price changes now come from marketplace_collections.volume_change_24h/7d
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useNavigate } from "react-router-dom";
import { Star, Trophy, Flame, ChevronUp, ChevronDown, X, LayoutGrid, List, Loader2, SlidersHorizontal } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { formatGAmount } from "@/hooks/useGTokenPrice";
import { ChainBadge } from "@/components/ui/chain-badge";
import { monadChain } from "@/config/chains";

// Unique category names
const CATEGORIES = [
  "All",
  "Art",
  "Gaming",
  "Memberships",
  "Music",
  "PFPs",
  "Photography",
  "Domain Names",
  "Sports Collectibles",
  "Virtual Worlds",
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

// Sorting is now handled entirely in the database via get_sorted_marketplace_collections RPC
// Collections are sorted by: 1) has_activity (priority) 2) collection_page_priority 3) volume_24h

const Collections = () => {
  const navigate = useNavigate();
  
  // Filters state
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<string>("top");
  const [timePeriod, setTimePeriod] = useState<string>("24h");
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [watchlist, setWatchlist] = useState<Set<string>>(new Set());
  
  // Mobile filter state
  const [filterOpen, setFilterOpen] = useState(false);
  const [floorPriceMin, setFloorPriceMin] = useState<string>("");
  const [floorPriceMax, setFloorPriceMax] = useState<string>("");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  
  // Collapsible sections state
  const [categoryOpen, setCategoryOpen] = useState(true);
  const [floorPriceOpen, setFloorPriceOpen] = useState(false);
  
  // Ref for infinite scroll trigger
  const loadMoreRef = useRef<HTMLDivElement>(null);

  // Fetch collections with infinite scroll - loads 20 at a time for fast initial load
  // Database sorts by: 1) has_activity (priority) 2) collection_page_priority 3) volume_24h
  const {
    data,
    isLoading: collectionsLoading,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
  } = useMarketplaceCollectionsInfinite({
    filterCategory: selectedCategories.length === 1 ? selectedCategories[0] : null,
    filterVerified: null,
    pageSize: 20, // Load 20 at a time for fast initial load
  });
  
  // Flatten all pages into single array
  const allCollections = useMemo(() => {
    return data?.pages.flatMap(page => page.collections) ?? [];
  }, [data]);
  
  // Infinite scroll: load more when trigger element is visible
  const handleObserver = useCallback((entries: IntersectionObserverEntry[]) => {
    const [target] = entries;
    if (target.isIntersecting && hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  useEffect(() => {
    const element = loadMoreRef.current;
    if (!element) return;

    const observer = new IntersectionObserver(handleObserver, {
      threshold: 0.1,
      rootMargin: '200px', // Start loading 200px before element is visible
    });

    observer.observe(element);
    return () => observer.disconnect();
  }, [handleObserver]);
  
  // Price changes are now pre-computed in marketplace_collections table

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

  // Sorting is now handled entirely in the database - no client-side sort handlers needed

  // Filter and sort collections (lightweight filtering only, sorting done on DB)
  const filteredCollections = useMemo(() => {
    let filtered = allCollections || [];

    // Filter by watchlist if on watchlist tab
    if (activeTab === "watchlist") {
      filtered = filtered.filter((c) => watchlist.has(c.collection_address));
    }

    // Filter by multiple selected categories (if more than 1 selected, client-side filter)
    if (selectedCategories.length > 1) {
      filtered = filtered.filter((c) => {
        return c.category && selectedCategories.includes(c.category);
      });
    }
    
    // Filter by verified only
    if (verifiedOnly) {
      filtered = filtered.filter((c) => c.is_verified);
    }
    
    // Filter by floor price range
    const minPrice = floorPriceMin ? parseFloat(floorPriceMin) : null;
    const maxPrice = floorPriceMax ? parseFloat(floorPriceMax) : null;
    
    if (minPrice !== null) {
      filtered = filtered.filter((c) => (c.floor_price || 0) >= minPrice);
    }
    if (maxPrice !== null) {
      filtered = filtered.filter((c) => (c.floor_price || 0) <= maxPrice);
    }

    // Collections are already sorted by database with 3-tier system!
    // No need for expensive client-side sorting anymore 🎉
    return filtered;
  }, [allCollections, selectedCategories, activeTab, watchlist, verifiedOnly, floorPriceMin, floorPriceMax]);
  
  // Clear all filters
  const clearAllFilters = () => {
    setSelectedCategories([]);
    setTimePeriod("24h");
    setFloorPriceMin("");
    setFloorPriceMax("");
    setVerifiedOnly(false);
  };
  
  // Check if any filters are active
  const hasActiveFilters = selectedCategories.length > 0 || floorPriceMin || floorPriceMax || verifiedOnly;

  // Scroll to top on mount
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // No SortIcon needed - database handles all sorting

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />

      <main className="flex-1">
        <div className="px-4 sm:px-6 lg:px-8 py-6">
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
                  
                  {/* Floor Price Filter */}
                  <div className="space-y-3 pt-4 border-t border-border/20">
                    <h4 className="font-semibold text-sm text-foreground">Floor Price</h4>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        placeholder="Min"
                        value={floorPriceMin}
                        onChange={(e) => setFloorPriceMin(e.target.value)}
                        className="flex-1 h-9 text-sm"
                      />
                      <span className="text-xs text-muted-foreground">to</span>
                      <Input
                        type="number"
                        placeholder="Max"
                        value={floorPriceMax}
                        onChange={(e) => setFloorPriceMax(e.target.value)}
                        className="flex-1 h-9 text-sm"
                      />
                    </div>
                  </div>
                  
                  {/* Verified Toggle */}
                  <div className="flex items-center justify-between pt-4 border-t border-border/20">
                    <span className="text-sm font-medium text-foreground">Verified Only</span>
                    <Switch
                      checked={verifiedOnly}
                      onCheckedChange={setVerifiedOnly}
                    />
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

                  {/* Time Period + View Toggle + Mobile Filter */}
                  <div className="flex items-center gap-2 sm:gap-4">
                    {/* Mobile Filter Button */}
                    <Sheet open={filterOpen} onOpenChange={setFilterOpen}>
                      <SheetTrigger asChild>
                        <Button
                          variant="outline"
                          size="icon"
                          className="lg:hidden h-9 w-9 relative"
                        >
                          <SlidersHorizontal className="w-4 h-4" />
                          {hasActiveFilters && (
                            <span className="absolute -top-1 -right-1 w-2 h-2 bg-primary rounded-full" />
                          )}
                        </Button>
                      </SheetTrigger>
                      <SheetContent side="bottom" className="h-[85vh] rounded-t-2xl">
                        <SheetHeader className="border-b border-border pb-4">
                          <div className="flex items-center justify-between">
                            <SheetTitle className="text-xl font-bold">Filters</SheetTitle>
                          </div>
                        </SheetHeader>
                        
                        <div className="overflow-y-auto flex-1 py-4 space-y-6">
                          {/* Timeframe */}
                          <div className="space-y-3">
                            <h4 className="font-semibold text-sm">Timeframe</h4>
                            <div className="flex flex-wrap gap-2">
                              {TIME_PERIODS.map((period) => (
                                <button
                                  key={period.value}
                                  className={cn(
                                    "px-4 py-2 text-sm font-medium rounded-full transition-colors",
                                    timePeriod === period.value
                                      ? "bg-foreground text-background"
                                      : "bg-muted/30 border border-border text-foreground hover:bg-muted/50"
                                  )}
                                  onClick={() => setTimePeriod(period.value)}
                                >
                                  {period.label}
                                </button>
                              ))}
                            </div>
                          </div>
                          
                          {/* Category */}
                          <Collapsible open={categoryOpen} onOpenChange={setCategoryOpen}>
                            <CollapsibleTrigger className="flex items-center justify-between w-full py-2">
                              <h4 className="font-semibold text-sm">Category</h4>
                              {categoryOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                            </CollapsibleTrigger>
                            <CollapsibleContent className="pt-2">
                              <div className="flex flex-wrap gap-2">
                                {CATEGORIES.map((category) => {
                                  const isActive = (category === "All" && selectedCategories.length === 0) ||
                                    selectedCategories.includes(category);
                                  return (
                                    <button
                                      key={category}
                                      className={cn(
                                        "px-4 py-2 text-sm font-medium rounded-full transition-colors",
                                        isActive
                                          ? "bg-foreground text-background"
                                          : "bg-muted/30 border border-border text-foreground hover:bg-muted/50"
                                      )}
                                      onClick={() => toggleCategory(category)}
                                    >
                                      {category}
                                    </button>
                                  );
                                })}
                              </div>
                            </CollapsibleContent>
                          </Collapsible>
                          
                          {/* Floor Price */}
                          <Collapsible open={floorPriceOpen} onOpenChange={setFloorPriceOpen}>
                            <CollapsibleTrigger className="flex items-center justify-between w-full py-2">
                              <h4 className="font-semibold text-sm">Floor Price</h4>
                              {floorPriceOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                            </CollapsibleTrigger>
                            <CollapsibleContent className="pt-2">
                              <div className="flex items-center gap-3">
                                <Input
                                  type="number"
                                  placeholder="Min"
                                  value={floorPriceMin}
                                  onChange={(e) => setFloorPriceMin(e.target.value)}
                                  className="flex-1"
                                />
                                <span className="text-muted-foreground">to</span>
                                <Input
                                  type="number"
                                  placeholder="Max"
                                  value={floorPriceMax}
                                  onChange={(e) => setFloorPriceMax(e.target.value)}
                                  className="flex-1"
                                />
                              </div>
                            </CollapsibleContent>
                          </Collapsible>
                          
                          {/* Is Verified */}
                          <div className="flex items-center justify-between py-2">
                            <h4 className="font-semibold text-sm">Verified Only</h4>
                            <Switch
                              checked={verifiedOnly}
                              onCheckedChange={setVerifiedOnly}
                            />
                          </div>
                        </div>
                        
                        {/* Footer Buttons */}
                        <div className="border-t border-border pt-4 flex gap-3">
                          <Button
                            variant="outline"
                            className="flex-1"
                            onClick={clearAllFilters}
                          >
                            Clear all
                          </Button>
                          <Button
                            className="flex-1"
                            onClick={() => setFilterOpen(false)}
                          >
                            Done
                          </Button>
                        </div>
                      </SheetContent>
                    </Sheet>
                    
                    {/* Time Period - Hidden on mobile, shown on tablet+ */}
                    <div className="hidden sm:flex items-center gap-1 bg-muted/50 rounded-lg p-1">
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
                {hasActiveFilters && (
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
                    {verifiedOnly && (
                      <Badge
                        variant="secondary"
                        className="gap-1 pr-1 cursor-pointer"
                        onClick={() => setVerifiedOnly(false)}
                      >
                        Verified
                        <X className="w-3 h-3" />
                      </Badge>
                    )}
                    {(floorPriceMin || floorPriceMax) && (
                      <Badge
                        variant="secondary"
                        className="gap-1 pr-1 cursor-pointer"
                        onClick={() => { setFloorPriceMin(""); setFloorPriceMax(""); }}
                      >
                        Floor: {floorPriceMin || "0"} - {floorPriceMax || "∞"}
                        <X className="w-3 h-3" />
                      </Badge>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 text-xs text-muted-foreground"
                      onClick={clearAllFilters}
                    >
                      Clear all
                    </Button>
                  </div>
                )}
              </div>

              {/* Collections Table */}
              {viewMode === "table" ? (
                <div className="border border-border rounded-xl overflow-hidden bg-transparent">
                  <div className="overflow-x-auto">
                  {/* Table Header */}
                  <div className="flex items-center min-w-max border-b border-border bg-transparent text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    <div className="w-[40px] py-3 px-3 text-center"></div>
                    <div className="flex-[2.5] min-w-[180px] py-3 px-3">Collection</div>
                    <div className="flex-1 min-w-[90px] py-3 px-3 text-right">Floor</div>
                    <div className="flex-1 min-w-[80px] py-3 px-3 text-right">{timePeriod.toUpperCase()} Change</div>
                    <div className="flex-1 min-w-[90px] py-3 px-3 text-right">{timePeriod.toUpperCase()} Vol</div>
                    <div className="flex-[0.8] min-w-[60px] py-3 px-3 text-right">{timePeriod.toUpperCase()} Sales</div>
                    <div className="flex-1 min-w-[80px] py-3 px-3 text-right">Owners</div>
                  </div>

                  {/* Table Body */}
                  {collectionsLoading ? (
                    <div>
                      {Array.from({ length: 10 }).map((_, i) => (
                        <div
                          key={i}
                          className="flex items-center min-w-max border-b border-border/50 last:border-b-0"
                        >
                          <div className="w-[40px] py-3 px-3"><Skeleton className="w-5 h-5" /></div>
                          <div className="flex-[2.5] min-w-[180px] py-3 px-3 flex items-center gap-3">
                            <Skeleton className="w-9 h-9 rounded-lg" />
                            <Skeleton className="w-24 h-4" />
                          </div>
                          <div className="flex-1 min-w-[90px] py-3 px-3 text-right"><Skeleton className="w-16 h-4 ml-auto" /></div>
                          <div className="flex-1 min-w-[80px] py-3 px-3 text-right"><Skeleton className="w-12 h-4 ml-auto" /></div>
                          <div className="flex-1 min-w-[90px] py-3 px-3 text-right"><Skeleton className="w-16 h-4 ml-auto" /></div>
                          <div className="flex-[0.8] min-w-[60px] py-3 px-3 text-right"><Skeleton className="w-10 h-4 ml-auto" /></div>
                          <div className="flex-1 min-w-[80px] py-3 px-3 text-right"><Skeleton className="w-14 h-4 ml-auto" /></div>
                        </div>
                      ))}
                    </div>
                  ) : filteredCollections.length > 0 ? (
                    <div className="divide-y divide-border">
                      {filteredCollections.map((collection) => {
                        // Use pre-computed volume change from marketplace_collections
                        let volumeChange = 0;
                        switch (timePeriod) {
                          case "1h":
                            volumeChange = 0; // 1h change not yet computed
                            break;
                          case "24h":
                            volumeChange = (collection as any).volume_change_24h || 0;
                            break;
                          case "7d":
                            volumeChange = (collection as any).volume_change_7d || 0;
                            break;
                        }
                        
                        const isPositive = volumeChange > 0;
                        const isWatchlisted = watchlist.has(collection.collection_address);

                        return (
                          <div
                            key={collection.collection_address}
                            onClick={() => navigate(`/collection/${collection.collection_address}`)}
                            className="flex items-center min-w-max border-b border-border/50 last:border-b-0 hover:bg-muted/30 cursor-pointer transition-colors"
                          >
                            {/* Watchlist Star */}
                            <div className="w-[40px] py-3 px-3 text-center">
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
                            </div>

                            {/* Collection Info */}
                            <div className="flex-[2.5] min-w-[180px] py-3 px-3">
                              <div className="flex items-center gap-2">
                                {collection.collection_image ? (
                                  <img
                                    src={collection.collection_image}
                                    alt={collection.collection_name}
                                    className="w-9 h-9 rounded-lg object-cover flex-shrink-0"
                                    loading="lazy"
                                  />
                                ) : (
                                  <div className="w-9 h-9 rounded-lg bg-primary/20 flex items-center justify-center flex-shrink-0">
                                    <LayoutGrid className="w-5 h-5 text-muted-foreground" />
                                  </div>
                                )}
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1">
                                    <span className="font-medium text-foreground text-sm truncate max-w-[120px]">{collection.collection_name}</span>
                                    {collection.is_verified && (
                                      <img
                                        src="https://imgur.com/2OGgRaf.png"
                                        alt="Verified"
                                        className="w-3.5 h-3.5 flex-shrink-0"
                                      />
                                    )}
                                  </div>
                                  {"collection_type" in collection && collection.collection_type === "external" && (
                                    <Badge
                                      variant="outline"
                                      className="text-[8px] px-1.5 py-0 h-4 border-primary/30 bg-primary/10 text-primary"
                                    >
                                      Gravity
                                    </Badge>
                                  )}
                                  <ChainBadge chainId={(collection as any).chain_id} size="sm" />
                                </div>
                              </div>
                            </div>

                            {/* Floor Price */}
                            <div className="flex-1 min-w-[90px] py-3 px-3 text-right">
                              <span className="font-medium text-foreground text-sm">
                                {collection.floor_price && collection.floor_price > 0
                                  ? formatGAmount(collection.floor_price)
                                  : "—"}
                              </span>
                            </div>

                            {/* Volume Change */}
                            <div className="flex-1 min-w-[80px] py-3 px-3 text-right">
                              <span
                                className={cn(
                                  "font-medium text-sm",
                                  volumeChange === 0 ? "text-muted-foreground" : isPositive ? "text-green-500" : "text-red-500"
                                )}
                              >
                                {volumeChange === 0 ? "—" : `${isPositive ? "+" : ""}${volumeChange.toFixed(1)}%`}
                              </span>
                            </div>

                            {/* Volume */}
                            <div className="flex-1 min-w-[90px] py-3 px-3 text-right">
                              <span className="font-medium text-foreground text-sm">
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
                              </span>
                            </div>

                            {/* Sales */}
                            <div className="flex-[0.8] min-w-[60px] py-3 px-3 text-right">
                              <span className="font-medium text-foreground text-sm">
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
                              </span>
                            </div>

                            {/* Owners */}
                            <div className="flex-1 min-w-[80px] py-3 px-3 text-right">
                              <span className="font-medium text-foreground text-sm">
                                {collection.total_holders > 0
                                  ? collection.total_holders.toLocaleString()
                                  : "—"}
                              </span>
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
                  
                  {/* Infinite scroll trigger & loading indicator */}
                  <div ref={loadMoreRef} className="py-4">
                    {isFetchingNextPage && (
                      <div className="flex items-center justify-center gap-2 py-4 text-muted-foreground">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span className="text-sm">Loading more collections...</span>
                      </div>
                    )}
                  </div>
                  </div>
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
                              loading="lazy"
                            />
                          ) : (
                            <div className="w-full h-48 bg-primary/20 flex items-center justify-center">
                              <LayoutGrid className="w-12 h-12 text-muted-foreground" />
                            </div>
                          )}
                          <div className="p-4 space-y-2">
                            <div className="flex items-center gap-2">
                              <h3 className="font-semibold truncate flex-1">{collection.collection_name}</h3>
                              <ChainBadge chainId={(collection as any).chain_id} size="sm" />
                              {collection.is_verified && (
                                <img
                                  src="https://imgur.com/2OGgRaf.png"
                                  alt="Verified"
                                  className="w-4 h-4"
                                  loading="lazy"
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
                  
                  {/* Grid view: Infinite scroll trigger */}
                  {!collectionsLoading && (
                    <div ref={viewMode === "grid" ? loadMoreRef : undefined} className="col-span-full py-4">
                      {isFetchingNextPage && (
                        <div className="flex items-center justify-center gap-2 py-4 text-muted-foreground">
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span className="text-sm">Loading more collections...</span>
                        </div>
                      )}
                    </div>
                  )}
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
