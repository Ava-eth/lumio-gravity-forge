import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWallet } from './useWallet';
import { useToast } from './use-toast';

export interface UserContract {
  contract_id: string;
  contract_address: string;
  contract_name: string;
  contract_symbol: string;
  max_supply: number;
  mint_price: number;
  total_minted: number;
  total_nfts_created: number;
  deployed_at: string;
  is_verified: boolean;
  is_public?: boolean;
  base_uri?: string;
  display_image?: string | null;
}

export function useUserContracts() {
  const { address } = useWallet();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Get user's deployed contracts
  const {
    data: contracts = [],
    isLoading,
    error
  } = useQuery({
    queryKey: ['user-contracts', address],
    queryFn: async () => {
      if (!address) return [];
      
      console.log('useUserContracts: Fetching contracts for address:', address);
      
      const { data, error } = await supabase
        .rpc('get_user_contracts_with_stats', { user_wallet: address });
      
      if (error) {
        console.error('useUserContracts: Error fetching contracts:', error);
        throw error;
      }
      
      console.log('useUserContracts: Fetched contracts:', data);
      return data as UserContract[];
    },
    enabled: !!address
  });

  // Get contract details by address (normalize to lowercase)
  const getContractDetails = async (contractAddress: string) => {
    const { data, error } = await supabase
      .from('user_contracts')
      .select('*')
      .eq('contract_address', contractAddress.toLowerCase())
      .maybeSingle();
    
    if (error) throw error;
    return data;
  };

  // Update contract stats (total minted)
  const updateContractStats = useMutation({
    mutationFn: async ({ contractAddress, totalMinted }: { 
      contractAddress: string; 
      totalMinted: number; 
    }) => {
      const { error } = await supabase
        .from('user_contracts')
        .update({ total_minted: totalMinted })
        .eq('contract_address', contractAddress.toLowerCase());
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-contracts'] });
      queryClient.invalidateQueries({ queryKey: ['wallet-nfts'] });
    },
    onError: (error: any) => {
      toast({
        title: "Update failed",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  return {
    contracts,
    isLoading,
    error,
    getContractDetails,
    updateContractStats: updateContractStats.mutate,
    isUpdating: updateContractStats.isPending
  };
}