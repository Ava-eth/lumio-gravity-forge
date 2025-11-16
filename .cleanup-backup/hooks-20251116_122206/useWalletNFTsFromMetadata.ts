import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface WalletNFTFromMetadata {
  id: string;
  collection_address: string;
  token_id: number;
  owner_address: string;
  name: string;
  description: string;
  image: string; // Normalized from image_url
  image_url: string;
  metadata_uri: string;
  attributes: any[];
  is_listed: boolean;
  price: number;
  last_synced_at: string;
  contract_address: string; // Alias for collection_address
}

/**
 * Fetches NFTs owned by a wallet from the nft_metadata table (primary source)
 * This table contains real blockchain data synced via edge functions
 */
export function useWalletNFTsFromMetadata(walletAddress?: string) {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['wallet-nfts-metadata', walletAddress?.toLowerCase()],
    queryFn: async () => {
      if (!walletAddress) return [];

      const { data: nfts, error } = await supabase
        .from('nft_metadata')
        .select('*')
        .eq('owner_address', walletAddress.toLowerCase())
        .eq('is_listed', false) // Explicitly filter out listed NFTs
        .order('last_synced_at', { ascending: false });

      if (error) throw error;

      // Normalize data structure
      return (nfts || []).map((nft): WalletNFTFromMetadata => ({
        id: nft.id,
        collection_address: nft.collection_address,
        token_id: nft.token_id,
        owner_address: nft.owner_address,
        name: nft.name || `NFT #${nft.token_id}`,
        description: nft.description || '',
        image: nft.image_url || '', // Normalized field
        image_url: nft.image_url || '',
        metadata_uri: nft.metadata_uri || '',
        attributes: Array.isArray(nft.attributes) ? nft.attributes : [],
        is_listed: nft.is_listed || false,
        price: nft.price || 0,
        last_synced_at: nft.last_synced_at,
        contract_address: nft.collection_address, // Alias
      }));
    },
    enabled: !!walletAddress,
    // Optimized caching: 30 seconds cache, but can be invalidated manually
    staleTime: 30000, // Consider data fresh for 30 seconds
    gcTime: 300000, // Keep in cache for 5 minutes after unmount
    refetchOnWindowFocus: false, // Don't refetch when user switches tabs
    refetchOnMount: true, // Refetch when component mounts
  });

  return {
    nfts: data || [],
    isLoading,
    error,
    refetch,
  };
}
