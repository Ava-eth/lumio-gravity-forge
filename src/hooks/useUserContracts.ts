import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useWallet } from "./useWallet";
import { useToast } from "./use-toast";

const formatted: UserContract[] = data.map((c: any) => ({
  // ✅ required camelCase fields
  contractAddress: c.contract_address,
  name: c.contract_name,
  symbol: c.contract_symbol,
  totalSupply: c.total_minted,
  maxSupply: c.max_supply,
  mintPrice: c.mint_price,

  // 🧩 optional legacy fields (only if you've extended the interface)
  contract_address: c.contract_address,
  contract_name: c.contract_name,
  contract_symbol: c.contract_symbol,
  total_minted: c.total_minted,
  max_supply: c.max_supply,
  mint_price: c.mint_price,
  total_nfts_created: c.total_nfts_created,
  is_verified: c.is_verified,
  deployed_at: c.deployed_at,
  contract_id: c.contract_id,
}));


export function useUserContracts(walletAddress?: string) {
  const wallet = useWallet();
  const address = walletAddress ?? wallet.address; // ✅ fallback
  const { toast } = useToast();
  const queryClient = useQueryClient();

  /**
   * Fetch user's deployed contracts
   */
  const {
    data: contracts = [],
    isLoading,
    error,
  } = useQuery<UserContract[]>({
    queryKey: ["user-contracts", address], // ✅ typed key
    queryFn: async (): Promise<UserContract[]> => {
      if (!address) return [];

      const { data, error } = await supabase.rpc(
        "get_user_contracts_with_stats",
        { user_wallet: address }
      );

      if (error) {
        console.error("useUserContracts: Error fetching contracts:", error);
        throw error;
      }

      return (data || []).map((c: any) => ({
        contract_id: c.contract_id ?? c.id,
        contract_address: c.contract_address,
        contract_name: c.contract_name,
        contract_symbol: c.contract_symbol,
        max_supply: c.max_supply,
        mint_price: c.mint_price,
        total_minted: c.total_minted ?? 0,
        total_nfts_created: c.total_nfts_created ?? 0,
        deployed_at: c.deployed_at,
        is_verified: c.is_verified,
      }));
    },
    enabled: !!address, // only run if we have an address
    refetchOnWindowFocus: false,
    staleTime: 60 * 1000, // 1 min cache
  });

  /**
   * Update total minted count for a contract
   */
  const updateContractStats = useMutation({
    mutationFn: async ({
      contractAddress,
      totalMinted,
    }: {
      contractAddress: string;
      totalMinted: number;
    }) => {
      const { error } = await supabase
        .from("user_contracts")
        .update({ total_minted: totalMinted })
        .eq("contract_address", contractAddress);

      if (error) throw new Error(error.message);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["user-contracts", address],
      });
      queryClient.invalidateQueries({
        queryKey: ["contract-details", variables.contractAddress],
      });
    },
    onError: (error: any) => {
      toast({
        title: "Update failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return {
    formatted,
    contracts,
    isLoading,
    error,
    updateContractStats: updateContractStats.mutate,
    isUpdating: updateContractStats.isPending,
  };
}
