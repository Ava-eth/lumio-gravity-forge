import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWallet } from './useWallet';
import { toast } from '@/hooks/use-toast';
import { useActivity } from './useActivity';

export function useFollow() {
  const { address } = useWallet();
  const queryClient = useQueryClient();
  const { recordActivity } = useActivity();

  // Get user's following list
  const { data: following = [], isLoading } = useQuery({
    queryKey: ['user-following', address],
    queryFn: async () => {
      if (!address) return [];

      // Ensure user exists (upsert) to get UUID
      const { data: user, error: userError } = await supabase
        .from('users')
        .upsert(
          { wallet_address: address.toLowerCase() },
          { onConflict: 'wallet_address' }
        )
        .select('id')
        .single();

      if (userError || !user) {
        console.error('User upsert error in following list:', userError);
        return [];
      }

      const { data: follows } = await supabase
        .from('user_follows')
        .select(`
          following_id,
          following:users!following_id(
            id,
            wallet_address,
            display_name,
            avatar_url
          )
        `)
        .eq('follower_id', user.id);

      return follows || [];
    },
    enabled: !!address
  });

  // Follow a creator
  const followCreator = useMutation({
    mutationFn: async (creatorWallet: string) => {
      if (!address) throw new Error('Please connect your wallet');

      // Ensure follower user exists (upsert)
      const { data: follower, error: followerError } = await supabase
        .from('users')
        .upsert(
          { wallet_address: address.toLowerCase() },
          { onConflict: 'wallet_address' }
        )
        .select('id')
        .single();

      if (followerError || !follower) {
        console.error('Follower upsert error:', followerError);
        throw new Error('Failed to create/get user profile');
      }

      // Ensure creator user exists (upsert)
      const { data: creator, error: creatorError } = await supabase
        .from('users')
        .upsert(
          { wallet_address: creatorWallet.toLowerCase() },
          { onConflict: 'wallet_address' }
        )
        .select('id, display_name')
        .single();

      if (creatorError || !creator) {
        console.error('Creator upsert error:', creatorError);
        throw new Error('Failed to create/get creator profile');
      }

      const { error } = await supabase
        .from('user_follows')
        .insert({
          follower_id: follower.id,
          following_id: creator.id
        });

      if (error) throw error;

      // Record activity
      recordActivity({
        activity_type: 'follow',
        from_address: address,
        to_address: creatorWallet
      });

      return creator;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-following'] });
      queryClient.invalidateQueries({ queryKey: ['user-stats'] });
      toast({ title: "Successfully followed creator!" });
    },
    onError: (error) => {
      toast({
        title: "Failed to follow creator",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  // Unfollow a creator
  const unfollowCreator = useMutation({
    mutationFn: async (creatorWallet: string) => {
      if (!address) throw new Error('Please connect your wallet');

      // Get follower user ID
      const { data: follower } = await supabase
        .from('users')
        .select('id')
        .ilike('wallet_address', address)
        .single();

      if (!follower) throw new Error('User not found');

      // Get following user ID
      const { data: creator } = await supabase
        .from('users')
        .select('id')
        .ilike('wallet_address', creatorWallet)
        .single();

      if (!creator) throw new Error('Creator not found');

      const { error } = await supabase
        .from('user_follows')
        .delete()
        .eq('follower_id', follower.id)
        .eq('following_id', creator.id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-following'] });
      queryClient.invalidateQueries({ queryKey: ['user-stats'] });
      toast({ title: "Successfully unfollowed creator!" });
    },
    onError: (error) => {
      toast({
        title: "Failed to unfollow creator",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  const isFollowing = (creatorWallet: string) => {
    return following.some((follow: any) => 
      follow.following?.wallet_address?.toLowerCase() === creatorWallet?.toLowerCase()
    );
  };

  return {
    following,
    isLoading,
    followCreator,
    unfollowCreator,
    isFollowing,
    isFollowingMutation: followCreator.isPending,
    isUnfollowing: unfollowCreator.isPending
  };
}