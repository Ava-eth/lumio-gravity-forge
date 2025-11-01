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
import { FACTORY_CONTRACT_ADDRESS, NFT_COLLECTION_ABI } from '@/config/contracts';
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI } from '@/config/contracts';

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
          console.log(`⚡ IndexedDB: Loaded ${cached.length} NFTs instantly`);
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

      console.log('🌐 Supabase: Fetching NFTs from database...');

      const { data, error } = await supabase
        .from('nft_metadata')
        .select('*')
        .eq('owner_address', walletAddress.toLowerCase())
        .eq('is_listed', false) // Only show unlisted NFTs in wallet
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Supabase fetch error:', error);
        throw error;
      }

      console.log(`✅ Supabase: Fetched ${data?.length || 0} NFTs`);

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
      console.log(`📊 Data Source: ${dataSource.toUpperCase()} (${nfts.length} NFTs)`);
    }
  }, [dataSource, nfts.length, isLoading]);

  // Real-time subscription to Supabase for instant updates
  useEffect(() => {
    if (!walletAddress) return;

    console.log('👂 Setting up real-time subscription for wallet:', walletAddress);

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
          console.log('🔔 Real-time update received:', payload);
          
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

  const publicClient = usePublicClient();

  // Manual refresh function that forces blockchain sync
  const refresh = async () => {
    if (!walletAddress || !publicClient) {
      toast.error('Unable to refresh: wallet not connected');
      return;
    }

    console.log('🔄 Force blockchain sync triggered');
    toast.loading('Syncing NFTs from blockchain...', { id: 'nft-sync' });

    try {
      // Get all user contracts
      const { data: contracts } = await supabase
        .from('user_contracts')
        .select('contract_address, base_uri')
        .eq('creator_address', walletAddress.toLowerCase());

      if (!contracts?.length) {
        toast.info('No contracts found for this wallet', { id: 'nft-sync' });
        return;
      }

      // Sync each contract
      for (const contract of contracts) {
        try {
          const balance = await publicClient.readContract({
            address: contract.contract_address as `0x${string}`,
            abi: NFT_COLLECTION_ABI,
            functionName: 'balanceOf',
            args: [walletAddress as `0x${string}`],
          }) as bigint;

          const balanceNum = Number(balance);
          console.log(`📦 Contract ${contract.contract_address}: ${balanceNum} NFTs`);

          // Fetch each NFT
          for (let i = 0; i < balanceNum; i++) {
            try {
              const tokenId = await publicClient.readContract({
                address: contract.contract_address as `0x${string}`,
                abi: NFT_COLLECTION_ABI,
                functionName: 'tokenOfOwnerByIndex',
                args: [walletAddress as `0x${string}`, BigInt(i)],
              }) as bigint;

              // Check if listed on marketplace
              const listing = await publicClient.readContract({
                address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
                abi: MARKETPLACE_ABI,
                functionName: 'listings',
                args: [contract.contract_address as `0x${string}`, tokenId],
              }) as any;

              const isListed = listing && listing.active;

              // Get metadata
              let metadataUrl = '';
              try {
                metadataUrl = await publicClient.readContract({
                  address: contract.contract_address as `0x${string}`,
                  abi: NFT_COLLECTION_ABI,
                  functionName: 'tokenURI',
                  args: [tokenId],
                }) as string;
              } catch {
                metadataUrl = `${contract.base_uri}${tokenId}`;
              }

              // Fetch metadata
              let metadata: any = {};
              if (metadataUrl) {
                try {
                  const url = metadataUrl.replace('ipfs://', 'https://ipfs.io/ipfs/');
                  const res = await fetch(url);
                  metadata = await res.json();
                } catch (err) {
                  console.error('Metadata fetch error:', err);
                }
              }

              // Upsert to database
              await supabase.from('nft_metadata').upsert({
                collection_address: contract.contract_address.toLowerCase(),
                token_id: Number(tokenId),
                owner_address: walletAddress.toLowerCase(),
                name: metadata.name || `NFT #${tokenId}`,
                description: metadata.description || '',
                image_url: metadata.image?.replace('ipfs://', 'https://ipfs.io/ipfs/') || '',
                metadata_url: metadataUrl,
                is_listed: isListed,
                price: isListed ? Number(listing.price) : null,
                last_synced_at: new Date().toISOString(),
              }, {
                onConflict: 'collection_address,token_id',
              });

            } catch (tokenErr) {
              console.error('Token sync error:', tokenErr);
            }
          }
        } catch (contractErr) {
          console.error('Contract sync error:', contractErr);
        }
      }

      // Clear all caches
      await nftCache.invalidateWallet(walletAddress);
      setIndexedDBNFTs(null);

      // Refetch from Supabase to get fresh data
      await refetchSupabase();
      
      toast.success('NFTs synced from blockchain!', { id: 'nft-sync' });
      
    } catch (error) {
      console.error('Refresh error:', error);
      toast.error('Failed to sync NFTs from blockchain', { id: 'nft-sync' });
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
