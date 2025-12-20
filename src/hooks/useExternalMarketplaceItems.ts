// Hook to query external collection marketplace items from Supabase
// Data is populated by useMarketplaceEventListener which runs in browser background

import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface ExternalMarketplaceItem {
  id: string;
  collection_address: string;
  token_id: string;
  price: string | number;
  listing_type: 'fixed' | 'auction';
  listing_status: 'active' | 'sold' | 'cancelled';
  seller_address: string;
  buyer_address?: string;
  marketplace_name: string;
  is_active: boolean;
  list_id?: number | null;
  transaction_hash?: string;
  block_number?: number;
  created_at: string;
  updated_at: string;
}

/**
 * Get all active marketplace listings for external collections
 */
export function useExternalMarketplaceItems() {
  return useQuery({
    queryKey: ['external-marketplace-items'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('external_marketplace_items')
        .select('id, collection_address, token_id, price, listing_type, listing_status, seller_address, buyer_address, marketplace_name, is_active, list_id, transaction_hash, block_number, created_at, updated_at')
        .eq('is_active', true)
        .order('price', { ascending: true });

      if (error) throw error;
      return (data || []).map(item => ({
        ...item,
        price: String(item.price)
      })) as ExternalMarketplaceItem[];
    },
    staleTime: 3500000,
    refetchInterval: 3600000, // 1 hour
  });
}

/**
 * Get marketplace items for a specific external collection
 * Now queries from consolidated marketplace_items table (same as Lumio collections)
 */
export function useExternalCollectionMarketplaceItems(collectionAddress: string) {
  return useQuery({
    queryKey: ['external-marketplace-items', collectionAddress],
    queryFn: async () => {
      // Query from consolidated marketplace_items table
      // This includes both Lumio Factory and Open Market listings
      const { data, error } = await supabase
        .from('marketplace_items')
        .select('id, contract_address, token_id, price, listing_type, seller_wallet_address, is_active, list_id, transaction_hash, created_at, updated_at, marketplace_source')
        .eq('contract_address', collectionAddress.toLowerCase())
        .eq('is_active', true)
        .gt('price', 0)  // Filter out zero/invalid prices
        .order('price', { ascending: true });

      if (error) throw error;
      
      // Map to ExternalMarketplaceItem format for compatibility
      return (data || []).map(item => ({
        id: item.id,
        collection_address: item.contract_address,
        token_id: String(item.token_id),
        price: String(item.price),
        listing_type: item.listing_type === 'fixed_price' ? 'fixed' : item.listing_type,
        listing_status: 'active',
        seller_address: item.seller_wallet_address,
        marketplace_name: item.marketplace_source || 'openmarket',
        is_active: item.is_active,
        list_id: item.list_id,
        transaction_hash: item.transaction_hash,
        created_at: item.created_at,
        updated_at: item.updated_at,
      })) as ExternalMarketplaceItem[];
    },
    enabled: !!collectionAddress,
    staleTime: 3500000,
    refetchInterval: 3600000, // 1 hour
    refetchOnWindowFocus: true,
    refetchOnMount: true,
  });
}

/**
 * Get marketplace listing for a specific NFT
 * Optimized for instant display with minimal latency
 */
export function useExternalNFTMarketplaceListing(collectionAddress: string, tokenId: string) {
  return useQuery({
    queryKey: ['external-nft-marketplace-listing', collectionAddress, tokenId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('external_marketplace_items')
        .select('id, collection_address, token_id, price, listing_type, listing_status, seller_address, buyer_address, marketplace_name, is_active, list_id, transaction_hash, block_number, created_at, updated_at')
        .eq('collection_address', collectionAddress.toLowerCase())
        .eq('token_id', tokenId)
        .eq('is_active', true)
        .maybeSingle();

      if (error) throw error;
      if (!data) return null;
      
      return {
        ...data,
        price: String(data.price)
      } as ExternalMarketplaceItem;
    },
    enabled: !!collectionAddress && !!tokenId,
    staleTime: 30 * 1000, // 30 seconds - fresh enough but not too frequent
    gcTime: 5 * 60 * 1000, // Keep in cache for 5 minutes
    refetchOnMount: false, // Don't refetch if data is fresh
    refetchOnWindowFocus: false, // Don't refetch on window focus
  });
}

/**
 * Get floor price for external collection
 */
export function useExternalCollectionFloorPrice(collectionAddress: string) {
  return useQuery({
    queryKey: ['external-collection-floor-price', collectionAddress],
    queryFn: async () => {
      const { data, error } = await supabase
        .rpc('calculate_external_collection_floor_price', {
          p_collection_address: collectionAddress.toLowerCase(),
        });

      if (error) throw error;
      return data as number;
    },
    enabled: !!collectionAddress,
    staleTime: 3500000,
    refetchInterval: 3600000, // 1 hour
    refetchOnWindowFocus: true,
  });
}

/**
 * Get comprehensive stats for external collection
 */
export function useExternalCollectionStats(collectionAddress: string) {
  return useQuery({
    queryKey: ['external-collection-stats', collectionAddress],
    queryFn: async () => {
      const { data, error } = await supabase
        .rpc('get_external_collection_stats', {
          p_collection_address: collectionAddress.toLowerCase(),
        });

      if (error) throw error;
      return data?.[0] || null;
    },
    enabled: !!collectionAddress,
    staleTime: 3500000,
    refetchInterval: 3600000, // 1 hour
  });
}
