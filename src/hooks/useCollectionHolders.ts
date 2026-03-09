/**
 * useCollectionHolders — Fetches holder data from Gravity Explorer API
 */

import { useState, useEffect, useCallback } from 'react';

const EXPLORER_BASE = 'https://explorer.gravity.xyz/api/v2';

export interface CollectionHolder {
  address: string;
  ensName: string | null;
  isContract: boolean;
  contractName: string | null;
  value: number; // number of tokens held
}

interface HoldersState {
  holders: CollectionHolder[];
  isLoading: boolean;
  hasMore: boolean;
  totalHolders: number;
}

export function useCollectionHolders(collectionAddress: string | undefined) {
  const [state, setState] = useState<HoldersState>({
    holders: [],
    isLoading: false,
    hasMore: false,
    totalHolders: 0,
  });
  const [nextPageParams, setNextPageParams] = useState<Record<string, string> | null>(null);

  const parseHolders = (items: any[]): CollectionHolder[] =>
    items.map((item) => ({
      address: item.address?.hash || '',
      ensName: item.address?.ens_domain_name || null,
      isContract: item.address?.is_contract || false,
      contractName: item.address?.name || null,
      value: parseInt(item.value) || 0,
    }));

  // Initial fetch
  useEffect(() => {
    if (!collectionAddress) return;
    let cancelled = false;

    setState((s) => ({ ...s, isLoading: true, holders: [], hasMore: false }));
    setNextPageParams(null);

    fetch(`${EXPLORER_BASE}/tokens/${collectionAddress}/holders`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        const holders = parseHolders(data.items || []);
        const total = holders.reduce((sum, h) => sum + h.value, 0);
        setState({
          holders,
          isLoading: false,
          hasMore: !!data.next_page_params,
          totalHolders: total,
        });
        setNextPageParams(data.next_page_params || null);
      })
      .catch(() => {
        if (!cancelled) setState((s) => ({ ...s, isLoading: false }));
      });

    return () => { cancelled = true; };
  }, [collectionAddress]);

  const loadMore = useCallback(async () => {
    if (!collectionAddress || !nextPageParams || state.isLoading) return;

    setState((s) => ({ ...s, isLoading: true }));

    try {
      const params = new URLSearchParams(nextPageParams);
      const res = await fetch(`${EXPLORER_BASE}/tokens/${collectionAddress}/holders?${params}`);
      const data = await res.json();
      const newHolders = parseHolders(data.items || []);

      setState((s) => ({
        ...s,
        holders: [...s.holders, ...newHolders],
        isLoading: false,
        hasMore: !!data.next_page_params,
        totalHolders: s.totalHolders + newHolders.reduce((sum, h) => sum + h.value, 0),
      }));
      setNextPageParams(data.next_page_params || null);
    } catch {
      setState((s) => ({ ...s, isLoading: false }));
    }
  }, [collectionAddress, nextPageParams, state.isLoading]);

  return { ...state, loadMore };
}
