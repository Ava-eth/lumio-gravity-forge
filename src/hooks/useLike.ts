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
    enabled: !!address,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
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

      // Get NFT details to record activity for owner (as notification)
      // Note: nft_metadata uses collection_address + token_id, not UUID
      // This feature needs the nft UUID which we're phasing out
      // For now, skip the activity notification for likes
      
      /* TODO: Redesign likes to use collection_address + token_id
      try {
        const { data: nft } = await supabase
          .from('nft_metadata')
          .select('id, name, image_url, collection_address, token_id, owner_address')
          .eq('id', nftId)
          .single();

        if (nft && nft.owner_address) {
          // Check if the owner is not the current user
          const { data: ownerData } = await supabase
            .from('users')
            .select('id, wallet_address')
            .eq('wallet_address', nft.owner_address.toLowerCase())
            .single();

          if (ownerData && ownerData.wallet_address?.toLowerCase() !== address.toLowerCase()) {
            // Record activity for NFT owner (this creates a notification)
            recordActivity({
              user_id: ownerData.id,
              activity_type: 'like',
              collection_address: nft.contract_address || undefined,
              token_id: nft.token_id || undefined,
              from_address: address,
              nft_name: nft.name,
              nft_image_url: nft.image_url,
            });
          }
        }
      } catch (notifError) {
        console.error('Failed to create like notification:', notifError);
      }
      */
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