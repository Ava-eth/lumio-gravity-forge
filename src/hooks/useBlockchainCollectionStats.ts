import { useEffect, useState } from "react";
import { useReadContract } from "wagmi";
import {
  NFT_COLLECTION_FACTORY_CONFIG,
  MARKETPLACE_ABI,
  MARKETPLACE_CONTRACT_ADDRESS,
  NFT_COLLECTION_ABI,
} from "@/config/contracts";
import { formatEther, createPublicClient, http } from "viem";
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

  // Get all deployed collections from factory
  const { data: deployedCollections } = useReadContract({
    address: NFT_COLLECTION_FACTORY_CONFIG.address as `0x${string}`,
    abi: NFT_COLLECTION_FACTORY_CONFIG.abi,
    functionName: "getDeployedCollections",
  });

  useEffect(() => {
    if (!deployedCollections) return;

    const fetchCollectionStats = async () => {
      setLoading(true);

      const publicClient = createPublicClient({
        chain: gravityChain,
        transport: http(),
      });

      const collections = deployedCollections as string[];
      const statsPromises = collections.map(async (collectionAddress) => {
        try {
          // Fetch collection name, symbol, and supply data
          const [name, symbol, maxSupply, tokenCounter] = await Promise.all([
            publicClient.readContract({
              address: collectionAddress as `0x${string}`,
              abi: NFT_COLLECTION_ABI,
              functionName: "name",
            }) as Promise<string>,
            publicClient.readContract({
              address: collectionAddress as `0x${string}`,
              abi: NFT_COLLECTION_ABI,
              functionName: "symbol",
            }) as Promise<string>,
            publicClient.readContract({
              address: collectionAddress as `0x${string}`,
              abi: NFT_COLLECTION_ABI,
              functionName: "maxSupply",
            }) as Promise<bigint>,
            publicClient.readContract({
              address: collectionAddress as `0x${string}`,
              abi: NFT_COLLECTION_ABI,
              functionName: "tokenCounter",
            }) as Promise<bigint>,
          ]);

          // Get first NFT image from database
          const { data: metadata } = await supabase
            .from("nft_metadata")
            .select("image_url")
            .eq("collection_address", collectionAddress.toLowerCase())
            .limit(1)
            .single();

          // Calculate floor price and listed count from blockchain
          let floorPrice = 0;
          let listedCount = 0;
          const currentSupply = Number(tokenCounter);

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

          // Get sales data from activities table
          const { data: sales } = await supabase
            .from("activities")
            .select("price, created_at")
            .eq("collection_address", collectionAddress.toLowerCase())
            .in("activity_type", ["purchase", "sale"])
            .not("price", "is", null)
            .order("created_at", { ascending: false });

          const now = Date.now();
          const sales24h = sales?.filter((s) => now - new Date(s.created_at).getTime() < 24 * 60 * 60 * 1000) || [];
          const sales48h = sales?.filter((s) => now - new Date(s.created_at).getTime() < 48 * 60 * 60 * 1000) || [];
          const sales12h = sales?.filter((s) => now - new Date(s.created_at).getTime() < 12 * 60 * 60 * 1000) || [];
          const sales3h = sales?.filter((s) => now - new Date(s.created_at).getTime() < 3 * 60 * 60 * 1000) || [];

          const totalVolume = sales?.reduce((sum, s) => sum + Number(s.price), 0) || 0;
          const volume24h = sales24h.reduce((sum, s) => sum + Number(s.price), 0);
          const volume24hTo48h = sales48h
            .filter((s) => !sales24h.includes(s))
            .reduce((sum, s) => sum + Number(s.price), 0);

          // ✅ Calculate volume change 24h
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

          // Get unique holders count
          const { data: uniqueHolders } = await supabase
            .from("nft_metadata")
            .select("owner_address")
            .eq("collection_address", collectionAddress.toLowerCase())
            .not("owner_address", "is", null);

          const totalHolders = new Set(uniqueHolders?.map((h) => h.owner_address.toLowerCase())).size;

          const avgPrice =
            sales && sales.length > 0 ? sales.reduce((sum, s) => sum + Number(s.price), 0) / sales.length : 0;

          const highestSale = sales && sales.length > 0 ? Math.max(...sales.map((s) => Number(s.price))) : 0;

          return {
            collection_address: collectionAddress,
            collection_name: name,
            collection_image: metadata?.image_url || "",
            floor_price: floorPrice,
            floor_change_24h,
            floor_change_12h,
            floor_change_3h,
            total_volume: totalVolume,
            volume_24h,
            volume_change_24h, // ✅ Now properly calculated
            total_supply: Number(maxSupply),
            total_holders: totalHolders,
            total_sales: sales?.length || 0,
            listed_count: listedCount,
            avg_price: avgPrice,
            highest_sale: highestSale,
          };
        } catch (error) {
          console.error(`Error fetching stats for ${collectionAddress}:`, error);
          return null;
        }
      });

      const results = await Promise.all(statsPromises);
      const validStats = results.filter((s): s is BlockchainCollectionStats => s !== null);

      // Sort by 24h volume (highest first)
      validStats.sort((a, b) => b.volume_24h - a.volume_24h);

      setStats(validStats);
      setLoading(false);
    };

    fetchCollectionStats();

    // Refresh every 30 seconds for live data
    const interval = setInterval(fetchCollectionStats, 30000);
    return () => clearInterval(interval);
  }, [deployedCollections]);

  return { data: stats, isLoading: loading };
}
