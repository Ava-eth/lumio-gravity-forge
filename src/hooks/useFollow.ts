import { useQuery, useMutation, useQueryClient } from '@tantml:react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWallet } from './useWallet';
import { toast } from '@/hooks/use-toast';
import { useActivity } from './useActivity';
import { NotificationService } from '@/services/notificationService';

export function useFollow() {
  const { address } = useWallet();
  const queryClient = useQueryClient();
  const { recordActivity } = useActivity();

  // Get user's following list
  const { data: following = [], isLoading } = useQuery({
    queryKey: ['user-following', address],
    queryFn: async () => {
      if (!address) return [];

      // Try to get or create user
      let userId: string | null = null;
      
      // First try to find existing user
      const { data: existingUser } = await supabase
        .from('users')
        .select('id')
        .ilike('wallet_address', address)
        .single();

      if (existingUser) {
        userId = existingUser.id;
      } else {
        // If user doesn't exist, try to create one
        const { data: newUser } = await supabase
          .from('users')
          .insert({ wallet_address: address.toLowerCase() })
          .select('id')
          .single();
        
        if (newUser) {
          userId = newUser.id;
        }
      }

      if (!userId) return [];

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
        .eq('follower_id', userId);

      return follows || [];
    },
    enabled: !!address
  });

  // Follow a creator
  const followCreator = useMutation({
    mutationFn: async (creatorWallet: string) => {
      if (!address) throw new Error('Please connect your wallet');

      // Get or create follower
      let followerId: string | null = null;
      const { data: existingFollower } = await supabase
        .from('users')
        .select('id')
        .ilike('wallet_address', address)
        .single();

      if (existingFollower) {
        followerId = existingFollower.id;
      } else {
        const { data: newFollower, error: followerError } = await supabase
          .from('users')
          .insert({ wallet_address: address.toLowerCase() })
          .select('id')
          .single();
        
        if (followerError) {
          console.error('Failed to create follower user:', followerError);
          // If insert fails due to RLS, try one more time with select in case user was just created
          const { data: retryFollower } = await supabase
            .from('users')
            .select('id')
            .ilike('wallet_address', address)
            .single();
          
          if (retryFollower) {
            followerId = retryFollower.id;
          } else {
            throw new Error('User not found');
          }
        } else if (newFollower) {
          followerId = newFollower.id;
        }
        
        if (!followerId) {
          throw new Error('User not found');
        }
      }

      // Get or create creator
      let creatorId: string | null = null;
      let creatorName: string | null = null;
      const { data: existingCreator } = await supabase
        .from('users')
        .select('id, display_name')
        .ilike('wallet_address', creatorWallet)
        .single();

      if (existingCreator) {
        creatorId = existingCreator.id;
        creatorName = existingCreator.display_name;
      } else {
        const { data: newCreator, error: creatorError } = await supabase
          .from('users')
          .insert({ wallet_address: creatorWallet.toLowerCase() })
          .select('id, display_name')
          .single();
        
        if (creatorError) {
          console.error('Failed to create creator user:', creatorError);
          // If insert fails due to RLS, try one more time with select in case user was just created
          const { data: retryCreator } = await supabase
            .from('users')
            .select('id, display_name')
            .ilike('wallet_address', creatorWallet)
            .single();
          
          if (retryCreator) {
            creatorId = retryCreator.id;
            creatorName = retryCreator.display_name;
          } else {
            throw new Error('Creator not found');
          }
        } else if (newCreator) {
          creatorId = newCreator.id;
          creatorName = newCreator.display_name;
        }
        
        if (!creatorId) {
          throw new Error('Creator not found');
        }
      }

      const { error } = await supabase
        .from('user_follows')
        .insert({
          follower_id: followerId,
          following_id: creatorId
        });

      if (error) throw error;

      // Record activity - wrapped in try/catch so it doesn't block the follow action
      try {
        recordActivity({
          user_id: followerId,
          activity_type: 'follow',
          from_address: address,
          to_address: creatorWallet
        });
      } catch (activityError) {
        console.warn('Failed to record follow activity:', activityError);
        // Don't throw - follow action succeeded even if activity recording failed
      }

      // Send notification to creator
      try {
        await NotificationService.notifyFollow({
          creatorAddress: creatorWallet,
          followerAddress: address,
          followerName: creatorName,
        });
      } catch (notifError) {
        console.error('Failed to send follow notification:', notifError);
        // Don't throw - follow was successful even if notification failed
      }

      return { id: creatorId, display_name: creatorName };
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