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
  activity_type: 'mint' | 'list' | 'sale' | 'transfer' | 'like' | 'deploy' | 'follow' | 'followed' | 'delist' | 'purchase' | 'bid' | 'auction_start' | 'auction_end' | 'auction_won' | 'auction_outbid' | 'offer_received' | 'offer_made' | 'offer_accepted';
  from_address?: string;
  to_address?: string;
  price?: number;
  currency?: string;
  transaction_hash?: string;
  created_at: string;
  nft_name?: string;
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

  // Get user's activity feed with real-time updates (also serves as notifications)
  const {
    data: activities = [],
    isLoading,
    error
  } = useQuery({
    queryKey: ['user-activity', address],
    queryFn: async () => {
      if (!address) return [];
      
      // Get user ID
      const { data: userData } = await supabase
        .from('users')
        .select('id')
        .ilike('wallet_address', address)
        .single();
      
      if (!userData) {
        console.log('🔔 No user found for address:', address);
        return [];
      }

      console.log('🔔 Fetching activities for user_id:', userData.id);

      // Fetch activities - only select columns that exist in the table
      const { data, error } = await supabase
        .from('activities')
        .select('id, user_id, nft_id, collection_id, activity_type, from_address, to_address, price, currency, transaction_hash, created_at, nft_name, nft_image_url, collection_address, token_id, buyer_address, seller_address')
        .eq('user_id', userData.id)
        .order('created_at', { ascending: false })
        .limit(50);
      
      if (error) {
        console.error('🔔 Error fetching activities:', error);
        throw error;
      }
      
      console.log('🔔 Fetched activities:', data?.length, 'activities');
      console.log('🔔 Sample activity:', data?.[0]);
      
      return data as Activity[];
    },
    enabled: !!address,
    staleTime: 30000,
    refetchInterval: 30000,
  });

  // Get unread notification count
  // Note: is_read column doesn't exist yet, so we count all activities from last 24h as "unread"
  const {
    data: unreadCount = 0
  } = useQuery({
    queryKey: ['unread-activity-count', address],
    queryFn: async () => {
      if (!address) return 0;
      
      const { data: userData } = await supabase
        .from('users')
        .select('id')
        .ilike('wallet_address', address)
        .single();
      
      if (!userData) return 0;

      console.log('🔔 Fetching unread count for user_id:', userData.id);

      // Count activities from last 24 hours as "unread" since is_read column doesn't exist
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      
      const { count, error } = await supabase
        .from('activities')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userData.id)
        .gte('created_at', oneDayAgo);
      
      if (error) {
        console.error('🔔 Error fetching unread count:', error);
        return 0;
      }
      
      console.log('🔔 Unread count (last 24h):', count);
      return count || 0;
    },
    enabled: !!address,
    refetchInterval: 15000,
  });

  // Real-time subscription for activity updates
  useEffect(() => {
    if (!address) return;

    console.log('🔴 Setting up real-time activity listener for:', address);

    let cleanup: (() => void) | undefined;
    let currentUserId: string | null = null;

    // Get user_id first
    const getUserId = async () => {
      const { data: userData } = await supabase
        .from('users')
        .select('id')
        .ilike('wallet_address', address)
        .single();
      
      if (!userData) {
        console.log('🔴 No user found for address:', address);
        return;
      }

      currentUserId = userData.id;

      // Subscribe to activities where this user is the actor
      // IMPORTANT: Each user gets their own unique channel to prevent cross-user notifications
      const channelName = `user-activities-${userData.id}`;
      console.log('🔴 Subscribing to channel:', channelName);
      
      const channel = supabase
        .channel(channelName)
        .on('postgres_changes', {
          event: 'INSERT',
          schema: 'public',
          table: 'activities',
          filter: `user_id=eq.${userData.id}`  // Server-side filter
        }, (payload) => {
          // CRITICAL FIX: Double-check user_id client-side
          // Supabase Realtime applies RLS first, then filter. If RLS is permissive,
          // events for other users might slip through. This is our safety net.
          const newActivity = payload.new as any;
          
          if (newActivity.user_id !== currentUserId) {
            console.log('🔴 BLOCKED: Received activity for wrong user:', {
              expected: currentUserId,
              received: newActivity.user_id,
              type: newActivity.activity_type
            });
            return; // Don't invalidate queries for activities that aren't ours
          }
          
          console.log('🔴 ✅ New activity detected for current user:', userData.id, payload);
          queryClient.invalidateQueries({ queryKey: ['user-activity', address] });
          queryClient.invalidateQueries({ queryKey: ['unread-activity-count', address] });
        })
        .subscribe((status) => {
          console.log('🔴 Subscription status:', status);
          if (status === 'SUBSCRIBED') {
            console.log('✅ Successfully subscribed to user activity notifications');
          }
        });

      cleanup = () => {
        console.log('🔴 Cleaning up activity listener for channel:', channelName);
        supabase.removeChannel(channel);
      };
    };

    getUserId();

    // Cleanup on unmount
    return () => {
      if (cleanup) cleanup();
    };
  }, [address, queryClient]);

  // Mark activity/notification as read
  // Note: is_read column doesn't exist yet, so this is a no-op
  // TODO: Add is_read column to activities table to enable proper read tracking
  const markAsRead = useMutation({
    mutationFn: async (activityIds: string | string[]) => {
      const ids = Array.isArray(activityIds) ? activityIds : [activityIds];
      
      console.log('🔔 markAsRead called (no-op, is_read column not in DB):', ids.length, 'activities');
      // No-op since is_read column doesn't exist
      // When column is added, uncomment:
      // const { error } = await supabase
      //   .from('activities')
      //   .update({ is_read: true })
      //   .in('id', ids);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-activity', address] });
      queryClient.invalidateQueries({ queryKey: ['unread-activity-count', address] });
    },
    onError: (error) => {
      console.error('❌ markAsRead mutation error:', error);
    },
  });

  // Mark all activities as read
  // Note: is_read column doesn't exist yet, so this is a no-op
  const markAllAsRead = useMutation({
    mutationFn: async () => {
      if (!address) {
        console.log('❌ No address for markAllAsRead');
        return;
      }
      
      console.log('🔔 markAllAsRead called (no-op, is_read column not in DB)');
      // No-op since is_read column doesn't exist
      // When column is added, uncomment:
      // const { data: userData } = await supabase
      //   .from('users')
      //   .select('id')
      //   .ilike('wallet_address', address)
      //   .single();
      // if (!userData) return;
      // const { error } = await supabase
      //   .from('activities')
      //   .update({ is_read: true })
      //   .eq('user_id', userData.id)
      //   .eq('is_read', false);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-activity', address] });
      queryClient.invalidateQueries({ queryKey: ['unread-activity-count', address] });
    },
    onError: (error) => {
      console.error('❌ markAllAsRead mutation error:', error);
    },
  });

  // Record activity mutation with duplicate prevention
  const recordActivity = useMutation({
    mutationFn: async (activityData: any) => {
      // Helper function to check for existing activity
      const checkDuplicate = async (data: any) => {
        if (!data.transaction_hash) return false;
        
        const { data: existing } = await supabase
          .from('activities')
          .select('id')
          .eq('transaction_hash', data.transaction_hash)
          .eq('activity_type', data.activity_type)
          .eq('user_id', data.user_id)
          .limit(1);
        
        return existing && existing.length > 0;
      };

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

        // Create activity for seller (if not duplicate)
        if (sellerData) {
          const sellerActivity = {
            user_id: sellerData.id,
            activity_type: 'sale',
            ...activityData
          };
          const isDuplicate = await checkDuplicate(sellerActivity);
          if (!isDuplicate) {
            const { error: sellerError } = await supabase.from('activities').insert(sellerActivity);
            if (sellerError && sellerError.code !== '23505') throw sellerError;
          }
        }

        // Create activity for buyer (if not duplicate)
        if (buyerData) {
          const buyerActivity = {
            user_id: buyerData.id,
            activity_type: 'purchase',
            ...activityData
          };
          const isDuplicate = await checkDuplicate(buyerActivity);
          if (!isDuplicate) {
            const { error: buyerError } = await supabase.from('activities').insert(buyerActivity);
            if (buyerError && buyerError.code !== '23505') throw buyerError;
          }
        }
      } else {
        // Regular activity recording with duplicate check
        if (activityData.transaction_hash && activityData.user_id) {
          const isDuplicate = await checkDuplicate(activityData);
          if (isDuplicate) {
            console.log('⏭️ Skipping duplicate activity:', activityData.activity_type, activityData.transaction_hash);
            return;
          }
        }
        
        const { error } = await supabase.from('activities').insert(activityData);
        // Ignore unique constraint violations (23505)
        if (error && error.code !== '23505') throw error;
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
    isLoadingGlobal,
    unreadCount,
    markAsRead: markAsRead.mutate,
    markAllAsRead: markAllAsRead.mutate,
    isMarkingAsRead: markAsRead.isPending || markAllAsRead.isPending,
  };
}