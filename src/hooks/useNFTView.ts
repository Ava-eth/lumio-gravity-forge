import { useMutation, useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWallet } from './useWallet';

export function useNFTView(collectionAddress?: string, tokenId?: string) {
  const { address } = useWallet();

  // Record view using collection_address and token_id
  const recordView = useMutation({
    mutationFn: async ({ collectionAddress: ca, tokenId: tid, ownerAddress }: { 
      collectionAddress: string; 
      tokenId: string;
      ownerAddress: string;
    }) => {
      if (!address) {
        // Record anonymous view
        const { error } = await supabase
          .from('nft_views')
          .insert({ 
            collection_address: ca.toLowerCase(),
            token_id: parseInt(tid),
            nft_id: null
          } as any);
        
        if (error) throw error;
        return;
      }

      // Get user ID
      const { data: user } = await supabase
        .from('users')
        .select('id')
        .eq('wallet_address', address)
        .single();

      if (!user) {
        const { error } = await supabase
          .from('nft_views')
          .insert({ 
            collection_address: ca.toLowerCase(),
            token_id: parseInt(tid),
            nft_id: null
          } as any);
        
        if (error) throw error;
        return;
      }

      // Check if already viewed
      const { data: existingView } = await supabase
        .from('nft_views')
        .select('id')
        .eq('user_id', user.id)
        .eq('collection_address', ca.toLowerCase())
        .eq('token_id', parseInt(tid))
        .maybeSingle();

      if (existingView) {
        // Already viewed, don't record again
        return;
      }

      // Record new view
      const { error } = await supabase
        .from('nft_views')
        .insert({
          user_id: user.id,
          collection_address: ca.toLowerCase(),
          token_id: parseInt(tid),
          nft_id: null
        } as any);

      if (error) throw error;

      // Update commission
      await supabase.rpc('update_nft_commission', {
        p_collection_address: ca,
        p_token_id: parseInt(tid),
        p_owner_wallet: ownerAddress
      });
    },
    retry: false,
  });

  // Get view count for NFT using collection_address and token_id
  const { data: viewCount = 0 } = useQuery({
    queryKey: ['nft-views', collectionAddress, tokenId],
    queryFn: async () => {
      if (!collectionAddress || !tokenId) return 0;

      const { count } = await supabase
        .from('nft_views')
        .select('*', { count: 'exact', head: true })
        .eq('collection_address', collectionAddress.toLowerCase())
        .eq('token_id', parseInt(tokenId));

      return count || 0;
    },
    enabled: !!collectionAddress && !!tokenId,
  });

  return {
    recordView,
    viewCount,
    isRecording: recordView.isPending,
  };
}
