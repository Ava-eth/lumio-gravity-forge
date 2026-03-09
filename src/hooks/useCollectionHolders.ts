/**
 * useCollectionHolders — Aggregates holder data from the NFT API
 * which returns owner_address per token (no CORS issues).
 */

import { useState, useEffect } from 'react';

const NFT_API_BASE = 'https://lumio-nft-api.possibleorieke.workers.dev/v1';

export interface TokenInfo {
  tokenId: string;
  tokenUri: string;
  image: string;
}

export interface CollectionHolder {
  address: string;
  tokenIds: string[];
  tokens: TokenInfo[];
  value: number; // number of tokens held
}

interface HoldersState {
  holders: CollectionHolder[];
  isLoading: boolean;
  totalHolders: number;
}

export function useCollectionHolders(collectionAddress: string | undefined) {
  const [state, setState] = useState<HoldersState>({
    holders: [],
    isLoading: false,
    totalHolders: 0,
  });

  useEffect(() => {
    if (!collectionAddress) return;
    let cancelled = false;

    setState({ holders: [], isLoading: true, totalHolders: 0 });

    // Fetch all pages from the NFT API to get every token's owner
    async function fetchAllHolders() {
      const holderMap = new Map<string, TokenInfo[]>(); // address -> tokens
      let page = 1;
      const limit = 50;
      let hasMore = true;

      try {
        while (hasMore && !cancelled) {
          const res = await fetch(
            `${NFT_API_BASE}/collection/${collectionAddress}/nfts?page=${page}&limit=${limit}`
          );
          const json = await res.json();

          if (!json.success || !json.data?.nfts?.length) break;

          for (const nft of json.data.nfts) {
            const owner = nft.owner_address?.toLowerCase();
            if (!owner) continue;
            const existing = holderMap.get(owner) || [];
            existing.push({ tokenId: nft.token_id, tokenUri: nft.metadata_uri || nft.image || '', image: nft.image || '' });
            holderMap.set(owner, existing);
          }

          hasMore = json.data.pagination?.has_more ?? false;
          page++;
        }

        if (cancelled) return;

        // Convert map to sorted array (most held first)
        const holders: CollectionHolder[] = Array.from(holderMap.entries())
          .map(([address, tokens]) => ({
            address,
            tokenIds: tokens.map(t => t.tokenId),
            tokens,
            value: tokens.length,
          }))
          .sort((a, b) => b.value - a.value);

        setState({
          holders,
          isLoading: false,
          totalHolders: holders.length,
        });
      } catch {
        if (!cancelled) setState((s) => ({ ...s, isLoading: false }));
      }
    }

    fetchAllHolders();
    return () => { cancelled = true; };
  }, [collectionAddress]);

  return state;
}
