import { useEffect, useState } from "react";
import { createPublicClient, http, formatEther } from "viem";
import { MARKETPLACE_ABI, MARKETPLACE_CONTRACT_ADDRESS, NFT_COLLECTION_ABI, OPEN_MARKET_CONFIG } from "@/config/contracts";
import { supabase } from "@/integrations/supabase/client";
import { gravityChain } from "@/config/wagmi";

export interface BlockchainCollectionStats {
  collection_address: string;
  collection_name: string;
  collection_image: string;
  floor_price: number;
  total_volume: number;
  volume_1h: number;
  volume_24h: number;
  volume_7d: number;
  volume_change_24h: number;
  volume_change_7d: number;
  total_supply: number;
  total_holders: number;
  total_sales: number;
  sales_1h: number;
  sales_24h: number;
  sales_7d: number;
  listed_count: number;
  avg_price: number;
  highest_sale: number;
  is_verified: boolean;
}

// Increased refresh interval to 5 minutes
const REFRESH_INTERVAL = 300000; // 5 * 60 * 1000

export function useBlockchainCollectionStats() {
  const [stats, setStats] = useState<BlockchainCollectionStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true; // Flag to prevent state updates if component unmounts

    const fetchCollectionStats = async () => {
      // Don't set loading to true on interval refresh, only on initial load
      // setLoading(true); // Commented out for interval refresh
      setError(null);

      try {
        console.log("🔍 Fetching collection stats from database...");

        // Fetch contracts with user info separately to avoid complex join type issues
        const { data: contracts, error: contractsError } = await supabase
          .from("user_contracts")
          .select("contract_address, contract_name, display_image, max_supply, is_verified, user_id")
          .eq("is_public", true)
          .order("deployed_at", { ascending: false });

        if (contractsError) {
          console.error("Error fetching contracts:", contractsError);
          throw contractsError;
        }

        if (!isMounted) return; // Prevent state update if unmounted

        if (!contracts || contracts.length === 0) {
          console.log("❌ No collections found in database");
          setStats([]);
          // setLoading(false); // Only set loading false at the end
          return;
        }

        console.log(`✅ Found ${contracts.length} collections in database`);

        const publicClient = createPublicClient({
          chain: gravityChain,
          transport: http(),
        });

        const statsPromises = contracts.map(async (contract: any) => {
          const collectionAddress = contract.contract_address;
          
          // Fetch creator verification status separately
          let creatorVerified = false;
          if (contract.user_id) {
            const { data: userData } = await supabase
              .from("users")
              .select("is_verified_creator")
              .eq("id", contract.user_id)
              .single();
            creatorVerified = userData?.is_verified_creator || false;
          }

          try {
            console.log(`📊 Fetching stats for: ${contract.contract_name} (${collectionAddress})`);
            console.log(`  Creator verified: ${creatorVerified}`);

            const tokenCounter = (await publicClient.readContract({
              address: collectionAddress as `0x${string}`,
              abi: NFT_COLLECTION_ABI,
              functionName: "tokenCounter",
            } as any)) as bigint;

            console.log(`  Tokens minted: ${tokenCounter}`);
            
            // Check on-chain verification status from Open Marketplace
            let onchainVerified = false;
            try {
              // @ts-ignore - viem version type mismatch
              onchainVerified = (await publicClient.readContract({
                address: OPEN_MARKET_CONFIG.address as `0x${string}`,
                abi: OPEN_MARKET_CONFIG.abi,
                functionName: "verifiedCollections",
                args: [collectionAddress as `0x${string}`],
              } as any)) as boolean;
              console.log(`  On-chain verified: ${onchainVerified}`);
            } catch (err) {
              console.log(`  Could not check on-chain verification, defaulting to false`);
            }
            
            // Badge shows ONLY when BOTH creator is verified AND collection is verified on-chain
            const shouldShowBadge = creatorVerified && onchainVerified;
            console.log(`  Show verified badge: ${shouldShowBadge} (creator: ${creatorVerified}, onchain: ${onchainVerified})`);


            const { data: firstNFT } = await supabase
              .from("nft_metadata")
              .select("image_url")
              .eq("collection_address", collectionAddress.toLowerCase())
              .limit(1)
              .maybeSingle();

            // Get all NFTs for this collection
            const { data: allNFTs } = await supabase
              .from("nft_metadata")
              .select("token_id")
              .eq("collection_address", collectionAddress.toLowerCase());

            // Read marketplace listings from blockchain for accurate floor price
            let floorPrice = 0;
            let listedCount = 0;
            const activePrices: number[] = [];

            if (allNFTs && allNFTs.length > 0) {
              // Check marketplace listings for each NFT
              const listingPromises = allNFTs.map(nft =>
                publicClient
                  .readContract({
                    address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
                    abi: MARKETPLACE_ABI,
                    functionName: "listings",
                    args: [collectionAddress as `0x${string}`, BigInt(nft.token_id)],
                  } as any)
                  .catch(() => null) as Promise<any>
              );

              const listings = await Promise.all(listingPromises);

              listings.forEach((listing: any) => {
                if (listing && listing[4]) { // active = index 4
                  listedCount++;
                  const price = Number(formatEther(listing[3])); // price = index 3
                  if (price > 0) {
                    activePrices.push(price);
                  }
                }
              });

              if (activePrices.length > 0) {
                floorPrice = Math.min(...activePrices);
              }
            }

            console.log(`  Listed: ${listedCount}, Floor: ${floorPrice} G`);

            // Get sales data from activities table
          const { data: sales } = await supabase
  .from("activities")
  .select("price, created_at, transaction_hash")  // Add transaction_hash
  .eq("collection_address", collectionAddress.toLowerCase())
  .eq("activity_type", "sale")  // Only count "sale", not both
  .not("price", "is", null)
  .order("created_at", { ascending: false });

            console.log(`  Sales found: ${sales?.length || 0}`);

           const now = Date.now();
const oneHourAgo = now - (60 * 60 * 1000);
const oneDayAgo = now - (24 * 60 * 60 * 1000);
const twoDaysAgo = now - (48 * 60 * 60 * 1000);
const sevenDaysAgo = now - (7 * 24 * 60 * 60 * 1000);
const fourteenDaysAgo = now - (14 * 24 * 60 * 60 * 1000);

// Filter by timestamp directly
const sales1h = sales?.filter((s) => {
  const saleTime = new Date(s.created_at).getTime();
  return saleTime >= oneHourAgo;
}) || [];

const sales24h = sales?.filter((s) => {
  const saleTime = new Date(s.created_at).getTime();
  return saleTime >= oneDayAgo;
}) || [];

const sales24hTo48h = sales?.filter((s) => {
  const saleTime = new Date(s.created_at).getTime();
  return saleTime >= twoDaysAgo && saleTime < oneDayAgo;
}) || [];

const sales7d = sales?.filter((s) => {
  const saleTime = new Date(s.created_at).getTime();
  return saleTime >= sevenDaysAgo;
}) || [];

const sales7dTo14d = sales?.filter((s) => {
  const saleTime = new Date(s.created_at).getTime();
  return saleTime >= fourteenDaysAgo && saleTime < sevenDaysAgo;
}) || [];

// Calculate volumes correctly
const totalVolume = sales?.reduce((sum, s) => sum + Number(s.price), 0) || 0;
const volume1h = sales1h.reduce((sum, s) => sum + Number(s.price), 0);
const volume24h = sales24h.reduce((sum, s) => sum + Number(s.price), 0);
const volume7d = sales7d.reduce((sum, s) => sum + Number(s.price), 0);
const volume24hTo48h = sales24hTo48h.reduce((sum, s) => sum + Number(s.price), 0);
const volume7dTo14d = sales7dTo14d.reduce((sum, s) => sum + Number(s.price), 0);

// Calculate sales counts for each period
const sales1hCount = sales1h.length;
const sales24hCount = sales24h.length;
const sales7dCount = sales7d.length;

// Calculate volume change percentages
const volume_change_24h =
  volume24hTo48h > 0 
    ? ((volume24h - volume24hTo48h) / volume24hTo48h) * 100 
    : volume24h > 0 ? 100 : 0;
    
const volume_change_7d =
  volume7dTo14d > 0 
    ? ((volume7d - volume7dTo14d) / volume7dTo14d) * 100 
    : volume7d > 0 ? 100 : 0;
            // REMOVED Floor price change calculations

            // Get unique holders count from nft_metadata
            const { data: ownersData } = await supabase
              .from("nft_metadata")
              .select("owner_address")
              .eq("collection_address", collectionAddress.toLowerCase())
              .not("owner_address", "is", null);

            // Count unique owner addresses
            const uniqueOwners = new Set(ownersData?.map((o) => o.owner_address.toLowerCase()) || []);
            const totalHolders = uniqueOwners.size;

            const avgPrice =
              sales && sales.length > 0 ? sales.reduce((sum, s) => sum + Number(s.price), 0) / sales.length : 0;

            const highestSale = sales && sales.length > 0 ? Math.max(...sales.map((s) => Number(s.price))) : 0;

            const collectionStats = {
              collection_address: collectionAddress,
              collection_name: contract.contract_name,
              collection_image: contract.display_image || firstNFT?.image_url || "",
              floor_price: floorPrice,
              total_volume: totalVolume,
              volume_1h: volume1h,
              volume_24h: volume24h,
              volume_7d: volume7d,
              volume_change_24h,
              volume_change_7d,
              total_supply: contract.max_supply,
              total_holders: totalHolders,
              total_sales: sales?.length || 0,
              sales_1h: sales1hCount,
              sales_24h: sales24hCount,
              sales_7d: sales7dCount,
              listed_count: listedCount,
              avg_price: avgPrice,
              highest_sale: highestSale,
              // Verified badge shows ONLY when BOTH conditions are true:
              // 1. Creator is verified creator
              // 2. Collection is verified on-chain by admin
              is_verified: shouldShowBadge,
            };

            console.log(`✅ Stats complete for ${contract.contract_name}`);
            return collectionStats;
          } catch (error: any) {
            console.error(`❌ Error fetching stats for ${collectionAddress}:`, error?.message || error);
            // Return minimal data
            return {
              collection_address: collectionAddress,
              collection_name: contract.contract_name,
              collection_image: contract.display_image || "",
              floor_price: 0,
              total_volume: 0,
              volume_1h: 0,
              volume_24h: 0,
              volume_7d: 0,
              volume_change_24h: 0,
              volume_change_7d: 0,
              total_supply: contract.max_supply,
              total_holders: 0,
              total_sales: 0,
              sales_1h: 0,
              sales_24h: 0,
              sales_7d: 0,
              listed_count: 0,
              avg_price: 0,
              highest_sale: 0,
              is_verified: contract.is_verified || false,
            };
          }
        });

        const results = await Promise.all(statsPromises);

        if (!isMounted) return; // Prevent state update if unmounted

        const validStats = results.filter((s): s is BlockchainCollectionStats => 
          s !== null && s.is_verified !== undefined
        );

        console.log(`📊 Final stats count: ${validStats.length}`);

        // Sort by 24h volume (highest first)
        validStats.sort((a, b) => b.volume_24h - a.volume_24h);

        setStats(validStats);
      } catch (err: any) {
        console.error("❌ Error in fetchCollectionStats:", err);
        if (isMounted) {
          // Check if mounted before setting error
          setError(err.message || "Failed to fetch collection stats");
        }
      } finally {
        if (isMounted) {
          // Check if mounted before setting loading state
          setLoading(false);
        }
      }
    };

    fetchCollectionStats(); // Initial fetch

    // Refresh interval
    const interval = setInterval(fetchCollectionStats, REFRESH_INTERVAL);

    // Cleanup function
    return () => {
      isMounted = false; // Set flag to false when component unmounts
      clearInterval(interval);
    };
  }, []); // Empty dependency array means run once on mount, plus interval cleanup

  // Add RPC function in Supabase SQL Editor:
  /*
   CREATE OR REPLACE FUNCTION get_distinct_owners(_collection_address TEXT)
   RETURNS TABLE(owner_address TEXT) AS $$
   BEGIN
     RETURN QUERY
     SELECT DISTINCT md.owner_address
     FROM nft_metadata md
     WHERE md.collection_address = lower(_collection_address)
       AND md.owner_address IS NOT NULL;
   END;
   $$ LANGUAGE plpgsql;
   */

  return { data: stats, isLoading: loading, error };
}
