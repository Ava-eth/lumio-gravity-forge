import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface CreatorWithStats {
  id: string;
  wallet_address: string;
  display_name: string;
  avatar_url: string;
  is_verified_creator: boolean;
  collection_count: number;
  floor_price_trend: "up" | "down" | "neutral";
  floor_prices: number[];
}

export function useCreatorsWithStats() {
  const [creators, setCreators] = useState<CreatorWithStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    fetchCreatorsWithStats();
  }, []);

  const fetchCreatorsWithStats = async () => {
    try {
      setLoading(true);

      // Fetch verified creators
      const { data: users, error: usersError } = await supabase
        .rpc("get_verified_creators");

      if (usersError) throw usersError;

      // For each creator, fetch their collection count and floor price trend
      const creatorsWithStats = await Promise.all(
        (users || []).map(async (user: any) => {
          // Get collection count
          const { count } = await supabase
            .from("user_contracts")
            .select("*", { count: "exact", head: true })
            .eq("user_id", user.id)
            .eq("is_public", true);

          // Get floor price trend for all their collections
          const { data: collections } = await supabase
            .from("user_contracts")
            .select("contract_address")
            .eq("user_id", user.id)
            .eq("is_public", true);

          let floorPrices: number[] = [];
          let trend: "up" | "down" | "neutral" = "neutral";

          if (collections && collections.length > 0) {
            // Get the most recent collection's floor prices
            const mainCollection = collections[0].contract_address;

            // Fetch last 3 floor prices from cache
            const { data: cachedPrices } = await supabase
              .from("collection_floor_price_cache")
              .select("floor_price, recorded_at")
              .eq("collection_address", mainCollection.toLowerCase())
              .order("recorded_at", { ascending: false })
              .limit(3);

            if (cachedPrices && cachedPrices.length >= 2) {
              floorPrices = cachedPrices.map((p) => parseFloat(p.floor_price.toString())).reverse();
              
              // Determine trend based on most recent vs oldest in last 3
              const oldest = floorPrices[0];
              const newest = floorPrices[floorPrices.length - 1];
              
              if (newest > oldest) {
                trend = "up";
              } else if (newest < oldest) {
                trend = "down";
              }
            } else {
              // If no cached data, fetch current floor price from listings
              const { data: listings } = await supabase
                .from("marketplace_listings")
                .select("price")
                .eq("collection_address", mainCollection.toLowerCase())
                .eq("status", "active")
                .order("price", { ascending: true })
                .limit(1);

              if (listings && listings.length > 0) {
                const currentFloor = parseFloat(listings[0].price);
                floorPrices = [currentFloor];
                
                // Store in cache for future reference
                await supabase
                  .from("collection_floor_price_cache")
                  .insert({
                    collection_address: mainCollection.toLowerCase(),
                    floor_price: currentFloor,
                  });
              }
            }
          }

          return {
            id: user.id,
            wallet_address: user.wallet_address,
            display_name: user.display_name || `${user.wallet_address.slice(0, 6)}...${user.wallet_address.slice(-4)}`,
            avatar_url: user.avatar_url || "",
            is_verified_creator: !!user.is_verified_creator,
            collection_count: count || 0,
            floor_price_trend: trend,
            floor_prices: floorPrices,
          };
        })
      );

      // Filter creators with at least 1 collection
      const activeCreators = creatorsWithStats.filter((c) => c.collection_count > 0);

      setCreators(activeCreators);
      setError(null);
    } catch (err) {
      console.error("Error fetching creators with stats:", err);
      setError(err as Error);
      setCreators([]);
    } finally {
      setLoading(false);
    }
  };

  return { creators, loading, error, refetch: fetchCreatorsWithStats };
}
