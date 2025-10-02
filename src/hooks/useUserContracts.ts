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
}

export function useUserContracts(walletAddress: string) {
  const { data, isLoading } = useQuery({
    queryKey: ["user-contracts", walletAddress],
    queryFn: async () => {
      if (!walletAddress) return [];
      const { data, error } = await supabase
        .from("contracts")
        .select("*")
        .eq("user_id", walletAddress);

      if (error) throw error;

      return (data || []).map((c: any) => ({
        contract_id: c.contract_id ?? c.id,
        contract_address: c.contract_address,
        contract_name: c.contract_name,
        contract_symbol: c.contract_symbol,
        max_supply: c.max_supply,
        mint_price: c.mint_price,
        total_minted: c.total_minted ?? 0,
        total_nfts_created: (c as any).total_nfts_created ?? 0,
        deployed_at: c.deployed_at,
        is_verified: c.is_verified,
      })) as UserContract[];
    },
  });

  return {
    contracts: data ?? [],
    isLoading,
  };
}
