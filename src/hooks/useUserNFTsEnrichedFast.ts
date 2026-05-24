/**
 * OPTIMIZED: Fast user NFT fetching using database view
 * 
 * This hook replaces useUserNFTsEnriched which made individual blockchain calls.
 * Instead, it queries the nft_enriched_view which pre-joins marketplace data.
 * 
 * Performance improvement: 10-50x faster
 * - Before: 2 RPC calls per NFT (listings + auctions) = 40 calls for 20 NFTs
 * - After: 1 database query for all NFTs = ~200-500ms total
 */

import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { syncWalletFactoryNFTsFromChain } from '@/services/nftChainSync';

const DEBUG = import.meta.env.DEV && false;

export interface EnrichedNFTFast {
  id: string;
  collection_address: string;
  token_id: number;
  name: string | null;
  description: string | null;
  image_url: string | null;
  metadata_uri: string | null;
  owner_address: string;
  attributes: any;
  created_at: string;
  updated_at: string;
  last_synced_at: string;
  is_listed: boolean;
  nft_price: string | null;
  // Marketplace data
  marketplace_id: string | null;
  marketplace_price: string | null;
  listing_type: 'fixed' | 'auction' | null;
  listing_status: 'active' | 'sold' | 'cancelled' | null;
  seller_address: string | null;
  buyer_address: string | null;
  marketplace_name: string | null;
  marketplace_is_active: boolean | null;
  list_id: number | null;
  marketplace_tx_hash: string | null;
  marketplace_block: number | null;
  has_active_listing: boolean;
  effective_price: string | null;
  chain_id: number | null;
}

export const useUserNFTsEnrichedFast = (
  walletAddress: string | undefined, 
  options?: { enabled?: boolean }
) => {
  return useQuery({
    queryKey: ['user-nfts-enriched-fast', walletAddress?.toLowerCase()],
    queryFn: async () => {
      if (!walletAddress) return [];

      DEBUG && console.log(`⚡ Fast query: Fetching enriched NFTs for ${walletAddress}`);

      const selectFields = 'collection_address, token_id, name, description, image_url, attributes, owner_address, nft_price, marketplace_id, marketplace_price, listing_type, listing_status, seller_address, marketplace_is_active, marketplace_tx_hash, marketplace_block, has_active_listing, effective_price, created_at, is_listed';

      // Query the optimized view first. If DB rows are missing, sync factory NFTs from-chain once and requery.
      // IMPORTANT: For listed NFTs, owner_address = marketplace contract, so we need to check seller_address too
      let { data, error } = await supabase
        .from('nft_enriched_view')
        .select(selectFields)
        .or(`owner_address.eq.${walletAddress.toLowerCase()},seller_address.eq.${walletAddress.toLowerCase()}`)
        .order('created_at', { ascending: false });

      if (error) {
        DEBUG && console.error('❌ Error fetching enriched NFTs:', error);
        throw error;
      }

      let { data: chainData } = await supabase
        .from('nft_metadata')
        .select('collection_address, token_id, chain_id, image_url')
        .eq('owner_address', walletAddress.toLowerCase());

      const hasMonadRows = (chainData || []).some((item) => item.chain_id === 143);
      const hasIncompleteMonadRows = (chainData || []).some((item) => item.chain_id === 143 && !item.image_url);
      if (!hasMonadRows || hasIncompleteMonadRows) {
        // Kick off a background sync to avoid blocking the UI on long RPC calls.
        // Previously this awaited the sync (causing long profile "Loading..." states).
        // Now we fire-and-forget and immediately return current DB rows for fast UX.
        void syncWalletFactoryNFTsFromChain(walletAddress).catch((err) => {
          DEBUG && console.error('Background sync failed:', err);
        });

        // Attempt a quick refresh of the enriched view without waiting on the full chain sync.
        try {
          const refreshed = await supabase
            .from('nft_enriched_view')
            .select(selectFields)
            .or(`owner_address.eq.${walletAddress.toLowerCase()},seller_address.eq.${walletAddress.toLowerCase()}`)
            .order('created_at', { ascending: false });
          if (!refreshed.error) data = refreshed.data;
        } catch (e) {
          DEBUG && console.error('Quick refreshed enriched view failed:', e);
        }

        try {
          const refreshedChain = await supabase
            .from('nft_metadata')
            .select('collection_address, token_id, chain_id, image_url')
            .eq('owner_address', walletAddress.toLowerCase());
          chainData = refreshedChain.data;
        } catch (e) {
          DEBUG && console.error('Quick refreshed chain data failed:', e);
        }
      }
      
      const chainMap = new Map<string, number | null>();
      for (const item of (chainData || [])) {
        chainMap.set(`${item.collection_address}-${item.token_id}`, item.chain_id);
      }

      DEBUG && console.log(`✅ Fast query complete: ${data?.length || 0} NFTs with marketplace data`);

      // Transform to match expected format
      const enrichedNFTs: EnrichedNFTFast[] = (data || []).map((nft: any) => ({
        ...nft,
        nft_price: nft.nft_price != null ? String(nft.nft_price) : null,
        effective_price: nft.effective_price != null ? String(nft.effective_price) : null,
        marketplace_price: nft.marketplace_price != null ? String(nft.marketplace_price) : null,
        listing_type: nft.listing_type as 'fixed' | 'auction' | null,
        listing_status: nft.listing_status as 'active' | 'sold' | 'cancelled' | null,
        has_active_listing: nft.has_active_listing === true,
        marketplace_is_active: nft.marketplace_is_active === true,
        is_listed: nft.is_listed === true,
        chain_id: chainMap.get(`${nft.collection_address}-${nft.token_id}`) ?? null,
      }));

      const listedCount = enrichedNFTs.filter(nft => nft.has_active_listing).length;
      DEBUG && console.log(`📊 Fast stats: ${enrichedNFTs.length} total, ${listedCount} listed/auctioned`);

      return enrichedNFTs;
    },
    enabled: options?.enabled !== false && !!walletAddress,
    staleTime: 3500000,
    refetchInterval: 3600000, // 1 hour
  });
};

/**
 * Hook to get only unlisted NFTs (for wallet display)
 */
export const useUserUnlistedNFTsFast = (walletAddress: string | undefined) => {
  return useQuery({
    queryKey: ['user-unlisted-nfts-fast', walletAddress?.toLowerCase()],
    queryFn: async () => {
      if (!walletAddress) return [];

      const { data, error } = await supabase
        .from('nft_enriched_view')
        .select('collection_address, token_id, name, description, image_url, attributes, owner_address, nft_price, has_active_listing, created_at')
        .eq('owner_address', walletAddress.toLowerCase())
        .eq('has_active_listing', false)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data || [];
    },
    enabled: !!walletAddress,
    staleTime: 30000,
  });
};

/**
 * Hook to get only listed NFTs (for listings tab)
 */
export const useUserListedNFTsFast = (walletAddress: string | undefined) => {
  return useQuery({
    queryKey: ['user-listed-nfts-fast', walletAddress?.toLowerCase()],
    queryFn: async () => {
      if (!walletAddress) return [];

      const { data, error } = await supabase
        .from('nft_enriched_view')
        .select('collection_address, token_id, name, description, image_url, attributes, owner_address, marketplace_price, listing_type, listing_status, seller_address, has_active_listing, effective_price, created_at')
        .eq('owner_address', walletAddress.toLowerCase())
        .eq('has_active_listing', true)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data || [];
    },
    enabled: !!walletAddress,
    staleTime: 15000, // Refresh more frequently for active listings
  });
};
