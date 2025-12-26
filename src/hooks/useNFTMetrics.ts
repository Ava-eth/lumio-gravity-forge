import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface NFTMetrics {
  collection_address: string;
  token_id: string;
  likes: number;
  views: number;
}

/**
 * ⚡ OPTIMIZED: Fetch real-time likes and views counts using BATCH queries
 * Instead of N+1 individual queries, uses 2 aggregate queries total
 */
export function useNFTMetrics(
  nfts: Array<{ collection_address: string; token_id: bigint | string }>
) {
  return useQuery({
    queryKey: ["nft-metrics", nfts.map(n => `${n.collection_address}-${n.token_id}`).join(",")],
    queryFn: async () => {
      if (!nfts.length) return [];

      // Build unique collection-token pairs for batch query
      const pairs = nfts.map(nft => ({
        collection: nft.collection_address.toLowerCase(),
        tokenId: parseInt(nft.token_id.toString()),
      }));

      // Get unique collection addresses for filtering
      const uniqueCollections = [...new Set(pairs.map(p => p.collection))];

      // ⚡ BATCH QUERY 1: Get all likes for these collections in one query
      const { data: likesData, error: likesError } = await supabase
        .from("nft_likes")
        .select("collection_address, token_id")
        .in("collection_address", uniqueCollections);

      if (likesError) {
        console.error("Error batch fetching likes:", likesError);
      }

      // ⚡ BATCH QUERY 2: Get all views for these collections in one query  
      const { data: viewsData, error: viewsError } = await supabase
        .from("nft_views")
        .select("collection_address, token_id")
        .in("collection_address", uniqueCollections);

      if (viewsError) {
        console.error("Error batch fetching views:", viewsError);
      }

      // Count likes per NFT
      const likesMap = new Map<string, number>();
      (likesData || []).forEach(like => {
        const key = `${like.collection_address}-${like.token_id}`;
        likesMap.set(key, (likesMap.get(key) || 0) + 1);
      });

      // Count views per NFT
      const viewsMap = new Map<string, number>();
      (viewsData || []).forEach(view => {
        const key = `${view.collection_address}-${view.token_id}`;
        viewsMap.set(key, (viewsMap.get(key) || 0) + 1);
      });

      // Map results back to input NFTs
      return nfts.map((nft): NFTMetrics => {
        const key = `${nft.collection_address.toLowerCase()}-${parseInt(nft.token_id.toString())}`;
        return {
          collection_address: nft.collection_address,
          token_id: nft.token_id.toString(),
          likes: likesMap.get(key) || 0,
          views: viewsMap.get(key) || 0,
        };
      });
    },
    enabled: nfts.length > 0,
    staleTime: 5 * 60 * 1000, // 5 minutes (increased from instant)
    refetchInterval: 10 * 60 * 1000, // 10 minutes (increased from 1 hour)
  });
}
