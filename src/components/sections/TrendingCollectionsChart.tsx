import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { TrendingUp, ChevronRight, ChevronLeft } from "lucide-react";
import { useBlockchainCollectionStats } from "@/hooks/useBlockchainCollectionStats";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";

const COLLECTIONS_PER_PAGE = 5;

export default function TrendingCollectionsChart() {
  const navigate = useNavigate();
  const [currentPage, setCurrentPage] = useState(1);
  const { data: collections, isLoading, error } = useBlockchainCollectionStats();

  // Pagination calculations
  const totalPages = collections ? Math.ceil(collections.length / COLLECTIONS_PER_PAGE) : 0;
  const startIndex = (currentPage - 1) * COLLECTIONS_PER_PAGE;
  const endIndex = startIndex + COLLECTIONS_PER_PAGE;
  const currentCollections = collections?.slice(startIndex, endIndex) || [];

  const handleNextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage((prev) => prev + 1);
      // Smooth scroll to section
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
      <section className="relative py-6 px-[16px] space-y-4">
        <div className="text-left mb-6">
          <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <TrendingUp className="w-6 h-6" />
            Collection Statistics
          </h2>
          <p className="text-muted-foreground mt-2">Real-time market data for verified collections</p>
        </div>
        <Skeleton className="h-96 w-full rounded-lg" />
      </section>
    );
  }

  // Handle error state
  if (error) {
    return (
      <section className="relative py-6 px-[16px] space-y-4">
        <div className="text-left mb-6">
          <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <TrendingUp className="w-6 h-6" />
            Collection Statistics
          </h2>
        </div>
        <div className="text-center py-12 text-red-500">Error loading collection data: {error}</div>
      </section>
    );
  }

  if (!collections || collections.length === 0) {
    return (
      <section className="relative py-6 px-[16px] space-y-4">
        <div className="text-left mb-6">
          <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <TrendingUp className="w-6 h-6" />
            Collection Statistics
          </h2>
        </div>
        <div className="text-center py-12 text-muted-foreground">
          No collection data available yet. Start trading to see statistics!
        </div>
      </section>
    );
  }

  return (
    <section id="collection-stats" className="relative py-6 px-[16px] space-y-4">
      <div className="text-left mb-6">
        <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <TrendingUp className="w-6 h-6" />
          Collection Statistics
        </h2>
        <p className="text-muted-foreground mt-2">Real-time market data for verified collections</p>
      </div>

      {/* Collections Table */}
      <div className="overflow-x-auto rounded-lg border border-border bg-card/50 backdrop-blur-sm">
        <div className="flex justify-between items-center bg-card/80 px-4 py-3 border-b border-border">
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium text-foreground flex items-center gap-2">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
              </span>
              Live Stats (updates every 5 min)
            </span>
          </div>
          
          {/* Page indicator */}
          {totalPages > 1 && (
            <span className="text-xs text-muted-foreground">
              Showing {startIndex + 1}-{Math.min(endIndex, collections?.length || 0)} of {collections?.length || 0}
            </span>
          )}
        </div>
        <table className="min-w-full text-sm">
          <thead className="bg-accent/50 text-muted-foreground uppercase text-xs border-b border-border">
            <tr>
              <th className="p-4 text-left font-semibold">Collection</th>
              <th className="p-4 text-right font-semibold">Floor Price</th>
              <th className="p-4 text-right font-semibold">Supply</th>
              <th className="p-4 text-right font-semibold">Holders</th>
              <th className="p-4 text-right font-semibold">Listed</th>
            </tr>
          </thead>
          <tbody className="bg-background/50">
            {currentCollections.map((col, i) => {
              const globalIndex = startIndex + i;
              return (
                <tr
                  key={col.collection_address}
                  className="border-b border-border hover:bg-accent/30 transition-all duration-200 cursor-pointer"
                  onClick={() => navigate(`/collection/${col.collection_address}`)}
                >
                  <td className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="relative">
                        {col.collection_image ? (
                          <img
                            src={col.collection_image}
                            alt={col.collection_name}
                            className="w-10 h-10 rounded-lg border border-border object-cover"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-lg border border-border bg-accent flex items-center justify-center">
                            <TrendingUp className="w-5 h-5 text-muted-foreground" />
                          </div>
                        )}
                        <div className="absolute -top-1 -right-1 w-3 h-3 bg-primary rounded-full border-2 border-background"></div>
                      </div>
                      <div>
                        <span className="font-semibold text-foreground block">{col.collection_name}</span>
                        <span className="text-xs text-muted-foreground">#{globalIndex + 1}</span>
                      </div>
                    </div>
                  </td>
                  <td className="p-4 text-right">
                    <span className="font-bold text-foreground">
                      {typeof col.floor_price === "number" ? col.floor_price.toFixed(3) : "-"} G
                    </span>
                  </td>
                  <td className="p-4 text-right">
                    <span className="text-muted-foreground">
                      {typeof col.total_supply === "number" ? col.total_supply.toLocaleString() : "-"}
                    </span>
                  </td>
                  <td className="p-4 text-right">
                    <span className="text-muted-foreground font-medium">
                      {typeof col.total_holders === "number" ? col.total_holders.toLocaleString() : "-"}
                    </span>
                  </td>
                  <td className="p-4 text-right">
                    <span className="text-muted-foreground">
                      {typeof col.listed_count === "number" ? col.listed_count.toLocaleString() : "-"}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-4 mt-6">
          <Button
            variant="outline"
            size="lg"
            onClick={handlePrevPage}
            disabled={currentPage === 1}
            className="gap-2"
          >
            <ChevronLeft className="w-4 h-4" />
            Previous
          </Button>
          
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">
              Page <span className="font-semibold text-foreground">{currentPage}</span> of{" "}
              <span className="font-semibold text-foreground">{totalPages}</span>
            </span>
          </div>

          <Button
            variant="outline"
            size="lg"
            onClick={handleNextPage}
            disabled={currentPage === totalPages}
            className="gap-2"
          >
            Next
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      )}
    </section>
  );
}
