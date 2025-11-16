import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWallet } from './useWallet';
import { useToast } from './use-toast';
import { useEffect } from 'react';

export interface Activity {
  id: string;
  user_id: string;
  nft_id?: string;
  collection_id?: string;
  activity_type: 'mint' | 'list' | 'sale' | 'transfer' | 'like' | 'deploy' | 'follow' | 'delist' | 'purchase';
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
  nft_image_url?: string;
  collection_address?: string;
  token_id?: number;
  buyer_address?: string;
  seller_address?: string;
}

export function useActivity() {
  const { address } = useWallet();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Get user's activity feed with real-time updates
  const {
    data: activities = [],
    isLoading,
    error
  } = useQuery({
    queryKey: ['user-activity', address],
    queryFn: async () => {
      if (!address) return [];
      
      // TODO: Re-enable when get_user_activities function is created in database
      // Get user's activities using the database function
      // const { data, error } = await supabase.rpc('get_user_activities', { 
      //   p_user_wallet: address 
      // });
      
      // if (error) {
      //   console.error('Error fetching activities:', error);
      //   return [];
      // }
      
      // return (data || []) as Activity[];
      return [];
    },
    enabled: !!address,
    staleTime: 30000, // Consider data fresh for 30 seconds
  });

  // Real-time subscription for activity updates
 useEffect(() => {
  if (!address) return;

  console.log('🔴 Setting up real-time activity listener for:', address);

  // Get user_id first
  const getUserId = async () => {
    const { data: userData } = await supabase
      .from('users')
      .select('id')
      .eq('wallet_address', address)
      .single();
    
    if (!userData) return;

    // Subscribe to activities where this user is the actor
    const channel = supabase
      .channel('user-activities-realtime')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'activities',
        filter: `user_id=eq.${userData.id}`  // ✅ Filter by user_id
      }, (payload) => {
        console.log('🔴 New activity detected:', payload);
        queryClient.invalidateQueries({ queryKey: ['user-activity', address] });
      })
      .subscribe();

    return () => {
      console.log('🔴 Cleaning up activity listener');
      supabase.removeChannel(channel);
    };
  };

  getUserId();
}, [address, queryClient]);

  // Record activity mutation
  const recordActivity = useMutation({
    mutationFn: async (activityData: any) => {
      // For sales, record activity for BOTH seller and buyer
      if (activityData.activity_type === 'sale' || activityData.activity_type === 'purchase') {
        // Get both user IDs
        const { data: sellerData } = await supabase
          .from('users')
          .select('id')
          .eq('wallet_address', activityData.seller_address || activityData.from_address)
          .single();

        const { data: buyerData } = await supabase
          .from('users')
          .select('id')
          .eq('wallet_address', activityData.buyer_address || activityData.to_address)
          .single();

        // Create activity for seller
        if (sellerData) {
          const { error: sellerError } = await supabase.from('activities').insert({
            user_id: sellerData.id,
            activity_type: 'sale',
            ...activityData
          });
          if (sellerError) throw sellerError;
        }

        // Create activity for buyer
        if (buyerData) {
          const { error: buyerError } = await supabase.from('activities').insert({
            user_id: buyerData.id,
            activity_type: 'purchase',
            ...activityData
          });
          if (buyerError) throw buyerError;
        }
      } else {
        // Regular activity recording
        const { error } = await supabase.from('activities').insert(activityData);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      // Activity will auto-update via real-time subscription
    },
    onError: (error: any) => {
      console.error('Activity recording failed:', error);
      // Silent fail - don't show toast for activity recording failures
    }
  });

  // Get global activity feed with real-time updates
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
    },
    staleTime: 30000,
  });

  // Real-time subscription for global activities
  useEffect(() => {
    console.log('🌍 Setting up global activity listener');

    const channel = supabase
      .channel('global-activities-realtime')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'activities'
      }, (payload) => {
        console.log('🌍 New global activity:', payload);
        queryClient.invalidateQueries({ queryKey: ['global-activity'] });
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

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