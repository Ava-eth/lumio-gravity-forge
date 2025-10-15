import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
// src/hooks/useBlockchainNFTs.ts
import { useQuery } from "@tanstack/react-query";

export interface NFTData {
  contract_address: string;
  token_id: string;
  name: string;
  description: string;
  image_url: string;
  attributes: Array<{ trait_type: string; value: string }>;
  source: string;
}

export function useBlockchainNFTs(walletAddress: string, contractAddresses: string[]) {
  return useQuery<NFTData[]>({
    queryKey: ["blockchainNFTs", walletAddress, contractAddresses],
    queryFn: async (): Promise<NFTData[]> => {
      if (!walletAddress || !contractAddresses?.length) return [];

      const res = await fetch("/api/get-wallet-nfts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ walletAddress, contractAddresses }),
      });

      const data = await res.json();

      if (!data.success) {
        console.error("NFT fetch error:", data.error);
        return [];
      }

      // Normalize NFT data
      return (
        data.nfts?.map((n: any) => ({
          contract_address: n.contract_address,
          token_id: n.token_id,
          name: n.name || `NFT #${n.token_id}`,
          description: n.description || "No description available",
          image_url: n.image_url?.replace("ipfs://", "https://ipfs.io/ipfs/") || "",
          attributes: n.attributes || [],
          source: "blockchain",
        })) || []
      );
    },
    enabled: !!walletAddress && contractAddresses?.length > 0,
    staleTime: 60 * 1000, // 1 min
    retry: 1,
  });
}
