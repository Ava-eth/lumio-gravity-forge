import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export interface BlockchainNFT {
  contract_address: string;
  token_id: string;
  name: string;
  description: string;
  image_url: string;
  attributes: Array<{ trait_type: string; value: string }>;
}

export function useBlockchainNFTs(walletAddress?: string | null, contractAddresses?: string[]) {
  const { toast } = useToast();

  return useQuery({
    queryKey: ["blockchainNFTs", walletAddress, contractAddresses],
    queryFn: async () => {
      if (!walletAddress) return [];

      console.log("Fetching blockchain NFTs for wallet:", walletAddress);

      const { data, error } = await supabase.functions.invoke("get-wallet-nfts", {
        body: { walletAddress, contractAddresses },
      });

      if (error || !data?.success) {
        console.error("Error fetching blockchain NFTs:", error || data?.error);
        toast({
          title: "Blockchain Sync Failed",
          description: "Couldn't fetch on-chain NFTs right now.",
          variant: "default",
        });
        return [];
      }

      console.log(`Fetched ${data.count} NFTs`);
      return data.nfts as BlockchainNFT[];
    },
    enabled: !!walletAddress,
    staleTime: 60_000,
    retry: 1,
  });
}
