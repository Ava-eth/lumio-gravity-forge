import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useExternalCollections } from './useExternalCollectionStats';

const DEBUG = import.meta.env.DEV; // Enable debug logging in development

/**
 * ⚡ OPTIMIZED: Database-only version of useAllCollectionStats
 * 
 * Fetches all collections from marketplace_collections table (pre-indexed data)
 * NO blockchain RPC calls - uses data synced by cron jobs
 * 
 * Falls back to External Collections API for missing/stale data
 * 
 * This replaces useAllCollectionStats to eliminate 429 RPC errors on homepage load
 */
export function useAllCollectionStatsDB() {
  // Fallback: External collections API (fast, no RPC)
  const { data: externalData } = useExternalCollections(1, 500, false);
  
  return useQuery({
    queryKey: ['all-collections-db'],
    queryFn: async () => {
      console.log('🔍 useAllCollectionStatsDB: Fetching from database...');
      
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
          volume_1h,
          volume_24h,
          volume_7d,
          volume_change_24h,
          volume_change_7d,
          listed_count,
          sales_1h,
          sales_24h,
          sales_7d,
          total_sales,
          last_synced_at,
          is_verified,
          collection_type,
          collection_page_priority,
          chain_id
        `)
        .order('collection_page_priority', { ascending: false, nullsFirst: false });

      if (error) {
        console.error('❌ Error fetching collections from DB:', error);
        throw error;
      }

      DEBUG && console.log(`✅ Fetched ${data?.length || 0} collections from marketplace_collections`);
      DEBUG && console.log('📊 Sample collection data:', data?.[0]);
      
      // Transform to match useBlockchainCollectionStats format for compatibility
      const transformed = (data || []).map(col => ({
        collection_address: col.collection_address,
        collection_name: col.collection_name,
        description: '',
        image_url: col.collection_image,
        collection_image: col.collection_image,
        banner_url: col.banner_image,
        banner_image: col.banner_image,
        creator_address: col.deployer_address,
        token_count: col.total_supply || 0,
        total_supply: col.total_supply || 0,
        floor_price: col.floor_price || 0,
        total_volume: col.total_volume || 0,
        volume_1h: col.volume_1h || 0,
        volume_24h: col.volume_24h || 0,
        volume_7d: col.volume_7d || 0,
        volume_change_24h: col.volume_change_24h || 0,
        volume_change_7d: col.volume_change_7d || 0,
        listed_count: col.listed_count || 0,
        sales_1h: col.sales_1h || 0,
        sales_24h: col.sales_24h || 0,
        sales_7d: col.sales_7d || 0,
        total_sales: col.total_sales || 0,
        created_at: col.last_synced_at,
        deployed_at: col.last_synced_at,
        verified: col.is_verified || false,
        is_verified: col.is_verified || false,
        creator_verified: false,
        onchain_verified: col.is_verified || false,
        contract_type: 'ERC721',
        trending_score: col.collection_page_priority || 0,
        collection_type: col.collection_type || 'external' as const,
        chain_id: col.chain_id || 1625,
      }));

      DEBUG && console.log(`🔄 Transformed ${transformed.length} collections`);
      DEBUG && console.log('📦 Sample transformed:', transformed[0]);

      // Enrich with external data for missing floor prices
      if (externalData?.collections) {
        DEBUG && console.log(`🔗 Enriching with ${externalData.collections.length} external collections`);
        
        const externalMap = new Map(
          externalData.collections.map(c => [c.collection_address.toLowerCase(), c])
        );
        
        let enrichedCount = 0;
        transformed.forEach(col => {
          const external = externalMap.get(col.collection_address.toLowerCase());
          if (external) {
            // Only enrich if database value is 0 or missing
            if (!col.floor_price || col.floor_price === 0) {
              col.floor_price = external.floor_price || 0;
              enrichedCount++;
            }
            if (!col.total_volume || col.total_volume === 0) {
              col.total_volume = external.total_volume || 0;
            }
            if (!col.total_supply || col.total_supply === 0) {
              col.total_supply = external.total_supply || 0;
            }
          }
        });
        
        DEBUG && console.log(`✅ Data enrichment complete: ${enrichedCount} collections enriched`);
      }

      // ⚡ OPTIMIZATION: Fetch floor prices for ALL Lumio Factory collections without floor prices
      // This ensures homepage priority collections get correct data
      const lumioCollectionsWithoutFloor = transformed.filter(
        col => col.collection_type === 'lumio_factory' && (!col.floor_price || col.floor_price === 0)
      );

      console.log(`🏭 Lumio Factory collections without floor: ${lumioCollectionsWithoutFloor.length}`, 
        lumioCollectionsWithoutFloor.slice(0, 5).map(c => c.collection_name));

      if (lumioCollectionsWithoutFloor.length > 0) {
        const addresses = lumioCollectionsWithoutFloor.map(c => c.collection_address.toLowerCase());
        
        // Fetch lowest price listing for each collection from marketplace_items
        // Query in batches if there are many collections
        // NOTE: marketplace_items uses "contract_address" column, not "collection_address"
        const batchSize = 50;
        const allFloorPrices = new Map<string, number>();
        
        for (let i = 0; i < addresses.length; i += batchSize) {
          const batch = addresses.slice(i, i + batchSize);
          const { data: listings, error } = await supabase
            .from('marketplace_items')
            .select('contract_address, price')
            .in('contract_address', batch)
            .eq('is_active', true)
            .order('price', { ascending: true });

          console.log(`📋 Listings query batch ${i / batchSize + 1}: found ${listings?.length || 0} listings`, error?.message);

          if (listings && listings.length > 0) {
            // Group by collection and get minimum price
            listings.forEach(listing => {
              const addr = listing.contract_address.toLowerCase();
              const currentFloor = allFloorPrices.get(addr);
              const price = parseFloat(String(listing.price));
              if (!currentFloor || price < currentFloor) {
                allFloorPrices.set(addr, price);
              }
            });
          }
        }

        console.log(`📊 Floor prices found: ${allFloorPrices.size}`, Object.fromEntries(allFloorPrices));

        // Update floor prices
        let updatedCount = 0;
        transformed.forEach(col => {
          const floor = allFloorPrices.get(col.collection_address.toLowerCase());
          if (floor && floor > 0) {
            col.floor_price = floor;
            updatedCount++;
          }
        });

        console.log(`✅ Updated floor prices for ${updatedCount} Lumio collections from marketplace_items`);
      }

      // For external collections with 0 floor, fetch from external_marketplace_items
      const externalCollectionsWithoutFloor = transformed.filter(
        col => col.collection_type === 'external' && (!col.floor_price || col.floor_price === 0)
      );

      console.log(`🌍 External collections without floor: ${externalCollectionsWithoutFloor.length}`);

      if (externalCollectionsWithoutFloor.length > 0) {
        const externalAddresses = externalCollectionsWithoutFloor.map(c => c.collection_address.toLowerCase());
        
        // Fetch lowest price listing for each collection from external_marketplace_items
        // Query in batches if there are many collections
        const externalBatchSize = 50;
        const allExternalFloorPrices = new Map<string, number>();
        
        for (let i = 0; i < externalAddresses.length; i += externalBatchSize) {
          const batch = externalAddresses.slice(i, i + externalBatchSize);
          const { data: externalListings, error: extError } = await supabase
            .from('external_marketplace_items')
            .select('collection_address, price')
            .in('collection_address', batch)
            .eq('is_active', true)
            .order('price', { ascending: true });

          console.log(`📋 External listings query batch ${i / externalBatchSize + 1}: found ${externalListings?.length || 0} listings`, extError?.message);

          if (externalListings && externalListings.length > 0) {
            // Group by collection and get minimum price
            externalListings.forEach(listing => {
              const addr = listing.collection_address.toLowerCase();
              const currentFloor = allExternalFloorPrices.get(addr);
              const price = parseFloat(String(listing.price));
              if (!currentFloor || price < currentFloor) {
                allExternalFloorPrices.set(addr, price);
              }
            });
          }
        }

        // Update floor prices
        let externalUpdatedCount = 0;
        transformed.forEach(col => {
          const floor = allExternalFloorPrices.get(col.collection_address.toLowerCase());
          if (floor && floor > 0) {
            col.floor_price = floor;
            externalUpdatedCount++;
          }
        });

        console.log(`✅ Updated floor prices for ${externalUpdatedCount} external collections from external_marketplace_items`);
      }

      DEBUG && console.log('📊 Final data sample with floor prices:', transformed[0]);

      return transformed;
    },
    staleTime: 30 * 1000, // 30 seconds (matches hybrid cache TTL)
    gcTime: 5 * 60 * 1000, // 5 minutes
    refetchOnMount: false,
    refetchOnWindowFocus: false,
  });
}
