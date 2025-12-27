import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';

type Raffle = Database['public']['Tables']['raffles']['Row'];
type RaffleInsert = Database['public']['Tables']['raffles']['Insert'];
type RaffleUpdate = Database['public']['Tables']['raffles']['Update'];

// Fetch all raffles for admin
export function useAdminRaffles() {
  return useQuery({
    queryKey: ['admin', 'raffles'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('raffles')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data as Raffle[];
    },
  });
}

// Create new raffle
export function useCreateRaffle() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (raffle: Omit<RaffleInsert, 'id' | 'created_at'>) => {
      const { data, error } = await supabase
        .from('raffles')
        .insert(raffle)
        .select()
        .single();

      if (error) throw error;
      return data as Raffle;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'raffles'] });
      queryClient.invalidateQueries({ queryKey: ['raffle'] });
    },
  });
}

// Update raffle
export function useUpdateRaffle() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: RaffleUpdate }) => {
      const { data, error } = await supabase
        .from('raffles')
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data as Raffle;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'raffles'] });
      queryClient.invalidateQueries({ queryKey: ['raffle'] });
    },
  });
}

// Delete raffle
export function useDeleteRaffle() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('raffles')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'raffles'] });
      queryClient.invalidateQueries({ queryKey: ['raffle'] });
    },
  });
}

// Add winner to raffle (admin-managed)
export function useAddRaffleWinner() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      raffleId,
      winnerName,
      winnerWallet,
      prizeShare,
    }: {
      raffleId: string;
      winnerName: string;
      winnerWallet?: string;
      prizeShare?: number;
    }) => {
      const { data, error } = await supabase.rpc('add_raffle_winner', {
        p_raffle_id: raffleId as any,
        p_winner_name: winnerName,
        p_winner_wallet: winnerWallet || null,
        p_prize_share: prizeShare || null,
      });

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'raffles'] });
      queryClient.invalidateQueries({ queryKey: ['raffle'] });
      queryClient.invalidateQueries({ queryKey: ['raffle-winners'] });
    },
  });
}

// Get raffle entries (admin view)
export function useRaffleEntries(raffleId: string | null) {
  return useQuery({
    queryKey: ['admin', 'raffle', 'entries', raffleId],
    queryFn: async () => {
      if (!raffleId) return [];

      const { data, error } = await supabase
        .from('raffle_entries')
        .select('*')
        .eq('raffle_id', raffleId)
        .order('ticket_count', { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: !!raffleId,
  });
}
