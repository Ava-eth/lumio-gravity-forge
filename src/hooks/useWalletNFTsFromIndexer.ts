import { useState, useEffect, useCallback } from "react";
import { nftIndexerService, type IndexerNFT } from "@/services/nft-indexer";

interface NFT {
  contractAddress: string;
  tokenId: string;
  name?: string;
  image?: string;
  collectionName?: string;
  standard: "ERC721" | "ERC1155";
  balance?: string;
}

interface PaginatedResult {
  nfts: NFT[];
  hasMore: boolean;
  totalDiscovered: number;
  loading: boolean;
  error: string | null;
  loadNextPage: () => void;
  loadPreviousPage: () => void;
  goToPage: (page: number) => void;
  currentPage: number;
  totalPages: number;
  refreshData: () => void;
}

const ITEMS_PER_PAGE = 12;

/**
 * Hook to fetch wallet NFTs from the Indexer API
 * Replaces blockchain scanning with fast API calls
 */
export function useWalletNFTsFromIndexer(
  walletAddress: `0x${string}` | undefined
): PaginatedResult {
  const [nfts, setNfts] = useState<NFT[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalNFTs, setTotalNFTs] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [hasMore, setHasMore] = useState(false);

  // Convert indexer NFT format to our internal format
  const convertIndexerNFT = useCallback((indexerNFT: IndexerNFT): NFT => {
    return {
      contractAddress: indexerNFT.collection_address,
      tokenId: indexerNFT.token_id,
      name: indexerNFT.name || `${indexerNFT.collection_name || 'NFT'} #${indexerNFT.token_id}`,
      image: nftIndexerService.normalizeImageUrl(indexerNFT.image_url),
      collectionName: indexerNFT.collection_name || undefined,
      standard: indexerNFT.contract_type,
      balance: indexerNFT.contract_type === 'ERC1155' ? '1' : undefined,
    };
  }, []);

  const fetchNFTs = useCallback(async (page: number) => {
    if (!walletAddress) {
      setNfts([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      console.log(`🔍 Fetching NFTs from indexer for wallet ${walletAddress} (page ${page})`);
      
      const response = await nftIndexerService.getWalletNFTs(
        walletAddress,
        page,
        ITEMS_PER_PAGE
      );

      if (!response.success) {
        throw new Error(response.error || 'Failed to fetch NFTs from indexer');
      }

      // Filter out spam/invalid collections
      const validNFTs = response.data.nfts.filter(nft => 
        nftIndexerService.isValidCollection(nft.collection_name)
      );

      const convertedNFTs = validNFTs.map(convertIndexerNFT);
      
      setNfts(convertedNFTs);
      setTotalNFTs(response.data.pagination.total);
      setTotalPages(response.data.pagination.total_pages);
      setHasMore(response.data.pagination.has_more);
      setCurrentPage(response.data.pagination.page);

      console.log(`✅ Loaded ${convertedNFTs.length} NFTs (page ${page}/${response.data.pagination.total_pages})`);
      console.log(`📊 Total: ${response.data.pagination.total} NFTs, cached at: ${response.cached_at}`);
    } catch (err: any) {
      console.error('❌ Error fetching NFTs from indexer:', err);
      
      // Set user-friendly error message
      let errorMessage = 'Failed to load NFTs';
      if (err.message) {
        if (err.message.includes('connect') || err.message.includes('fetch')) {
          errorMessage = 'Unable to connect to NFT indexer. The service may be temporarily unavailable.';
        } else if (err.message.includes('Rate limit')) {
          errorMessage = 'Too many requests. Please wait a moment and try again.';
        } else if (err.message.includes('No NFTs found')) {
          errorMessage = 'No NFTs found in this wallet';
          setNfts([]);
          setTotalNFTs(0);
          setTotalPages(0);
          setHasMore(false);
        } else {
          errorMessage = err.message;
        }
      }
      
      setError(errorMessage);
      
      // Only clear NFTs if it's not a "no NFTs found" error
      if (!err.message?.includes('No NFTs found')) {
        setNfts([]);
      }
    } finally {
      setLoading(false);
    }
  }, [walletAddress, convertIndexerNFT]);

  // Initial load
  useEffect(() => {
    fetchNFTs(currentPage);
  }, [fetchNFTs, currentPage]);

  const loadNextPage = useCallback(() => {
    if (hasMore && currentPage < totalPages) {
      setCurrentPage(prev => prev + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [hasMore, currentPage, totalPages]);

  const loadPreviousPage = useCallback(() => {
    if (currentPage > 1) {
      setCurrentPage(prev => prev - 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [currentPage]);

  const goToPage = useCallback((page: number) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [totalPages]);

  const refreshData = useCallback(() => {
    fetchNFTs(currentPage);
  }, [fetchNFTs, currentPage]);

  return {
    nfts,
    hasMore,
    totalDiscovered: totalNFTs,
    loading,
    error,
    loadNextPage,
    loadPreviousPage,
    goToPage,
    currentPage,
    totalPages,
    refreshData,
  };
}
