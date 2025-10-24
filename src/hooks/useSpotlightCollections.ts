import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface SpotlightCollection {
  id: string;
  name: string;
  description: string;
  featured_image: string | null;
  spotlight_priority: number;
  spotlight_url: string | null;
  spotlight_action: string;
  creator_id: string;
  users?: {
    display_name: string | null;
    wallet_address: string;
  };
}

export function useSpotlightCollections() {
  return useQuery({
    queryKey: ['spotlight-projects'],
    queryFn: async (): Promise<SpotlightCollection[]> => {
      const { data, error } = await supabase
        .from('collections')
        .select(`
          id,
          name,
          description,
          featured_image,
          spotlight_priority,
          spotlight_url,
          spotlight_action,
          creator_id,
          users!collections_creator_id_fkey (
            display_name,
            wallet_address
          )
        `)
        .eq('is_spotlight', true)
        .order('spotlight_priority', { ascending: false });
      
      if (error) throw error;
      return data || [];
    },
    refetchInterval: 30000, // Refetch every 30 seconds
  });
}
