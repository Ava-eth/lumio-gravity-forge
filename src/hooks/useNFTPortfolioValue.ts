import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useReadContract } from 'wagmi';
import { STATS_HELPER_ADDRESS, STATS_HELPER_ABI } from '@/config/stats-helper';
import { formatEther } from 'viem';

interface PortfolioValueResult {
  totalValue: number;
  nftCount: number;
  collectionsWithValue: number;
  isLoading: boolean;
}

/**
 * Calculate total NFT portfolio value based on floor prices
 * Uses a hybrid approach: on-chain stats helper + database floor price cache
 */
export function useNFTPortfolioValue(walletAddress: string | undefined): PortfolioValueResult {
  // Step 1: Get all NFTs owned by the wallet with their collection addresses
  const { data: nftsData, isLoading: isLoadingNFTs } = useQuery({
    queryKey: ['portfolio-nfts', walletAddress],
    queryFn: async () => {
      if (!walletAddress) return [];
      
      const { data, error } = await supabase
        .from('nft_metadata')
        .select('collection_address, token_id')
        .ilike('owner_address', walletAddress);
      
      if (error) {
        console.error('Error fetching NFTs for portfolio:', error);
        return [];
      }
      
      console.log('📊 Portfolio NFTs found:', data?.length || 0);
      return data || [];
    },
    enabled: !!walletAddress,
    staleTime: 60000, // 1 minute
  });

  // Step 2: Get unique collection addresses
  const uniqueCollections = nftsData 
    ? [...new Set(nftsData.map(n => n.collection_address?.toLowerCase()).filter(Boolean))]
    : [];

  // Step 3a: Fetch floor prices from on-chain stats helper
  const { data: allCollectionStats, isLoading: isLoadingOnChainStats } = useReadContract({
    address: STATS_HELPER_ADDRESS,
    abi: STATS_HELPER_ABI,
    functionName: 'getAllCollectionStats',
    query: {
      enabled: uniqueCollections.length > 0,
      refetchInterval: 30000,
      staleTime: 15000,
    },
  });

  // Step 3b: Fetch floor prices from database cache (fallback/supplement)
  const { data: dbFloorPrices, isLoading: isLoadingDbPrices } = useQuery({
    queryKey: ['portfolio-db-floor-prices', uniqueCollections.join(',')],
    queryFn: async () => {
      if (uniqueCollections.length === 0) return [];
      
      const { data, error } = await supabase
        .from('collection_floor_price_cache')
        .select('collection_address, floor_price')
        .in('collection_address', uniqueCollections);
      
      if (error) {
        console.error('Error fetching DB floor prices:', error);
        return [];
      }
      
      console.log('📊 DB floor prices found:', data?.length || 0);
      return data || [];
    },
    enabled: uniqueCollections.length > 0,
    staleTime: 60000,
  });

  // Step 4: Calculate portfolio value using combined floor price sources
  const hasOnChainStats = !!allCollectionStats && Array.isArray(allCollectionStats) && allCollectionStats.length > 0;
  const hasDbPrices = !!dbFloorPrices && dbFloorPrices.length > 0;
  
  const portfolioData = useQuery({
    queryKey: ['portfolio-value-calc', walletAddress, nftsData?.length || 0, hasOnChainStats, hasDbPrices],
    queryFn: async () => {
      if (!nftsData || nftsData.length === 0) {
        return { totalValue: 0, nftCount: 0, collectionsWithValue: 0 };
      }

      // Create a map of collection address -> floor price (in wei as bigint)
      const floorPriceMap = new Map<string, bigint>();
      
      // First, add on-chain floor prices
      if (Array.isArray(allCollectionStats)) {
        for (const stats of allCollectionStats) {
          if (stats.collectionAddress && stats.floorPrice && stats.floorPrice > BigInt(0)) {
            floorPriceMap.set(stats.collectionAddress.toLowerCase(), stats.floorPrice);
          }
        }
      }
      
      // Then, fill in missing prices from database (DB prices are in decimal G tokens)
      if (dbFloorPrices) {
        for (const dbPrice of dbFloorPrices) {
          const addr = dbPrice.collection_address?.toLowerCase();
          // Only use DB price if we don't have an on-chain price
          if (addr && !floorPriceMap.has(addr) && dbPrice.floor_price && Number(dbPrice.floor_price) > 0) {
            // Convert decimal G to wei (multiply by 1e18)
            const priceInWei = BigInt(Math.floor(Number(dbPrice.floor_price) * 1e18));
            floorPriceMap.set(addr, priceInWei);
          }
        }
      }

      console.log('📊 Floor price map size:', floorPriceMap.size);

      // Count NFTs per collection
      const nftCountPerCollection = new Map<string, number>();
      for (const nft of nftsData) {
        const addr = nft.collection_address?.toLowerCase();
        if (addr) {
          nftCountPerCollection.set(addr, (nftCountPerCollection.get(addr) || 0) + 1);
        }
      }

      // Calculate total value
      let totalValueWei = BigInt(0);
      let collectionsWithValue = 0;

      for (const [collectionAddr, count] of nftCountPerCollection) {
        const floorPriceWei = floorPriceMap.get(collectionAddr);
        if (floorPriceWei && floorPriceWei > BigInt(0)) {
          totalValueWei += floorPriceWei * BigInt(count);
          collectionsWithValue++;
          console.log(`📊 Collection ${collectionAddr.slice(0, 8)}...: ${count} NFTs × ${formatEther(floorPriceWei)} G`);
        }
      }

      const totalValue = Number(formatEther(totalValueWei));
      console.log('📊 Total portfolio value:', totalValue, 'G');

      return {
        totalValue,
        nftCount: nftsData.length,
        collectionsWithValue,
      };
    },
    enabled: !!nftsData && nftsData.length > 0 && (hasOnChainStats || hasDbPrices),
    staleTime: 30000,
  });

  return {
    totalValue: portfolioData.data?.totalValue || 0,
    nftCount: portfolioData.data?.nftCount || nftsData?.length || 0,
    collectionsWithValue: portfolioData.data?.collectionsWithValue || 0,
    isLoading: isLoadingNFTs || isLoadingOnChainStats || isLoadingDbPrices || portfolioData.isLoading,
  };
}
