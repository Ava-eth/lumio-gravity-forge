/**
 * Hybrid NFT Fetching Hook
 * 
 * Data Source Priority:
 * 1. IndexedDB (fastest, 30s TTL) ⚡
 * 2. Supabase (fast, network request) 🌐
 * 3. Blockchain (slowest, most accurate) ⛓️
 * 
 * Cache Invalidation:
 * - Manual: After list/delist/buy/sell operations
 * - Automatic: Real-time Supabase subscriptions
 * - TTL: 30 second expiry in IndexedDB
 * 
 * This provides the best balance of speed and accuracy.
 */

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { nftCache } from '@/lib/indexeddb-cache';
import { useWalletNFTs } from './useWalletNFTs';
import { usePublicClient } from 'wagmi';
import { toast } from 'sonner';
import { NFT_COLLECTION_ABI, MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI } from '@/config/contracts';

const DEBUG = import.meta.env.DEV && false;

interface NFT {
  collection_address: string;
  token_id: number;
  owner_address: string;
  name: string | null;
  description: string | null;
  image_url: string | null;
  metadata_url: string | null;
  is_listed: boolean;
  price: number | null;
  created_at: string;
  last_synced_at: string;
}

export function useWalletNFTsHybrid(walletAddress?: string) {
  const [indexedDBNFTs, setIndexedDBNFTs] = useState<NFT[] | null>(null);
  const [indexedDBChecked, setIndexedDBChecked] = useState(false);

  // Step 1: Check IndexedDB cache (instant, no network)
  useEffect(() => {
    if (!walletAddress) {
      setIndexedDBChecked(true);
      return;
    }

    let isMounted = true;

    nftCache.getWalletNFTs(walletAddress).then((cached) => {
      if (isMounted) {
        setIndexedDBNFTs(cached);
        setIndexedDBChecked(true);
        
        if (cached) {
          DEBUG && console.log(`⚡ IndexedDB: Loaded ${cached.length} NFTs instantly`);
        }
      }
    });

    return () => {
      isMounted = false;
    };
  }, [walletAddress]);

  // Step 2: Fetch from Supabase (fast network request)
  const {
    data: supabaseNFTs,
    isLoading: isLoadingSupabase,
    error: supabaseError,
    refetch: refetchSupabase,
  } = useQuery({
    queryKey: ['wallet-nfts-hybrid-supabase', walletAddress?.toLowerCase()],
    queryFn: async () => {
      if (!walletAddress) return [];

      DEBUG && console.log('🌐 Supabase: Fetching NFTs from database...');

      const { data, error } = await supabase
        .from('nft_metadata')
        .select('*')
        .eq('owner_address', walletAddress.toLowerCase())
        .eq('is_listed', false) // Only show unlisted NFTs in wallet
        .order('created_at', { ascending: false });

      if (error) {
        DEBUG && console.error('Supabase fetch error:', error);
        throw error;
      }

      DEBUG && console.log(`✅ Supabase: Fetched ${data?.length || 0} NFTs`);

      // Update IndexedDB cache with fresh data
      if (data && data.length > 0) {
        nftCache.setWalletNFTs(walletAddress, data, 30000); // 30s TTL
      }

      return data || [];
    },
    enabled: !!walletAddress && indexedDBChecked && !indexedDBNFTs, // Only fetch if IndexedDB missed
    staleTime: 30000, // 30 seconds
    gcTime: 300000, // 5 minutes
    refetchOnWindowFocus: false,
  });

  // Step 3: Blockchain fallback (slow but authoritative)
  // Only used if both IndexedDB and Supabase return empty
  const shouldFetchBlockchain = indexedDBChecked && 
                                 !indexedDBNFTs && 
                                 !isLoadingSupabase && 
                                 (!supabaseNFTs || supabaseNFTs.length === 0);

  const {
    nfts: blockchainNFTs,
    loading: isLoadingBlockchain,
    refetch: refetchBlockchain,
  } = useWalletNFTs(walletAddress);

  // Determine which data source to use
  const nfts = indexedDBNFTs || supabaseNFTs || blockchainNFTs;
  const isLoading = !indexedDBChecked || (indexedDBChecked && !indexedDBNFTs && isLoadingSupabase) || isLoadingBlockchain;
  const dataSource = indexedDBNFTs 
    ? 'indexeddb' 
    : supabaseNFTs && supabaseNFTs.length > 0 
      ? 'supabase' 
      : blockchainNFTs.length > 0 
        ? 'blockchain' 
        : 'none';

  // Log data source for debugging
  useEffect(() => {
    if (!isLoading && nfts.length > 0) {
      DEBUG && console.log(`📊 Data Source: ${dataSource.toUpperCase()} (${nfts.length} NFTs)`);
    }
  }, [dataSource, nfts.length, isLoading]);

  // Real-time subscription to Supabase for instant updates
  useEffect(() => {
    if (!walletAddress) return;

    DEBUG && console.log('👂 Setting up real-time subscription for wallet:', walletAddress);

    const channel = supabase
      .channel(`nft-metadata-${walletAddress}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'nft_metadata',
          filter: `owner_address=eq.${walletAddress.toLowerCase()}`,
        },
        async (payload) => {
          DEBUG && console.log('🔔 Real-time update received:', payload);
          
          // Invalidate IndexedDB cache
          await nftCache.invalidateWallet(walletAddress);
          setIndexedDBNFTs(null);
          
          // Refetch from Supabase
          refetchSupabase();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [walletAddress, refetchSupabase]);

  // Manual refresh function that invalidates all caches
  const refresh = async () => {
    DEBUG && console.log('🔄 Manual refresh triggered');
    
    if (walletAddress) {
      // Clear IndexedDB
      await nftCache.invalidateWallet(walletAddress);
      setIndexedDBNFTs(null);
    }
    
    // Refetch from Supabase
    await refetchSupabase();
    
    // If needed, also refetch from blockchain
    if (blockchainNFTs.length === 0) {
      refetchBlockchain();
    }
  };

  return {
    nfts,
    isLoading,
    error: supabaseError,
    refresh,
    dataSource, // For debugging/display
    stats: {
      indexedDB: indexedDBNFTs?.length || 0,
      supabase: supabaseNFTs?.length || 0,
      blockchain: blockchainNFTs.length || 0,
    },
  };
}

/**
 * Hook to invalidate cache after marketplace operations
 */
export function useInvalidateNFTCache() {
  return {
    invalidateWallet: async (walletAddress: string) => {
      await nftCache.invalidateWallet(walletAddress);
    },
    clearAll: async () => {
      await nftCache.clearAll();
    },
  };
}
