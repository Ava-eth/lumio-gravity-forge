import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';

const GRAVITY_CHAIN_ID = 1625;

// Helper to resolve .g domain to wallet address
async function resolveGDomain(gDomain: string): Promise<string | null> {
  try {
    const response = await fetch(
      `https://nameapi.space.id/getAddress?chainid=${GRAVITY_CHAIN_ID}&name=${gDomain}`
    );
    
    if (!response.ok) return null;
    
    const data = await response.json();
    
    if (data.code === 0 && data.data?.address) {
      return data.data.address;
    }
    
    return null;
  } catch (error) {
    console.error('Error resolving .g domain:', error);
    return null;
  }
}

export interface SearchResult {
  id: string;
  type: 'nft' | 'user' | 'collection';
  title: string;
  description?: string;
  image?: string;
  creator?: string;
  tags?: string[];
  likes?: number;
  wallet_address?: string;
  is_verified_creator?: boolean;
  has_g_domain?: boolean;
  collection_address?: string;
  token_id?: string;
}

export function useSearch() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  const searchNFTs = async (searchQuery: string) => {
    // Search in nft_metadata table for on-chain NFTs
    const { data: nfts } = await supabase
      .from('nft_metadata')
      .select('*')
      .or(`name.ilike.%${searchQuery}%,description.ilike.%${searchQuery}%`)
      .limit(10);

    const nftResults = nfts?.map(nft => ({
      id: nft.id,
      type: 'nft' as const,
      title: nft.name || `NFT #${nft.token_id}`,
      description: nft.description,
      image: nft.image_url,
      creator: `${nft.owner_address.slice(0, 6)}...${nft.owner_address.slice(-4)}`,
      wallet_address: nft.owner_address,
      collection_address: nft.collection_address,
      token_id: nft.token_id.toString(),
      likes: 0
    })) || [];

    return nftResults;
  };

  const searchUsers = async (searchQuery: string) => {
    // Check if searching by .g domain
    let resolvedWallet: string | null = null;
    const isGDomainSearch = searchQuery.toLowerCase().endsWith('.g');
    
    if (isGDomainSearch) {
      resolvedWallet = await resolveGDomain(searchQuery);
    }

    // Build the query
    let query = supabase
      .from('users')
      .select('id, display_name, bio, avatar_url, wallet_address, is_verified_creator, has_g_domain');

    // If we resolved a .g domain, search by wallet address
    if (resolvedWallet) {
      query = query.eq('wallet_address', resolvedWallet.toLowerCase());
    } else if (isGDomainSearch) {
      // If it's a .g search but didn't resolve, also check display_name for .g domains
      query = query.or(`display_name.ilike.%${searchQuery}%,wallet_address.ilike.%${searchQuery}%`);
    } else {
      // Normal search: display_name, bio, or wallet_address
      query = query.or(`display_name.ilike.%${searchQuery}%,bio.ilike.%${searchQuery}%,wallet_address.ilike.%${searchQuery}%`);
    }

    const { data: users } = await query.limit(10);

    return users?.map(user => ({
      id: user.id,
      type: 'user' as const,
      title: user.display_name || `User ${user.wallet_address?.slice(0, 6)}...${user.wallet_address?.slice(-4)}` || 'User',
      description: user.bio,
      image: user.avatar_url,
      wallet_address: user.wallet_address,
      is_verified_creator: user.is_verified_creator,
      has_g_domain: user.has_g_domain
    })) || [];
  };

  const searchCollections = async (searchQuery: string) => {
    // Search in user_contracts table for deployed collections
    const { data: contracts } = await supabase
      .from('user_contracts')
      .select(`
        id,
        contract_name,
        contract_address,
        display_image,
        user_id,
        users!user_contracts_user_id_fkey (
          display_name,
          wallet_address
        )
      `)
      .ilike('contract_name', `%${searchQuery}%`)
      .limit(10);

    return contracts?.map(contract => ({
      id: contract.id,
      type: 'collection' as const,
      title: contract.contract_name,
      description: `Collection on Gravity`,
      image: contract.display_image,
      creator: contract.users?.display_name || 'Unknown',
      tags: [],
      wallet_address: contract.users?.wallet_address,
      collection_address: contract.contract_address
    })) || [];
  };

  useEffect(() => {
    const performSearch = async () => {
      if (!query.trim()) {
        setResults([]);
        return;
      }

      setLoading(true);
      try {
        const [nftResults, userResults, collectionResults] = await Promise.all([
          searchNFTs(query),
          searchUsers(query),
          searchCollections(query)
        ]);

        const allResults = [...nftResults, ...userResults, ...collectionResults];
        
        // Sort by relevance (exact matches first, then partial matches)
        allResults.sort((a, b) => {
          const aExact = a.title.toLowerCase().includes(query.toLowerCase());
          const bExact = b.title.toLowerCase().includes(query.toLowerCase());
          
          if (aExact && !bExact) return -1;
          if (!aExact && bExact) return 1;
          
          // Secondary sort by likes for NFTs
          if (a.type === 'nft' && b.type === 'nft') {
            return (b.likes || 0) - (a.likes || 0);
          }
          
          return 0;
        });

        setResults(allResults);
      } catch (error) {
        console.error('Search error:', error);
        setResults([]);
      } finally {
        setLoading(false);
      }
    };

    const timeoutId = setTimeout(() => {
      performSearch();
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [query]);

  return {
    query,
    setQuery,
    results,
    loading,
    isOpen,
    setIsOpen
  };
}