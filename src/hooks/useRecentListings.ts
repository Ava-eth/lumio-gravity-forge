import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const DEBUG = import.meta.env.DEV && false;

export interface RecentListing {
  collection_address: string;
  token_id: string;
  nft_name: string;
  nft_image: string;
  collection_name: string;
  price: number;
  is_verified: boolean;
  listed_at: string;
}

/**
 * Fetch the most recently listed NFTs from both Lumio and Open Market
 * Sorted by listing time (most recent first)
 */
export function useRecentListings(limit = 20) {
  return useQuery({
    queryKey: ['recent-listings', limit],
    queryFn: async (): Promise<RecentListing[]> => {
      DEBUG && console.log('⚡ Fetching recent listings sorted by time...');

      // Fetch from external_marketplace_items (Open Market)
      const { data: externalItems, error: externalError } = await supabase
        .from('external_marketplace_items')
        .select(`
          id,
          collection_address,
          token_id,
          price,
          is_active,
          created_at,
          nft_metadata (
            name,
            image_url
          )
        `)
        .eq('is_active', true)
        .eq('listing_type', 'fixed')
        .order('created_at', { ascending: false })
        .limit(limit);

      if (externalError) {
        DEBUG && console.error('Error fetching external listings:', externalError);
      }

      // Fetch from Lumio marketplace items
      const { data: lumioItems, error: lumioError } = await supabase
        .from('marketplace_items')
        .select(`
          id,
          contract_address,
          token_id,
          price,
          is_active,
          created_at,
          nft_metadata (
            name,
            image_url
          )
        `)
        .eq('is_active', true)
        .eq('listing_type', 'fixed_price')
        .order('created_at', { ascending: false })
        .limit(limit);

      if (lumioError) {
        DEBUG && console.error('Error fetching Lumio listings:', lumioError);
      }

      // Get collection info for both sets
      const allAddresses = [
        ...(externalItems || []).map(item => item.collection_address),
        ...(lumioItems || []).map(item => item.contract_address),
      ].filter(Boolean);

      const uniqueAddresses = [...new Set(allAddresses.map(a => a.toLowerCase()))];

      // Fetch collection info
      const { data: collections } = await supabase
        .from('marketplace_collections')
        .select('collection_address, collection_name, collection_image, is_verified')
        .in('collection_address', uniqueAddresses);

      const collectionMap = new Map(
        (collections || []).map(c => [c.collection_address.toLowerCase(), c])
      );

      // Transform external items
      const externalListings: RecentListing[] = (externalItems || []).map(item => {
        const collection = collectionMap.get(item.collection_address?.toLowerCase());
        const metadata = item.nft_metadata as any;
        return {
          collection_address: item.collection_address,
          token_id: String(item.token_id),
          nft_name: metadata?.name || `#${item.token_id}`,
          nft_image: metadata?.image_url || '',
          collection_name: collection?.collection_name || 'Unknown Collection',
          price: Number(item.price) || 0,
          is_verified: collection?.is_verified || false,
          listed_at: item.created_at,
        };
      });

      // Transform Lumio items
      const lumioListings: RecentListing[] = (lumioItems || []).map(item => {
        const collection = collectionMap.get(item.contract_address?.toLowerCase());
        const metadata = item.nft_metadata as any;
        return {
          collection_address: item.contract_address,
          token_id: String(item.token_id),
          nft_name: metadata?.name || `#${item.token_id}`,
          nft_image: metadata?.image_url || '',
          collection_name: collection?.collection_name || 'Unknown Collection',
          price: Number(item.price) || 0,
          is_verified: collection?.is_verified || false,
          listed_at: item.created_at,
        };
      });

      // Combine and sort by listed_at (most recent first)
      const combined = [...externalListings, ...lumioListings]
        .filter(listing => listing.nft_image) // Only include items with images
        .sort((a, b) => new Date(b.listed_at).getTime() - new Date(a.listed_at).getTime())
        .slice(0, limit);

      DEBUG && console.log(`📦 Found ${combined.length} recent listings`);
      return combined;
    },
    staleTime: 30 * 1000, // 30 seconds
    refetchInterval: 60 * 1000, // Refresh every minute
  });
}
