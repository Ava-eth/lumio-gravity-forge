// Hook to query Lumio Factory collection marketplace items from Supabase
// Data is populated by useContractEventListeners which runs in browser background

import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface LumioMarketplaceItem {
  id: string;
  contract_address: string;
  token_id: number;
  price: string | number;
  listing_type: 'fixed_price' | 'auction';
  seller_wallet_address: string;
  buyer_wallet_address?: string;
  is_active: boolean;
  transaction_hash?: string;
  created_at: string;
  updated_at: string;
  // Auction-specific fields
  auction_end_time?: string | null;
  highest_bid?: string | number | null;
  highest_bidder_wallet?: string | null;
}

/**
 * Get all active marketplace listings for Lumio Factory collections
 */
export function useLumioMarketplaceItems() {
  return useQuery({
    queryKey: ['lumio-marketplace-items'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('marketplace_items')
        .select('id, contract_address, token_id, price, listing_type, seller_wallet_address, buyer_wallet_address, is_active, transaction_hash, created_at, updated_at, auction_end_time, highest_bid, highest_bidder_wallet')
        .eq('is_active', true)
        .eq('listing_type', 'fixed_price')
        .order('price', { ascending: true });

      if (error) throw error;
      return (data || []).map(item => ({
        ...item,
        price: String(item.price)
      })) as LumioMarketplaceItem[];
    },
    staleTime: 1 * 60 * 1000, // 1 minute
    refetchInterval: 2 * 60 * 1000, // Auto-refresh every 2 minutes (same as external)
  });
}

/**
 * Get marketplace items for a specific Lumio Factory collection
 */
export function useLumioCollectionMarketplaceItems(collectionAddress: string) {
  return useQuery({
    queryKey: ['lumio-marketplace-items', collectionAddress],
    queryFn: async () => {
      console.log('🔵 Fetching Lumio marketplace items for:', collectionAddress);
      const { data, error } = await supabase
        .from('marketplace_items')
        .select('id, contract_address, token_id, price, listing_type, seller_wallet_address, buyer_wallet_address, is_active, transaction_hash, created_at, updated_at, auction_end_time, highest_bid, highest_bidder_wallet')
        .eq('contract_address', collectionAddress.toLowerCase())
        .eq('is_active', true)
        .eq('listing_type', 'fixed_price')
        .order('price', { ascending: true });

      if (error) {
        console.error('❌ Error fetching Lumio marketplace items:', error);
        throw error;
      }
      
      const items = (data || []).map(item => ({
        ...item,
        price: String(item.price)
      })) as LumioMarketplaceItem[];
      
      console.log(`✅ Found ${items.length} active Lumio listings:`, items.slice(0, 3));
      return items;
    },
    enabled: !!collectionAddress,
    staleTime: 1 * 60 * 1000, // 1 minute
    refetchInterval: 2 * 60 * 1000, // Auto-refresh every 2 minutes
    refetchOnWindowFocus: true, // Refresh when user returns to tab
    refetchOnMount: true, // Always fetch fresh data on mount
  });
}

/**
 * Get marketplace listing for a specific NFT in a Lumio collection
 * Optimized for instant display with minimal latency
 */
export function useLumioNFTMarketplaceListing(collectionAddress: string, tokenId: string | number) {
  return useQuery({
    queryKey: ['lumio-nft-marketplace-listing', collectionAddress, tokenId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('marketplace_items')
        .select('id, contract_address, token_id, price, listing_type, seller_wallet_address, buyer_wallet_address, is_active, transaction_hash, created_at, updated_at, auction_end_time, highest_bid, highest_bidder_wallet')
        .eq('contract_address', collectionAddress.toLowerCase())
        .eq('token_id', Number(tokenId))
        .eq('is_active', true)
        .maybeSingle();

      if (error) throw error;
      if (!data) return null;
      
      return {
        ...data,
        price: String(data.price)
      } as LumioMarketplaceItem;
    },
    enabled: !!collectionAddress && !!tokenId,
    staleTime: 30 * 1000, // 30 seconds - fresh enough but not too frequent
    gcTime: 5 * 60 * 1000, // Keep in cache for 5 minutes
    refetchOnMount: false, // Don't refetch if data is fresh
    refetchOnWindowFocus: false, // Don't refetch on window focus
  });
}

/**
 * Get floor price for a Lumio Factory collection
 */
export function useLumioCollectionFloorPrice(collectionAddress: string) {
  return useQuery({
    queryKey: ['lumio-collection-floor-price', collectionAddress],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('marketplace_items')
        .select('price')
        .eq('contract_address', collectionAddress.toLowerCase())
        .eq('is_active', true)
        .eq('listing_type', 'fixed_price')
        .order('price', { ascending: true })
        .limit(1)
        .maybeSingle();

      if (error) throw error;
      return data ? Number(data.price) : 0;
    },
    enabled: !!collectionAddress,
    staleTime: 1 * 60 * 1000, // 1 minute
    refetchInterval: 2 * 60 * 1000, // Auto-refresh every 2 minutes
    refetchOnWindowFocus: true, // Refresh when user returns to page
  });
}
