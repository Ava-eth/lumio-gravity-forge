import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface NFTMetrics {
  collection_address: string;
  token_id: string;
  likes: number;
  views: number;
}

/**
 * Fetch real-time likes and views counts from database for multiple NFTs
 */
export function useNFTMetrics(
  nfts: Array<{ collection_address: string; token_id: bigint | string }>
) {
  return useQuery({
    queryKey: ["nft-metrics", nfts.map(n => `${n.collection_address}-${n.token_id}`).join(",")],
    queryFn: async () => {
      if (!nfts.length) return [];

      // Fetch likes counts
      const likesPromises = nfts.map(async (nft) => {
        const { count, error } = await supabase
          .from("nft_likes")
          .select("*", { count: "exact", head: true })
          .eq("collection_address", nft.collection_address.toLowerCase())
          .eq("token_id", parseInt(nft.token_id.toString()));

        if (error) {
          console.error(`Error fetching likes for ${nft.collection_address}-${nft.token_id}:`, error);
          return 0;
        }
        return count || 0;
      });

      // Fetch views counts
      const viewsPromises = nfts.map(async (nft) => {
        const { count, error } = await supabase
          .from("nft_views")
          .select("*", { count: "exact", head: true })
          .eq("collection_address", nft.collection_address.toLowerCase())
          .eq("token_id", parseInt(nft.token_id.toString()));

        if (error) {
          console.error(`Error fetching views for ${nft.collection_address}-${nft.token_id}:`, error);
          return 0;
        }
        return count || 0;
      });

      const [likesResults, viewsResults] = await Promise.all([
        Promise.all(likesPromises),
        Promise.all(viewsPromises),
      ]);

      // Combine results
      return nfts.map((nft, index): NFTMetrics => ({
        collection_address: nft.collection_address,
        token_id: nft.token_id.toString(),
        likes: likesResults[index],
        views: viewsResults[index],
      }));
    },
    enabled: nfts.length > 0,
    staleTime: 30000, // Consider data fresh for 30 seconds
    refetchInterval: 60000, // Refetch every 60 seconds
  });
}
