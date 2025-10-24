import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWallet } from './useWallet';
import { toast } from '@/hooks/use-toast';
import { useActivity } from './useActivity';

export function useLike(collectionAddress?: string, tokenId?: string) {
  const { address } = useWallet();
  const queryClient = useQueryClient();
  const { recordActivity } = useActivity();

  // Get user's likes for this specific NFT
  const { data: isLikedState = false, isLoading } = useQuery({
    queryKey: ['nft-like', address, collectionAddress, tokenId],
    queryFn: async () => {
      if (!address || !collectionAddress || !tokenId) return false;

      const { data: user } = await supabase
        .from('users')
        .select('id')
        .eq('wallet_address', address)
        .maybeSingle();

      if (!user) return false;

      const { data: like } = await supabase
        .from('nft_likes')
        .select('id')
        .eq('user_id', user.id)
        .eq('collection_address', collectionAddress.toLowerCase())
        .eq('token_id', parseInt(tokenId))
        .maybeSingle();

      return !!like;
    },
    enabled: !!address && !!collectionAddress && !!tokenId
  });

  // Get like count
  const { data: likeCount = 0 } = useQuery({
    queryKey: ['nft-like-count', collectionAddress, tokenId],
    queryFn: async () => {
      if (!collectionAddress || !tokenId) return 0;

      const { count } = await supabase
        .from('nft_likes')
        .select('*', { count: 'exact', head: true })
        .eq('collection_address', collectionAddress.toLowerCase())
        .eq('token_id', parseInt(tokenId));

      return count || 0;
    },
    enabled: !!collectionAddress && !!tokenId
  });

  // Like an NFT
  const likeNFT = useMutation({
    mutationFn: async ({ ownerAddress }: { ownerAddress: string }) => {
      if (!address) throw new Error('Please connect your wallet');
      if (!collectionAddress || !tokenId) throw new Error('Invalid NFT');

      // Get user ID
      const { data: user } = await supabase
        .from('users')
        .select('id')
        .eq('wallet_address', address)
        .single();

      if (!user) throw new Error('User not found');

      const { error } = await supabase
        .from('nft_likes')
        .insert({
          user_id: user.id,
          collection_address: collectionAddress.toLowerCase(),
          token_id: parseInt(tokenId),
          nft_id: null
        } as any);

      if (error) throw error;

      // Update commission
      await supabase.rpc('update_nft_commission', {
        p_collection_address: collectionAddress,
        p_token_id: parseInt(tokenId),
        p_owner_wallet: ownerAddress
      });

      // Record activity
      recordActivity({
        activity_type: 'like',
        collection_address: collectionAddress,
        token_id: parseInt(tokenId),
        from_address: address
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['nft-like'] });
      queryClient.invalidateQueries({ queryKey: ['nft-like-count'] });
      toast({ title: "NFT liked!" });
    },
    onError: (error) => {
      toast({
        title: "Failed to like NFT",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  // Unlike an NFT
  const unlikeNFT = useMutation({
    mutationFn: async () => {
      if (!address) throw new Error('Please connect your wallet');
      if (!collectionAddress || !tokenId) throw new Error('Invalid NFT');

      // Get user ID
      const { data: user } = await supabase
        .from('users')
        .select('id')
        .eq('wallet_address', address)
        .single();

      if (!user) throw new Error('User not found');

      const { error } = await supabase
        .from('nft_likes')
        .delete()
        .eq('user_id', user.id)
        .eq('collection_address', collectionAddress.toLowerCase())
        .eq('token_id', parseInt(tokenId));

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['nft-like'] });
      queryClient.invalidateQueries({ queryKey: ['nft-like-count'] });
      toast({ title: "NFT unliked!" });
    },
    onError: (error) => {
      toast({
        title: "Failed to unlike NFT",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  return {
    isLiked: isLikedState,
    likeCount,
    isLoading,
    likeNFT,
    unlikeNFT,
    isLiking: likeNFT.isPending,
    isUnliking: unlikeNFT.isPending
  };
}