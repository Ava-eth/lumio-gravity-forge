import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { createPublicClient, http, formatEther } from "viem";
import { MARKETPLACE_ABI, MARKETPLACE_CONTRACT_ADDRESS } from "@/config/contracts";
import { gravityChain } from "@/config/wagmi";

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

      const publicClient = createPublicClient({
        chain: gravityChain,
        transport: http(),
      });

      // For each creator, fetch their collection count and floor price trend
      const creatorsWithStats = await Promise.all(
        (users || []).map(async (user: any) => {
          // Get collection count and addresses (don't filter by is_public to show all collections)
          const { data: collections, error: collectionsError } = await supabase
            .from("user_contracts")
            .select("contract_address")
            .eq("user_id", user.id);
          
          const collectionCount = collections?.length || 0;

          // Calculate floor price trend across all creator's collections
          let floorPrices: number[] = [];
          let trend: "up" | "down" | "neutral" = "neutral";
          
          if (collections && collections.length > 0) {
            // Get historical floor prices from cache for trend analysis
            const { data: floorData } = await supabase
              .from("collection_floor_price_cache")
              .select("floor_price, timestamp")
              .in("collection_address", collections.map(c => c.contract_address.toLowerCase()))
              .order("timestamp", { ascending: true })
              .limit(10); // Last 10 data points

            if (floorData && floorData.length > 0) {
              floorPrices = floorData.map(d => Number(d.floor_price));
              
              // Determine trend from first to last
              if (floorPrices.length >= 2) {
                const firstPrice = floorPrices[0];
                const lastPrice = floorPrices[floorPrices.length - 1];
                const change = ((lastPrice - firstPrice) / firstPrice) * 100;
                
                if (change > 5) trend = "up";
                else if (change < -5) trend = "down";
                else trend = "neutral";
              }
            }
            
            // Always get current floor prices from blockchain for accuracy
            const currentFloorPrices = await Promise.all(
              collections.map(async (collection) => {
                try {
                  // Get all NFTs for this collection
                  const { data: allNFTs } = await supabase
                    .from("nft_metadata")
                    .select("token_id")
                    .eq("collection_address", collection.contract_address.toLowerCase());

                  if (!allNFTs || allNFTs.length === 0) {
                    return 0;
                  }

                  // Check marketplace listings for each NFT
                  const listingPromises = allNFTs.map((nft) =>
                    publicClient
                      .readContract({
                        address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
                        abi: MARKETPLACE_ABI,
                        functionName: "listings",
                        args: [collection.contract_address as `0x${string}`, BigInt(nft.token_id)],
                      } as any)
                      .catch(() => null) as Promise<any>
                  );

                  const listings = await Promise.all(listingPromises);

                  const activePrices: number[] = [];
                  listings.forEach((listing: any) => {
                    if (listing && listing[4]) {
                      const price = Number(formatEther(listing[3]));
                      if (price > 0) {
                        activePrices.push(price);
                      }
                    }
                  });

                  return activePrices.length > 0 ? Math.min(...activePrices) : 0;
                } catch (err) {
                  console.error(`Error fetching floor price for ${collection.contract_address}:`, err);
                  return 0;
                }
              })
            );

            // Add current floor prices to the array for display
            const validCurrentPrices = currentFloorPrices.filter(p => p > 0);
            if (validCurrentPrices.length > 0) {
              // If we have cache data, append current prices for more complete sparkline
              if (floorPrices.length > 0) {
                floorPrices = [...floorPrices, ...validCurrentPrices];
              } else {
                // If no cache data, use current prices only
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
            collection_count: collectionCount,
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
