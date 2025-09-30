import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';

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
}

export function useSearch() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  const searchNFTs = async (searchQuery: string) => {
    const { data: nfts } = await supabase
      .from('nfts')
      .select(`
        id,
        name,
        description,
        image_url,
        category,
        creator_id,
        users!nfts_creator_id_fkey (
          display_name,
          wallet_address
        ),
        nft_likes (count)
      `)
      .or(`name.ilike.%${searchQuery}%,description.ilike.%${searchQuery}%,category.ilike.%${searchQuery}%`)
      .limit(10);

    return nfts?.map(nft => ({
      id: nft.id,
      type: 'nft' as const,
      title: nft.name,
      description: nft.description,
      image: nft.image_url,
      creator: nft.users?.display_name || 'Unknown',
      wallet_address: nft.users?.wallet_address,
      likes: nft.nft_likes?.length || 0
    })) || [];
  };

  const searchUsers = async (searchQuery: string) => {
    const { data: users } = await supabase
      .from('users')
      .select('id, display_name, bio, avatar_url, wallet_address, is_verified_creator')
      .or(`display_name.ilike.%${searchQuery}%,bio.ilike.%${searchQuery}%,wallet_address.ilike.%${searchQuery}%`)
      .limit(10);

    return users?.map(user => ({
      id: user.id,
      type: 'user' as const,
      title: user.display_name || 'Anonymous User',
      description: user.bio,
      image: user.avatar_url,
      wallet_address: user.wallet_address,
      is_verified_creator: user.is_verified_creator
    })) || [];
  };

  const searchCollections = async (searchQuery: string) => {
    const { data: collections } = await supabase
      .from('collections')
      .select(`
        id,
        name,
        description,
        featured_image,
        tags,
        category,
        creator_id,
        users!collections_creator_id_fkey (
          display_name,
          wallet_address
        )
      `)
      .or(`name.ilike.%${searchQuery}%,description.ilike.%${searchQuery}%,category.ilike.%${searchQuery}%`)
      .limit(10);

    return collections?.map(collection => ({
      id: collection.id,
      type: 'collection' as const,
      title: collection.name,
      description: collection.description,
      image: collection.featured_image,
      creator: collection.users?.display_name || 'Unknown',
      tags: collection.tags || [],
      wallet_address: collection.users?.wallet_address
    })) || [];
  };

  const performSearch = async (searchQuery: string) => {
    if (!searchQuery.trim()) {
      setResults([]);
      return;
    }

    setLoading(true);
    try {
      const [nftResults, userResults, collectionResults] = await Promise.all([
        searchNFTs(searchQuery),
        searchUsers(searchQuery),
        searchCollections(searchQuery)
      ]);

      const allResults = [...nftResults, ...userResults, ...collectionResults];
      
      // Sort by relevance (exact matches first, then partial matches)
      allResults.sort((a, b) => {
        const aExact = a.title.toLowerCase().includes(searchQuery.toLowerCase());
        const bExact = b.title.toLowerCase().includes(searchQuery.toLowerCase());
        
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

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      performSearch(query);
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [query]);

  return {
    query,
    setQuery,
    results,
    loading,
    isOpen,
    setIsOpen,
    performSearch
  };
}