import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface NFTLastSale {
  price: number;
  currency: string;
  soldAt: string;
  buyerAddress: string;
  sellerAddress: string;
  transactionHash: string | null;
}

/**
 * Hook to fetch the last sale price for an NFT
 * @param collectionAddress - The NFT collection contract address
 * @param tokenId - The token ID within the collection
 * @returns Last sale data or null if never sold
 */
export function useNFTLastSale(collectionAddress: string, tokenId: string | number) {
  return useQuery({
    queryKey: ["nft-last-sale", collectionAddress?.toLowerCase(), tokenId?.toString()],
    queryFn: async (): Promise<NFTLastSale | null> => {
      if (!collectionAddress || tokenId === undefined || tokenId === null) {
        return null;
      }

      // Use maybeSingle() instead of single() to avoid 406 error when no sale exists
      const { data, error } = await supabase
        .from("activities")
        .select("price, currency, created_at, buyer_address, seller_address, transaction_hash")
        .eq("activity_type", "sale")
        .ilike("collection_address", collectionAddress)
        .eq("token_id", Number(tokenId))
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error || !data) {
        // No sale found - this is expected for many NFTs
        return null;
      }

      return {
        price: data.price || 0,
        currency: data.currency || "G",
        soldAt: data.created_at,
        buyerAddress: data.buyer_address || "",
        sellerAddress: data.seller_address || "",
        transactionHash: data.transaction_hash,
      };
    },
    enabled: !!collectionAddress && tokenId !== undefined && tokenId !== null,
    staleTime: 300000, // Cache for 5 minutes (was 1 minute)
    gcTime: 600000, // Keep in cache for 10 minutes
    refetchOnWindowFocus: false,
    retry: false, // Don't retry failed requests
  });
}

/**
 * Hook to fetch last sale prices for multiple NFTs in a collection
 * More efficient than calling useNFTLastSale multiple times
 * @param collectionAddress - The NFT collection contract address
 * @param tokenIds - Array of token IDs
 * @returns Map of tokenId -> LastSale data
 */
export function useCollectionLastSales(collectionAddress: string, tokenIds: (string | number)[]) {
  return useQuery({
    queryKey: ["collection-last-sales", collectionAddress?.toLowerCase(), tokenIds.join(",")],
    queryFn: async (): Promise<Map<string, NFTLastSale>> => {
      if (!collectionAddress || !tokenIds.length) {
        return new Map();
      }

      // Fetch all sales for this collection's tokens
      const { data, error } = await supabase
        .from("activities")
        .select("token_id, price, currency, created_at, buyer_address, seller_address, transaction_hash")
        .eq("activity_type", "sale")
        .ilike("collection_address", collectionAddress)
        .in("token_id", tokenIds.map(Number))
        .order("created_at", { ascending: false });

      if (error || !data) {
        return new Map();
      }

      // Group by tokenId and take the most recent sale for each
      const salesMap = new Map<string, NFTLastSale>();
      
      for (const sale of data) {
        const tokenKey = sale.token_id?.toString();
        if (tokenKey && !salesMap.has(tokenKey)) {
          salesMap.set(tokenKey, {
            price: sale.price || 0,
            currency: sale.currency || "G",
            soldAt: sale.created_at,
            buyerAddress: sale.buyer_address || "",
            sellerAddress: sale.seller_address || "",
            transactionHash: sale.transaction_hash,
          });
        }
      }

      return salesMap;
    },
    enabled: !!collectionAddress && tokenIds.length > 0,
    staleTime: 60000, // Cache for 1 minute
    refetchOnWindowFocus: false,
  });
}
