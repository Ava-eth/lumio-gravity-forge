import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWallet } from './useWallet';
import { toast } from '@/hooks/use-toast';
import { useActivity } from './useActivity';
import { NotificationService } from '@/services/notificationService';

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

      // Get or create user
      let userId: string | null = null;
      const { data: existingUser } = await supabase
        .from('users')
        .select('id')
        .ilike('wallet_address', address)
        .single();

      if (existingUser) {
        userId = existingUser.id;
      } else {
        const { data: newUser } = await supabase
          .from('users')
          .insert({ wallet_address: address.toLowerCase() })
          .select('id')
          .single();
        if (newUser) userId = newUser.id;
      }

      if (!userId) throw new Error('Failed to get user profile');

      const { error } = await supabase
        .from('nft_likes')
        .insert({
          user_id: userId,
          nft_id: nftId
        });

      if (error) throw error;

      // Record activity with user_id
      recordActivity({
        user_id: userId,
        activity_type: 'like',
        nft_id: nftId,
        from_address: address
      });

      // Get NFT details to send notification to owner
      try {
        const { data: nft } = await supabase
          .from('nfts')
          .select('nft_name, nft_image_url, collection_address, token_id, creator_wallet')
          .eq('nft_id', nftId)
          .single();

        if (nft && nft.creator_wallet && nft.creator_wallet.toLowerCase() !== address.toLowerCase()) {
          // Send notification to NFT owner
          await NotificationService.notifyLike({
            sellerAddress: nft.creator_wallet,
            likerAddress: address,
            nftName: nft.nft_name,
            nftImageUrl: nft.nft_image_url,
            collectionAddress: nft.collection_address,
            tokenId: parseInt(nft.token_id || '0'),
          });
        }
      } catch (notifError) {
        console.error('Failed to send like notification:', notifError);
        // Don't throw - like was successful even if notification failed
      }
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