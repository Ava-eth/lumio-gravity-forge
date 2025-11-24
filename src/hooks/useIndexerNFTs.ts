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
}

interface IndexerResponse {
  success: boolean;
  data: {
    nfts: IndexerNFT[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      total_pages: number;
      has_more: boolean;
    };
  };
  cached_at: string;
}

export function useIndexerNFTs(walletAddress: string | undefined, page = 1, limit = 50) {
  return useQuery({
    queryKey: ['indexer-nfts', walletAddress?.toLowerCase(), page, limit],
    queryFn: async () => {
      if (!walletAddress) return { nfts: [], pagination: null };

      const response = await fetch(
        `${INDEXER_BASE_URL}/nfts/wallet/${walletAddress}?page=${page}&limit=${limit}`
      );

      if (!response.ok) {
        throw new Error('Failed to fetch NFTs from indexer');
      }

      const result: IndexerResponse = await response.json();

      if (!result.success) {
        throw new Error('Indexer returned error response');
      }

      // Filter out spam/invalid collections
      const filteredNFTs = result.data.nfts.filter(
        nft => nft.collection_name !== 'Invalid/Spam'
      );

      return {
        nfts: filteredNFTs,
        pagination: result.data.pagination,
      };
    },
    enabled: !!walletAddress,
    staleTime: 30000, // 30 seconds
    refetchInterval: 60000, // Refetch every 60 seconds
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
        `${INDEXER_BASE_URL}/nfts/collection/${collectionAddress}?page=${page}&limit=${limit}`
      );

      if (!response.ok) {
        throw new Error('Failed to fetch collection NFTs from indexer');
      }

      const result: IndexerResponse = await response.json();

      if (!result.success) {
        throw new Error('Indexer returned error response');
      }

      return {
        nfts: result.data.nfts,
        pagination: result.data.pagination,
      };
    },
    enabled: !!collectionAddress,
    staleTime: 30000,
    refetchInterval: 60000,
  });
}
