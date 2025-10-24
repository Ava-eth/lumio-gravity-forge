import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface SpotlightCollection {
  id: string;
  contract_address: string;
  contract_name: string;
  display_image: string | null;
  base_uri: string | null;
  total_minted: number;
  max_supply: number;
  user_id: string;
  users?: {
    display_name: string | null;
    wallet_address: string;
  };
}

export function useSpotlightCollections() {
  return useQuery({
    queryKey: ['spotlight-collections'],
    queryFn: async (): Promise<SpotlightCollection[]> => {
      const { data, error } = await supabase
        .from('user_contracts')
        .select(`
          id,
          contract_address,
          contract_name,
          display_image,
          base_uri,
          total_minted,
          max_supply,
          user_id,
          users!user_contracts_user_id_fkey (
            display_name,
            wallet_address
          )
        `)
        .eq('is_public', true)
        .order('total_minted', { ascending: false })
        .limit(10);
      
      if (error) throw error;
      return data || [];
    },
    refetchInterval: 30000,
  });
}
