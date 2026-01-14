import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

const DEBUG = true; // Enable debug logging

/**
 * ⚡ OPTIMIZED: Database-only version of useAllCollectionStats
 * 
 * Fetches all collections from marketplace_collections table (pre-indexed data)
 * NO blockchain RPC calls - uses data synced by cron jobs
 * 
 * This replaces useAllCollectionStats to eliminate 429 RPC errors on homepage load
 * 
 * Usage: Replace useAllCollectionStats with useAllCollectionStatsDB in:
 * - creators-carousel.tsx
 * - useHomepagePriority.ts
 * - Any other component that needs collection stats
 */
export function useAllCollectionStatsDB() {
  return useQuery({
    queryKey: ['all-collections-db'],
    queryFn: async () => {
      DEBUG && console.log('🔍 useAllCollectionStatsDB: Fetching from database...');
      
      const { data, error } = await supabase
        .from('marketplace_collections')
        .select(`
          collection_address,
          collection_name,
          collection_symbol,
          collection_image,
          banner_image,
          deployer_address,
          total_supply,
          total_holders,
          floor_price,
          total_volume,
          volume_24h,
          last_synced_at,
          is_verified,
          collection_type,
          collection_page_priority
        `)
        .order('collection_page_priority', { ascending: false, nullsFirst: false });

      if (error) {
        console.error('❌ Error fetching collections from DB:', error);
        throw error;
      }

      console.log(`✅ Fetched ${data?.length || 0} collections from marketplace_collections`);
      console.log('📊 Sample collection data:', data?.[0]);
      
      // Transform to match useBlockchainCollectionStats format for compatibility
      const transformed = (data || []).map(col => ({
        collection_address: col.collection_address,
        collection_name: col.collection_name,
        description: '', // Not stored in marketplace_collections
        image_url: col.collection_image,
        collection_image: col.collection_image, // For homepage hooks
        banner_url: col.banner_image,
        banner_image: col.banner_image, // For homepage hooks
        creator_address: col.deployer_address,
        token_count: col.total_supply || 0,
        total_supply: col.total_supply || 0,
        floor_price: col.floor_price || 0,
        total_volume: col.total_volume || 0,
        volume_24h: col.volume_24h || 0,
        created_at: col.last_synced_at,
        deployed_at: col.last_synced_at, // Add for compatibility with sorting logic
        verified: col.is_verified || false,
        creator_verified: false, // Could add join to users table if needed
        onchain_verified: col.is_verified || false,
        contract_type: 'ERC721', // Default for all NFT collections
        trending_score: col.collection_page_priority || 0,
        // Add collection_type for compatibility with useAllCollectionStats
        collection_type: col.collection_type || 'external' as const,
      }));

      console.log(`🔄 Transformed ${transformed.length} collections`);
      console.log('📦 Sample transformed:', transformed[0]);

      return transformed;
    },
    staleTime: 30 * 1000, // 30 seconds (matches hybrid cache TTL)
    gcTime: 5 * 60 * 1000, // 5 minutes
    refetchOnMount: false,
    refetchOnWindowFocus: false,
  });
}
