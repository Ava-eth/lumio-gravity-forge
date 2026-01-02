import { supabase } from '@/integrations/supabase/client';
import { useQuery } from '@tanstack/react-query';

const DEBUG = import.meta.env.DEV && false;

export interface MarketplaceListing {
  collection: string;
  tokenId: bigint;
  seller: string;
  price: bigint;
  active: boolean;
  isPrivate: boolean;
  listId?: number; // For Open Market listings
  metadata?: any;
}

export interface MarketplaceAuction {
  collection: string;
  tokenId: bigint;
  seller: string;
  minBid: bigint;
  highestBid: bigint;
  highestBidder: string;
  endTime: bigint;
  active: boolean;
  isPrivate: boolean;
  metadata?: any;
}

export const useUserMarketplaceListings = (
  walletAddress?: string,
  options?: { enabled?: boolean }
) => {
  // Use database-first approach - query marketplace_items directly + batch metadata fetch
  const { data: queryData, isLoading, refetch } = useQuery({
    queryKey: ['user-marketplace-listings', walletAddress?.toLowerCase()],
    queryFn: async () => {
      if (!walletAddress) return { listings: [], auctions: [] };

      const foundListings: MarketplaceListing[] = [];
      const foundAuctions: MarketplaceAuction[] = [];
      const seenKeys = new Set<string>(); // Dedupe by collection+tokenId

      try {
        // FIRST: Query marketplace_items directly for Lumio listings (more reliable)
        const { data: lumioItems, error: lumioError } = await supabase
          .from('marketplace_items')
          .select('*')
          .ilike('seller_wallet_address', walletAddress.toLowerCase())
          .eq('is_active', true);

        if (lumioError) {
          DEBUG && console.error('❌ Error fetching Lumio marketplace_items:', lumioError);
        }

        // SECOND: Query external_marketplace_items for Open Market listings
        const { data: externalItems, error: externalError } = await supabase
          .from('external_marketplace_items')
          .select('*') // Include list_id for delisting
          .ilike('seller_address', walletAddress.toLowerCase())
          .eq('is_active', true);

        if (externalError) {
          DEBUG && console.error('❌ Error fetching external_marketplace_items:', externalError);
        }

        // Collect all collection+tokenId pairs to batch fetch metadata
        const metadataQueries: Array<{ collection: string; tokenId: number }> = [];
        
        for (const item of (lumioItems || [])) {
          if (item.contract_address && item.token_id != null) {
            metadataQueries.push({
              collection: item.contract_address.toLowerCase(),
              tokenId: item.token_id,
            });
          }
        }
        
        for (const item of (externalItems || [])) {
          if (item.collection_address && item.token_id != null) {
            metadataQueries.push({
              collection: item.collection_address.toLowerCase(),
              tokenId: parseInt(item.token_id),
            });
          }
        }

        // Batch fetch all metadata
        const metadataMap = new Map<string, any>();
        if (metadataQueries.length > 0) {
          // Build OR filter for batch query
          const { data: metaList } = await supabase
            .from('nft_metadata')
            .select('collection_address, token_id, name, description, image_url, attributes')
            .or(metadataQueries.map(q => `and(collection_address.eq.${q.collection},token_id.eq.${q.tokenId})`).join(','));
          
          for (const m of (metaList || [])) {
            const key = `${m.collection_address?.toLowerCase()}-${m.token_id}`;
            metadataMap.set(key, {
              name: m.name,
              description: m.description,
              image: m.image_url,
              attributes: m.attributes,
            });
          }
        }

        // Process Lumio items
        for (const item of (lumioItems || [])) {
          const key = `${item.contract_address?.toLowerCase()}-${item.token_id}`;
          if (seenKeys.has(key)) continue;
          seenKeys.add(key);
          
          const metadata = metadataMap.get(key) || null;
          
          if (item.listing_type === 'auction') {
            foundAuctions.push({
              collection: item.contract_address,
              tokenId: BigInt(item.token_id || 0),
              seller: item.seller_wallet_address,
              minBid: BigInt(Math.floor((item.start_price || item.price || 0) * 1e18)),
              highestBid: BigInt(Math.floor((item.highest_bid || 0) * 1e18)),
              highestBidder: item.highest_bidder_wallet || '',
              endTime: BigInt(item.auction_end_time ? new Date(item.auction_end_time).getTime() / 1000 : 0),
              active: true,
              isPrivate: false,
              metadata,
            });
          } else {
            foundListings.push({
              collection: item.contract_address,
              tokenId: BigInt(item.token_id || 0),
              seller: item.seller_wallet_address,
              price: BigInt(Math.floor((item.price || 0) * 1e18)), // Convert to wei
              active: true,
              isPrivate: false,
              metadata,
            });
          }
        }

        // Process external items
        for (const item of (externalItems || [])) {
          const key = `${item.collection_address?.toLowerCase()}-${item.token_id}`;
          if (seenKeys.has(key)) continue;
          seenKeys.add(key);
          
          const metadata = metadataMap.get(key) || null;
          
          if (item.listing_type === 'auction') {
            foundAuctions.push({
              collection: item.collection_address,
              tokenId: BigInt(item.token_id || 0),
              seller: item.seller_address,
              minBid: BigInt(item.price || 0),
              highestBid: 0n,
              highestBidder: '',
              endTime: 0n,
              active: true,
              isPrivate: false,
              metadata,
            });
          } else {
            foundListings.push({
              collection: item.collection_address,
              tokenId: BigInt(item.token_id || 0),
              seller: item.seller_address,
              price: BigInt(Math.floor((item.price || 0) * 1e18)), // Convert to wei
              active: true,
              isPrivate: false,
              listId: item.list_id, // Include list_id for delisting
              metadata,
            });
            DEBUG && console.log('Added listing with listId:', item.list_id);
          }
        }

        DEBUG && console.log(`✅ Total: ${foundListings.length} user listings and ${foundAuctions.length} user auctions`);
        
        // Debug: Show which NFTs were found
        if (foundListings.length > 0) {
          DEBUG && console.log('🔍 Found listings:', foundListings.map(l => ({
            collection: l.collection,
            tokenId: String(l.tokenId),
            seller: l.seller,
            price: String(l.price)
          })));
        }
      } catch (error) {
        DEBUG && console.error('Error fetching user marketplace listings:', error);
      }

      return { listings: foundListings, auctions: foundAuctions };
    },
    enabled: options?.enabled !== false && !!walletAddress,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });

  return {
    listings: queryData?.listings || [],
    auctions: queryData?.auctions || [],
    loading: isLoading,
    refetch,
  };
};

