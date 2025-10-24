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
        const lowerAddress = collectionAddress.toLowerCase();
        
        // Fetch likes count using RPC or simple count
        supabase
          .from('nft_likes')
          .select('id')
          .eq('collection_address', lowerAddress)
          .eq('token_id', tokenIdNum)
          .then((result) => {
            if (result.data) {
              setLikes(result.data.length);
            }
          });

        // Fetch views count  
        supabase
          .from('nft_views')
          .select('id')
          .eq('collection_address', lowerAddress)
          .eq('token_id', tokenIdNum)
          .then((result) => {
            if (result.data) {
              setViews(result.data.length);
            }
          });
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
