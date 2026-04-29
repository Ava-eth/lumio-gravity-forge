import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface CreatorWithStats {
  id: string;
  wallet_address: string;
  display_name: string;
  avatar_url: string;
  is_verified_creator: boolean;
  creator_profile_priority: number;
  collection_count: number;
  floor_price_trend: "up" | "down" | "neutral";
  floor_prices: number[];
  chains: number[]; // chain IDs the creator has collections on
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
          // Get collection count and addresses
          const { data: collections, error: collectionsError } = await supabase
            .from("user_contracts")
            .select("contract_address, factory_version")
            .eq("user_id", user.id);
          
          const collectionCount = collections?.length || 0;

          // Determine chains from factory_version and nft_metadata
          const chainSet = new Set<number>();
          
          if (collections && collections.length > 0) {
            // Check nft_metadata for chain_id per collection
            const addresses = collections.map(c => c.contract_address.toLowerCase());
            const { data: chainData } = await supabase
              .from("nft_metadata")
              .select("collection_address, chain_id")
              .in("collection_address", addresses)
              .not("chain_id", "is", null);
            
            if (chainData && chainData.length > 0) {
              chainData.forEach(row => {
                if (row.chain_id) chainSet.add(row.chain_id);
              });
            }
            
            // If no chain data found in nft_metadata, default to Gravity
            if (chainSet.size === 0) {
              chainSet.add(1625); // Gravity
            }
          }

          // Calculate floor price trend
          let floorPrices: number[] = [];
          let trend: "up" | "down" | "neutral" = "neutral";
          
          if (collections && collections.length > 0) {
            const currentFloorPrices = await Promise.all(
              collections.map(async (collection) => {
                try {
                  const { data: listings } = await (supabase
                    .from("marketplace_items") as any)
                    .select("price")
                    .eq("contract_address", collection.contract_address.toLowerCase())
                    .eq("is_active", true)
                    .gt("price", 0)
                    .order("price", { ascending: true })
                    .limit(1);

                  if (!listings || listings.length === 0) {
                    return 0;
                  }

                  return parseFloat(String(listings[0].price));
                } catch (err) {
                  console.error(`Error fetching floor price for ${collection.contract_address}:`, err);
                  return 0;
                }
              })
            );

            const validCurrentPrices = currentFloorPrices.filter(p => p > 0);
            if (validCurrentPrices.length > 0) {
              if (floorPrices.length > 0) {
                floorPrices = [...floorPrices, ...validCurrentPrices];
              } else {
                floorPrices = validCurrentPrices;
              }
            }
          }

          return {
            id: user.id,
            wallet_address: user.wallet_address,
            display_name: user.display_name || `${user.wallet_address.slice(0, 6)}...${user.wallet_address.slice(-4)}`,
            avatar_url: user.avatar_url || "",
            is_verified_creator: !!user.is_verified_creator,
            creator_profile_priority: user.creator_profile_priority || 0,
            collection_count: collectionCount,
            floor_price_trend: trend,
            floor_prices: floorPrices,
            chains: Array.from(chainSet),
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
