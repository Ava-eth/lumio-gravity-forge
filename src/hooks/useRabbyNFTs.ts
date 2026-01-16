import { useQuery } from '@tanstack/react-query';

const RABBY_API = 'https://api.rabby.io/v1';

/**
 * Rabby NFT data structure
 */
export interface RabbyNFT {
  id: string;
  contract_id: string;
  inner_id: string;
  chain: string;
  name: string;
  description: string | null;
  content_type: string | null;
  content: string; // Image URL from static.debank.com
  thumbnail_url: string;
  total_supply: number;
  detail_url: string | null;
  attributes: Array<{
    trait_type: string;
    value: string | number;
    display_type?: string;
  }>;
  collection_id: string;
  is_core: boolean;
  credit_score: number;
  collection_name: string;
  contract_name: string;
  is_erc721: boolean;
  amount: number;
}

export interface RabbyCollection {
  id: string; // Contract address
  chain: string;
  name: string;
  description: string | null;
  logo_url: string;
  is_verified: boolean | null;
  credit_score: number | null;
  is_suspicious: boolean | null;
  is_scam: boolean;
  is_core: boolean | null;
  floor_price: number;
  nft_list: RabbyNFT[];
  is_hidden: boolean;
  is_tradable: boolean;
}

/**
 * Normalized NFT structure for consistency with existing hooks
 */
export interface NormalizedRabbyNFT {
  token_id: string;
  collection_address: string;
  collection_name: string;
  name: string;
  description: string | null;
  image_url: string;
  thumbnail_url: string;
  attributes: any[];
  owner_address: string;
  // Rabby-specific metadata
  rabby_id: string;
  is_scam: boolean;
  credit_score: number;
  source: 'rabby';
}

/**
 * Normalize Rabby NFT to our standard format
 */
function normalizeRabbyNFT(nft: RabbyNFT, collection: RabbyCollection, ownerAddress: string): NormalizedRabbyNFT {
  return {
    token_id: nft.inner_id,
    collection_address: nft.contract_id.toLowerCase(),
    collection_name: collection.name || nft.collection_name || 'Unknown Collection',
    name: nft.name || `#${nft.inner_id}`,
    description: nft.description,
    image_url: nft.content || nft.thumbnail_url || '',
    thumbnail_url: nft.thumbnail_url || nft.content || '',
    attributes: nft.attributes || [],
    owner_address: ownerAddress.toLowerCase(),
    rabby_id: nft.id,
    is_scam: collection.is_scam,
    credit_score: nft.credit_score || collection.credit_score || 0,
    source: 'rabby',
  };
}

/**
 * Fetch all NFTs owned by a wallet from Rabby API
 * Returns collections with their NFTs, filtered to exclude scams
 */
export async function fetchRabbyNFTs(
  walletAddress: string,
  options: { includeScams?: boolean; chainId?: string } = {}
): Promise<{ collections: RabbyCollection[]; nfts: NormalizedRabbyNFT[] }> {
  const { includeScams = false, chainId = 'gravity' } = options;
  
  const url = `${RABBY_API}/user/collection_list?id=${walletAddress.toLowerCase()}&chain_id=${chainId}&is_all=true`;
  
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Rabby API error: ${response.status} ${response.statusText}`);
  }
  
  const collections: RabbyCollection[] = await response.json();
  
  // Filter out scams unless explicitly requested
  const filteredCollections = includeScams 
    ? collections 
    : collections.filter(c => !c.is_scam);
  
  // Flatten all NFTs and normalize them
  const nfts: NormalizedRabbyNFT[] = [];
  for (const collection of filteredCollections) {
    for (const nft of collection.nft_list) {
      nfts.push(normalizeRabbyNFT(nft, collection, walletAddress));
    }
  }
  
  return { collections: filteredCollections, nfts };
}

/**
 * Hook to fetch wallet NFTs from Rabby API
 */
export function useRabbyWalletNFTs(
  walletAddress: string | undefined,
  options: { includeScams?: boolean; enabled?: boolean } = {}
) {
  const { includeScams = false, enabled = true } = options;
  
  return useQuery({
    queryKey: ['rabby-nfts', walletAddress?.toLowerCase(), includeScams],
    queryFn: async () => {
      if (!walletAddress) return { collections: [], nfts: [] };
      return fetchRabbyNFTs(walletAddress, { includeScams });
    },
    enabled: enabled && !!walletAddress,
    staleTime: 60_000, // 1 minute
    gcTime: 5 * 60 * 1000, // 5 minutes cache
  });
}

/**
 * Hook to fetch just the NFT list (simplified interface)
 */
export function useRabbyNFTList(walletAddress: string | undefined) {
  const { data, isLoading, error, refetch } = useRabbyWalletNFTs(walletAddress);
  
  return {
    nfts: data?.nfts || [],
    collections: data?.collections || [],
    isLoading,
    error,
    refetch,
    // Stats
    totalNFTs: data?.nfts?.length || 0,
    totalCollections: data?.collections?.length || 0,
    nftsWithImages: data?.nfts?.filter(n => n.image_url)?.length || 0,
  };
}
