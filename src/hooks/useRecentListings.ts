import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const DEBUG = import.meta.env.DEV;

export interface RecentListing {
  collection_address: string;
  token_id: string;
  nft_name: string;
  nft_image: string;
  collection_name: string;
  price: number;
  is_verified: boolean;
  is_hidden: boolean;
  listed_at: string;
  chain_id: number;
}

/**
 * Fetch the most recently listed NFTs from both Lumio (marketplace_items, multi-chain)
 * and Open Market (external_marketplace_items). Sorted by listing time (most recent first).
 */
export function useRecentListings(limit = 20) {
  return useQuery({
    queryKey: ['recent-listings-v3-multichain', limit],
    queryFn: async (): Promise<RecentListing[]> => {
      DEBUG && console.log('⚡ Fetching recent listings (multi-chain)...');

      // Step 1a: Open Market external listings (all chains)
      const { data: externalItems } = await supabase
        .from('external_marketplace_items')
        .select('id, collection_address, token_id, price, is_active, created_at, chain_id')
        .eq('is_active', true)
        .eq('listing_type', 'fixed')
        .order('created_at', { ascending: false })
        .limit(limit);

      // Step 1b: Lumio listings directly from marketplace_items (includes Monad)
      const { data: lumioItems } = await supabase
        .from('marketplace_items')
        .select('id, contract_address, token_id, price, is_active, listing_type, created_at, chain_id')
        .eq('is_active', true)
        .eq('listing_type', 'fixed_price')
        .order('created_at', { ascending: false })
        .limit(limit);

      DEBUG && console.log(`📦 ext=${externalItems?.length || 0} lumio=${lumioItems?.length || 0}`);

      // Step 2: Gather metadata lookups
      const allRefs = [
        ...(externalItems || []).map((i: any) => ({ collection: i.collection_address?.toLowerCase(), tokenId: parseInt(i.token_id, 10) })),
        ...(lumioItems || []).map((i: any) => ({ collection: i.contract_address?.toLowerCase(), tokenId: parseInt(String(i.token_id), 10) })),
      ].filter(r => r.collection && !isNaN(r.tokenId));

      const byCollection = new Map<string, number[]>();
      allRefs.forEach(({ collection, tokenId }) => {
        if (!byCollection.has(collection)) byCollection.set(collection, []);
        byCollection.get(collection)!.push(tokenId);
      });

      const metadataResults = await Promise.all(
        Array.from(byCollection.entries()).map(async ([collection, tokenIds]) => {
          const { data } = await supabase
            .from('nft_metadata')
            .select('collection_address, token_id, name, image_url')
            .eq('collection_address', collection)
            .in('token_id', tokenIds);
          return data || [];
        })
      );
      const metadataMap = new Map(
        metadataResults.flat().map(m => [`${m.collection_address?.toLowerCase()}_${m.token_id}`, m])
      );

      // Step 3: Collection info
      const uniqueAddresses = Array.from(new Set(Array.from(byCollection.keys())));
      const chunkSize = 50;
      const chunks: string[][] = [];
      for (let i = 0; i < uniqueAddresses.length; i += chunkSize) chunks.push(uniqueAddresses.slice(i, i + chunkSize));
      const collectionResults = await Promise.all(
        chunks.map(c => supabase
          .from('marketplace_collections')
          .select('collection_address, collection_name, is_verified, is_hidden')
          .in('collection_address', c)
        )
      );
      const collectionMap = new Map(
        collectionResults.flatMap(r => r.data || []).map(c => [c.collection_address.toLowerCase(), c])
      );

      // Step 4: Transform
      const externalListings: RecentListing[] = (externalItems || []).map((item: any) => {
        const c = collectionMap.get(item.collection_address?.toLowerCase());
        const m = metadataMap.get(`${item.collection_address?.toLowerCase()}_${item.token_id}`);
        return {
          collection_address: item.collection_address,
          token_id: String(item.token_id),
          nft_name: m?.name || `#${item.token_id}`,
          nft_image: m?.image_url || '',
          collection_name: c?.collection_name || 'Unknown Collection',
          price: Number(item.price) || 0,
          is_verified: c?.is_verified || false,
          is_hidden: c?.is_hidden || false,
          listed_at: item.created_at,
          chain_id: Number(item.chain_id) || 1625,
        };
      });

      const lumioListings: RecentListing[] = (lumioItems || []).map((item: any) => {
        const addr = item.contract_address?.toLowerCase();
        const c = collectionMap.get(addr);
        const m = metadataMap.get(`${addr}_${item.token_id}`);
        return {
          collection_address: item.contract_address,
          token_id: String(item.token_id),
          nft_name: m?.name || `#${item.token_id}`,
          nft_image: m?.image_url || '',
          collection_name: c?.collection_name || 'Unknown Collection',
          price: Number(item.price) || 0,
          is_verified: c?.is_verified || false,
          is_hidden: c?.is_hidden || false,
          listed_at: item.created_at,
          chain_id: Number(item.chain_id) || 1625,
        };
      });

      const combined = [...externalListings, ...lumioListings]
        .filter(l => l.nft_image)
        .filter(l => !l.is_hidden)
        .sort((a, b) => new Date(b.listed_at).getTime() - new Date(a.listed_at).getTime())
        .slice(0, limit);

      DEBUG && console.log(`✅ Recent listings: ${combined.length}`);
      return combined;
    },
    staleTime: 2 * 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
  });
}
