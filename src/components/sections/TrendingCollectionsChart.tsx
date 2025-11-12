import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { TrendingUp, ChevronRight, ChevronLeft, ChevronDown } from "lucide-react";
import { useAllCollectionStats } from "@/hooks/useCollectionStatsHelper";
import { useAllMarketplaceListings } from "@/hooks/useAllMarketplaceListings";
import { useOpenMarketListings } from "@/hooks/useOpenMarketListings";
import { useCollectionPriceChanges } from "@/hooks/useCollectionPriceChanges";
import { useCollectionMetadata } from "@/hooks/useCollectionMetadata";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatEther } from "viem";

const COLLECTIONS_PER_PAGE = 5;

type Timeframe = "1h" | "24h" | "3d" | "7d";

export default function TrendingCollectionsChart() {
  const navigate = useNavigate();
  const [currentPage, setCurrentPage] = useState(1);
  const [timeframe, setTimeframe] = useState<Timeframe>("24h"); // Use the fast helper contract for collection metadata
  const { data: rawCollections, isLoading: statsLoading, error } = useAllCollectionStats(); // Get actual marketplace listings to calculate floor prices
  const { listings: lumioListings, loading: lumioLoading } = useAllMarketplaceListings();
  const { listings: openListings, loading: openLoading } = useOpenMarketListings(); // Get price changes from lightweight database function
  const { data: priceChangesMap, isLoading: priceChangesLoading } = useCollectionPriceChanges(); // Get collection metadata (display_image, is_verified) from database
  const { data: metadataMap, isLoading: metadataLoading } = useCollectionMetadata();

  const isLoading = statsLoading || lumioLoading || openLoading || metadataLoading; // Transform the data and calculate real floor prices from actual listings

  const collections = useMemo(() => {
    if (!rawCollections) return [];

    return rawCollections
      .map((col) => {
        const collectionAddress = col.collectionAddress.toLowerCase(); // Find all listings for this collection from both marketplaces
        const collectionLumioListings = lumioListings.filter(
          (listing) => listing.collection.toLowerCase() === collectionAddress,
        );
        const collectionOpenListings = openListings.filter(
          (listing) => listing.token.toLowerCase() === collectionAddress && listing.isActive,
        ); // Calculate real floor price from actual listings
        let realFloorPrice = 0;
        const allPrices: number[] = []; // Add Lumio marketplace prices
        collectionLumioListings.forEach((listing) => {
          allPrices.push(parseFloat(formatEther(listing.price)));
        }); // Add Open marketplace prices
        collectionOpenListings.forEach((listing) => {
          allPrices.push(parseFloat(formatEther(BigInt(listing.pricePerUnit))));
        }); // Get the minimum price as floor
        if (allPrices.length > 0) {
          realFloorPrice = Math.min(...allPrices);
        } // Get price changes from the map
        const priceChanges = priceChangesMap?.get(collectionAddress) || {
          price_change_1h: 0,
          price_change_24h: 0,
          price_change_7d: 0,
        }; // Get metadata from database (display_image, is_verified)
        const metadata = metadataMap?.get(collectionAddress);
        return {
          collection_address: col.collectionAddress,
          collection_name: col.name || "Unknown Collection",
          collection_image: metadata?.display_image || "",
          floor_price: realFloorPrice,
          total_supply: Number(col.totalSupply),
          total_holders: Number(col.totalHolders),
          listed_count: collectionLumioListings.length + collectionOpenListings.length,
          is_verified: metadata?.is_verified || false, // Real price changes from database
          price_change_1h: priceChanges.price_change_1h,
          price_change_24h: priceChanges.price_change_24h,
          price_change_7d: priceChanges.price_change_7d,
        };
      })
      .sort((a, b) => {
        // Sort by floor price descending
        if (b.floor_price !== a.floor_price) return b.floor_price - a.floor_price; // Then by listed count
        if (b.listed_count !== a.listed_count) return b.listed_count - a.listed_count; // Then by holders
        if (b.total_holders !== a.total_holders) return b.total_holders - a.total_holders; // Then by supply
        return b.total_supply - a.total_supply;
      });
  }, [rawCollections, lumioListings, openListings, priceChangesMap, metadataMap]); // Limit to 5 collections on mobile, show all on desktop

  const displayedCollections = collections?.slice(0, 5) || []; // Pagination calculations (for desktop - if needed in future)
  const totalPages = collections ? Math.ceil(collections.length / COLLECTIONS_PER_PAGE) : 0;
  const startIndex = (currentPage - 1) * COLLECTIONS_PER_PAGE;
  const endIndex = startIndex + COLLECTIONS_PER_PAGE;
  const currentCollections = collections?.slice(startIndex, endIndex) || [];

  const handleNextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage((prev) => prev + 1); // Smooth scroll to section
      document.getElementById("collection-stats")?.scrollIntoView({ behavior: "smooth" });
    }
  };

  const handlePrevPage = () => {
    if (currentPage > 1) {
      setCurrentPage((prev) => prev - 1);
      document.getElementById("collection-stats")?.scrollIntoView({ behavior: "smooth" });
    }
  };

  if (isLoading) {
    return (
      <section className="relative py-6 space-y-4">
               {" "}
        <div className="text-left mb-6">
                   {" "}
          <h2 className="text-xl sm:text-2xl font-bold text-foreground flex items-center gap-2">
                        <TrendingUp className="w-5 h-5 sm:w-6 sm:h-6" />            Collection Statistics          {" "}
          </h2>
                    <p className="text-sm text-muted-foreground mt-2">Real-time market data for verified collections</p>
                 {" "}
        </div>
                <Skeleton className="h-96 w-full rounded-lg" />     {" "}
      </section>
    );
  } // Handle error state

  if (error) {
    console.error("Collection statistics error:", error);
    return (
      <section className="relative py-6 space-y-4">
               {" "}
        <div className="text-left mb-6">
                   {" "}
          <h2 className="text-xl sm:text-2xl font-bold text-foreground flex items-center gap-2">
                        <TrendingUp className="w-5 h-5 sm:w-6 sm:h-6" />            Collection Statistics          {" "}
          </h2>
                 {" "}
        </div>
               {" "}
        <div className="text-center py-12">
                    <p className="text-red-500 mb-2">Error loading collection data</p>         {" "}
          <p className="text-sm text-muted-foreground">{error?.message || "Please try again later"}</p>       {" "}
        </div>
             {" "}
      </section>
    );
  }

  if (!collections || collections.length === 0) {
    return (
      <section className="relative py-6 space-y-4">
               {" "}
        <div className="text-center py-12 text-muted-foreground">
                    No collection data available yet. Start trading to see statistics!        {" "}
        </div>
             {" "}
      </section>
    );
  }

  return (
    <section id="collection-stats" className="relative py-6 space-y-4">
            {/* Collections Table - Desktop View */}
      {/* FIX: Added overflow-x-auto wrapper to professionally contain horizontal overflow 
        caused by wide tables on smaller desktop screens. 
      */}
           {" "}
      <div className="hidden md:block rounded-lg border border-primary/20 bg-primary/10 backdrop-blur-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
                       {" "}
            <thead className="bg-primary/10 text-muted-foreground uppercase text-xs border-b border-primary/20">
                           {" "}
              <tr>
                                <th className="p-4 text-left font-semibold min-w-[250px]">Collection</th>{" "}
                {/* Added min-width for better column sizing */}               {" "}
                <th className="p-4 text-right font-semibold min-w-[150px]">
                  {" "}
                  {/* Added min-width for better column sizing */}                 {" "}
                  <div className="flex items-center justify-end gap-2">
                                        Volume                     {/* Timeframe Selector Dropdown - Desktop */}       
                               {" "}
                    <DropdownMenu>
                                           {" "}
                      <DropdownMenuTrigger asChild>
                                               {" "}
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-6 text-xs bg-primary/20 border-primary/30 hover:bg-primary/30"
                        >
                                                   {" "}
                          {timeframe === "1h" ? "1H" : timeframe === "24h" ? "24H" : timeframe === "3d" ? "3D" : "7D"}
                                                    <ChevronDown className="ml-1 h-3 w-3" />                       {" "}
                        </Button>
                                             {" "}
                      </DropdownMenuTrigger>
                                           {" "}
                      <DropdownMenuContent align="end" className="bg-card border-primary/30">
                                               {" "}
                        <DropdownMenuItem onClick={() => setTimeframe("1h")} className="cursor-pointer">
                                                    1 Hour                        {" "}
                        </DropdownMenuItem>
                                               {" "}
                        <DropdownMenuItem onClick={() => setTimeframe("24h")} className="cursor-pointer">
                                                    24 Hours                        {" "}
                        </DropdownMenuItem>
                                               {" "}
                        <DropdownMenuItem onClick={() => setTimeframe("3d")} className="cursor-pointer">
                                                    3 Days                        {" "}
                        </DropdownMenuItem>
                                               {" "}
                        <DropdownMenuItem onClick={() => setTimeframe("7d")} className="cursor-pointer">
                                                    7 Days                        {" "}
                        </DropdownMenuItem>
                                             {" "}
                      </DropdownMenuContent>
                                         {" "}
                    </DropdownMenu>
                                     {" "}
                  </div>
                                 {" "}
                </th>
                             {" "}
              </tr>
                         {" "}
            </thead>
                       {" "}
            <tbody className="bg-primary/5">
                           {" "}
              {currentCollections.map((col, i) => {
                const globalIndex = startIndex + i; // Get the appropriate price change based on timeframe
                const priceChange =
                  timeframe === "1h"
                    ? col.price_change_1h
                    : timeframe === "24h"
                      ? col.price_change_24h
                      : timeframe === "3d"
                        ? col.price_change_24h // Use 24h for 3d as fallback
                        : col.price_change_7d;
                const isPositive = priceChange >= 0;
                return (
                  <tr
                    key={col.collection_address}
                    className="border-b border-primary/20 hover:bg-primary/15 transition-all duration-200 cursor-pointer"
                    onClick={() => navigate(`/collection/${col.collection_address}`)}
                  >
                                       {" "}
                    <td className="p-4">
                                           {" "}
                      <div className="flex items-center gap-3">
                                               {" "}
                        <div className="relative flex-shrink-0">
                                                   {" "}
                          {col.collection_image ? (
                            <img
                              src={col.collection_image}
                              alt={col.collection_name}
                              className="w-12 h-12 rounded-lg border border-primary/30 object-cover"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-lg border border-primary/30 bg-primary/20 flex items-center justify-center">
                                                            <TrendingUp className="w-6 h-6 text-muted-foreground" />   
                                                     {" "}
                            </div>
                          )}
                                                 {" "}
                        </div>
                                               {" "}
                        <div className="min-w-0 flex-1">
                                                   {" "}
                          <div className="flex items-center gap-2 mb-1">
                                                       {" "}
                            <span className="font-semibold text-foreground text-base truncate">
                              {col.collection_name}
                            </span>
                                                       {" "}
                            {col.is_verified && (
                              <img
                                src="https://imgur.com/2OGgRaf.png"
                                alt="Verified Collection"
                                className="h-4 w-4 shrink-0"
                              />
                            )}
                                                     {" "}
                          </div>
                                                   {" "}
                          <div className="text-sm text-muted-foreground">
                                                        Floor:{" "}
                            <span className="font-semibold text-foreground">
                              {typeof col.floor_price === "number" && col.floor_price > 0
                                ? `${col.floor_price.toFixed(2)} G`
                                : "—"}
                            </span>
                                                     {" "}
                          </div>
                                                 {" "}
                        </div>
                                           {" "}
                      </div>
                                         {" "}
                    </td>
                                       {" "}
                    <td className="p-4 text-right">
                                           {" "}
                      <div className="flex flex-col items-end gap-1">
                                               {" "}
                        <span className="font-bold text-foreground text-base">
                                                    {/* Trade volume placeholder */}                          —        
                                         {" "}
                        </span>
                                               {" "}
                        {typeof col.floor_price === "number" && col.floor_price > 0 ? (
                          <span className={`text-xs font-medium ${isPositive ? "text-green-500" : "text-red-500"}`}>
                                                        {isPositive ? "+" : ""}
                            {priceChange.toFixed(1)}%                          {" "}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                                                        No data                          {" "}
                          </span>
                        )}
                                             {" "}
                      </div>
                                         {" "}
                    </td>
                                     {" "}
                  </tr>
                );
              })}
                         {" "}
            </tbody>
                     {" "}
          </table>
        </div>
             {" "}
      </div>
            {/* Collections Cards - Mobile View (Limited to 5) */}     {" "}
      <div className="md:hidden space-y-3">
                {/* Collection Cards */}       {" "}
        {displayedCollections.map((col, i) => {
          // Get the appropriate price change based on timeframe
          const priceChange =
            timeframe === "1h"
              ? col.price_change_1h
              : timeframe === "24h"
                ? col.price_change_24h
                : timeframe === "3d"
                  ? col.price_change_24h // Use 24h for 3d as fallback
                  : col.price_change_7d;
          const isPositive = priceChange >= 0;
          return (
            <div
              key={col.collection_address}
              className="bg-primary/10 backdrop-blur-sm border border-primary/20 rounded-lg p-4 space-y-3 cursor-pointer hover:bg-primary/15 transition-all duration-200"
              onClick={() => navigate(`/collection/${col.collection_address}`)}
            >
                            {/* Header with Image and Name */}             {" "}
              <div className="flex items-center gap-3">
                               {" "}
                <div className="relative flex-shrink-0">
                                   {" "}
                  {col.collection_image ? (
                    <img
                      src={col.collection_image}
                      alt={col.collection_name}
                      className="w-12 h-12 rounded-lg border border-primary/30 object-cover"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-lg border border-primary/30 bg-primary/20 flex items-center justify-center">
                                            <TrendingUp className="w-6 h-6 text-muted-foreground" />                 
                       {" "}
                    </div>
                  )}
                                 {" "}
                </div>
                               {" "}
                <div className="min-w-0 flex-1">
                                   {" "}
                  <div className="flex items-center gap-2">
                                       {" "}
                    <h3 className="font-semibold text-foreground truncate">{col.collection_name}</h3>                   {" "}
                    {col.is_verified && (
                      <img src="https://imgur.com/2OGgRaf.png" alt="Verified Collection" className="h-4 w-4 shrink-0" />
                    )}
                                     {" "}
                  </div>
                                    <span className="text-xs text-muted-foreground">Rank #{i + 1}</span>             
                   {" "}
                </div>
                             {" "}
              </div>
                            {/* Floor Price with Price Trend */}             {" "}
              <div className="flex items-center justify-between py-2 border-t border-primary/20">
                               {" "}
                <div className="flex items-center gap-2">
                                    <span className="text-xs text-muted-foreground uppercase">Floor</span>             
                      {/* Timeframe Selector Dropdown - Mobile */}                 {" "}
                  <DropdownMenu>
                                       {" "}
                    <DropdownMenuTrigger asChild>
                                           {" "}
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-5 text-xs bg-primary/20 border-primary/30 hover:bg-primary/30 px-2"
                      >
                                               {" "}
                        {timeframe === "1h" ? "1H" : timeframe === "24h" ? "24H" : timeframe === "3d" ? "3D" : "7D"}
                                                <ChevronDown className="ml-1 h-2.5 w-2.5" />                     {" "}
                      </Button>
                                         {" "}
                    </DropdownMenuTrigger>
                                       {" "}
                    <DropdownMenuContent align="start" className="bg-card border-primary/30">
                                           {" "}
                      <DropdownMenuItem onClick={() => setTimeframe("1h")} className="cursor-pointer text-xs">
                                                1 Hour                      {" "}
                      </DropdownMenuItem>
                                           {" "}
                      <DropdownMenuItem onClick={() => setTimeframe("24h")} className="cursor-pointer text-xs">
                                                24 Hours                      {" "}
                      </DropdownMenuItem>
                                           {" "}
                      <DropdownMenuItem onClick={() => setTimeframe("3d")} className="cursor-pointer text-xs">
                                                3 Days                      {" "}
                      </DropdownMenuItem>
                                           {" "}
                      <DropdownMenuItem onClick={() => setTimeframe("7d")} className="cursor-pointer text-xs">
                                                7 Days                      {" "}
                      </DropdownMenuItem>
                                         {" "}
                    </DropdownMenuContent>
                                     {" "}
                  </DropdownMenu>
                                 {" "}
                </div>
                               {" "}
                <div className="flex flex-col items-end gap-1">
                                   {" "}
                  <span className="font-bold text-foreground text-lg">
                                       {" "}
                    {typeof col.floor_price === "number" && col.floor_price > 0 ? col.floor_price.toFixed(3) : "—"} G  
                                   {" "}
                  </span>
                                   {" "}
                  {typeof col.floor_price === "number" && col.floor_price > 0 ? (
                    <span className={`text-xs font-medium ${isPositive ? "text-green-500" : "text-red-500"}`}>
                                            {isPositive ? "+" : ""}
                      {priceChange.toFixed(1)}%                    {" "}
                    </span>
                  ) : null}
                                 {" "}
                </div>
                             {" "}
              </div>
                            {/* Trade Volume */}             {" "}
              <div className="flex items-center justify-between py-2 border-t border-primary/20">
                                <span className="text-xs text-muted-foreground uppercase">Trade Volume</span>           
                   {" "}
                <span className="font-semibold text-foreground text-sm">
                                    {/* Trade volume placeholder - will be implemented */}                  —          
                       {" "}
                </span>
                             {" "}
              </div>
                         {" "}
            </div>
          );
        })}
             {" "}
      </div>
            {/* Pagination Controls */}     {" "}
      {totalPages > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 mt-6">
                   {" "}
          <Button
            variant="outline"
            size="default"
            onClick={handlePrevPage}
            disabled={currentPage === 1}
            className="gap-2 w-full sm:w-auto"
          >
                        <ChevronLeft className="w-4 h-4" />            Previous          {" "}
          </Button>
                              {" "}
          <div className="flex items-center gap-2">
                       {" "}
            <span className="text-xs sm:text-sm text-muted-foreground">
                            Page <span className="font-semibold text-foreground">{currentPage}</span> of              {" "}
              <span className="font-semibold text-foreground">{totalPages}</span>           {" "}
            </span>
                     {" "}
          </div>
                   {" "}
          <Button
            variant="outline"
            size="default"
            onClick={handleNextPage}
            disabled={currentPage === totalPages}
            className="gap-2 w-full sm:w-auto"
          >
                        Next             <ChevronRight className="w-4 h-4" />         {" "}
          </Button>
                 {" "}
        </div>
      )}
         {" "}
    </section>
  );
}
