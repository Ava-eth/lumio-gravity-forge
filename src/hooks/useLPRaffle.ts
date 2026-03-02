import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { 
  getLPBalance, 
  initiateLPPurchase, 
  confirmLPPurchase,
  cancelLPPurchase 
} from '@/services/lpPurchaseApi';

const getTable = (table: string) => (supabase as any).from(table);

// =====================================================
// TYPES
// =====================================================

export interface LPRaffle {
  id: string;
  title: string;
  description: string | null;
  banner_image_url: string | null;
  prize_description: string;
  prize_image_url: string | null;
  start_date: string;
  end_date: string;
  lp_cost_per_ticket: number;
  g_token_prize: number | null;
  custom_prize: string | null;
  max_tickets_per_user: number;
  total_lp_spent: number;
  total_entries: number;
  status: 'upcoming' | 'active' | 'ended' | 'completed';
  winner_wallet: string | null;
  winner_ticket_count: number | null;
  claim_status: 'pending' | 'processing' | 'sent' | 'claimed' | null;
  is_featured: boolean;
  random_seed: string | null;
  random_block_number: number | null;
}

export interface RaffleParticipant {
  wallet: string;
  tickets: number;
  last_active: string;
}

export interface RaffleSummary {
  raffle: LPRaffle;
  stats: {
    total_tickets: number;
    total_lp_spent: number;
    unique_participants: number;
  };
  time_remaining: {
    total_seconds: number;
    hours: number;
    minutes: number;
    seconds: number;
    is_ended: boolean;
  };
}

export interface RaffleWinnerHistory {
  id: string;
  raffle_id: string;
  winner_wallet: string;
  ticket_count: number;
  total_entries: number;
  prize_description: string;
  won_at: string;
  claimed: boolean;
  random_seed: string | null;
  random_block_number: number | null;
  raffles?: {
    title: string;
    g_token_prize: number | null;
  };
}

// =====================================================
// QUERIES
// =====================================================

// Get active LP raffle
export function useActiveLPRaffle() {
  return useQuery({
    queryKey: ['active-lp-raffle'],
    queryFn: async () => {
      const { data, error } = await getTable('raffles')
        .select('*')
        .eq('is_featured', true)
        .in('status', ['upcoming', 'active', 'ended'])
        .order('created_at', { ascending: false })
        .limit(1)
        .single();
      
      if (error && error.code !== 'PGRST116') throw error;
      return data as LPRaffle | null;
    },
    refetchInterval: 10000, // Refetch every 10 seconds
  });
}

// Get raffle summary with stats
export function useLPRaffleSummary(raffleId: string | null) {
  return useQuery({
    queryKey: ['lp-raffle-summary', raffleId],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .rpc('get_lp_raffle_summary', { p_raffle_id: raffleId });
      
      if (error) throw error;
      return data as RaffleSummary;
    },
    enabled: !!raffleId,
    refetchInterval: 5000, // Refetch every 5 seconds for live updates
  });
}

// Get participants list
export function useRaffleParticipants(raffleId: string | null) {
  return useQuery({
    queryKey: ['raffle-participants', raffleId],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .rpc('get_raffle_participants', { p_raffle_id: raffleId });
      
      if (error) throw error;
      return data as {
        participants: RaffleParticipant[];
        total_tickets: number;
        unique_participants: number;
        top_holder_tickets: number;
      };
    },
    enabled: !!raffleId,
    refetchInterval: 15000,
  });
}

// Get user's tickets for a raffle
export function useUserRaffleTickets(raffleId: string | null, walletAddress: string | null) {
  return useQuery({
    queryKey: ['user-raffle-tickets', raffleId, walletAddress],
    queryFn: async () => {
      const { data, error } = await getTable('raffle_entries')
        .select('*')
        .eq('raffle_id', raffleId)
        .eq('user_wallet', walletAddress?.toLowerCase())
        .single();
      
      if (error && error.code !== 'PGRST116') throw error;
      return data as { ticket_count: number } | null;
    },
    enabled: !!raffleId && !!walletAddress,
  });
}

// Get recent winners
export function useRecentRaffleWinners(limit: number = 5) {
  return useQuery({
    queryKey: ['recent-raffle-winners', limit],
    queryFn: async () => {
      const { data, error } = await getTable('raffle_winners')
        .select(`
          *,
          raffles (
            title,
            g_token_prize
          )
        `)
        .order('won_at', { ascending: false })
        .limit(limit);
      
      if (error) throw error;
      return data as RaffleWinnerHistory[];
    },
  });
}

// =====================================================
// MUTATIONS
// =====================================================

// Buy raffle tickets with LP
export function useBuyRaffleTickets() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ 
      walletAddress, 
      raffleId, 
      ticketCount 
    }: { 
      walletAddress: string; 
      raffleId: string; 
      ticketCount: number;
    }) => {
      // Step 1: Get raffle to calculate cost
      const { data: raffle, error: raffleError } = await getTable('raffles')
        .select('lp_cost_per_ticket, status, end_date, title')
        .eq('id', raffleId)
        .single();
      
      if (raffleError || !raffle) {
        return { success: false, reason: 'Raffle not found' };
      }
      
      if (raffle.status !== 'active') {
        return { success: false, reason: 'Raffle is not active' };
      }
      
      if (new Date(raffle.end_date) < new Date()) {
        return { success: false, reason: 'Raffle has ended' };
      }
      
      const totalCost = ticketCount * raffle.lp_cost_per_ticket;
      
      // Step 2: Check LP balance
      try {
        const balanceResponse = await getLPBalance(walletAddress);
        if (balanceResponse.balance < totalCost) {
          return { 
            success: false, 
            reason: `Insufficient LP. You have ${balanceResponse.balance} LP, need ${totalCost} LP.`
          };
        }
      } catch (err: any) {
        return { 
          success: false, 
          reason: err.message || 'Failed to check LP balance'
        };
      }
      
      // Step 3: Initiate LP purchase
      let lpTransaction;
      try {
        lpTransaction = await initiateLPPurchase({
          wallet_address: walletAddress,
          amount: totalCost,
          purchase_type: 'item',
          item_id: `raffle-${raffleId}`,
          item_name: `Raffle Tickets: ${raffle.title}`,
          item_description: `${ticketCount} ticket(s) for raffle`,
        });
      } catch (err: any) {
        return { 
          success: false, 
          reason: err.message || 'Failed to initiate LP purchase'
        };
      }
      
      // Step 4: Create ticket purchase in Supabase
      const { data: result, error: purchaseError } = await (supabase as any)
        .rpc('buy_raffle_tickets', {
          p_wallet_address: walletAddress,
          p_raffle_id: raffleId,
          p_ticket_count: ticketCount,
          p_transaction_id: lpTransaction.transaction_id,
        });
      
      if (purchaseError || !result?.success) {
        // Cancel LP transaction
        await cancelLPPurchase({ 
          transaction_id: lpTransaction.transaction_id,
          reason: result?.reason || purchaseError?.message || 'Failed to buy tickets'
        });
        return { 
          success: false, 
          reason: result?.reason || purchaseError?.message || 'Failed to buy tickets'
        };
      }
      
      // Step 5: Confirm LP deduction
      try {
        await confirmLPPurchase({
          transaction_id: lpTransaction.transaction_id,
          onchain_tx_hash: `raffle-${result.ticket_id}`,
        });
      } catch (err: any) {
        console.error('LP confirmation failed:', err);
        // Continue - tickets are bought but LP may not be deducted
      }
      
      return {
        success: true,
        tickets_bought: result.tickets_bought,
        lp_spent: result.lp_spent,
        total_tickets: result.total_tickets,
        message: result.message,
      };
    },
    onSuccess: (result, variables) => {
      if (result.success) {
        queryClient.invalidateQueries({ queryKey: ['user-raffle-tickets', variables.raffleId, variables.walletAddress] });
        queryClient.invalidateQueries({ queryKey: ['lp-raffle-summary', variables.raffleId] });
        queryClient.invalidateQueries({ queryKey: ['raffle-participants', variables.raffleId] });
        queryClient.invalidateQueries({ queryKey: ['lp-balance', variables.walletAddress.toLowerCase()] });
      }
    },
  });
}

// =====================================================
// COUNTDOWN HOOK
// =====================================================

export function useLPRaffleCountdown(endDate: string | null) {
  return useQuery({
    queryKey: ['lp-raffle-countdown', endDate],
    queryFn: () => {
      if (!endDate) return null;
      
      const now = new Date();
      const end = new Date(endDate);
      const diff = end.getTime() - now.getTime();
      
      if (diff <= 0) {
        return { ended: true, hours: 0, minutes: 0, seconds: 0, totalSeconds: 0 };
      }
      
      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);
      
      return { 
        ended: false, 
        hours, 
        minutes, 
        seconds, 
        totalSeconds: Math.floor(diff / 1000) 
      };
    },
    refetchInterval: 1000,
    enabled: !!endDate,
  });
}

// =====================================================
// HELPER: Format wallet address
// =====================================================
export function formatWalletShort(wallet: string): string {
  if (!wallet) return '';
  return `${wallet.slice(0, 6)}...${wallet.slice(-4)}`;
}
