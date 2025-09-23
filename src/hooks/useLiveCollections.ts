import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';

type Collection = Tables<'collections'>;

export function useLiveCollections() {
  const [liveCollections, setLiveCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchLiveCollections();
  }, []);

  const fetchLiveCollections = async () => {
    try {
      setLoading(true);
      setError(null);

      const { data, error: fetchError } = await supabase
        .from('collections')
        .select('*')
        .eq('is_live_minting', true)
        .lte('mint_start_date', new Date().toISOString())
        .gte('mint_end_date', new Date().toISOString())
        .contains('tags', ['LIVE'])
        .order('mint_start_date', { ascending: false });

      if (fetchError) {
        throw fetchError;
      }

      setLiveCollections(data || []);
    } catch (err) {
      console.error('Error fetching live collections:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch live collections');
    } finally {
      setLoading(false);
    }
  };

  return {
    liveCollections,
    loading,
    error,
    refetch: fetchLiveCollections,
  };
}