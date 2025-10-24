import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWallet } from './useWallet';
import { toast } from '@/hooks/use-toast';
import { useActivity } from './useActivity';

export function useLike() {
  const { address } = useWallet();
  const queryClient = useQueryClient();
  const { recordActivity } = useActivity();

  // Get user's likes
  const { data: likes = [], isLoading } = useQuery({
    queryKey: ['user-likes', address],
    queryFn: async () => {
      if (!address) return [];

      const { data: user } = await supabase
        .from('users')
        .select('id')
        .eq('wallet_address', address)
        .single();

      if (!user) return [];

      const { data: userLikes } = await supabase
        .from('nft_likes')
        .select('nft_id')
        .eq('user_id', user.id);

      return userLikes?.map(like => like.nft_id) || [];
    },
    enabled: !!address
  });

  // Like an NFT
  const likeNFT = useMutation({
    mutationFn: async (nftId: string) => {
      if (!address) throw new Error('Please connect your wallet');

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
          nft_id: nftId
        });

      if (error) throw error;

      // Record activity
      recordActivity({
        activity_type: 'like',
        nft_id: nftId,
        from_address: address
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-likes'] });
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
    mutationFn: async (nftId: string) => {
      if (!address) throw new Error('Please connect your wallet');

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
        .eq('nft_id', nftId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-likes'] });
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

  const isLiked = (nftId: string) => {
    return likes.includes(nftId);
  };

  return {
    likes,
    isLoading,
    likeNFT,
    unlikeNFT,
    isLiked,
    isLiking: likeNFT.isPending,
    isUnliking: unlikeNFT.isPending
  };
}