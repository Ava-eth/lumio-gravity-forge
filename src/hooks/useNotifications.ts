import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "wagmi";
import { useEffect } from "react";
import { toast } from "@/hooks/use-toast";

export interface Notification {
  id: string;
  user_id: string;
  type: string;
  title: string;
  message: string;
  nft_image_url?: string | null;
  nft_name?: string | null;
  collection_address?: string | null;
  token_id?: string | null;
  price?: string | null;
  currency?: string | null;
  from_address?: string | null;
  to_address?: string | null;
  transaction_hash?: string | null;
  is_read: boolean;
  created_at: string;
}

/**
 * Hook to fetch user's notifications with real-time updates
 */
export function useNotifications() {
  const { address } = useAccount();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['notifications', address],
    queryFn: async () => {
      if (!address) return [];

      // Get user ID from wallet address
      const { data: user } = await supabase
        .from('users')
        .select('id')
        .ilike('wallet_address', address)
        .single();

      if (!user) return [];

      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) throw error;
      return data as Notification[];
    },
    enabled: !!address,
    refetchInterval: 30000, // Refetch every 30 seconds
  });

  // Real-time subscription
  useEffect(() => {
    if (!address) return;

    const channel = supabase
      .channel('notifications-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
        },
        (payload) => {
          console.log('🔔 Notification change:', payload);
          queryClient.invalidateQueries({ queryKey: ['notifications', address] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [address, queryClient]);

  return query;
}

/**
 * Hook to get unread notification count
 */
export function useUnreadCount() {
  const { data: notifications = [] } = useNotifications();
  return notifications.filter(n => !n.is_read).length;
}

/**
 * Hook to create a notification
 */
export function useCreateNotification() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: {
      userAddress: string;
      type: string;
      title: string;
      message: string;
      nftImageUrl?: string;
      nftName?: string;
      collectionAddress?: string;
      tokenId?: string;
      price?: string;
      currency?: string;
      fromAddress?: string;
      toAddress?: string;
      transactionHash?: string;
    }) => {
      // Get user ID from wallet address
      const { data: user } = await supabase
        .from('users')
        .select('id')
        .ilike('wallet_address', params.userAddress)
        .single();

      if (!user) {
        // Create user if doesn't exist
        const { data: newUser, error: createError } = await supabase
          .from('users')
          .insert({ wallet_address: params.userAddress.toLowerCase() })
          .select('id')
          .single();

        if (createError) {
          console.error('Failed to create user for notification:', createError);
          return null;
        }

        if (!newUser) return null;
        user.id = newUser.id;
      }

      const { data, error } = await supabase
        .from('notifications')
        .insert({
          user_id: user.id,
          type: params.type,
          title: params.title,
          message: params.message,
          nft_image_url: params.nftImageUrl,
          nft_name: params.nftName,
          collection_address: params.collectionAddress,
          token_id: params.tokenId,
          price: params.price,
          currency: params.currency || 'G',
          from_address: params.fromAddress,
          to_address: params.toAddress,
          transaction_hash: params.transactionHash,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

/**
 * Hook to mark notification(s) as read
 */
export function useMarkAsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (notificationIds: string | string[]) => {
      const ids = Array.isArray(notificationIds) ? notificationIds : [notificationIds];

      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .in('id', ids);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

/**
 * Hook to mark all notifications as read
 */
export function useMarkAllAsRead() {
  const { address } = useAccount();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      if (!address) return;

      // Get user ID
      const { data: user } = await supabase
        .from('users')
        .select('id')
        .ilike('wallet_address', address)
        .single();

      if (!user) return;

      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', user.id)
        .eq('is_read', false);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications', address] });
      toast({
        title: "All notifications marked as read",
      });
    },
  });
}
