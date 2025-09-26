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
  user_wallet?: string;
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
      
      // Get user's activities using the database function
      const { data, error } = await supabase.rpc('get_user_activities', { 
        user_wallet: address 
      });
      
      if (error) {
        console.error('Error fetching activities:', error);
        return [];
      }
      
      return (data || []) as Activity[];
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
          activity_type: activityData.activity_type,
          nft_id: activityData.nft_id,
          collection_id: activityData.collection_id,
          from_address: activityData.from_address,
          to_address: activityData.to_address,
          price: activityData.price,
          currency: activityData.currency,
          transaction_hash: activityData.transaction_hash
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
      // Get global activities using the database function
      const { data, error } = await supabase.rpc('get_global_activities');
      
      if (error) {
        console.error('Error fetching global activities:', error);
        return [];
      }
      
      return (data || []) as Activity[];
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