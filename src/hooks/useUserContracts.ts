import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWallet } from './useWallet';
import { useToast } from './use-toast';

export interface UserContract {
  contract_id: string;       // mapped from Supabase "id"
  contract_address: string;
  contract_name: string;
  contract_symbol: string;
  max_supply: number;
  mint_price: number;
  total_minted: number;
  total_nfts_created: number; // fallback 0 if missing
  deployed_at: string;
  is_verified: boolean;
}

export function useUserContracts() {
  const { contracts } = useUserContracts(); // ✅ correct
  const { toast } = useToast();
  const queryClient = useQueryClient();

  /**
   * Fetch user's deployed contracts
   */
  const {
    data: contracts = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: ['user-contracts', address],
    queryFn: async () => {
      if (!address) return [];

      console.log('useUserContracts: Fetching contracts for address:', address);

      const { data, error } = await supabase.rpc(
        'get_user_contracts_with_stats',
        { user_wallet: address }
      );

      if (error) {
        console.error('useUserContracts: Error fetching contracts:', error);
        throw error;
      }

      // ✅ Normalize DB → UserContract[]
      return (data || []).map((d: any): UserContract => ({
        contract_id: d.id, // map DB "id" → contract_id
        contract_address: d.contract_address,
        contract_name: d.contract_name,
        contract_symbol: d.contract_symbol,
        max_supply: d.max_supply,
        mint_price: d.mint_price,
        total_minted: d.total_minted ?? 0,
        total_nfts_created: d.total_nfts_created ?? 0, // fallback
        deployed_at: d.deployed_at,
        is_verified: d.is_verified,
      }));
    },
    enabled: !!address, // only run if wallet connected
    refetchOnWindowFocus: false, // no spam refetch on tab switch
    staleTime: 60 * 1000, // 1 minute cache
  });

  /**
 * Fetch details for a single contract
 */
const getContractDetails = async (contractAddress: string): Promise<UserContract> => {
  const { data, error } = await supabase
    .from('user_contracts')
    .select('*')
    .eq('contract_address', contractAddress)
    .single();

  if (error) {
    console.error('useUserContracts: Error fetching contract details:', error);
    throw new Error(error.message);
  }

  // ✅ Normalize to UserContract, fallback total_nfts_created = 0
  return {
    contract_id: data.id,
    contract_address: data.contract_address,
    contract_name: data.contract_name,
    contract_symbol: data.contract_symbol,
    max_supply: data.max_supply,
    mint_price: data.mint_price,
    total_minted: data.total_minted ?? 0,
    total_nfts_created: (data as any).total_nfts_created ?? 0, // <— fallback if missing
    deployed_at: data.deployed_at,
    is_verified: data.is_verified,
  };
};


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
        .from('user_contracts')
        .update({ total_minted: totalMinted })
        .eq('contract_address', contractAddress);

      if (error) {
        console.error('useUserContracts: Error updating stats:', error);
        throw new Error(error.message);
      }
    },
    onSuccess: (_, variables) => {
      // invalidate just the affected contract, not all
      queryClient.invalidateQueries({
        queryKey: ['user-contracts', address],
      });
      queryClient.invalidateQueries({
        queryKey: ['contract-details', variables.contractAddress],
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
    contracts,
    isLoading,
    error,
    getContractDetails,
    updateContractStats: updateContractStats.mutate,
    isUpdating: updateContractStats.isPending,
  };
}
