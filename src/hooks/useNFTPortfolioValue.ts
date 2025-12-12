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
 * Uses floor prices from the stats helper contract for accurate valuations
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
      
      return data || [];
    },
    enabled: !!walletAddress,
    staleTime: 60000, // 1 minute
  });

  // Step 2: Get unique collection addresses
  const uniqueCollections = nftsData 
    ? [...new Set(nftsData.map(n => n.collection_address?.toLowerCase()).filter(Boolean))]
    : [];

  // Step 3: Fetch floor prices for all collections from the stats helper
  const { data: allCollectionStats, isLoading: isLoadingStats } = useReadContract({
    address: STATS_HELPER_ADDRESS,
    abi: STATS_HELPER_ABI,
    functionName: 'getAllCollectionStats',
    query: {
      enabled: uniqueCollections.length > 0,
      refetchInterval: 30000,
      staleTime: 15000,
    },
  });

  // Step 4: Calculate portfolio value
  // Note: Don't include allCollectionStats directly in queryKey as it contains BigInt values
  // Use a boolean flag instead to track if stats are available
  const hasStats = !!allCollectionStats && Array.isArray(allCollectionStats) && allCollectionStats.length > 0;
  
  const portfolioData = useQuery({
    queryKey: ['portfolio-value-calc', walletAddress, nftsData?.length || 0, hasStats],
    queryFn: async () => {
      if (!nftsData || nftsData.length === 0 || !allCollectionStats) {
        return { totalValue: 0, nftCount: 0, collectionsWithValue: 0 };
      }

      // Create a map of collection address -> floor price
      const floorPriceMap = new Map<string, bigint>();
      
      // allCollectionStats is an array of collection stats
      if (Array.isArray(allCollectionStats)) {
        for (const stats of allCollectionStats) {
          if (stats.collectionAddress && stats.floorPrice) {
            floorPriceMap.set(stats.collectionAddress.toLowerCase(), stats.floorPrice);
          }
        }
      }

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
        }
      }

      const totalValue = Number(formatEther(totalValueWei));

      return {
        totalValue,
        nftCount: nftsData.length,
        collectionsWithValue,
      };
    },
    enabled: !!nftsData && nftsData.length > 0 && !!allCollectionStats,
    staleTime: 30000,
  });

  return {
    totalValue: portfolioData.data?.totalValue || 0,
    nftCount: portfolioData.data?.nftCount || nftsData?.length || 0,
    collectionsWithValue: portfolioData.data?.collectionsWithValue || 0,
    isLoading: isLoadingNFTs || isLoadingStats || portfolioData.isLoading,
  };
}
