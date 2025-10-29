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
      
      // Get user's activities using the database function
      const { data, error } = await supabase.rpc('get_user_activities', { 
        p_user_wallet: address 
      });
      
      if (error) {
        console.error('Error fetching activities:', error);
        return [];
      }
      
      return (data || []) as Activity[];
    },
    enabled: !!address,
    staleTime: 30000, // Consider data fresh for 30 seconds
  });

  // Real-time subscription for activity updates
  useEffect(() => {
    if (!address) return;

    console.log('🔴 Setting up real-time activity listener for:', address);

    const channel = supabase
      .channel('user-activities-realtime')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'activities',
        filter: `from_address=eq.${address},to_address=eq.${address}`
      }, (payload) => {
        console.log('🔴 New activity detected:', payload);
        // Immediately refetch activities
        queryClient.invalidateQueries({ queryKey: ['user-activity', address] });
      })
      .subscribe();

    return () => {
      console.log('🔴 Cleaning up activity listener');
      supabase.removeChannel(channel);
    };
  }, [address, queryClient]);

  // Record activity automatically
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
      nft_name?: string;
      nft_image_url?: string;
      collection_address?: string;
      token_id?: number;
      buyer_address?: string;
      seller_address?: string;
    }) => {
      if (!address) {
        throw new Error('Wallet not connected');
      }

      // First, get the user ID
      const { data: userData } = await supabase
        .from('users')
        .select('id')
        .eq('wallet_address', address)
        .single();

      if (!userData) {
        throw new Error('User not found');
      }

      console.log('📝 Recording activity:', activityData.activity_type);

      const { error } = await supabase
        .from('activities')
        .insert({
          user_id: userData.id,
          activity_type: activityData.activity_type,
          nft_id: activityData.nft_id,
          collection_id: activityData.collection_id,
          from_address: activityData.from_address || address,
          to_address: activityData.to_address,
          price: activityData.price,
          currency: activityData.currency || 'G',
          transaction_hash: activityData.transaction_hash,
          nft_name: activityData.nft_name,
          nft_image_url: activityData.nft_image_url,
          collection_address: activityData.collection_address,
          token_id: activityData.token_id,
          buyer_address: activityData.buyer_address,
          seller_address: activityData.seller_address
        });
      
      if (error) {
        console.error('Activity recording error:', error);
        throw error;
      }

      console.log('✅ Activity recorded successfully');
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