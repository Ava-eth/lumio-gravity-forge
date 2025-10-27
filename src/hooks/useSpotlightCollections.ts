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
  spotlight_url?: string | null;
  spotlight_action?: string | null;
  spotlight_image?: string | null;
  users?: {
    display_name: string | null;
    wallet_address: string;
  };
}

export function useSpotlightCollections() {
  return useQuery({
    queryKey: ['spotlight-collections'],
    queryFn: async (): Promise<SpotlightCollection[]> => {
      console.log('🔍 Fetching spotlight collections...');
      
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
          spotlight_url,
          spotlight_action,
          spotlight_image,
          users!user_contracts_user_id_fkey (
            display_name,
            wallet_address
          )
        `)
        .eq('is_spotlight', true)
        .eq('is_public', true)
        .order('spotlight_priority', { ascending: false })
        .limit(10);
      
      if (error) {
        console.error('❌ Error fetching spotlight:', error);
        throw error;
      }
      
      console.log('✅ Spotlight collections fetched:', data?.length || 0, data);
      return data || [];
    },
    refetchInterval: 30000,
  });
}
