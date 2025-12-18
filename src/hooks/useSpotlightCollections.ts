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
}

export function useSpotlightItems() {
  return useQuery({
    queryKey: ['spotlight-items'],
    queryFn: async (): Promise<SpotlightItem[]> => {
      const { data, error } = await supabase
        .from('spotlight_items')
        .select('id, title, subtitle, description, image_url, button_text, target_url, priority')
        .eq('is_active', true)
        .order('priority', { ascending: false })
        .limit(10);
      
      if (error) throw error;
      
      return (data || []).map(item => ({
        id: item.id,
        title: item.title,
        subtitle: item.subtitle,
        description: item.description,
        image_url: item.image_url,
        button_text: item.button_text || 'Learn More',
        target_url: item.target_url,
        priority: item.priority,
      }));
    },
    refetchInterval: 3600000, // 1 hour
    staleTime: 3500000,
  });
}
