import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

// Types
export interface Raffle {
  id: string;
  title: string;
  description: string | null;
  banner_image_url: string | null;
  prize_description: string;
  prize_image_url: string | null;
  start_date: string;
  end_date: string;
  winner_announcement_date: string | null;
  ticket_collection_address: string;
  ticket_collection_name: string | null;
  ticket_mint_price: number | null;
  total_tickets_minted: number | null;
  prize_pool: number | null;
  ticket_image_url: string | null;
  mint_link: string | null;
  galxe_quest_link: string | null;
  discord_link: string | null;
  twitter_link: string | null;
  status: 'upcoming' | 'active' | 'ended' | 'completed';
  winner_wallet: string | null;
  winner_ticket_count: number | null;
  total_entries: number;
  unique_participants: number;
  is_featured: boolean;
  created_at: string;
  updated_at: string;
}

export interface RaffleEntry {
  id: string;
  raffle_id: string;
  user_wallet: string;
  ticket_count: number;
  last_checked_at: string;
  created_at: string;
  updated_at: string;
}

export interface RaffleWinner {
  id: string;
  raffle_id: string;
  winner_name: string;
  winner_wallet: string | null;
  ticket_count: number;
  prize_share: number | null;
  prize_description: string | null;
  won_at: string;
  raffles?: Raffle;
}

const getTable = (table: string) => (supabase as any).from(table);

// =====================================================
// USER QUERIES
// =====================================================

// Get featured raffle
export function useFeaturedRaffle() {
  return useQuery({
    queryKey: ['featured-raffle'],
    queryFn: async () => {
      const { data, error } = await getTable('raffles')
        .select('*')
        .eq('is_featured', true)
        .in('status', ['upcoming', 'active', 'ended'])
        .order('display_order')
        .limit(1)
        .single();
      
      if (error && error.code !== 'PGRST116') throw error; // PGRST116 = no rows
      return data as Raffle | null;
    },
    refetchInterval: 30000, // Refetch every 30 seconds for countdown
  });
}

// Get all active raffles
export function useActiveRaffles() {
  return useQuery({
    queryKey: ['active-raffles'],
    queryFn: async () => {
      const { data, error } = await getTable('raffles')
        .select('*')
        .in('status', ['upcoming', 'active'])
        .order('start_date', { ascending: false });
      
      if (error) throw error;
      return data as Raffle[];
    },
  });
}

// Get user's raffle entry
export function useUserRaffleEntry(raffleId: string | null, walletAddress: string | null) {
  return useQuery({
    queryKey: ['raffle-entry', raffleId, walletAddress],
    queryFn: async () => {
      const { data, error } = await getTable('raffle_entries')
        .select('*')
        .eq('raffle_id', raffleId)
        .eq('user_wallet', walletAddress?.toLowerCase())
        .single();
      
      if (error && error.code !== 'PGRST116') throw error;
      return data as RaffleEntry | null;
    },
    enabled: !!raffleId && !!walletAddress,
  });
}

// Get raffle statistics
export function useRaffleStats(raffleId: string | null) {
  return useQuery({
    queryKey: ['raffle-stats', raffleId],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .rpc('get_raffle_stats', { p_raffle_id: raffleId });
      
      if (error) throw error;
      return data as {
        total_entries: number;
        unique_participants: number;
        top_holders: Array<{ wallet: string; tickets: number }>;
      };
    },
    enabled: !!raffleId,
    refetchInterval: 60000, // Refetch every minute
  });
}

// Get raffle winners (recent history)
export function useRaffleWinners(limit: number = 10) {
  return useQuery({
    queryKey: ['raffle-winners', limit],
    queryFn: async () => {
      const { data, error } = await getTable('raffle_winners')
        .select(`
          *,
          raffles (
            title,
            prize_description,
            prize_image_url
          )
        `)
        .order('won_at', { ascending: false })
        .limit(limit);
      
      if (error) throw error;
      return data as RaffleWinner[];
    },
  });
}

// =====================================================
// USER MUTATIONS
// =====================================================

// Sync user's ticket count (frontend provides NFT count from Gravity Explorer)
export function useSyncRaffleTickets() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ 
      raffleId, 
      walletAddress, 
      ticketCount 
    }: { 
      raffleId: string; 
      walletAddress: string;
      ticketCount: number;
    }) => {
      const { data, error } = await (supabase as any)
        .rpc('sync_user_raffle_tickets', {
          p_raffle_id: raffleId as string,
          p_wallet_address: walletAddress as string,
          p_ticket_count: ticketCount as number,
        });
      
      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['raffle-entry', variables.raffleId, variables.walletAddress] });
      queryClient.invalidateQueries({ queryKey: ['raffle-stats', variables.raffleId] });
      queryClient.invalidateQueries({ queryKey: ['featured-raffle'] });
    },
  });
}

// =====================================================
// COUNTDOWN HELPER
// =====================================================

export function useRaffleCountdown(endDate: string | null) {
  return useQuery({
    queryKey: ['raffle-countdown', endDate],
    queryFn: () => {
      if (!endDate) return null;
      
      const now = new Date();
      const end = new Date(endDate);
      const diff = end.getTime() - now.getTime();
      
      if (diff <= 0) {
        return { ended: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
      }
      
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);
      
      return { ended: false, days, hours, minutes, seconds };
    },
    refetchInterval: 1000, // Update every second
    enabled: !!endDate,
  });
}
