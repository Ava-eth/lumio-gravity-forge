import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowUp, ArrowDown, TrendingUp } from "lucide-react";
import { useBlockchainCollectionStats } from "@/hooks/useBlockchainCollectionStats";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";

export default function TrendingCollectionsChart() {
  const navigate = useNavigate();
  const { data: collections, isLoading, error } = useBlockchainCollectionStats();
  const [timeframe, setTimeframe] = useState<"24h" | "7d">("24h");

  // Removed getFloorChange function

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
         <div className="text-center py-12 text-red-500">
           Error loading collection data: {error}
         </div>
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
    <section className="relative py-6 px-[16px] space-y-4">
      <div className="text-left mb-6">
        <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <TrendingUp className="w-6 h-6" />
          Collection Statistics
        </h2>
        <p className="text-muted-foreground mt-2">Real-time market data for verified collections</p>
      </div>

      {/* 🔹 Collections Table */}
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

          {/* Timeframe Selector */}
          <div className="flex items-center gap-2">
            <Button
              variant={timeframe === "24h" ? "default" : "outline"}
              size="sm"
              onClick={() => setTimeframe("24h")}
              className="text-xs"
            >
              24h
            </Button>
            <Button
              variant={timeframe === "7d" ? "default" : "outline"}
              size="sm"
              onClick={() => setTimeframe("7d")}
              className="text-xs"
            >
              7d
            </Button>
          </div>
        </div>
        <table className="min-w-full text-sm">
          <thead className="bg-accent/50 text-muted-foreground uppercase text-xs border-b border-border">
            <tr>
              <th className="p-4 text-left font-semibold">Collection</th>
              <th className="p-4 text-right font-semibold">Floor Price</th>
              <th className="p-4 text-right font-semibold">Total Volume</th>
              <th className="p-4 text-right font-semibold">{timeframe === "24h" ? "24h" : "7d"} Volume</th>
              <th className="p-4 text-right font-semibold">Vol Change ({timeframe})</th>
              <th className="p-4 text-right font-semibold">Supply</th>
              <th className="p-4 text-right font-semibold">Holders</th>
              <th className="p-4 text-right font-semibold">Sales</th>
              <th className="p-4 text-right font-semibold">Listed</th>
            </tr>
          </thead>
          <tbody className="bg-background/50">
            {collections.map((col, i) => {
              const volChange = timeframe === "24h" ? col.volume_change_24h : col.volume_change_7d;
              const volume = timeframe === "24h" ? col.volume_24h : col.volume_7d;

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
                        {/* You might want a condition for this dot, e.g., if volume_24h > 0 */}
                        <div className="absolute -top-1 -right-1 w-3 h-3 bg-primary rounded-full border-2 border-background"></div>
                      </div>
                      <div>
                        <span className="font-semibold text-foreground block">
                          {col.collection_name}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          #{i + 1} by Volume (24h) {/* Clarified rank */}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="p-4 text-right">
                    <span className="font-bold text-foreground">
                      {/* Added check */}
                      {typeof col.floor_price === 'number' ? col.floor_price.toFixed(3) : '-'} G
                    </span>
                  </td>
                  {/* REMOVED Floor Change Cell */}
                  <td className="p-4 text-right">
                    <span className="text-muted-foreground font-medium">
                       {/* Added check */}
                      {typeof col.total_volume === 'number' ? col.total_volume.toFixed(2) : '-'} G
                    </span>
                  </td>
                  <td className="p-4 text-right">
                    <span className="text-foreground font-medium">
                      {typeof volume === 'number' ? volume.toFixed(2) : '-'} G
                    </span>
                  </td>
                  <td className={`p-4 text-right font-semibold ${
                      typeof volChange === 'number' && !isNaN(volChange) && isFinite(volChange)
                        ? volChange >= 0 ? "text-green-500" : "text-red-500"
                        : "text-muted-foreground"
                  }`}>
                    {typeof volChange === 'number' && !isNaN(volChange) && isFinite(volChange) ? (
                      <div className="flex items-center justify-end gap-1">
                        {volChange >= 0 ? <ArrowUp className="w-4 h-4" /> : <ArrowDown className="w-4 h-4" />}
                        {Math.abs(volChange).toFixed(1)}%
                      </div>
                     ) : volChange === Infinity || volChange === -Infinity ? (
                         <span className="text-green-500 text-xs">New</span>
                     ) : (
                         <span>-</span>
                     )}
                  </td>
                  <td className="p-4 text-right">
                    <span className="text-muted-foreground">
                       {/* Added check */}
                      {typeof col.total_supply === 'number' ? col.total_supply.toLocaleString() : '-'}
                    </span>
                  </td>
                  <td className="p-4 text-right">
                    <span className="text-muted-foreground font-medium">
                      {/* Added check */}
                      {typeof col.total_holders === 'number' ? col.total_holders.toLocaleString() : '-'}
                    </span>
                  </td>
                  <td className="p-4 text-right">
                    <span className="text-muted-foreground">
                      {/* Added check */}
                      {typeof col.total_sales === 'number' ? col.total_sales.toLocaleString() : '-'}
                    </span>
                  </td>
                  <td className="p-4 text-right">
                    <span className="text-muted-foreground">
                      {/* Added check */}
                      {typeof col.listed_count === 'number' ? col.listed_count.toLocaleString() : '-'}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
