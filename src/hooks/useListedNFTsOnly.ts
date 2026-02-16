import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useLumioCollectionMarketplaceItems } from './useLumioMarketplaceItems';
import { useExternalCollectionMarketplaceItems } from './useExternalMarketplaceItems';
import { useMemo } from 'react';

const DEBUG = import.meta.env.DEV && false;

export interface ListedNFT {
  token_id: string | number;
  name: string | null;
  image_url: string | null;
  collection_address: string;
  owner_address: string | null;
  price: string | number;
  listing_price: string;
  listingPrice?: string; // Add alias for compatibility
  is_active: boolean;
  hasActiveListing?: boolean; // Add for NFTMarketplaceCard compatibility
  seller_address: string;
  seller?: string; // Add alias
  list_id?: number | null;
  marketplace_contract?: string;
  isLumioListing: boolean;
  attributes?: any[];
  externalListing?: any; // Add for external marketplace compatibility
}

/**
 * Optimized hook to fetch ONLY listed NFTs from a collection
 * Much faster than loading all NFTs then filtering
 * Perfect for "Only Listed" filter in collection pages
 */
export function useListedNFTsOnly(
  collectionAddress: string | undefined,
  isLumioCollection: boolean = false
) {
  // Get Lumio marketplace listings
  // Always query - let the data show if there are listings
  const { data: lumioListings = [], isLoading: lumioLoading } = useLumioCollectionMarketplaceItems(
    collectionAddress || ''
  );

  // Get external marketplace listings
  // Always query - let the data show if there are listings
  const { data: externalListings = [], isLoading: externalLoading } = useExternalCollectionMarketplaceItems(
    collectionAddress
  );

  DEBUG && console.log('📊 useListedNFTsOnly:', {
    collectionAddress,
    isLumioCollection,
    lumioListings: lumioListings.length,
    externalListings: externalListings.length,
    loading: { lumioLoading, externalLoading }
  });

  // Fetch NFT metadata for listed items from nft_metadata table
  const tokenIds = useMemo(() => {
    const lumioIds = lumioListings.map(l => String(l.token_id));
    const externalIds = externalListings.map(l => String(l.token_id));
    return [...lumioIds, ...externalIds];
  }, [lumioListings, externalListings]);

  const { data: nftMetadata = [], isLoading: metadataLoading } = useQuery({
    queryKey: ['listed-nfts-metadata', collectionAddress, tokenIds.join(',')],
    queryFn: async () => {
      if (!collectionAddress || tokenIds.length === 0) return [];

      DEBUG && console.log('🔍 Fetching metadata for', tokenIds.length, 'listed NFTs');

      const { data, error } = await supabase
        .from('nft_metadata')
        .select('token_id, name, image_url, collection_address, owner_address, attributes')
        .eq('collection_address', collectionAddress.toLowerCase())
        .in('token_id', tokenIds.map(id => parseInt(id)));

      if (error) {
        console.error('Error fetching listed NFT metadata:', error);
        return [];
      }

      return data || [];
    },
    enabled: !!collectionAddress && tokenIds.length > 0,
    staleTime: 30000, // 30 seconds
  });

  // Merge metadata with listing data
  const listedNFTs: ListedNFT[] = useMemo(() => {
    if (!collectionAddress) return [];

    const metadataMap = new Map(
      nftMetadata.map(nft => [String(nft.token_id), nft])
    );

    const nfts: ListedNFT[] = [];

    // Add Lumio listings
    lumioListings.forEach(listing => {
      const metadata = metadataMap.get(String(listing.token_id));
      if (!metadata) return; // Skip if no metadata found

      nfts.push({
        token_id: listing.token_id,
        name: metadata.name || `#${listing.token_id}`,
        image_url: metadata.image_url,
        collection_address: collectionAddress,
        owner_address: metadata.owner_address,
        price: listing.price,
        listing_price: String(listing.price),
        listingPrice: String(listing.price), // Alias for compatibility
        is_active: listing.is_active,
        hasActiveListing: listing.is_active, // For NFTMarketplaceCard
        seller_address: listing.seller_wallet_address,
        seller: listing.seller_wallet_address, // Alias
        isLumioListing: true,
        attributes: metadata.attributes as any[],
      });
    });

    // Add external listings
    externalListings.forEach(listing => {
      const metadata = metadataMap.get(String(listing.token_id));
      if (!metadata) return; // Skip if no metadata found

      nfts.push({
        token_id: listing.token_id,
        name: metadata.name || `#${listing.token_id}`,
        image_url: metadata.image_url,
        collection_address: collectionAddress,
        owner_address: metadata.owner_address,
        price: listing.price,
        listing_price: String(listing.price),
        listingPrice: String(listing.price), // Alias for compatibility
        is_active: listing.is_active,
        hasActiveListing: listing.is_active, // For NFTMarketplaceCard
        seller_address: listing.seller_address,
        seller: listing.seller_address, // Alias
        list_id: listing.list_id ?? undefined,
        marketplace_contract: listing.marketplace_contract ?? undefined,
        isLumioListing: false,
        attributes: metadata.attributes as any[],
        externalListing: { // Add external listing object
          list_id: listing.list_id,
          seller_address: listing.seller_address,
          price: listing.price,
          marketplace_contract: listing.marketplace_contract,
          is_active: listing.is_active,
        },
      });
    });

    // Sort by price ascending
    return nfts.sort((a, b) => {
      const priceA = typeof a.price === 'string' ? parseFloat(a.price) : Number(a.price);
      const priceB = typeof b.price === 'string' ? parseFloat(b.price) : Number(b.price);
      return priceA - priceB;
    });
  }, [nftMetadata, lumioListings, externalListings, collectionAddress]);

  const isLoading = lumioLoading || externalLoading || metadataLoading;

  DEBUG && !isLoading && console.log('✅ Listed NFTs loaded:', listedNFTs.length);

  return {
    data: listedNFTs,
    isLoading,
    count: listedNFTs.length,
  };
}
