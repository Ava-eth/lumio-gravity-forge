import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWallet } from './useWallet';
import { toast } from '@/hooks/use-toast';

export function useCollectionFollow() {
  const { address } = useWallet();
  const queryClient = useQueryClient();

  // Get user's followed collections
  const { data: followedCollections = [], isLoading } = useQuery({
    queryKey: ['user-followed-collections', address],
    queryFn: async () => {
      if (!address) return [];

      const { data, error } = await supabase
        .from('collection_follows')
        .select('collection_address')
        .eq('user_wallet', address.toLowerCase());

      if (error) {
        console.error('Error fetching followed collections:', error);
        return [];
      }

      return data || [];
    },
    enabled: !!address,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });

  // Follow a collection
  const followCollection = useMutation({
    mutationFn: async (collectionAddress: string) => {
      if (!address) throw new Error('Please connect your wallet');

      const { error } = await supabase
        .from('collection_follows')
        .insert({
          user_wallet: address.toLowerCase(),
          collection_address: collectionAddress.toLowerCase()
        });

      if (error) {
        if (error.code === '23505') { // Unique constraint violation
          throw new Error('You are already following this collection');
        }
        throw error;
      }

      return collectionAddress;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-followed-collections'] });
      toast({ title: "Successfully followed collection!" });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to follow collection",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  // Unfollow a collection
  const unfollowCollection = useMutation({
    mutationFn: async (collectionAddress: string) => {
      if (!address) throw new Error('Please connect your wallet');

      const { error } = await supabase
        .from('collection_follows')
        .delete()
        .eq('user_wallet', address.toLowerCase())
        .eq('collection_address', collectionAddress.toLowerCase());

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-followed-collections'] });
      toast({ title: "Successfully unfollowed collection!" });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to unfollow collection",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  const isFollowingCollection = (collectionAddress: string) => {
    return followedCollections.some((follow: any) => 
      follow.collection_address.toLowerCase() === collectionAddress.toLowerCase()
    );
  };

  return {
    followedCollections,
    isLoading,
    followCollection,
    unfollowCollection,
    isFollowingCollection,
    isFollowingMutation: followCollection.isPending,
    isUnfollowing: unfollowCollection.isPending
  };
}
