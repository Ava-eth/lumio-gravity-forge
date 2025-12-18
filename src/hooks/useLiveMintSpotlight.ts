import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface LiveMintSpotlight {
  id: string;
  collection_address: string;
  collection_name: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  banner_image: string;
  button_text: string;
  mint_start_date: string | null;
  mint_end_date: string | null;
  is_active: boolean;
  priority: number;
}

export function useLiveMintSpotlight() {
  return useQuery({
    queryKey: ['live-mint-spotlight'],
    queryFn: async (): Promise<LiveMintSpotlight | null> => {
      const { data, error } = await supabase
        .from('live_mint_spotlight')
        .select('*')
        .eq('is_active', true)
        .order('priority', { ascending: false })
        .limit(1)
        .single();
      
      if (error) {
        // No active spotlight is not an error
        if (error.code === 'PGRST116') return null;
        throw error;
      }
      
      return data ? {
        id: data.id,
        collection_address: data.collection_address,
        collection_name: data.collection_name,
        title: data.title,
        subtitle: data.subtitle,
        description: data.description,
        banner_image: data.banner_image,
        button_text: data.button_text || 'MINT NOW',
        mint_start_date: data.mint_start_date,
        mint_end_date: data.mint_end_date,
        is_active: data.is_active,
        priority: data.priority,
      } : null;
    },
    refetchInterval: 3600000, // 1 hour
    staleTime: 3500000,
  });
}

export function useLiveMintSpotlightAdmin() {
  return useQuery({
    queryKey: ['live-mint-spotlight-admin'],
    queryFn: async (): Promise<LiveMintSpotlight[]> => {
      const { data, error } = await supabase
        .from('live_mint_spotlight')
        .select('*')
        .order('priority', { ascending: false });
      
      if (error) throw error;
      
      return (data || []).map(item => ({
        id: item.id,
        collection_address: item.collection_address,
        collection_name: item.collection_name,
        title: item.title,
        subtitle: item.subtitle,
        description: item.description,
        banner_image: item.banner_image,
        button_text: item.button_text || 'MINT NOW',
        mint_start_date: item.mint_start_date,
        mint_end_date: item.mint_end_date,
        is_active: item.is_active,
        priority: item.priority,
      }));
    },
  });
}
