import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface BlockchainNFT {
  contract_address: string;
  token_id: string;
  name: string;
  description: string;
  image_url: string;
  attributes: Array<{ trait_type: string; value: string }>;
  source: "blockchain";
}

export function useBlockchainNFTs(
  walletAddress: string | null | undefined,
  contractAddresses?: string[]
) {
  const { toast } = useToast();

  return useQuery({
    queryKey: ["blockchainNFTs", walletAddress, contractAddresses],
    queryFn: async () => {
      if (!walletAddress) {
        return [];
      }

      console.log("Fetching blockchain NFTs for wallet:", walletAddress);

      const { data, error } = await supabase.functions.invoke("get-wallet-nfts", {
        body: { 
          walletAddress,
          contractAddresses: contractAddresses || []
        },
      });

      if (error) {
        console.error("Error fetching blockchain NFTs:", error);
        toast({
          title: "Blockchain Fetch Warning",
          description: "Using database NFTs only. Blockchain sync temporarily unavailable.",
          variant: "default",
        });
        return [];
      }

      if (!data?.success) {
        console.error("Failed to fetch blockchain NFTs:", data?.error);
        return [];
      }

      console.log(`Fetched ${data.count} NFTs from blockchain`);
      return data.nfts as BlockchainNFT[];
    },
    enabled: !!walletAddress,
    staleTime: 60000, // 1 minute
    retry: 1,
  });
}
