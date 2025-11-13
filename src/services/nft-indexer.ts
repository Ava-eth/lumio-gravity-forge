/**
 * LUMIO NFT Indexer API Service
 * 
 * Provides methods to interact with the NFT indexer API for fetching
 * NFT data from Gravity Chain without scanning the blockchain.
 * 
 * API Documentation: /LUMIO_NFT_Indexer_API_Documentation.md
 * Base URL: https://web-production-1b98e.up.railway.app/api/v1
 */

const INDEXER_BASE_URL = 'https://web-production-1b98e.up.railway.app/api/v1';

// Rate limit: 100 requests per minute per IP
const RATE_LIMIT_DELAY = 600; // ms between requests (100 req/min = 600ms)

interface IndexerNFT {
  id: string;
  collection_address: string;
  collection_name: string | null;
  collection_symbol: string | null;
  contract_type: 'ERC721' | 'ERC1155';
  token_id: string;
  owner_address: string;
  name: string | null;
  description: string | null;
  image_url: string | null;
  attributes: any | null;
  token_uri: string;
  last_transfer: {
    block_number: string;
    timestamp: string;
  };
}

interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
  has_more: boolean;
}

interface WalletNFTsResponse {
  success: boolean;
  data: {
    nfts: IndexerNFT[];
    pagination: PaginationInfo;
  };
  cached_at: string;
  error?: string;
}

interface CollectionResponse {
  success: boolean;
  data: {
    collection: {
      id: string;
      contract_address: string;
      name: string | null;
      symbol: string | null;
      contract_type: 'ERC721' | 'ERC1155';
      total_supply: number;
      owner_address: string | null;
      base_uri: string | null;
      is_verified: boolean;
      nft_count: number;
      unique_holders: number;
      created_at: string;
      updated_at: string;
    };
  };
  cached_at?: string;
  error?: string;
}

interface CollectionsListResponse {
  success: boolean;
  data: {
    collections: Array<{
      id: string;
      contract_address: string;
      name: string | null;
      symbol: string | null;
      contract_type: 'ERC721' | 'ERC1155';
      total_supply: number;
      is_verified: boolean;
      nft_count: number;
      unique_holders: number;
      floor_price: string | null;
      created_at: string;
    }>;
    pagination: PaginationInfo;
  };
  cached_at?: string;
  error?: string;
}

interface NFTDetailsResponse {
  success: boolean;
  data: {
    nft: IndexerNFT;
  };
  cached_at?: string;
  error?: string;
}

interface TransferHistoryResponse {
  success: boolean;
  data: {
    transfers: Array<{
      id: string;
      from_address: string;
      to_address: string;
      transaction_hash: string;
      block_number: number;
      timestamp: string;
    }>;
    pagination: PaginationInfo;
  };
  cached_at?: string;
  error?: string;
}

interface IndexerStatusResponse {
  success: boolean;
  data: {
    is_syncing: boolean;
    last_indexed_block: number;
    current_chain_block: number;
    blocks_behind: number;
    total_collections: number;
    total_nfts: number;
    unique_holders: number;
    last_updated: string;
  };
  cached_at?: string;
  error?: string;
}

class NFTIndexerService {
  private baseUrl: string;
  private lastRequestTime: number = 0;

  constructor(baseUrl: string = INDEXER_BASE_URL) {
    this.baseUrl = baseUrl;
  }

  /**
   * Rate limiting helper - ensures we don't exceed 100 req/min
   */
  private async rateLimit(): Promise<void> {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;
    
    if (timeSinceLastRequest < RATE_LIMIT_DELAY) {
      const delay = RATE_LIMIT_DELAY - timeSinceLastRequest;
      await new Promise(resolve => setTimeout(resolve, delay));
    }
    
    this.lastRequestTime = Date.now();
  }

  /**
   * Generic fetch wrapper with error handling
   */
  private async fetchWithErrorHandling<T>(url: string): Promise<T> {
    await this.rateLimit();

    try {
      console.log(`🔍 Fetching from indexer: ${url}`);
      
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
        },
      });
      
      console.log(`📡 Response status: ${response.status} ${response.statusText}`);
      
      if (!response.ok) {
        if (response.status === 429) {
          throw new Error('Rate limit exceeded. Please try again in a moment.');
        }
        if (response.status === 404) {
          throw new Error('No NFTs found for this wallet');
        }
        if (response.status >= 500) {
          throw new Error('Indexer service is temporarily unavailable. Please try again later.');
        }
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      console.log(`✅ Indexer response:`, data);
      
      if (!data.success) {
        throw new Error(data.error || 'API request failed');
      }

      return data as T;
    } catch (error: any) {
      console.error(`❌ Indexer API Error (${url}):`, error);
      
      // Provide more user-friendly error messages
      if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
        throw new Error('Unable to connect to NFT indexer. Please check your internet connection.');
      }
      
      throw error;
    }
  }

  /**
   * Get all NFTs owned by a wallet address
   * 
   * @param address - Ethereum wallet address
   * @param page - Page number (default: 1)
   * @param limit - Items per page (default: 12, max: 100)
   */
  async getWalletNFTs(
    address: string,
    page: number = 1,
    limit: number = 12
  ): Promise<WalletNFTsResponse> {
    const url = `${this.baseUrl}/nfts/wallet/${address.toLowerCase()}?page=${page}&limit=${limit}`;
    return this.fetchWithErrorHandling<WalletNFTsResponse>(url);
  }

  /**
   * Get details for a specific NFT
   * 
   * @param collectionAddress - NFT collection contract address
   * @param tokenId - Token ID within the collection
   */
  async getNFTDetails(
    collectionAddress: string,
    tokenId: string
  ): Promise<NFTDetailsResponse> {
    const url = `${this.baseUrl}/nfts/${collectionAddress.toLowerCase()}/${tokenId}`;
    return this.fetchWithErrorHandling<NFTDetailsResponse>(url);
  }

  /**
   * Get all NFTs from a specific collection
   * 
   * @param collectionAddress - NFT collection contract address
   * @param page - Page number (default: 1)
   * @param limit - Items per page (default: 12, max: 100)
   */
  async getCollectionNFTs(
    collectionAddress: string,
    page: number = 1,
    limit: number = 12
  ): Promise<WalletNFTsResponse> {
    const url = `${this.baseUrl}/nfts/collection/${collectionAddress.toLowerCase()}?page=${page}&limit=${limit}`;
    return this.fetchWithErrorHandling<WalletNFTsResponse>(url);
  }

  /**
   * Get list of all collections with optional filtering
   * 
   * @param options - Query options for filtering and pagination
   */
  async getCollections(options: {
    page?: number;
    limit?: number;
    search?: string;
    contractType?: 'ERC721' | 'ERC1155';
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  } = {}): Promise<CollectionsListResponse> {
    const params = new URLSearchParams();
    
    if (options.page) params.append('page', options.page.toString());
    if (options.limit) params.append('limit', options.limit.toString());
    if (options.search) params.append('search', options.search);
    if (options.contractType) params.append('contractType', options.contractType);
    if (options.sortBy) params.append('sortBy', options.sortBy);
    if (options.sortOrder) params.append('sortOrder', options.sortOrder);

    const url = `${this.baseUrl}/collections?${params.toString()}`;
    return this.fetchWithErrorHandling<CollectionsListResponse>(url);
  }

  /**
   * Get detailed information about a specific collection
   * 
   * @param collectionAddress - NFT collection contract address
   */
  async getCollectionDetails(collectionAddress: string): Promise<CollectionResponse> {
    const url = `${this.baseUrl}/collections/${collectionAddress.toLowerCase()}`;
    return this.fetchWithErrorHandling<CollectionResponse>(url);
  }

  /**
   * Get transfer history for a specific NFT
   * 
   * @param collectionAddress - NFT collection contract address
   * @param tokenId - Token ID
   * @param page - Page number (default: 1)
   * @param limit - Items per page (default: 20, max: 100)
   */
  async getNFTTransferHistory(
    collectionAddress: string,
    tokenId: string,
    page: number = 1,
    limit: number = 20
  ): Promise<TransferHistoryResponse> {
    const url = `${this.baseUrl}/nfts/${collectionAddress.toLowerCase()}/${tokenId}/history?page=${page}&limit=${limit}`;
    return this.fetchWithErrorHandling<TransferHistoryResponse>(url);
  }

  /**
   * Get current indexer synchronization status
   */
  async getIndexerStatus(): Promise<IndexerStatusResponse> {
    const url = `${this.baseUrl}/status`;
    return this.fetchWithErrorHandling<IndexerStatusResponse>(url);
  }

  /**
   * Health check - test if the indexer API is accessible
   */
  async healthCheck(): Promise<boolean> {
    try {
      await this.getIndexerStatus();
      return true;
    } catch (error) {
      console.error('Indexer health check failed:', error);
      return false;
    }
  }

  /**
   * Helper: Filter out spam/invalid collections
   */
  isValidCollection(collectionName: string | null): boolean {
    return collectionName !== 'Invalid/Spam' && collectionName !== null;
  }

  /**
   * Helper: Convert indexer image URLs to proper format
   */
  normalizeImageUrl(imageUrl: string | null): string | null {
    if (!imageUrl) return null;
    
    // Convert IPFS URLs to gateway URLs
    if (imageUrl.startsWith('ipfs://')) {
      return imageUrl.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/');
    }
    
    return imageUrl;
  }
}

// Export singleton instance
export const nftIndexerService = new NFTIndexerService();

// Export types for use in components/hooks
export type {
  IndexerNFT,
  PaginationInfo,
  WalletNFTsResponse,
  CollectionResponse,
  CollectionsListResponse,
  NFTDetailsResponse,
  TransferHistoryResponse,
  IndexerStatusResponse,
};
