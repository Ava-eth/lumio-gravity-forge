import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWallet } from './useWallet';
import { useToast } from './use-toast';
import { useEffect } from 'react';

// Debug mode - disabled in production
const DEBUG = import.meta.env.DEV && false;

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
  // Additional fields for notifications
  is_read?: boolean;
  title?: string;
  message?: string;
  user_display_name?: string;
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
        return [];
      }

      // Fetch activities - only select columns that exist in the table
      // CRITICAL: Filter by user_id AND ensure user_id is not null to prevent cross-user notifications
      // NOTE: Exclude 'delist' activity type - not useful as notification
      const { data, error } = await supabase
        .from('activities')
        .select('id, user_id, nft_id, collection_id, activity_type, from_address, to_address, price, currency, transaction_hash, created_at, nft_name, nft_image_url, collection_address, token_id, buyer_address, seller_address, is_read')
        .eq('user_id', userData.id)
        .not('user_id', 'is', null)  // Extra safeguard against null user_id activities
        .neq('activity_type', 'delist')  // Don't show delist as notifications
        .order('created_at', { ascending: false })
        .limit(50);
      
      if (error) {
        console.error('❌ Error fetching activities:', error);
        throw error;
      }
      
      return data as Activity[];
    },
    enabled: !!address,
    staleTime: 3500000,
    refetchInterval: 3600000, // 1 hour
  });

  // Get unread notification count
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

      const { count, error } = await supabase
        .from('activities')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userData.id)
        .not('user_id', 'is', null)  // Extra safeguard
        .neq('activity_type', 'delist')  // Don't count delist in unread
        .eq('is_read', false);
      
      if (error) {
        console.error('❌ Error fetching unread count:', error);
        return 0;
      }
      
      return count || 0;
    },
    enabled: !!address,
    refetchInterval: 3600000, // 1 hour
    staleTime: 3500000,
  });

  // Real-time subscription for activity updates
  useEffect(() => {
    if (!address) return;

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
        return;
      }

      currentUserId = userData.id;

      // Subscribe to activities where this user is the actor
      // IMPORTANT: Each user gets their own unique channel to prevent cross-user notifications
      const channelName = `user-activities-${userData.id}`;
      
      const channel = supabase
        .channel(channelName)
        .on('postgres_changes', {
          event: 'INSERT',
          schema: 'public',
          table: 'activities',
          // NOTE: Server-side filter doesn't work reliably with permissive RLS
          // We MUST check client-side
          filter: `user_id=eq.${userData.id}`
        }, (payload) => {
          // CRITICAL: Must check client-side because permissive RLS means ALL users
          // receive ALL activity inserts, regardless of the filter parameter
          const newActivity = payload.new as any;
          const activityUserId = newActivity?.user_id;
          
          // Debug log to track cross-user notifications
          console.log('🔔 [Realtime] Activity received:', {
            activityId: newActivity?.id,
            activityUserId,
            currentUserId,
            activityType: newActivity?.activity_type,
            match: activityUserId === currentUserId
          });
          
          // STRICT CHECK: Only process if user_id matches exactly
          if (!activityUserId || !currentUserId || activityUserId !== currentUserId) {
            console.log('🔔 [Realtime] IGNORED - Not our activity');
            return; // Don't invalidate queries for activities that aren't ours
          }
          
          console.log('🔔 [Realtime] PROCESSING - This is our activity');
          queryClient.invalidateQueries({ queryKey: ['user-activity', address] });
          queryClient.invalidateQueries({ queryKey: ['unread-activity-count', address] });
        })
        .subscribe();

      cleanup = () => {
        supabase.removeChannel(channel);
      };
    };

    getUserId();

    // Cleanup on unmount
    return () => {
      if (cleanup) cleanup();
    };
  }, [address]); // Remove queryClient from dependencies

  // Mark activity/notification as read
  const markAsRead = useMutation({
    mutationFn: async (activityIds: string | string[]) => {
      const ids = Array.isArray(activityIds) ? activityIds : [activityIds];

      const { error } = await supabase
        .from('activities')
        .update({ is_read: true })
        .in('id', ids);
      
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-activity', address] });
      queryClient.invalidateQueries({ queryKey: ['unread-activity-count', address] });
    },
  });

  // Mark all activities as read
  const markAllAsRead = useMutation({
    mutationFn: async () => {
      if (!address) {
        return;
      }
      
      const { data: userData } = await supabase
        .from('users')
        .select('id')
        .ilike('wallet_address', address)
        .single();
      
      if (!userData) {
        return;
      }

      const { error } = await supabase
        .from('activities')
        .update({ is_read: true })
        .eq('user_id', userData.id)
        .eq('is_read', false);
      
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-activity', address] });
      queryClient.invalidateQueries({ queryKey: ['unread-activity-count', address] });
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
    const channel = supabase
      .channel('global-activities-realtime')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'activities'
      }, (payload) => {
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