import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWallet } from './useWallet';
import { useToast } from './use-toast';

return (data ?? []).map((d) => ({
  contract_id: d.id, // map Supabase "id" to your "contract_id"
  contract_address: d.contract_address,
  contract_name: d.contract_name,
  contract_symbol: d.contract_symbol,
  max_supply: d.max_supply,
  mint_price: d.mint_price,
  total_minted: d.total_minted,
  total_nfts_created: d.total_nfts_created ?? 0,
  deployed_at: d.deployed_at,
  is_verified: d.is_verified,
})) as UserContract[];



export function useUserContracts() {
  const { address } = useWallet();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  /**
   * Fetch user's deployed contracts
   */
  const {
    data: contracts = [],
    isLoading,
    error
  } = useQuery<UserContract[]>({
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
        throw new Error(error.message);
      }

      console.log('useUserContracts: Fetched contracts:', data);
      return (data || []) as UserContract[];
    },
    enabled: !!address, // only run if wallet connected
    refetchOnWindowFocus: false, // no spam refetch on tab switch
    staleTime: 60 * 1000, // 1 minute cache
  });

  /**
   * Fetch details for a single contract
   */
  const getContractDetails = async (contractAddress: string) => {
    const { data, error } = await supabase
      .from('user_contracts')
      .select('*')
      .eq('contract_address', contractAddress)
      .single();

    if (error) {
      console.error('useUserContracts: Error fetching contract details:', error);
      throw new Error(error.message);
    }
    return data as UserContract;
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
