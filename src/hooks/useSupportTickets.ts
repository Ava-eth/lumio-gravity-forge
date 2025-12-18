import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWallet } from './useWallet';
import { toast } from 'sonner';
import { useEffect } from 'react';

export interface SupportTicket {
  id: string;
  user_wallet: string;
  subject: string;
  category: string;
  priority: string;
  status: string;
  last_message_at: string;
  created_at: string;
  unread_admin_messages?: number;
}

export interface SupportMessage {
  id: string;
  ticket_id: string;
  message: string;
  sender_display: string;
  is_admin: boolean;
  created_at: string;
}

export function useSupportTickets() {
  const { address } = useWallet();
  const queryClient = useQueryClient();

  // Get user's active ticket
  const { data: activeTicket, isLoading: loadingTicket, refetch: refetchTicket } = useQuery({
    queryKey: ['active-ticket', address],
    queryFn: async () => {
      if (!address) return null;

      const { data, error } = await supabase.rpc('get_user_active_ticket', {
        p_user_wallet: address.toLowerCase(),
      });

      if (error) throw error;
      return data && data.length > 0 ? data[0] : null;
    },
    enabled: !!address,
    refetchInterval: 3600000, // Check for updates every 1 hour (reduced from 5s to prevent DB overload)
    staleTime: 3500000, // Consider data fresh for 58 minutes
  });

  // Get ticket messages
  const { data: messages = [], isLoading: loadingMessages, refetch: refetchMessages } = useQuery({
    queryKey: ['ticket-messages', activeTicket?.ticket_id],
    queryFn: async () => {
      if (!activeTicket?.ticket_id || !address) return [];

      const { data, error } = await supabase.rpc('get_ticket_messages', {
        p_ticket_id: activeTicket.ticket_id,
        p_requester_wallet: address.toLowerCase(),
      });

      if (error) throw error;
      return data || [];
    },
    enabled: !!activeTicket?.ticket_id && !!address,
    refetchInterval: 3600000, // Check for new messages every 1 hour (reduced from 3s, rely on real-time subscription)
    staleTime: 3500000,
  });

  // Real-time subscription for new messages
  useEffect(() => {
    if (!activeTicket?.ticket_id) return;

    const channel = supabase
      .channel(`ticket-${activeTicket.ticket_id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'support_messages',
          filter: `ticket_id=eq.${activeTicket.ticket_id}`,
        },
        () => {
          refetchMessages();
          refetchTicket();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeTicket?.ticket_id, refetchMessages, refetchTicket]);

  // Create new ticket
  const createTicketMutation = useMutation({
    mutationFn: async (data: { subject: string; category: string; message: string; priority?: string }) => {
      if (!address) throw new Error('No wallet connected');

      // Check if user already has an active ticket
      const existingTicket = await queryClient.getQueryData(['active-ticket', address]);
      if (existingTicket) {
        throw new Error('You already have an active support ticket');
      }

      // Create ticket
      const { data: ticket, error: ticketError } = await supabase
        .from('support_tickets')
        .insert([
          {
            user_wallet: address.toLowerCase(),
            subject: data.subject,
            category: data.category,
            priority: (data.priority || 'normal') as 'low' | 'normal' | 'high' | 'urgent',
            status: 'open' as 'open',
          },
        ])
        .select()
        .single();

      if (ticketError) throw ticketError;

      // Add first message
      const { error: messageError } = await supabase.from('support_messages').insert({
        ticket_id: ticket.id,
        sender_wallet: address.toLowerCase(),
        message: data.message,
        is_admin: false,
      });

      if (messageError) throw messageError;

      return ticket;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['active-ticket', address] });
      toast.success('Support ticket created successfully');
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to create ticket');
    },
  });

  // Send message
  const sendMessageMutation = useMutation({
    mutationFn: async (data: { ticketId: string; message: string }) => {
      if (!address) throw new Error('No wallet connected');

      const { error } = await supabase.from('support_messages').insert({
        ticket_id: data.ticketId,
        sender_wallet: address.toLowerCase(),
        message: data.message,
        is_admin: false,
      });

      if (error) throw error;
    },
    onSuccess: () => {
      refetchMessages();
      refetchTicket();
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to send message');
    },
  });

  // Close ticket
  const closeTicketMutation = useMutation({
    mutationFn: async (ticketId: string) => {
      const { error } = await supabase
        .from('support_tickets')
        .update({
          status: 'closed' as 'closed',
          resolved_at: new Date().toISOString(),
        } as any)
        .eq('id', ticketId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['active-ticket', address] });
      toast.success('Ticket closed successfully');
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to close ticket');
    },
  });

  return {
    activeTicket,
    messages,
    loadingTicket,
    loadingMessages,
    createTicket: createTicketMutation.mutate,
    sendMessage: sendMessageMutation.mutate,
    closeTicket: closeTicketMutation.mutate,
    isCreatingTicket: createTicketMutation.isPending,
    isSendingMessage: sendMessageMutation.isPending,
    refetchMessages,
  };
}

// Admin hook for managing all tickets
export function useAdminSupportTickets() {
  const { address } = useWallet();
  const queryClient = useQueryClient();

  // Get all tickets for admin
  const { data: allTickets = [], isLoading } = useQuery({
    queryKey: ['admin-tickets'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('support_tickets')
        .select('*')
        .order('last_message_at', { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: !!address,
    refetchInterval: 3600000, // 1 hour
    staleTime: 3500000,
  });

  // Send admin message
  const sendAdminMessageMutation = useMutation({
    mutationFn: async (data: { ticketId: string; message: string }) => {
      if (!address) throw new Error('Not authenticated');

      const { error } = await supabase.from('support_messages').insert({
        ticket_id: data.ticketId,
        sender_wallet: address.toLowerCase(),
        message: data.message,
        is_admin: true,
      });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ticket-messages'] });
      toast.success('Message sent');
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to send message');
    },
  });

  // Update ticket status
  const updateTicketStatusMutation = useMutation({
    mutationFn: async (data: { ticketId: string; status: 'open' | 'in_progress' | 'resolved' | 'closed' }) => {
      const { error } = await supabase
        .from('support_tickets')
        .update({
          status: data.status,
          ...(data.status === 'resolved' || data.status === 'closed'
            ? { resolved_at: new Date().toISOString() }
            : {}),
        } as any)
        .eq('id', data.ticketId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-tickets'] });
      toast.success('Ticket status updated');
    },
  });

  // Delete ticket (admin only, for closed tickets)
  const deleteTicketMutation = useMutation({
    mutationFn: async (ticketId: string) => {
      // First delete all messages associated with the ticket
      const { error: messagesError } = await supabase
        .from('support_messages')
        .delete()
        .eq('ticket_id', ticketId);

      if (messagesError) throw messagesError;

      // Then delete the ticket
      const { error: ticketError } = await supabase
        .from('support_tickets')
        .delete()
        .eq('id', ticketId);

      if (ticketError) throw ticketError;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-tickets'] });
      queryClient.invalidateQueries({ queryKey: ['ticket-messages'] });
      toast.success('Ticket deleted successfully');
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to delete ticket');
    },
  });

  return {
    allTickets,
    isLoading,
    sendAdminMessage: sendAdminMessageMutation.mutate,
    updateTicketStatus: updateTicketStatusMutation.mutate,
    deleteTicket: deleteTicketMutation.mutate,
    isSendingMessage: sendAdminMessageMutation.isPending,
    isDeletingTicket: deleteTicketMutation.isPending,
  };
}
