import { supabase } from '@/integrations/supabase/client';
import { useQuery } from '@tanstack/react-query';

export interface MarketplaceListing {
  collection: string;
  tokenId: bigint;
  seller: string;
  price: bigint;
  active: boolean;
  isPrivate: boolean;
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

export const useUserMarketplaceListings = (walletAddress?: string) => {
  // Use database-first approach via enhanced view
  const { data: queryData, isLoading, refetch } = useQuery({
    queryKey: ['user-marketplace-listings', walletAddress?.toLowerCase()],
    queryFn: async () => {
      if (!walletAddress) return { listings: [], auctions: [] };

      console.log(`⚡ Fast query: Fetching user marketplace listings from database for ${walletAddress}`);

      const foundListings: MarketplaceListing[] = [];
      const foundAuctions: MarketplaceAuction[] = [];

      try {
        // Query enhanced view for user's active listings (both marketplaces)
        const { data: viewData, error: viewError } = await supabase
          .from('nft_enriched_view' as any)
          .select('*')
          .eq('has_active_listing', true)
          .or(`lumio_seller_address.eq.${walletAddress.toLowerCase()},external_seller_address.eq.${walletAddress.toLowerCase()}`);

        if (viewError) {
          console.error('❌ Error fetching user listings from view:', viewError);
          throw viewError;
        }

        console.log(`📦 Found ${viewData?.length || 0} user listings from view`);

        // Convert view data to MarketplaceListing format
        for (const item of (viewData as any[] || [])) {
          // Check Lumio marketplace
          if (item.lumio_is_active && item.lumio_seller_address?.toLowerCase() === walletAddress.toLowerCase()) {
            foundListings.push({
              collection: item.collection_address,
              tokenId: BigInt(item.token_id),
              seller: item.lumio_seller_address,
              price: BigInt(item.lumio_marketplace_price || 0),
              active: true,
              isPrivate: false,
              metadata: {
                name: item.name,
                description: item.description,
                image: item.image_url,
                attributes: item.attributes,
              },
            });
          }

          // Check external marketplace
          if (item.external_is_active && item.external_seller_address?.toLowerCase() === walletAddress.toLowerCase()) {
            foundListings.push({
              collection: item.collection_address,
              tokenId: BigInt(item.token_id),
              seller: item.external_seller_address,
              price: BigInt(item.external_marketplace_price || 0),
              active: true,
              isPrivate: false,
              metadata: {
                name: item.name,
                description: item.description,
                image: item.image_url,
                attributes: item.attributes,
              },
            });
          }

          // Check for auctions (external marketplace only for now)
          if (item.external_listing_type === 'auction' && item.external_is_active && item.external_seller_address?.toLowerCase() === walletAddress.toLowerCase()) {
            foundAuctions.push({
              collection: item.collection_address,
              tokenId: BigInt(item.token_id),
              seller: item.external_seller_address,
              minBid: BigInt(item.external_marketplace_price || 0),
              highestBid: 0n, // Not stored in view
              highestBidder: '',
              endTime: 0n, // Not stored in view
              active: true,
              isPrivate: false,
              metadata: {
                name: item.name,
                description: item.description,
                image: item.image_url,
                attributes: item.attributes,
              },
            });
          }
        }

        console.log(`✅ Found ${foundListings.length} user listings and ${foundAuctions.length} user auctions`);
      } catch (error) {
        console.error('Error fetching user marketplace listings:', error);
      }

      return { listings: foundListings, auctions: foundAuctions };
    },
    enabled: !!walletAddress,
  });

  return {
    listings: queryData?.listings || [],
    auctions: queryData?.auctions || [],
    loading: isLoading,
    refetch,
  };
};

