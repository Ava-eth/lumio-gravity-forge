import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

// Types
export interface RewardSection {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  icon: string;
  badge_text: string | null;
  display_order: number;
  is_active: boolean;
  cards?: RewardCard[];
}

export interface RewardCard {
  id: string;
  section_id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  lp_amount: number;
  interval_type: 'once' | 'hourly' | 'daily' | 'weekly' | 'monthly';
  interval_value: number;
  requirement_type: 'none' | 'discord_role' | 'nft_holder' | 'badge_holder' | 'wallet_activity' | 'galxe_passport' | 'discord_connected';
  requirement_value: Record<string, any>;
  button_text: string;
  display_order: number;
  is_active: boolean;
  total_claims: number;
  total_lp_distributed: number;
}

export interface RewardClaim {
  id: string;
  card_id: string;
  wallet_address: string;
  discord_id: string | null;
  lp_awarded: number;
  claimed_at: string;
  next_claim_at: string | null;
}

export interface ClaimEligibility {
  eligible: boolean;
  reason?: string;
  lp_amount?: number;
  next_claim_at?: string;
  time_remaining_ms?: number;
}

export interface ClaimResult {
  success: boolean;
  claim_id?: string;
  lp_awarded?: number;
  next_claim_at?: string | null;
  message?: string;
  reason?: string;
}

// Helper to get typed supabase client for new tables
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const getTable = (table: string) => (supabase as any).from(table);

// Fetch all reward sections with their cards
export function useRewardSections() {
  return useQuery({
    queryKey: ['reward-sections'],
    queryFn: async () => {
      // Try to use RPC function first (if migration has been applied)
      try {
        const { data, error } = await (supabase as any).rpc('get_reward_sections_with_cards');
        if (!error && data) {
          return data as RewardSection[];
        }
      } catch {
        // RPC doesn't exist yet, fall through to direct query
      }
      
      // Fall back to direct query
      const { data: sections, error } = await getTable('reward_sections')
        .select('*')
        .eq('is_active', true)
        .order('display_order');
      
      if (error) throw error;
      return (sections as RewardSection[]) || [];
    },
    staleTime: 60000, // 1 minute
    refetchInterval: 300000, // 5 minutes
  });
}

// Fetch a single section's cards
export function useSectionCards(sectionId: string | null) {
  return useQuery({
    queryKey: ['section-cards', sectionId],
    queryFn: async () => {
      const { data, error } = await getTable('reward_cards')
        .select('*')
        .eq('section_id', sectionId)
        .eq('is_active', true)
        .order('display_order');
      
      if (error) throw error;
      return (data as RewardCard[]) || [];
    },
    enabled: !!sectionId,
  });
}

// Check claim eligibility for a card
export function useClaimEligibility(cardId: string | null, walletAddress: string | null, discordId: string | null) {
  return useQuery({
    queryKey: ['claim-eligibility', cardId, walletAddress],
    queryFn: async () => {
      try {
        const { data, error } = await (supabase as any)
          .rpc('check_reward_eligibility', {
            p_card_id: cardId as string,
            p_wallet_address: walletAddress as string,
            p_discord_id: discordId || null,
          });
        
        if (error) throw error;
        return data as ClaimEligibility;
      } catch {
        // RPC doesn't exist yet, return default
        return { eligible: false, reason: 'Migration pending' } as ClaimEligibility;
      }
    },
    enabled: !!cardId && !!walletAddress,
    refetchInterval: 30000, // Check every 30 seconds for cooldown updates
  });
}

// Claim a reward
export function useClaimReward() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ 
      cardId, 
      walletAddress, 
      discordId 
    }: { 
      cardId: string; 
      walletAddress: string; 
      discordId?: string | null;
    }) => {
      const { data, error } = await (supabase as any)
        .rpc('process_reward_claim', {
          p_card_id: cardId as string,
          p_wallet_address: walletAddress as string,
          p_discord_id: discordId || null,
        });
      
      if (error) throw error;
      return data as ClaimResult;
    },
    onSuccess: (_, variables) => {
      // Invalidate related queries
      queryClient.invalidateQueries({ queryKey: ['claim-eligibility', variables.cardId] });
      queryClient.invalidateQueries({ queryKey: ['user-claims', variables.walletAddress] });
      queryClient.invalidateQueries({ queryKey: ['reward-sections'] });
    },
  });
}

// Get user's claim history
export function useUserClaims(walletAddress: string | null) {
  return useQuery({
    queryKey: ['user-claims', walletAddress],
    queryFn: async () => {
      const { data, error } = await getTable('reward_claims')
        .select(`
          *,
          reward_cards (
            title,
            lp_amount,
            interval_type
          )
        `)
        .eq('user_wallet', walletAddress?.toLowerCase())
        .order('requested_at', { ascending: false })
        .limit(50);
      
      if (error) throw error;
      return data as any[];
    },
    enabled: !!walletAddress,
  });
}

// Get user's pending cooldowns for all cards
export function useUserCooldowns(walletAddress: string | null) {
  return useQuery({
    queryKey: ['user-cooldowns', walletAddress],
    queryFn: async () => {
      const { data, error } = await getTable('reward_claims')
        .select('card_id, next_claim_at')
        .eq('user_wallet', walletAddress?.toLowerCase())
        .not('next_claim_at', 'is', null)
        .gt('next_claim_at', new Date().toISOString());
      
      if (error) throw error;
      
      // Convert to a map for easy lookup
      const cooldownMap: Record<string, string> = {};
      (data as any[])?.forEach((claim: any) => {
        cooldownMap[claim.card_id] = claim.next_claim_at;
      });
      return cooldownMap;
    },
    enabled: !!walletAddress,
    refetchInterval: 30000, // Refresh every 30 seconds
  });
}
