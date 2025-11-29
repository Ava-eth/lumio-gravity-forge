import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export function useCollectionFloorListing(collectionAddress?: string) {
  return useQuery({
    queryKey: ['collection-floor-listing', collectionAddress?.toLowerCase()],
    queryFn: async () => {
      if (!collectionAddress) return null;
      // Query both external and lumio listings, order by price ascending, limit 1
      const { data: external, error: extErr } = await supabase
        .from('external_marketplace_items')
        .select('*')
        .eq('collection_address', collectionAddress.toLowerCase())
        .eq('is_active', true)
        .eq('listing_type', 'fixed')
        .order('price', { ascending: true })
        .limit(1);
      const { data: lumio, error: lumioErr } = await supabase
        .from('nft_enriched_view' as any)
        .select('*')
        .eq('collection_address', collectionAddress.toLowerCase())
        .eq('lumio_is_active', true)
        .not('lumio_marketplace_id', 'is', null)
        .order('lumio_marketplace_price', { ascending: true })
        .limit(1);
      if (extErr || lumioErr) throw extErr || lumioErr;
      // Pick the lowest price between both
      const ext = external?.[0];
      const lum = lumio?.[0];
      if (!ext && !lum) return null;
      if (ext && lum) {
        return Number(ext.price) <= Number(lum.lumio_marketplace_price)
          ? { ...ext, source: 'external' }
          : { ...lum, source: 'lumio' };
      }
      if (ext) return { ...ext, source: 'external' };
      if (lum) return { ...lum, source: 'lumio' };
      return null;
    },
    enabled: !!collectionAddress,
    staleTime: 30000,
  });
}
