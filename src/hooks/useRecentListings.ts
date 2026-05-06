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
  is_hidden: boolean; // Explicitly hidden by admin
  listed_at: string;
}

/**
 * Fetch the most recently listed NFTs from both Lumio and Open Market
 * Sorted by listing time (most recent first)
 */
export function useRecentListings(limit = 20) {
  return useQuery({
    queryKey: ['recent-listings-v2', limit], // v2: filters by verified collections
    queryFn: async (): Promise<RecentListing[]> => {
      DEBUG && console.log('⚡ Fetching recent listings (VERIFIED ONLY)...');

      // Step 1a: Fetch from external_marketplace_items (Open Market) - no FK join
      const { data: externalItems, error: externalError } = await supabase
        .from('external_marketplace_items')
        .select('id, collection_address, token_id, price, is_active, created_at')
        .eq('is_active', true)
        .eq('listing_type', 'fixed')
        .order('created_at', { ascending: false })
        .limit(limit);

      if (externalError) {
        DEBUG && console.error('Error fetching external listings:', externalError);
      }
      DEBUG && console.log(`📦 External items: ${externalItems?.length || 0}`);

      // Step 1b: Fetch from nft_enriched_view for Lumio items (has metadata built in)
      const { data: lumioItemsRaw, error: lumioError } = await supabase
        .from('nft_enriched_view' as any)
        .select('lumio_marketplace_id, collection_address, token_id, lumio_marketplace_price, lumio_is_active, name, image_url, created_at')
        .eq('lumio_is_active', true)
        .not('lumio_marketplace_id', 'is', null)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (lumioError) {
        DEBUG && console.error('Error fetching Lumio listings:', lumioError);
      }
      DEBUG && console.log(`📦 Lumio items: ${lumioItemsRaw?.length || 0}`);

      // Step 2: Gather all collection addresses
      const allAddresses = [
        ...(externalItems || []).map(item => item.collection_address),
        ...(lumioItemsRaw || []).map((item: any) => item.collection_address),
      ].filter(Boolean);
      const uniqueAddresses = [...new Set(allAddresses.map(a => a.toLowerCase()))];

      // Step 3: Fetch NFT metadata for external items
      const externalTokens = (externalItems || []).map(item => ({
        collection: item.collection_address?.toLowerCase(),
        tokenId: parseInt(item.token_id, 10),
      }));
      
      // Group by collection for efficient querying
      const byCollection = new Map<string, number[]>();
      externalTokens.forEach(({ collection, tokenId }) => {
        if (collection && !isNaN(tokenId)) {
          if (!byCollection.has(collection)) {
            byCollection.set(collection, []);
          }
          byCollection.get(collection)!.push(tokenId);
        }
      });

      // Query metadata for each collection's tokens
      const metadataPromises = Array.from(byCollection.entries()).map(async ([collection, tokenIds]) => {
        const { data } = await supabase
          .from('nft_metadata')
          .select('collection_address, token_id, name, image_url')
          .eq('collection_address', collection)
          .in('token_id', tokenIds);
        return data || [];
      });

      const metadataResults = await Promise.all(metadataPromises);
      const allMetadata = metadataResults.flat();
      
      // Create lookup map: "collection_tokenId" -> metadata
      const metadataMap = new Map(
        allMetadata.map(m => [`${m.collection_address?.toLowerCase()}_${m.token_id}`, m])
      );
      DEBUG && console.log(`📦 Fetched metadata for ${allMetadata.length} external items`);

      // Step 4: Fetch collection info - batch into chunks of 50 to avoid URL length limits
      const chunkSize = 50;
      const chunks = [];
      for (let i = 0; i < uniqueAddresses.length; i += chunkSize) {
        chunks.push(uniqueAddresses.slice(i, i + chunkSize));
      }

      const collectionPromises = chunks.map(chunk =>
        supabase
          .from('marketplace_collections')
          .select('collection_address, collection_name, collection_image, is_verified, is_hidden')
          .in('collection_address', chunk)
      );

      const collectionResults = await Promise.all(collectionPromises);
      const allCollections = collectionResults.flatMap(result => result.data || []);

      const collectionMap = new Map(
        allCollections.map(c => [c.collection_address.toLowerCase(), c])
      );

      // Step 5: Transform external items (join metadata manually)
      const externalListings: RecentListing[] = (externalItems || []).map(item => {
        const collection = collectionMap.get(item.collection_address?.toLowerCase());
        const key = `${item.collection_address?.toLowerCase()}_${item.token_id}`;
        const metadata = metadataMap.get(key);
        return {
          collection_address: item.collection_address,
          token_id: String(item.token_id),
          nft_name: metadata?.name || `#${item.token_id}`,
          nft_image: metadata?.image_url || '',
          collection_name: collection?.collection_name || 'Unknown Collection',
          price: Number(item.price) || 0,
          is_verified: collection?.is_verified || false,
          is_hidden: collection?.is_hidden || false,
          listed_at: item.created_at,
        };
      });

      // Step 6: Transform Lumio items (metadata already in view)
      const lumioListings: RecentListing[] = (lumioItemsRaw || []).map((item: any) => {
        const collection = collectionMap.get(item.collection_address?.toLowerCase());
        return {
          collection_address: item.collection_address,
          token_id: String(item.token_id),
          nft_name: item.name || `#${item.token_id}`,
          nft_image: item.image_url || '',
          collection_name: collection?.collection_name || 'Unknown Collection',
          price: Number(item.lumio_marketplace_price) || 0,
          is_verified: collection?.is_verified || false,
          is_hidden: collection?.is_hidden || false,
          listed_at: item.created_at,
        };
      });

      // Step 7: Combine and sort by listed_at (most recent first)
      // IMPORTANT: Only HIDE items from EXPLICITLY HIDDEN collections (is_hidden === true)
      // Collections with is_hidden=false or null/undefined are shown (not yet banned)
      const combined = [...externalListings, ...lumioListings]
        .filter(listing => listing.nft_image) // Only include items with images
        .filter(listing => !listing.is_hidden) // Hide only explicitly hidden collections
        .sort((a, b) => new Date(b.listed_at).getTime() - new Date(a.listed_at).getTime())
        .slice(0, limit);

      // Debug: Log filtered out hidden items
      const hiddenCount = [...externalListings, ...lumioListings]
        .filter(listing => listing.is_hidden).length;
      DEBUG && console.log(`🚫 Filtered out ${hiddenCount} hidden collections`);
      DEBUG && console.log(`✅ Final combined listings: ${combined.length}`);
      return combined;
    },
    staleTime: 2 * 60 * 1000, // 2 minutes
    refetchInterval: 5 * 60 * 1000, // 5 minutes (was 1 min)
  });
}
