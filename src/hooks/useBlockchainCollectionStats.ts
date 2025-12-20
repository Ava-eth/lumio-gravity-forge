import { useQuery } from "@tanstack/react-query";
import { createPublicClient, http } from "viem";
import { NFT_COLLECTION_ABI, OPEN_MARKET_CONFIG } from "@/config/contracts";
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
  category?: string;
}

// Cache for 5 minutes, refetch every 10 minutes
const STALE_TIME = 5 * 60 * 1000;
const REFETCH_INTERVAL = 10 * 60 * 1000;

const fetchCollectionStats = async (): Promise<BlockchainCollectionStats[]> => {
  // Fetch contracts from database
  const { data: contracts, error: contractsError } = await supabase
    .from("user_contracts")
    .select("contract_address, contract_name, display_image, max_supply, is_verified, user_id, category")
    .eq("is_public", true)
    .order("deployed_at", { ascending: false });

  if (contractsError) {
    console.error("Error fetching contracts:", contractsError);
    throw contractsError;
  }

  if (!contracts || contracts.length === 0) {
    return [];
  }

  console.log(`✅ Found ${contracts.length} collections in database`);

  const publicClient = createPublicClient({
    chain: gravityChain,
    transport: http(),
  });

  // Batch fetch creator verification status for all users at once
  const userIds = [...new Set(contracts.map(c => c.user_id).filter(Boolean))];
  const { data: usersData } = await supabase
    .from("users")
    .select("id, is_verified_creator")
    .in("id", userIds);
  
  const creatorVerifiedMap = new Map(
    usersData?.map(u => [u.id, u.is_verified_creator]) || []
  );

  // Batch fetch all marketplace listings at once
  const contractAddresses = contracts.map(c => c.contract_address.toLowerCase());
  const { data: allListings } = await supabase
    .from("marketplace_items")
    .select("contract_address, price")
    .in("contract_address", contractAddresses)
    .eq("is_active", true)
    .gt("price", 0);

  // Create a map of contract -> listings
  const listingsMap = new Map<string, number[]>();
  allListings?.forEach(l => {
    const addr = l.contract_address.toLowerCase();
    if (!listingsMap.has(addr)) listingsMap.set(addr, []);
    listingsMap.get(addr)!.push(Number(l.price));
  });

  // Batch fetch all sales at once
  const { data: allSales } = await supabase
    .from("activities")
    .select("collection_address, price, created_at")
    .in("collection_address", contractAddresses)
    .eq("activity_type", "sale")
    .not("price", "is", null)
    .order("created_at", { ascending: false });

  // Create a map of contract -> sales
  const salesMap = new Map<string, { price: number; created_at: string }[]>();
  allSales?.forEach(s => {
    const addr = s.collection_address.toLowerCase();
    if (!salesMap.has(addr)) salesMap.set(addr, []);
    salesMap.get(addr)!.push({ price: Number(s.price), created_at: s.created_at });
  });

  // Batch fetch all NFT metadata for images and owners
  const { data: allNFTMetadata } = await supabase
    .from("nft_metadata")
    .select("collection_address, image_url, owner_address")
    .in("collection_address", contractAddresses);

  // Create maps for images and owners
  const imageMap = new Map<string, string>();
  const ownersMap = new Map<string, Set<string>>();
  
  allNFTMetadata?.forEach(n => {
    const addr = n.collection_address.toLowerCase();
    if (!imageMap.has(addr) && n.image_url) {
      imageMap.set(addr, n.image_url);
    }
    if (n.owner_address) {
      if (!ownersMap.has(addr)) ownersMap.set(addr, new Set());
      ownersMap.get(addr)!.add(n.owner_address.toLowerCase());
    }
  });

  // Process each contract in parallel (but with batched DB data)
  const statsPromises = contracts.map(async (contract: any) => {
    const collectionAddress = contract.contract_address;
    const addrLower = collectionAddress.toLowerCase();
    
    const creatorVerified = creatorVerifiedMap.get(contract.user_id) || false;

    try {
      // Blockchain calls (can't batch these easily)
      let tokenCounter = BigInt(0);
      try {
        tokenCounter = (await publicClient.readContract({
          address: collectionAddress as `0x${string}`,
          abi: NFT_COLLECTION_ABI,
          functionName: "tokenCounter",
        } as any)) as bigint;
      } catch {
        // Silent fail for blockchain calls
      }
      
      // Check on-chain verification status
      let onchainVerified = false;
      try {
        onchainVerified = (await publicClient.readContract({
          address: OPEN_MARKET_CONFIG.address as `0x${string}`,
          abi: OPEN_MARKET_CONFIG.abi,
          functionName: "verifiedCollections",
          args: [collectionAddress as `0x${string}`],
        } as any)) as boolean;
      } catch {
        // Silent fail
      }
      
      const shouldShowBadge = creatorVerified && onchainVerified;

      // Use batched data from maps
      const listings = listingsMap.get(addrLower) || [];
      const floorPrice = listings.length > 0 ? Math.min(...listings) : 0;
      const listedCount = listings.length;

      const sales = salesMap.get(addrLower) || [];
      
      // Time calculations
      const now = Date.now();
      const oneHourAgo = now - (60 * 60 * 1000);
      const oneDayAgo = now - (24 * 60 * 60 * 1000);
      const twoDaysAgo = now - (48 * 60 * 60 * 1000);
      const sevenDaysAgo = now - (7 * 24 * 60 * 60 * 1000);
      const fourteenDaysAgo = now - (14 * 24 * 60 * 60 * 1000);

      const sales1h = sales.filter(s => new Date(s.created_at).getTime() >= oneHourAgo);
      const sales24h = sales.filter(s => new Date(s.created_at).getTime() >= oneDayAgo);
      const sales24hTo48h = sales.filter(s => {
        const t = new Date(s.created_at).getTime();
        return t >= twoDaysAgo && t < oneDayAgo;
      });
      const sales7d = sales.filter(s => new Date(s.created_at).getTime() >= sevenDaysAgo);
      const sales7dTo14d = sales.filter(s => {
        const t = new Date(s.created_at).getTime();
        return t >= fourteenDaysAgo && t < sevenDaysAgo;
      });

      const totalVolume = sales.reduce((sum, s) => sum + s.price, 0);
      const volume1h = sales1h.reduce((sum, s) => sum + s.price, 0);
      const volume24h = sales24h.reduce((sum, s) => sum + s.price, 0);
      const volume7d = sales7d.reduce((sum, s) => sum + s.price, 0);
      const volume24hTo48h = sales24hTo48h.reduce((sum, s) => sum + s.price, 0);
      const volume7dTo14d = sales7dTo14d.reduce((sum, s) => sum + s.price, 0);

      const volume_change_24h = volume24hTo48h > 0 
        ? ((volume24h - volume24hTo48h) / volume24hTo48h) * 100 
        : volume24h > 0 ? 100 : 0;
        
      const volume_change_7d = volume7dTo14d > 0 
        ? ((volume7d - volume7dTo14d) / volume7dTo14d) * 100 
        : volume7d > 0 ? 100 : 0;

      const uniqueOwners = ownersMap.get(addrLower) || new Set();
      const totalHolders = uniqueOwners.size;

      const avgPrice = sales.length > 0 ? totalVolume / sales.length : 0;
      const highestSale = sales.length > 0 ? Math.max(...sales.map(s => s.price)) : 0;

      return {
        collection_address: collectionAddress,
        collection_name: contract.contract_name,
        collection_image: contract.display_image || imageMap.get(addrLower) || "",
        floor_price: floorPrice,
        total_volume: totalVolume,
        volume_1h: volume1h,
        volume_24h: volume24h,
        volume_7d: volume7d,
        volume_change_24h,
        volume_change_7d,
        total_supply: contract.max_supply,
        total_holders: totalHolders,
        total_sales: sales.length,
        sales_1h: sales1h.length,
        sales_24h: sales24h.length,
        sales_7d: sales7d.length,
        listed_count: listedCount,
        avg_price: avgPrice,
        highest_sale: highestSale,
        is_verified: shouldShowBadge,
        category: contract.category || undefined,
      };
    } catch (error: any) {
      // Return minimal data on error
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
        category: contract.category || undefined,
      };
    }
  });

  const results = await Promise.all(statsPromises);
  
  // Sort by 24h volume (highest first)
  results.sort((a, b) => b.volume_24h - a.volume_24h);
  
  return results;
}

export function useBlockchainCollectionStats() {
  return useQuery({
    queryKey: ['blockchain-collection-stats'],
    queryFn: fetchCollectionStats,
    staleTime: STALE_TIME,
    gcTime: 10 * 60 * 1000, // Keep in cache for 10 minutes
    refetchInterval: REFETCH_INTERVAL,
    refetchOnWindowFocus: false, // Don't refetch on focus to reduce load
    retry: 2,
  });
}
