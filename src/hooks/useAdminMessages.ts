import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWallet } from './useWallet';
import { toast } from 'sonner';
import { useEffect } from 'react';

export interface AdminMessage {
  id: string;
  from_admin_wallet: string;
  to_wallet: string;
  subject: string;
  message: string;
  category: string;
  priority: string;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
  metadata: Record<string, any>;
}

export interface UserSearchResult {
  wallet_address: string;
  display_name: string | null;
  avatar_url: string | null;
  lp_balance: number;
}

// Hook for users to receive admin messages
export function useAdminMessages() {
  const { address } = useWallet();
  const queryClient = useQueryClient();

  // Get unread count
  const { data: unreadCount = 0, refetch: refetchUnreadCount } = useQuery({
    queryKey: ['admin-messages-unread-count', address],
    queryFn: async (): Promise<number> => {
      if (!address) return 0;
      // Using type assertion since this is a custom function that may not be in types yet
      const { data, error } = await (supabase.rpc as any)('get_unread_admin_messages_count', {
        p_wallet: address.toLowerCase(),
      });
      if (error) {
        console.error('Error fetching unread count:', error);
        return 0;
      }
      return (data as number) || 0;
    },
    enabled: !!address,
    refetchInterval: 30000, // Check every 30 seconds
    staleTime: 25000,
  });

  // Get all messages
  const { data: messages = [], isLoading, refetch: refetchMessages } = useQuery({
    queryKey: ['admin-messages', address],
    queryFn: async (): Promise<AdminMessage[]> => {
      if (!address) return [];
      const { data, error } = await (supabase.rpc as any)('get_admin_messages_for_wallet', {
        p_wallet: address.toLowerCase(),
        p_limit: 50,
      });
      if (error) {
        console.error('Error fetching messages:', error);
        return [];
      }
      return (data || []) as AdminMessage[];
    },
    enabled: !!address,
    refetchInterval: 60000, // Check every minute
    staleTime: 55000,
  });

  // Real-time subscription for new messages
  useEffect(() => {
    if (!address) return;

    const channel = supabase
      .channel(`admin-messages-${address}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'admin_messages',
          filter: `to_wallet=eq.${address.toLowerCase()}`,
        },
        (payload) => {
          // Show toast notification for new message
          const newMessage = payload.new as AdminMessage;
          toast.info(`📬 New Message: ${newMessage.subject}`, {
            description: newMessage.message.substring(0, 100) + '...',
            duration: 8000,
          });
          refetchMessages();
          refetchUnreadCount();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [address, refetchMessages, refetchUnreadCount]);

  // Mark single message as read
  const markAsReadMutation = useMutation({
    mutationFn: async (messageId: string) => {
      if (!address) throw new Error('No wallet connected');
      const { data, error } = await (supabase.rpc as any)('mark_admin_message_read', {
        p_message_id: messageId,
        p_wallet: address.toLowerCase(),
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-messages', address] });
      queryClient.invalidateQueries({ queryKey: ['admin-messages-unread-count', address] });
    },
  });

  // Mark all messages as read
  const markAllAsReadMutation = useMutation({
    mutationFn: async () => {
      if (!address) throw new Error('No wallet connected');
      const { data, error } = await (supabase.rpc as any)('mark_all_admin_messages_read', {
        p_wallet: address.toLowerCase(),
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-messages', address] });
      queryClient.invalidateQueries({ queryKey: ['admin-messages-unread-count', address] });
      toast.success('All messages marked as read');
    },
  });

  return {
    messages,
    unreadCount,
    isLoading,
    markAsRead: markAsReadMutation.mutate,
    markAllAsRead: markAllAsReadMutation.mutate,
    refetch: refetchMessages,
  };
}

// Hook for admins to send messages
export function useAdminMessageSender() {
  const { address } = useWallet();
  const queryClient = useQueryClient();

  // Search users
  const searchUsersMutation = useMutation({
    mutationFn: async (searchQuery: string): Promise<UserSearchResult[]> => {
      const { data, error } = await (supabase.rpc as any)('search_users_by_wallet', {
        p_search: searchQuery,
        p_limit: 20,
      });
      if (error) throw error;
      return (data || []) as UserSearchResult[];
    },
  });

  // Send message
  const sendMessageMutation = useMutation({
    mutationFn: async (data: {
      toWallet: string;
      subject: string;
      message: string;
      category?: string;
      priority?: string;
      metadata?: Record<string, any>;
    }) => {
      if (!address) throw new Error('Not authenticated');

      const { data: result, error } = await (supabase.rpc as any)('send_admin_message', {
        p_from_admin: address.toLowerCase(),
        p_to_wallet: data.toWallet.toLowerCase(),
        p_subject: data.subject,
        p_message: data.message,
        p_category: data.category || 'general',
        p_priority: data.priority || 'normal',
        p_metadata: data.metadata || {},
      });

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-sent-messages'] });
      toast.success('Message sent successfully!');
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to send message');
    },
  });

  // Get sent messages (for admin to see their sent history)
  const { data: sentMessages = [], isLoading: loadingSentMessages } = useQuery({
    queryKey: ['admin-sent-messages', address],
    queryFn: async (): Promise<AdminMessage[]> => {
      if (!address) return [];
      // Query using raw SQL via RPC since the table might not be in types yet
      const { data, error } = await (supabase as any)
        .from('admin_messages')
        .select('*')
        .eq('from_admin_wallet', address.toLowerCase())
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) {
        console.error('Error fetching sent messages:', error);
        return [];
      }
      return (data || []) as AdminMessage[];
    },
    enabled: !!address,
  });

  return {
    searchUsers: searchUsersMutation.mutateAsync,
    isSearching: searchUsersMutation.isPending,
    searchResults: searchUsersMutation.data || [],
    sendMessage: sendMessageMutation.mutate,
    sendMessageAsync: sendMessageMutation.mutateAsync,
    isSending: sendMessageMutation.isPending,
    sentMessages,
    loadingSentMessages,
  };
}

// Get recent raffle winners (for quick messaging)
export function useRecentRaffleWinnersForMessaging() {
  return useQuery({
    queryKey: ['raffle-winners-for-messaging'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('raffle_entries')
        .select(`
          id,
          winner_wallet,
          ticket_count,
          won_at,
          raffles!inner(
            id,
            name,
            g_token_prize,
            custom_prize,
            claim_status
          )
        `)
        .not('winner_wallet', 'is', null)
        .order('won_at', { ascending: false })
        .limit(20);

      if (error) throw error;
      return data;
    },
    staleTime: 60000,
  });
}
