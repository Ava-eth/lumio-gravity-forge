/**
 * useTokenList — React hook for token discovery + search
 *
 * Auto-fetches available tokens for the current chain.
 * Provides search, import-by-address, and popular token functionality.
 */

import { useState, useEffect, useMemo, useCallback } from 'react';
import { useAccount, useBalance } from 'wagmi';
import {
  getTokensForChain,
  searchTokens as searchTokensFn,
  importTokenByAddress,
  getPopularTokenSymbols,
  type DiscoveredToken,
} from '@/services/tokenDiscovery';
import { gravityChain, baseChain } from '@/config/chains';

export function useTokenList() {
  const { chain } = useAccount();
  const chainId = chain?.id ?? gravityChain.id;

  const [allTokens, setAllTokens] = useState<DiscoveredToken[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [isImporting, setIsImporting] = useState(false);

  // Fetch tokens when chain changes
  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);

    getTokensForChain(chainId).then((tokens) => {
      if (!cancelled) {
        setAllTokens(tokens);
        setIsLoading(false);
      }
    }).catch(() => {
      if (!cancelled) setIsLoading(false);
    });

    return () => { cancelled = true; };
  }, [chainId]);

  // Filter tokens by search
  const filteredTokens = useMemo(() => {
    return searchTokensFn(allTokens, searchQuery);
  }, [allTokens, searchQuery]);

  // Popular token symbols
  const popularSymbols = useMemo(() => getPopularTokenSymbols(chainId), [chainId]);

  // Popular tokens (resolved from symbols)
  const popularTokens = useMemo(() => {
    return popularSymbols
      .map(sym => allTokens.find(t => t.symbol === sym))
      .filter(Boolean) as DiscoveredToken[];
  }, [popularSymbols, allTokens]);

  // Import a custom token by address
  const importToken = useCallback(async (address: string) => {
    setIsImporting(true);
    try {
      const token = await importTokenByAddress(chainId, address);
      if (token) {
        setAllTokens(prev => {
          const exists = prev.some(
            t => t.address.toLowerCase() === token.address.toLowerCase() && t.chainId === token.chainId
          );
          return exists ? prev : [...prev, token];
        });
      }
      return token;
    } finally {
      setIsImporting(false);
    }
  }, [chainId]);

  // Find token by address
  const findToken = useCallback((address: string | null) => {
    if (!address) return allTokens.find(t => t.isNative && t.chainId === chainId);
    return allTokens.find(
      t => t.address.toLowerCase() === address.toLowerCase() && t.chainId === chainId
    );
  }, [allTokens, chainId]);

  // Get native token
  const nativeToken = useMemo(() => {
    return allTokens.find(t => t.isNative && t.chainId === chainId) ?? null;
  }, [allTokens, chainId]);

  return {
    /** All tokens for current chain */
    allTokens,
    /** Tokens filtered by search query */
    filteredTokens,
    /** Popular tokens for quick-select */
    popularTokens,
    /** Native token (ETH/G) */
    nativeToken,
    /** Whether initial fetch is loading */
    isLoading,
    /** Whether a custom import is in progress */
    isImporting,
    /** Current search query */
    searchQuery,
    /** Set search query */
    setSearchQuery,
    /** Import a token by contract address */
    importToken,
    /** Find a token by address */
    findToken,
    /** Current chain ID */
    chainId,
  };
}

/**
 * useTokenBalance — Get balance of a specific discovered token
 */
export function useTokenBalance(token: DiscoveredToken | null, address?: `0x${string}`) {
  const { data: nativeBalance } = useBalance({
    address,
    query: { enabled: !!address && !!token?.isNative },
  });

  const { data: tokenBalance } = useBalance({
    address,
    token: (token?.address && !token?.isNative ? token.address : undefined) as `0x${string}` | undefined,
    query: { enabled: !!address && !!token?.address && !token?.isNative },
  });

  const balance = token?.isNative ? nativeBalance : tokenBalance;

  return {
    formatted: balance?.formatted ?? '0',
    value: balance?.value ?? BigInt(0),
    decimals: balance?.decimals ?? token?.decimals ?? 18,
    symbol: balance?.symbol ?? token?.symbol ?? '',
  };
}
