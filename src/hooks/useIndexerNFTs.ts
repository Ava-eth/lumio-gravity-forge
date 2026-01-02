import { useQuery } from '@tanstack/react-query';

const INDEXER_BASE_URL = 'https://lumio-nft-api.possibleorieke.workers.dev/v1';

export interface IndexerNFT {
  id: string;
  collection_address: string;
  collection_name: string;
  collection_symbol: string;
  contract_type: 'ERC721' | 'ERC1155';
  token_id: string;
  owner_address: string;
  name: string | null;
  description: string | null;
  image_url: string | null;
  attributes: any;
  token_uri: string;
  last_transfer: {
    block_number: string;
    timestamp: string;
  };
  // Rarity data (optional - only present if collection has rarity calculated)
  rarity_score?: number | null;
  rarity_rank?: number | null;
  // Additional metadata fields
  external_url?: string | null;
  animation_url?: string | null;
}

interface WalletNFTsResponse {
  owner: string;
  nfts: IndexerNFT[];
  total: number;
  lastUpdated: string;
}

interface CollectionNFTsResponse {
  collection: string;
  nfts: IndexerNFT[];
  total: number;
  lastUpdated: string;
}

export function useIndexerNFTs(
  walletAddress: string | undefined, 
  options?: { page?: number; limit?: number; enabled?: boolean }
) {
  const page = options?.page || 1;
  const limit = options?.limit || 50;
  
  return useQuery({
    queryKey: ['indexer-nfts', walletAddress?.toLowerCase(), page, limit],
    queryFn: async () => {
      if (!walletAddress) return { nfts: [], pagination: null };

      const response = await fetch(
        `${INDEXER_BASE_URL}/wallet/${walletAddress}?page=${page}&limit=${limit}`
      );

      if (!response.ok) {
        throw new Error('Failed to fetch NFTs from indexer');
      }

      const apiResult = await response.json();
      
      // Handle new API structure: { success: true, data: { nfts, pagination } }
      const result: WalletNFTsResponse = apiResult.success ? apiResult.data : apiResult;

      // Filter out spam/invalid collections
      const filteredNFTs = result.nfts.filter(
        nft => nft.collection_name !== 'Invalid/Spam'
      );

      return {
        nfts: filteredNFTs,
        pagination: {
          page,
          limit,
          total: result.total,
          total_pages: Math.ceil(result.total / limit),
          has_more: filteredNFTs.length === limit,
        },
      };
    },
    enabled: options?.enabled !== false && !!walletAddress,
    staleTime: 3500000,
    refetchInterval: 3600000, // 1 hour
  });
}

export function useIndexerCollectionNFTs(
  collectionAddress: string | undefined,
  page = 1,
  limit = 50
) {
  return useQuery({
    queryKey: ['indexer-collection-nfts', collectionAddress?.toLowerCase(), page, limit],
    queryFn: async () => {
      if (!collectionAddress) return { nfts: [], pagination: null };

      const response = await fetch(
        `${INDEXER_BASE_URL}/collection/${collectionAddress}?page=${page}&limit=${limit}`
      );

      if (!response.ok) {
        throw new Error('Failed to fetch collection NFTs from indexer');
      }

      const result: CollectionNFTsResponse = await response.json();

      return {
        nfts: result.nfts,
        pagination: {
          page,
          limit,
          total: result.total,
          total_pages: Math.ceil(result.total / limit),
          has_more: result.nfts.length === limit,
        },
      };
    },
    enabled: !!collectionAddress,
    staleTime: 3500000,
    refetchInterval: 3600000, // 1 hour
  });
}
