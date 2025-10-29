import { useEffect, useState } from "react";
import { createPublicClient, http, formatEther } from "viem";
import {
  MARKETPLACE_ABI,
  MARKETPLACE_CONTRACT_ADDRESS,
  NFT_COLLECTION_ABI,
} from "@/config/contracts";
import { supabase } from "@/integrations/supabase/client";
import { gravityChain } from "@/config/wagmi";

export interface BlockchainCollectionStats {
  collection_address: string;
  collection_name: string;
  collection_image: string;
  floor_price: number;
  floor_change_24h: number;
  floor_change_12h: number;
  floor_change_3h: number;
  total_volume: number;
  volume_24h: number;
  volume_change_24h: number;
  total_supply: number;
  total_holders: number;
  total_sales: number;
  listed_count: number;
  avg_price: number;
  highest_sale: number;
}

export function useBlockchainCollectionStats() {
  const [stats, setStats] = useState<BlockchainCollectionStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchCollectionStats = async () => {
      setLoading(true);
      setError(null);

      try {
        console.log('🔍 Fetching collection stats from database...');

        // ✅ Get ALL collections from user_contracts table (same as Profile page)
        const { data: contracts, error: contractsError } = await supabase
          .from('user_contracts')
          .select('contract_address, contract_name, display_image, max_supply')
          .eq('is_public', true) // Only show public collections
          .order('deployed_at', { ascending: false });

        if (contractsError) {
          console.error('Error fetching contracts:', contractsError);
          throw contractsError;
        }

        if (!contracts || contracts.length === 0) {
          console.log('❌ No collections found in database');
          setStats([]);
          setLoading(false);
          return;
        }

        console.log(`✅ Found ${contracts.length} collections in database`);

        const publicClient = createPublicClient({
          chain: gravityChain,
          transport: http(),
        });

        const statsPromises = contracts.map(async (contract) => {
          const collectionAddress = contract.contract_address;
          
          try {
            console.log(`📊 Fetching stats for: ${contract.contract_name} (${collectionAddress})`);

            // Get token counter from blockchain
            const tokenCounter = await publicClient.readContract({
              address: collectionAddress as `0x${string}`,
              abi: NFT_COLLECTION_ABI,
              functionName: "tokenCounter",
            }) as bigint;

            console.log(`  Tokens minted: ${tokenCounter}`);

            // Get collection image from database (nft_metadata table)
            const { data: firstNFT } = await supabase
              .from("nft_metadata")
              .select("image_url")
              .eq("collection_address", collectionAddress.toLowerCase())
              .limit(1)
              .maybeSingle();

            // Calculate floor price and listed count from blockchain
            let floorPrice = 0;
            let listedCount = 0;
            const currentSupply = Number(tokenCounter);

            if (currentSupply > 0) {
              // Check each token for active listings (limit to first 100 for performance)
              const listingPromises = [];
              const checkLimit = Math.min(currentSupply, 100);

              for (let i = 0; i < checkLimit; i++) {
                listingPromises.push(
                  publicClient
                    .readContract({
                      address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
                      abi: MARKETPLACE_ABI,
                      functionName: "listings",
                      args: [collectionAddress as `0x${string}`, BigInt(i)],
                    })
                    .catch(() => null) as Promise<any>,
                );
              }

              const listings = await Promise.all(listingPromises);
              const activePrices: number[] = [];

              listings.forEach((listing: any) => {
                if (listing && listing[4]) {
                  // active = index 4
                  listedCount++;
                  const price = Number(formatEther(listing[3])); // price = index 3
                  activePrices.push(price);
                }
              });

              if (activePrices.length > 0) {
                floorPrice = Math.min(...activePrices);
              }

              console.log(`  Listed: ${listedCount}, Floor: ${floorPrice} G`);
            }

            // Get sales data from activities table
            const { data: sales } = await supabase
              .from("activities")
              .select("price, created_at")
              .eq("collection_address", collectionAddress.toLowerCase())
              .in("activity_type", ["purchase", "sale"])
              .not("price", "is", null)
              .order("created_at", { ascending: false });

            console.log(`  Sales found: ${sales?.length || 0}`);

            const now = Date.now();
            const sales24h = sales?.filter((s) => now - new Date(s.created_at).getTime() < 24 * 60 * 60 * 1000) || [];
            const sales48h = sales?.filter((s) => now - new Date(s.created_at).getTime() < 48 * 60 * 60 * 1000) || [];

            const totalVolume = sales?.reduce((sum, s) => sum + Number(s.price), 0) || 0;
            const volume24h = sales24h.reduce((sum, s) => sum + Number(s.price), 0);
            const volume24hTo48h = sales48h
              .filter((s) => !sales24h.includes(s))
              .reduce((sum, s) => sum + Number(s.price), 0);

            const volume_change_24h = volume24hTo48h > 0 ? ((volume24h - volume24hTo48h) / volume24hTo48h) * 100 : 0;

            // Calculate floor price changes
            const getFloorAtTime = (timeMs: number) => {
              const historicalSales =
                sales?.filter((s) => {
                  const saleTime = new Date(s.created_at).getTime();
                  return now - saleTime >= timeMs && now - saleTime < timeMs + 60 * 60 * 1000;
                }) || [];

              if (historicalSales.length === 0) return floorPrice;
              return Math.min(...historicalSales.map((s) => Number(s.price)));
            };

            const floor24hAgo = getFloorAtTime(24 * 60 * 60 * 1000);
            const floor12hAgo = getFloorAtTime(12 * 60 * 60 * 1000);
            const floor3hAgo = getFloorAtTime(3 * 60 * 60 * 1000);

            const floor_change_24h = floor24hAgo > 0 ? ((floorPrice - floor24hAgo) / floor24hAgo) * 100 : 0;
            const floor_change_12h = floor12hAgo > 0 ? ((floorPrice - floor12hAgo) / floor12hAgo) * 100 : 0;
            const floor_change_3h = floor3hAgo > 0 ? ((floorPrice - floor3hAgo) / floor3hAgo) * 100 : 0;

            // Get unique holders count from nft_metadata
            const { data: uniqueHolders } = await supabase
              .from("nft_metadata")
              .select("owner_address")
              .eq("collection_address", collectionAddress.toLowerCase())
              .not("owner_address", "is", null);

            const totalHolders = new Set(uniqueHolders?.map((h) => h.owner_address.toLowerCase())).size;

            const avgPrice =
              sales && sales.length > 0 ? sales.reduce((sum, s) => sum + Number(s.price), 0) / sales.length : 0;

            const highestSale = sales && sales.length > 0 ? Math.max(...sales.map((s) => Number(s.price))) : 0;

            const collectionStats = {
              collection_address: collectionAddress,
              collection_name: contract.contract_name,
              collection_image: firstNFT?.image_url || contract.display_image || "",
              floor_price: floorPrice,
              floor_change_24h,
              floor_change_12h,
              floor_change_3h,
              total_volume: totalVolume,
              volume_24h,
              volume_change_24h,
              total_supply: contract.max_supply,
              total_holders: totalHolders,
              total_sales: sales?.length || 0,
              listed_count: listedCount,
              avg_price: avgPrice,
              highest_sale: highestSale,
            };

            console.log(`✅ Stats complete for ${contract.contract_name}`);
            return collectionStats;
          } catch (error) {
            console.error(`❌ Error fetching stats for ${collectionAddress}:`, error);
            // Return minimal data so collection still shows
            return {
              collection_address: collectionAddress,
              collection_name: contract.contract_name,
              collection_image: contract.display_image || "",
              floor_price: 0,
              floor_change_24h: 0,
              floor_change_12h: 0,
              floor_change_3h: 0,
              total_volume: 0,
              volume_24h: 0,
              volume_change_24h: 0,
              total_supply: contract.max_supply,
              total_holders: 0,
              total_sales: 0,
              listed_count: 0,
              avg_price: 0,
              highest_sale: 0,
            };
          }
        });

        const results = await Promise.all(statsPromises);
        const validStats = results.filter((s): s is BlockchainCollectionStats => s !== null);

        console.log(`📊 Final stats count: ${validStats.length}`);

        // Sort by 24h volume (highest first)
        validStats.sort((a, b) => b.volume_24h - a.volume_24h);

        setStats(validStats);
      } catch (err: any) {
        console.error('❌ Error in fetchCollectionStats:', err);
        setError(err.message || 'Failed to fetch collection stats');
      } finally {
        setLoading(false);
      }
    };

    fetchCollectionStats();

    // Refresh every 30 seconds for live data
    const interval = setInterval(fetchCollectionStats, 30000);
    return () => clearInterval(interval);
  }, []); // No dependencies - fetches on mount and every 30s

  return { data: stats, isLoading: loading, error };
}
