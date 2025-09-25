import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWallet } from './useWallet';
import { useToast } from './use-toast';

export interface Activity {
  id: string;
  user_id: string;
  nft_id?: string;
  collection_id?: string;
  activity_type: 'mint' | 'list' | 'sale' | 'transfer' | 'like' | 'deploy';
  from_address?: string;
  to_address?: string;
  price?: number;
  currency?: string;
  transaction_hash?: string;
  created_at: string;
  nft_name?: string;
  collection_name?: string;
  user_display_name?: string;
}

export function useActivity() {
  const { address } = useWallet();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Get user's activity feed
  const {
    data: activities = [],
    isLoading,
    error
  } = useQuery({
    queryKey: ['user-activity', address],
    queryFn: async () => {
      if (!address) return [];
      
      const { data, error } = await supabase
        .from('activities')
        .select(`
          *,
          nfts (name),
          collections (name),
          users (display_name)
        `)
        .or(`from_address.eq.${address},to_address.eq.${address},users.wallet_address.eq.${address}`)
        .order('created_at', { ascending: false })
        .limit(50);
      
      if (error) throw error;
      
      return (data || []).map(activity => ({
        ...activity,
        nft_name: activity.nfts?.name,
        collection_name: activity.collections?.name,
        user_display_name: activity.users?.display_name
      })) as Activity[];
    },
    enabled: !!address
  });

  // Record activity on-chain
  const recordActivity = useMutation({
    mutationFn: async (activityData: {
      activity_type: Activity['activity_type'];
      nft_id?: string;
      collection_id?: string;
      from_address?: string;
      to_address?: string;
      price?: number;
      currency?: string;
      transaction_hash?: string;
    }) => {
      // First, get the user ID
      const { data: userData } = await supabase
        .from('users')
        .select('id')
        .eq('wallet_address', address)
        .single();

      if (!userData) {
        throw new Error('User not found');
      }

      const { error } = await supabase
        .from('activities')
        .insert({
          user_id: userData.id,
          ...activityData
        });
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-activity'] });
    },
    onError: (error: any) => {
      console.error('Activity recording failed:', error);
      toast({
        title: "Activity recording failed",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  // Get global activity feed (public)
  const {
    data: globalActivities = [],
    isLoading: isLoadingGlobal
  } = useQuery({
    queryKey: ['global-activity'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('activities')
        .select(`
          *,
          nfts (name, image_url),
          collections (name),
          users (display_name, wallet_address)
        `)
        .order('created_at', { ascending: false })
        .limit(100);
      
      if (error) throw error;
      
      return (data || []).map(activity => ({
        ...activity,
        nft_name: activity.nfts?.name,
        nft_image: activity.nfts?.image_url,
        collection_name: activity.collections?.name,
        user_display_name: activity.users?.display_name,
        user_wallet: activity.users?.wallet_address
      })) as Activity[];
    }
  });

  return {
    activities,
    isLoading,
    error,
    recordActivity: recordActivity.mutate,
    isRecording: recordActivity.isPending,
    globalActivities,
    isLoadingGlobal
  };
}