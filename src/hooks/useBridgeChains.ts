/**
 * useBridgeChains — React hook for dynamically loaded LI.FI chains
 *
 * Fetches all supported chains from LI.FI on mount, with a static fallback.
 * Gravity and Base are always pinned at the top.
 */

import { useState, useEffect } from 'react';
import {
  fetchBridgeChains,
  BRIDGE_CHAINS_FALLBACK,
  type BridgeChainInfo,
} from '@/services/bridgeApi';

export function useBridgeChains() {
  const [chains, setChains] = useState<BridgeChainInfo[]>(BRIDGE_CHAINS_FALLBACK);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    fetchBridgeChains()
      .then((data) => {
        if (!cancelled) setChains(data);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => { cancelled = true; };
  }, []);

  return { chains, isLoading };
}
