import { useMutation, useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWallet } from './useWallet';

export function useNFTView(collectionAddress?: string, tokenId?: string) {
  const { address } = useWallet();

  // Record view
  const recordView = useMutation({
    mutationFn: async ({ nftId }: { nftId: string }) => {
      if (!address) {
        // Record anonymous view with IP
        const { error } = await supabase
          .from('nft_views')
          .insert({ nft_id: nftId });
        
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
          .insert({ nft_id: nftId });
        
        if (error) throw error;
        return;
      }

      // Check if already viewed
      const { data: existingView } = await supabase
        .from('nft_views')
        .select('id')
        .eq('user_id', user.id)
        .eq('nft_id', nftId)
        .single();

      if (existingView) {
        // Already viewed, don't record again
        return;
      }

      // Record new view
      const { error } = await supabase
        .from('nft_views')
        .insert({
          user_id: user.id,
          nft_id: nftId
        });

      if (error) throw error;

      // Update commission
      if (collectionAddress && tokenId) {
        const { data: nft } = await supabase
          .from('nfts')
          .select('contract_address, token_id, owner_id')
          .eq('id', nftId)
          .single();

        if (nft) {
          const { data: owner } = await supabase
            .from('users')
            .select('wallet_address')
            .eq('id', nft.owner_id)
            .single();

          if (owner) {
            await supabase.rpc('update_nft_commission', {
              p_collection_address: collectionAddress,
              p_token_id: parseInt(tokenId),
              p_owner_wallet: owner.wallet_address
            });
          }
        }
      }
    },
    retry: false,
  });

  // Get view count for NFT
  const { data: viewCount = 0 } = useQuery({
    queryKey: ['nft-views', collectionAddress, tokenId],
    queryFn: async () => {
      if (!collectionAddress || !tokenId) return 0;

      const { data: nft } = await supabase
        .from('nfts')
        .select('id')
        .eq('contract_address', collectionAddress.toLowerCase())
        .eq('token_id', parseInt(tokenId))
        .single();

      if (!nft) return 0;

      const { count } = await supabase
        .from('nft_views')
        .select('*', { count: 'exact', head: true })
        .eq('nft_id', nft.id);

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
