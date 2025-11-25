import { useMemo } from 'react';
import { useBlockchainCollectionStats } from './useBlockchainCollectionStats';
import { useExternalCollections } from './useExternalCollectionStats';

/**
 * Unified hook that combines:
 * 1. Lumio Factory collections (from useBlockchainCollectionStats)
 * 2. External Gravity collections (from Indexer API)
 * 
 * Returns a merged array with a `collection_type` field to distinguish them
 */
export function useAllCollectionStats() {
  const { data: lumioCollections, isLoading: lumioLoading, error: lumioError } = useBlockchainCollectionStats();
  const { data: externalData, isLoading: externalLoading, error: externalError } = useExternalCollections(1, 100, true);

  console.log('🔍 useAllCollectionStats called');
  console.log('📊 Lumio collections:', lumioCollections?.length || 0, 'loading:', lumioLoading);
  console.log('📊 External collections:', externalData?.collections?.length || 0, 'loading:', externalLoading);
  
  if (externalError) {
    console.error('❌ External collections error in useAllCollectionStats:', externalError);
  }

  const combined = useMemo(() => {
    const lumio = (lumioCollections || []).map(col => ({
      ...col,
      collection_type: 'lumio_factory' as const,
    }));

    const external = (externalData?.collections || []).map(col => ({
      ...col,
      collection_type: 'external' as const,
    }));

    // Merge with external collections first to preserve indexer order
    // External collections come from indexer API which has the correct hierarchy
    const merged = [...external, ...lumio];
    const uniqueMap = new Map();
    
    merged.forEach(col => {
      const key = col.collection_address.toLowerCase();
      if (!uniqueMap.has(key)) {
        uniqueMap.set(key, col);
      } else {
        // If duplicate, prefer Lumio Factory version (has more accurate data)
        const existing = uniqueMap.get(key);
        if (col.collection_type === 'lumio_factory') {
          uniqueMap.set(key, col);
        }
      }
    });

    return Array.from(uniqueMap.values());
  }, [lumioCollections, externalData]);

  return {
    data: combined,
    isLoading: lumioLoading || externalLoading,
    error: lumioError || externalError?.message,
  };
}
