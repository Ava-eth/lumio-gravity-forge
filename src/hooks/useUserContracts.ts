import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useWallet } from "./useWallet";
import { useToast } from "./use-toast";

// ✅ Unified UserContract interface
export interface UserContract {
  contractAddress: string;
  name: string;
  symbol: string;
  totalSupply: number;
  maxSupply: number;
  mintPrice: string;

  // Optional extra fields (legacy / metadata)
  contract_id?: any;
  contract_address?: string;
  contract_name?: string;
  contract_symbol?: string;
  total_minted?: number;
  max_supply?: number;
  mint_price?: string;
  total_nfts_created?: number;
  deployed_at?: string;
  is_verified?: boolean;
}

export function useUserContracts(walletAddress?: string) {
  const wallet = useWallet();
  const address = walletAddress ?? wallet.address;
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
    queryKey: ["user-contracts", address],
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

      return (data || []).map((c: any): UserContract => ({
        contractAddress: c.contract_address,
        name: c.contract_name,
        symbol: c.contract_symbol,
        totalSupply: c.total_minted ?? 0,
        maxSupply: c.max_supply,
        mintPrice: c.mint_price,

        // optional / legacy fields
        contract_id: c.contract_id ?? c.id,
        contract_address: c.contract_address,
        contract_name: c.contract_name,
        contract_symbol: c.contract_symbol,
        total_minted: c.total_minted,
        max_supply: c.max_supply,
        mint_price: c.mint_price,
        total_nfts_created: c.total_nfts_created ?? 0,
        deployed_at: c.deployed_at,
        is_verified: c.is_verified,
      }));
    },
    enabled: !!address,
    refetchOnWindowFocus: false,
    staleTime: 60 * 1000,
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
      queryClient.invalidateQueries({ queryKey: ["user-contracts", address] });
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

  // ✅ format data cleanly for UI if needed
  const formatted = contracts.map((c) => ({
    contractAddress: c.contractAddress,
    name: c.name,
    symbol: c.symbol,
    totalSupply: c.totalSupply,
    maxSupply: c.maxSupply,
    mintPrice: c.mintPrice,
    is_verified: c.is_verified,
    deployed_at: c.deployed_at,
  }));

  return {
    formatted,
    contracts,
    isLoading,
    error,
    updateContractStats: updateContractStats.mutate,
    isUpdating: updateContractStats.isPending,
  };
}
