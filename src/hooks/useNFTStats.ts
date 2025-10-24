import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';

export function useNFTStats(collectionAddress: string, tokenId: string | number | bigint) {
  const [likes, setLikes] = useState(0);
  const [views, setViews] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const tokenIdNum = typeof tokenId === 'bigint' ? Number(tokenId) : parseInt(String(tokenId));
        
        // Use RPC function to avoid TypeScript depth issues
        const { data, error } = await supabase.rpc('get_nft_stats', {
          p_collection_address: collectionAddress,
          p_token_id: tokenIdNum
        });

        if (error) {
          console.error('Error fetching NFT stats:', error);
        } else if (data && data.length > 0) {
          setLikes(Number(data[0].likes_count) || 0);
          setViews(Number(data[0].views_count) || 0);
        }
      } catch (error) {
        console.error('Error fetching NFT stats:', error);
      } finally {
        setLoading(false);
      }
    };

    if (collectionAddress && tokenId !== undefined) {
      fetchStats();
    }

    // Set up realtime subscription for likes
    const likesChannel = supabase
      .channel(`nft-likes-${collectionAddress}-${tokenId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'nft_likes',
          filter: `collection_address=eq.${collectionAddress.toLowerCase()}`
        },
        () => {
          fetchStats();
        }
      )
      .subscribe();

    // Set up realtime subscription for views
    const viewsChannel = supabase
      .channel(`nft-views-${collectionAddress}-${tokenId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'nft_views',
          filter: `collection_address=eq.${collectionAddress.toLowerCase()}`
        },
        () => {
          fetchStats();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(likesChannel);
      supabase.removeChannel(viewsChannel);
    };
  }, [collectionAddress, tokenId]);

  return { likes, views, loading };
}
