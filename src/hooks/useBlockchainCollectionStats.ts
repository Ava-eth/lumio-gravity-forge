import { useQuery } from "@tanstack/react-query";
import { createPublicClient, http } from "viem";
import { MARKETPLACE_ABI, MARKETPLACE_CONTRACT_ADDRESS, NFT_COLLECTION_ABI, OPEN_MARKET_CONFIG, MONAD_CONTRACTS } from "@/config/contracts";
import { supabase } from "@/integrations/supabase/client";
import { gravityChain } from "@/config/wagmi";
import { monadChain } from "@/config/chains";

const DEBUG = import.meta.env.DEV && false;

export interface BlockchainCollectionStats {
  collection_address: string;
  collection_name: string;
  collection_image: string;
  banner_image?: string;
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
  chain_id?: number; // Track which chain this collection is on
}

// ⚡ OPTIMIZED: Increased refresh interval to 30 minutes to reduce DB load
const REFRESH_INTERVAL = 30 * 60 * 1000; // 30 minutes

/**
 * ⚡ OPTIMIZED: Converted to React Query for proper caching and deduplication
 * This prevents multiple components from triggering duplicate fetches
 */
export function useBlockchainCollectionStats() {
  return useQuery({
    queryKey: ['blockchain-collection-stats'],
    queryFn: fetchCollectionStats,
    staleTime: 10 * 60 * 1000, // 10 minutes - data is considered fresh
    gcTime: 30 * 60 * 1000, // 30 minutes - keep in cache
    refetchInterval: REFRESH_INTERVAL,
    refetchOnWindowFocus: false, // Don't refetch on tab focus
  });
}

/**
 * ⚡ OPTIMIZED: Batch all database queries upfront to eliminate N+1 pattern
 * Previous: ~5 queries per collection = 100+ queries for 20 collections
 * Now: 6 batch queries total regardless of collection count
 */
async function fetchCollectionStats(): Promise<BlockchainCollectionStats[]> {
  DEBUG && console.log("🔍 Fetching collection stats from database...");

  // Fetch contracts with user info
  const { data: contracts, error: contractsError } = await supabase
    .from("user_contracts")
    .select("contract_address, contract_name, display_image, banner_image, max_supply, is_verified, user_id, category")
    .eq("is_public", true)
    .order("deployed_at", { ascending: false });

  if (contractsError) {
    DEBUG && console.error("Error fetching contracts:", contractsError);
    throw contractsError;
  }

  if (!contracts || contracts.length === 0) {
    DEBUG && console.log("❌ No collections found in database");
    return [];
  }

  DEBUG && console.log(`✅ Found ${contracts.length} collections in database`);

  // ⚡ OPTIMIZED: Batch all queries upfront instead of N+1 pattern
  const collectionAddresses = contracts.map(c => c.contract_address.toLowerCase());
  const userIds = contracts.map(c => c.user_id).filter(Boolean);

  // Batch query 1: Get all user verification statuses at once
  const { data: usersData } = await supabase
    .from("users")
    .select("id, is_verified_creator")
    .in("id", userIds);
  
  const userVerificationMap = new Map(
    usersData?.map(u => [u.id, u.is_verified_creator]) || []
  );

  // Batch query 2: Get first NFT image for each collection
  const { data: nftImages } = await supabase
    .from("nft_metadata")
    .select("collection_address, image_url")
    .in("collection_address", collectionAddresses);
  
  // Create map of collection -> first image
  const nftImageMap = new Map<string, string>();
  nftImages?.forEach(nft => {
    const addr = nft.collection_address.toLowerCase();
    if (!nftImageMap.has(addr) && nft.image_url) {
      nftImageMap.set(addr, nft.image_url);
    }
  });

  // Batch query 3: Get all active marketplace listings
  const { data: allListings } = await supabase
    .from("marketplace_items")
    .select("contract_address, price")
    .in("contract_address", collectionAddresses)
    .eq("is_active", true)
    .gt("price", 0);
  
  // Group listings by collection
  const listingsMap = new Map<string, number[]>();
  allListings?.forEach(listing => {
    const addr = listing.contract_address.toLowerCase();
    if (!listingsMap.has(addr)) {
      listingsMap.set(addr, []);
    }
    listingsMap.get(addr)!.push(Number(listing.price));
  });

  // Batch query 4: Get all sales activities
  const { data: allSales } = await supabase
    .from("activities")
    .select("collection_address, price, created_at, transaction_hash")
    .in("collection_address", collectionAddresses)
    .eq("activity_type", "sale")
    .not("price", "is", null)
    .order("created_at", { ascending: false });
  
  // Group sales by collection
  const salesMap = new Map<string, any[]>();
  allSales?.forEach(sale => {
    const addr = sale.collection_address.toLowerCase();
    if (!salesMap.has(addr)) {
      salesMap.set(addr, []);
    }
    salesMap.get(addr)!.push(sale);
  });

  // Batch query 5: Get owner counts for all collections
  const { data: ownersData } = await supabase
    .from("nft_metadata")
    .select("collection_address, owner_address")
    .in("collection_address", collectionAddresses)
    .not("owner_address", "is", null);
  
  // Count unique owners per collection
  const ownersMap = new Map<string, Set<string>>();
  ownersData?.forEach(nft => {
    const addr = nft.collection_address.toLowerCase();
    if (!ownersMap.has(addr)) {
      ownersMap.set(addr, new Set());
    }
    if (nft.owner_address) {
      ownersMap.get(addr)!.add(nft.owner_address.toLowerCase());
    }
  });

  // Batch query 6: Get chain_id for each collection from nft_metadata
  const { data: chainData } = await supabase
    .from("nft_metadata")
    .select("collection_address, chain_id")
    .in("collection_address", collectionAddresses)
    .not("chain_id", "is", null);
  
  const chainIdMap = new Map<string, number>();
  chainData?.forEach(nft => {
    const addr = nft.collection_address.toLowerCase();
    if (!chainIdMap.has(addr) && nft.chain_id) {
      chainIdMap.set(addr, nft.chain_id);
    }
  });

  DEBUG && console.log(`📊 Batch queries complete. Processing ${contracts.length} collections...`);

  const gravityClient = createPublicClient({
    chain: gravityChain,
    transport: http(),
  });

  const monadClient = createPublicClient({
    chain: monadChain,
    transport: http(monadChain.rpcUrls.default.http[0]),
  });

  // Now process each collection using pre-fetched data (no more N+1)
  const statsPromises = contracts.map(async (contract: any) => {
    const collectionAddress = contract.contract_address;
    const addrLower = collectionAddress.toLowerCase();
    
    // Determine chain for this collection
    const collectionChainId = chainIdMap.get(addrLower) || gravityChain.id;
    const isMonadCollection = collectionChainId === monadChain.id;
    const publicClient = isMonadCollection ? monadClient : gravityClient;
    
    // Get creator verification from pre-fetched map
    const creatorVerified = contract.user_id ? (userVerificationMap.get(contract.user_id) || false) : false;

    try {
      DEBUG && console.log(`📊 Processing: ${contract.contract_name} (${isMonadCollection ? 'Monad' : 'Gravity'})`);

      // Blockchain call for token count - use correct client for chain
      const tokenCounter = (await publicClient.readContract({
        address: collectionAddress as `0x${string}`,
        abi: NFT_COLLECTION_ABI,
        functionName: "tokenCounter",
      } as any)) as bigint;

      DEBUG && console.log(`  Tokens minted: ${tokenCounter}`);
      
      // Check on-chain verification status (Gravity Open Market only)
      let onchainVerified = false;
      if (!isMonadCollection) {
        try {
          onchainVerified = (await gravityClient.readContract({
            address: OPEN_MARKET_CONFIG.address as `0x${string}`,
            abi: OPEN_MARKET_CONFIG.abi,
            functionName: "verifiedCollections",
            args: [collectionAddress as `0x${string}`],
          } as any)) as boolean;
        } catch (err) {
          DEBUG && console.log(`  Could not check on-chain verification`);
        }
      }
      
      const shouldShowBadge = creatorVerified && onchainVerified;

      // Get data from pre-fetched maps (no DB queries here!)
      const firstNFTImage = nftImageMap.get(addrLower);
      const prices = listingsMap.get(addrLower) || [];
      const floorPrice = prices.length > 0 ? Math.min(...prices) : 0;
      const listedCount = prices.length;
      const sales = salesMap.get(addrLower) || [];
      const totalHolders = ownersMap.get(addrLower)?.size || 0;

      // Calculate time-based metrics from pre-fetched sales data
      const now = Date.now();
      const oneHourAgo = now - (60 * 60 * 1000);
      const oneDayAgo = now - (24 * 60 * 60 * 1000);
      const twoDaysAgo = now - (48 * 60 * 60 * 1000);
      const sevenDaysAgo = now - (7 * 24 * 60 * 60 * 1000);
      const fourteenDaysAgo = now - (14 * 24 * 60 * 60 * 1000);

      const sales1h = sales.filter((s) => new Date(s.created_at).getTime() >= oneHourAgo);
      const sales24h = sales.filter((s) => new Date(s.created_at).getTime() >= oneDayAgo);
      const sales24hTo48h = sales.filter((s) => {
        const t = new Date(s.created_at).getTime();
        return t >= twoDaysAgo && t < oneDayAgo;
      });
      const sales7d = sales.filter((s) => new Date(s.created_at).getTime() >= sevenDaysAgo);
      const sales7dTo14d = sales.filter((s) => {
        const t = new Date(s.created_at).getTime();
        return t >= fourteenDaysAgo && t < sevenDaysAgo;
      });

      // Calculate volumes
      const totalVolume = sales.reduce((sum, s) => sum + Number(s.price), 0);
      const volume1h = sales1h.reduce((sum, s) => sum + Number(s.price), 0);
      const volume24h = sales24h.reduce((sum, s) => sum + Number(s.price), 0);
      const volume7d = sales7d.reduce((sum, s) => sum + Number(s.price), 0);
      const volume24hTo48h = sales24hTo48h.reduce((sum, s) => sum + Number(s.price), 0);
      const volume7dTo14d = sales7dTo14d.reduce((sum, s) => sum + Number(s.price), 0);

      // Calculate volume change percentages
      const volume_change_24h =
        volume24hTo48h > 0 
          ? ((volume24h - volume24hTo48h) / volume24hTo48h) * 100 
          : volume24h > 0 ? 100 : 0;
          
      const volume_change_7d =
        volume7dTo14d > 0 
          ? ((volume7d - volume7dTo14d) / volume7dTo14d) * 100 
          : volume7d > 0 ? 100 : 0;

      const avgPrice = sales.length > 0 ? totalVolume / sales.length : 0;
      const highestSale = sales.length > 0 ? Math.max(...sales.map((s) => Number(s.price))) : 0;

      const collectionStats: BlockchainCollectionStats = {
        collection_address: collectionAddress,
        collection_name: contract.contract_name,
        collection_image: contract.display_image || firstNFTImage || "",
        banner_image: contract.banner_image || undefined,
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
        chain_id: collectionChainId,
      };

      DEBUG && console.log(`✅ Stats complete for ${contract.contract_name}`);
      return collectionStats;
    } catch (error: any) {
      DEBUG && console.error(`❌ Error fetching stats for ${collectionAddress}:`, error?.message || error);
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
        chain_id: collectionChainId,
      } as BlockchainCollectionStats;
    }
  });

  const results = await Promise.all(statsPromises);

  const validStats: BlockchainCollectionStats[] = results.filter((s) => 
    s !== null && s.is_verified !== undefined
  ) as BlockchainCollectionStats[];

  DEBUG && console.log(`📊 Final stats count: ${validStats.length}`);

  // Sort by 24h volume (highest first)
  validStats.sort((a, b) => b.volume_24h - a.volume_24h);

  return validStats;
}
