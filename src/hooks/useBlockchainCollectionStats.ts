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
  total_volume: number;
  volume_24h: number;
  volume_change_24h: number;
  volume_sparkline: number[]; // Last 7 days volume data for sparkline
  total_supply: number;
  total_holders: number;
  total_sales: number;
  listed_count: number;
  avg_price: number;
  highest_sale: number;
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
        console.log('🔍 Fetching collection stats from database...');

        const { data: contracts, error: contractsError } = await supabase
          .from('user_contracts')
          .select('contract_address, contract_name, display_image, max_supply')
          .eq('is_public', true)
          .order('deployed_at', { ascending: false });

        if (contractsError) {
          console.error('Error fetching contracts:', contractsError);
          throw contractsError;
        }

        if (!isMounted) return; // Prevent state update if unmounted

        if (!contracts || contracts.length === 0) {
          console.log('❌ No collections found in database');
          setStats([]);
          // setLoading(false); // Only set loading false at the end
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

            const tokenCounter = await publicClient.readContract({
              address: collectionAddress as `0x${string}`,
              abi: NFT_COLLECTION_ABI,
              functionName: "tokenCounter",
            } as any) as bigint;

            console.log(`  Tokens minted: ${tokenCounter}`);

            const { data: firstNFT } = await supabase
              .from("nft_metadata")
              .select("image_url")
              .eq("collection_address", collectionAddress.toLowerCase())
              .limit(1)
              .maybeSingle();

            // Get floor price from marketplace contract - limit to 500 NFTs for performance
            console.log(`  🔍 Searching for NFTs owned by marketplace: ${MARKETPLACE_CONTRACT_ADDRESS.toLowerCase()}`);
            
            const { data: allNFTs, error: nftError } = await supabase
              .from("nft_metadata")
              .select("token_id, collection_address, owner_address")
              .eq("collection_address", collectionAddress.toLowerCase())
              .eq("owner_address", MARKETPLACE_CONTRACT_ADDRESS.toLowerCase())
              .order("token_id", { ascending: true })
              .limit(500);

            if (nftError) {
              console.error(`  ❌ Error fetching marketplace NFTs:`, nftError);
            }

            console.log(`  🔍 Found ${allNFTs?.length || 0} marketplace-owned NFTs for ${collectionAddress}`);
            if (allNFTs && allNFTs.length > 0) {
              console.log(`  📋 Sample NFTs:`, allNFTs.slice(0, 3));
            }

            let floorPrice = 0;
            let listedCount = 0;
            const activePrices: number[] = [];

            // Check each marketplace-owned NFT for active listing
            if (allNFTs && allNFTs.length > 0) {
              for (const nft of allNFTs) {
                try {
                  const listingData = await publicClient.readContract({
                    address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
                    abi: MARKETPLACE_ABI,
                    functionName: 'listings',
                    args: [nft.collection_address as `0x${string}`, BigInt(nft.token_id)],
                  } as any) as readonly [string, bigint, string, bigint, boolean, boolean, string];

                  const [, , , price, active] = listingData;
                  
                  console.log(`  🔎 Token #${nft.token_id} - active: ${active}, price: ${price}`);

                  if (active && price > 0n) {
                    const priceInG = Number(formatEther(price));
                    console.log(`  ✅ Active listing: Token #${nft.token_id} - ${priceInG} G`);
                    activePrices.push(priceInG);
                    
                    // Early exit if we found floor price (lowest possible)
                    if (activePrices.length >= 10 && priceInG < Math.min(...activePrices) * 2) {
                      break;
                    }
                  }
                } catch (err) {
                  console.log(`  ⚠️ Error checking Token #${nft.token_id}:`, err);
                }
              }
            }

            // Sort prices and get floor
            if (activePrices.length > 0) {
              activePrices.sort((a, b) => a - b);
              floorPrice = activePrices[0];
              listedCount = activePrices.length;
            }

            console.log(`  📊 Final - Listed: ${listedCount}, Floor: ${floorPrice} G`);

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

            const volume_change_24h = volume24hTo48h > 0 ? ((volume24h - volume24hTo48h) / volume24hTo48h) * 100 : volume24h > 0 ? Infinity : 0;

            // Calculate volume sparkline data (last 7 days)
            const volumeSparkline: number[] = [];
            for (let i = 6; i >= 0; i--) {
              const dayStart = now - (i + 1) * 24 * 60 * 60 * 1000;
              const dayEnd = now - i * 24 * 60 * 60 * 1000;
              const dayVolume = sales?.filter((s) => {
                const saleTime = new Date(s.created_at).getTime();
                return saleTime >= dayStart && saleTime < dayEnd;
              }).reduce((sum, s) => sum + Number(s.price), 0) || 0;
              volumeSparkline.push(dayVolume);
            }


            // REMOVED Floor price change calculations

            // Get unique holders count from nft_metadata
            const { data: ownersData } = await supabase
              .from("nft_metadata")
              .select("owner_address")
              .eq("collection_address", collectionAddress.toLowerCase())
              .not("owner_address", "is", null);
            
            // Count unique owner addresses
            const uniqueOwners = new Set(ownersData?.map(o => o.owner_address.toLowerCase()) || []);
            const totalHolders = uniqueOwners.size;

            const avgPrice =
              sales && sales.length > 0 ? sales.reduce((sum, s) => sum + Number(s.price), 0) / sales.length : 0;

            const highestSale = sales && sales.length > 0 ? Math.max(...sales.map((s) => Number(s.price))) : 0;

            const collectionStats = {
              collection_address: collectionAddress,
              collection_name: contract.contract_name,
              collection_image: firstNFT?.image_url || contract.display_image || "",
              floor_price: floorPrice,
              total_volume: totalVolume,
              volume_24h: volume24h,
              volume_change_24h,
              volume_sparkline: volumeSparkline,
              total_supply: contract.max_supply,
              total_holders: totalHolders,
              total_sales: sales?.length || 0,
              listed_count: listedCount,
              avg_price: avgPrice,
              highest_sale: highestSale,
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
              volume_24h: 0,
              volume_change_24h: 0,
              volume_sparkline: [],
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

        if (!isMounted) return; // Prevent state update if unmounted

        const validStats = results.filter((s): s is BlockchainCollectionStats => s !== null);

        console.log(`📊 Final stats count: ${validStats.length}`);

        // Sort by 24h volume (highest first)
        validStats.sort((a, b) => b.volume_24h - a.volume_24h);

        setStats(validStats);
      } catch (err: any) {
        console.error('❌ Error in fetchCollectionStats:', err);
         if (isMounted) { // Check if mounted before setting error
           setError(err.message || 'Failed to fetch collection stats');
         }
      } finally {
         if (isMounted) { // Check if mounted before setting loading state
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
    }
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
