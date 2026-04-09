import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface SpotlightItem {
  id: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  image_url: string;
  button_text: string | null;
  target_url: string;
  priority: number;
  is_active: boolean;
}

export function useHomepageSpotlight() {
  return useQuery({
    queryKey: ['homepage-spotlight'],
    queryFn: async (): Promise<SpotlightItem[]> => {
      const { data, error } = await supabase
        .from('spotlight_items')
        .select('*')
        .eq('is_active', true)
        .order('priority', { ascending: false });

      if (error) throw error;
      return (data || []) as SpotlightItem[];
    },
    refetchInterval: 3600000,
    staleTime: 3500000,
  });
}
