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
        .select('*')
        .eq('is_active', true)
        .order('price', { ascending: true });

      if (error) throw error;
      return (data || []).map(item => ({
        ...item,
        price: String(item.price)
      })) as ExternalMarketplaceItem[];
    },
    staleTime: 1 * 60 * 1000, // 1 minute
    refetchInterval: 2 * 60 * 1000, // Auto-refresh every 2 minutes
  });
}

/**
 * Get marketplace items for a specific external collection
 */
export function useExternalCollectionMarketplaceItems(collectionAddress: string) {
  return useQuery({
    queryKey: ['external-marketplace-items', collectionAddress],
    queryFn: async () => {
      const { data, error } = await supabase
        .rpc('get_external_collection_marketplace_items', {
          p_collection_address: collectionAddress.toLowerCase(),
        });

      if (error) throw error;
      return (data || []).map(item => ({
        ...item,
        price: String(item.price)
      })) as ExternalMarketplaceItem[];
    },
    enabled: !!collectionAddress,
    staleTime: 1 * 60 * 1000,
    refetchInterval: 2 * 60 * 1000,
  });
}

/**
 * Get marketplace listing for a specific NFT
 */
export function useExternalNFTMarketplaceListing(collectionAddress: string, tokenId: string) {
  return useQuery({
    queryKey: ['external-nft-marketplace-listing', collectionAddress, tokenId],
    queryFn: async () => {
      console.log('🔍 Querying external_marketplace_items:', {
        collection_address: collectionAddress.toLowerCase(),
        token_id: tokenId,
      });
      
      // First, check if there are ANY items in the table
      const { data: allItems, error: countError } = await supabase
        .from('external_marketplace_items')
        .select('collection_address, token_id, is_active', { count: 'exact' })
        .limit(5);
      
      console.log('📋 Sample items in table:', allItems, 'Total rows available');
      
      const { data, error } = await supabase
        .from('external_marketplace_items')
        .select('*')
        .eq('collection_address', collectionAddress.toLowerCase())
        .eq('token_id', tokenId)
        .eq('is_active', true)
        .maybeSingle();

      console.log('📊 Query result:', { data, error });

      if (error) throw error;
      if (!data) {
        console.log('⚠️ No active listing found for this NFT');
        return null;
      }
      
      console.log('✅ Found listing:', data);
      return {
        ...data,
        price: String(data.price)
      } as ExternalMarketplaceItem;
    },
    enabled: !!collectionAddress && !!tokenId,
    staleTime: 1 * 60 * 1000,
    refetchInterval: 2 * 60 * 1000,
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
    staleTime: 2 * 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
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
    staleTime: 2 * 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
  });
}
