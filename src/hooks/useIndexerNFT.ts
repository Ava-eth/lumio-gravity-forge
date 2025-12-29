import { useQuery } from '@tanstack/react-query';
import { resolveUrl } from '@/lib/ipfs-resolver';

const DEBUG = import.meta.env.DEV && true; // Enable debugging temporarily
const INDEXER_BASE_URL = 'https://lumio-nft-api.possibleorieke.workers.dev/v1';

export interface IndexerNFT {
  token_id: string;
  name: string | null;
  description: string | null;
  image_url: string | null;
  owner_address: string;
  attributes: any[];
}

/**
 * Fetch single NFT from Indexer API (fast - no RPC calls)
 * Perfect for external collection NFT detail pages
 */
export function useIndexerNFT(collectionAddress: string | undefined, tokenId: string | undefined) {
  return useQuery({
    queryKey: ['indexer-nft', collectionAddress?.toLowerCase(), tokenId],
    queryFn: async () => {
      if (!collectionAddress || !tokenId) return null;

      const url = `${INDEXER_BASE_URL}/nft/${collectionAddress}/${tokenId}`;
      DEBUG && console.log(`🌐 Fetching NFT from Indexer API:`, url);

      const response = await fetch(url, {
        cache: 'no-cache',
      });

      if (!response.ok) {
        if (response.status === 404) return null;
        throw new Error(`Indexer API error: ${response.status}`);
      }

      const result = await response.json();
      const nft = result.success ? result.data : result;

      // Resolve image URL (handles IPFS, etc.)
      const resolvedImageUrl = resolveUrl(nft.image_url || nft.image);

      DEBUG && console.log(`✅ Indexer API NFT result:`, {
        raw_image: nft.image_url || nft.image,
        resolved_image: resolvedImageUrl,
        name: nft.name,
        token_id: nft.token_id
      });

      return {
        token_id: nft.token_id,
        name: nft.name,
        description: nft.description,
        image_url: resolvedImageUrl,
        owner_address: nft.owner_address,
        attributes: nft.attributes || [],
      } as IndexerNFT;
    },
    enabled: !!collectionAddress && !!tokenId,
    staleTime: 60 * 1000, // Cache for 1 minute
    retry: 1,
  });
}
