import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { RewardSection, RewardCard } from './useRewards';

// Helper to get typed supabase client for new tables
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const getTable = (table: string) => (supabase as any).from(table);

// Admin types
export interface CreateSectionParams {
  slug: string;
  title: string;
  description?: string;
  icon: string;
  badge_text?: string;
  display_order?: number;
}

export interface UpdateSectionParams {
  title?: string;
  description?: string;
  icon?: string;
  badge_text?: string;
  display_order?: number;
  is_active?: boolean;
}

export interface CreateCardParams {
  section_id: string;
  title: string;
  description?: string;
  image_url?: string;
  lp_amount: number;
  interval_type: 'once' | 'hourly' | 'daily' | 'weekly' | 'monthly';
  interval_value?: number;
  requirement_type: 'none' | 'discord_role' | 'nft_holder' | 'badge_holder' | 'wallet_activity' | 'galxe_passport' | 'discord_connected';
  requirement_value?: Record<string, any>;
  button_text?: string;
  display_order?: number;
}

export interface UpdateCardParams {
  title?: string;
  description?: string;
  image_url?: string;
  lp_amount?: number;
  interval_type?: 'once' | 'hourly' | 'daily' | 'weekly' | 'monthly';
  interval_value?: number;
  requirement_type?: 'none' | 'discord_role' | 'nft_holder' | 'badge_holder' | 'wallet_activity' | 'galxe_passport' | 'discord_connected';
  requirement_value?: Record<string, any>;
  button_text?: string;
  display_order?: number;
  is_active?: boolean;
}

export interface LumioDollLayer {
  id: string;
  layer_level: number;
  lp_cost: number;
  success_rate: number;
  reward_lp: number;
  layer_name: string | null;
  layer_color: string | null;
  is_active: boolean;
}

// =====================================================
// SECTION MANAGEMENT
// =====================================================

// Fetch ALL sections (including inactive) for admin
export function useAdminRewardSections() {
  return useQuery({
    queryKey: ['admin-reward-sections'],
    queryFn: async () => {
      const { data, error } = await getTable('reward_sections')
        .select('*')
        .order('display_order');
      
      if (error) throw error;
      return (data as RewardSection[]) || [];
    },
  });
}

// Create a new section
export function useCreateSection() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (params: CreateSectionParams) => {
      const { data, error } = await getTable('reward_sections')
        .insert({
          slug: params.slug.toLowerCase().replace(/\s+/g, '-'),
          title: params.title,
          description: params.description,
          icon: params.icon,
          badge_text: params.badge_text,
          display_order: params.display_order ?? 0,
          is_active: true,
        })
        .select()
        .single();
      
      if (error) throw error;
      return data as RewardSection;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-reward-sections'] });
      queryClient.invalidateQueries({ queryKey: ['reward-sections'] });
    },
  });
}

// Update a section
export function useUpdateSection() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ id, params }: { id: string; params: UpdateSectionParams }) => {
      const { data, error } = await getTable('reward_sections')
        .update({
          ...params,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return data as RewardSection;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-reward-sections'] });
      queryClient.invalidateQueries({ queryKey: ['reward-sections'] });
    },
  });
}

// Delete a section permanently
export function useDeleteSection() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await getTable('reward_sections')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-reward-sections'] });
      queryClient.invalidateQueries({ queryKey: ['reward-sections'] });
    },
  });
}

// Reorder sections
export function useReorderSections() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (sections: { id: string; display_order: number }[]) => {
      const updates = sections.map(({ id, display_order }) =>
        getTable('reward_sections')
          .update({ display_order })
          .eq('id', id)
      );
      
      await Promise.all(updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-reward-sections'] });
      queryClient.invalidateQueries({ queryKey: ['reward-sections'] });
    },
  });
}

// =====================================================
// CARD MANAGEMENT
// =====================================================

// Fetch ALL cards for a section (including inactive) for admin
export function useAdminSectionCards(sectionId: string | null) {
  return useQuery({
    queryKey: ['admin-section-cards', sectionId],
    queryFn: async () => {
      const { data, error } = await getTable('reward_cards')
        .select('*')
        .eq('section_id', sectionId)
        .order('display_order');
      
      if (error) throw error;
      return (data as RewardCard[]) || [];
    },
    enabled: !!sectionId,
  });
}

// Fetch ALL cards (for overview)
export function useAdminAllCards() {
  return useQuery({
    queryKey: ['admin-all-cards'],
    queryFn: async () => {
      const { data, error } = await getTable('reward_cards')
        .select(`
          *,
          reward_sections (
            title,
            slug
          )
        `)
        .order('display_order');
      
      if (error) throw error;
      return data as any[];
    },
  });
}

// Create a new card
export function useCreateCard() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (params: CreateCardParams) => {
      const { data, error } = await getTable('reward_cards')
        .insert({
          section_id: params.section_id,
          title: params.title,
          description: params.description,
          image_url: params.image_url,
          lp_amount: params.lp_amount,
          interval_type: params.interval_type,
          interval_value: params.interval_value ?? 1,
          requirement_type: params.requirement_type,
          requirement_value: params.requirement_value ?? {},
          button_text: params.button_text ?? 'Claim',
          display_order: params.display_order ?? 0,
          is_active: true,
        })
        .select()
        .single();
      
      if (error) throw error;
      return data as RewardCard;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['admin-section-cards', variables.section_id] });
      queryClient.invalidateQueries({ queryKey: ['admin-all-cards'] });
      queryClient.invalidateQueries({ queryKey: ['reward-sections'] });
    },
  });
}

// Update a card
export function useUpdateCard() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ id, params }: { id: string; params: UpdateCardParams }) => {
      const { data, error } = await getTable('reward_cards')
        .update({
          ...params,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return data as RewardCard;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-section-cards'] });
      queryClient.invalidateQueries({ queryKey: ['admin-all-cards'] });
      queryClient.invalidateQueries({ queryKey: ['reward-sections'] });
    },
  });
}

// Delete a card permanently
export function useDeleteCard() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await getTable('reward_cards')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-section-cards'] });
      queryClient.invalidateQueries({ queryKey: ['admin-all-cards'] });
      queryClient.invalidateQueries({ queryKey: ['reward-sections'] });
    },
  });
}

// Reorder cards
export function useReorderCards() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (cards: { id: string; display_order: number }[]) => {
      const updates = cards.map(({ id, display_order }) =>
        getTable('reward_cards')
          .update({ display_order })
          .eq('id', id)
      );
      
      await Promise.all(updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-section-cards'] });
      queryClient.invalidateQueries({ queryKey: ['admin-all-cards'] });
      queryClient.invalidateQueries({ queryKey: ['reward-sections'] });
    },
  });
}

// =====================================================
// LUMIO DOLL CONFIGURATION
// =====================================================

export function useAdminLumioDollConfig() {
  return useQuery({
    queryKey: ['admin-lumio-doll-config'],
    queryFn: async () => {
      const { data, error } = await getTable('lumio_doll_config')
        .select('*')
        .order('layer_level');
      
      if (error) throw error;
      return (data as LumioDollLayer[]) || [];
    },
  });
}

export function useUpdateLumioDollLayer() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ id, params }: { id: string; params: Partial<LumioDollLayer> }) => {
      const { data, error } = await getTable('lumio_doll_config')
        .update({
          ...params,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return data as LumioDollLayer;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-lumio-doll-config'] });
      queryClient.invalidateQueries({ queryKey: ['lumio-doll-config'] });
    },
  });
}

export function useCreateLumioDollLayer() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (params: Omit<LumioDollLayer, 'id' | 'is_active'>) => {
      const { data, error } = await getTable('lumio_doll_config')
        .insert({
          ...params,
          is_active: true,
        })
        .select()
        .single();
      
      if (error) throw error;
      return data as LumioDollLayer;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-lumio-doll-config'] });
      queryClient.invalidateQueries({ queryKey: ['lumio-doll-config'] });
    },
  });
}

// =====================================================
// CLAIM STATISTICS
// =====================================================

export function useClaimStats() {
  return useQuery({
    queryKey: ['admin-claim-stats'],
    queryFn: async () => {
      // Get total claims by card
      const { data: cardStats, error: cardError } = await getTable('reward_cards')
        .select('id, title, total_claims, total_lp_distributed');
      
      if (cardError) throw cardError;
      
      // Get recent claims
      const { data: recentClaims, error: claimsError } = await getTable('reward_claims')
        .select(`
          *,
          reward_cards (title)
        `)
        .order('claimed_at', { ascending: false })
        .limit(100);
      
      if (claimsError) throw claimsError;
      
      // Calculate totals
      const totalClaims = (cardStats as any[])?.reduce((sum: number, card: any) => sum + (card.total_claims || 0), 0) ?? 0;
      const totalLPDistributed = (cardStats as any[])?.reduce((sum: number, card: any) => sum + Number(card.total_lp_distributed || 0), 0) ?? 0;
      
      return {
        cardStats: cardStats as any[],
        recentClaims: recentClaims as any[],
        totalClaims,
        totalLPDistributed,
      };
    },
  });
}

// =====================================================
// CLAIM RESET (For Testing)
// =====================================================

// Reset all claims for a specific card (delete claim records and reset stats)
export function useResetCardClaims() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (cardId: string) => {
      // Delete all claims for this card
      const { error: claimsError } = await getTable('reward_claims')
        .delete()
        .eq('card_id', cardId);
      
      if (claimsError) throw claimsError;
      
      // Reset the card's claim statistics
      const { error: cardError } = await getTable('reward_cards')
        .update({
          total_claims: 0,
          total_lp_distributed: 0,
          updated_at: new Date().toISOString(),
        })
        .eq('id', cardId);
      
      if (cardError) throw cardError;
      
      return { success: true };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-section-cards'] });
      queryClient.invalidateQueries({ queryKey: ['admin-all-cards'] });
      queryClient.invalidateQueries({ queryKey: ['admin-claim-stats'] });
      queryClient.invalidateQueries({ queryKey: ['reward-sections'] });
      queryClient.invalidateQueries({ queryKey: ['user-claims'] });
      queryClient.invalidateQueries({ queryKey: ['user-cooldowns'] });
    },
  });
}

// Reset claims for a specific wallet on a specific card
export function useResetWalletCardClaim() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ cardId, walletAddress }: { cardId: string; walletAddress: string }) => {
      // Get the claim to know how much LP to subtract
      const { data: claim, error: fetchError } = await getTable('reward_claims')
        .select('lp_awarded')
        .eq('card_id', cardId)
        .eq('wallet_address', walletAddress.toLowerCase())
        .order('claimed_at', { ascending: false })
        .limit(1)
        .single();
      
      if (fetchError && fetchError.code !== 'PGRST116') throw fetchError; // PGRST116 = no rows
      
      if (!claim) {
        return { success: true, message: 'No claim found' };
      }
      
      // Delete the claim
      const { error: deleteError } = await getTable('reward_claims')
        .delete()
        .eq('card_id', cardId)
        .eq('wallet_address', walletAddress.toLowerCase());
      
      if (deleteError) throw deleteError;
      
      // Decrement card stats
      const { data: card } = await getTable('reward_cards')
        .select('total_claims, total_lp_distributed')
        .eq('id', cardId)
        .single();
      
      if (card) {
        await getTable('reward_cards')
          .update({
            total_claims: Math.max(0, (card.total_claims || 0) - 1),
            total_lp_distributed: Math.max(0, (card.total_lp_distributed || 0) - (claim.lp_awarded || 0)),
            updated_at: new Date().toISOString(),
          })
          .eq('id', cardId);
      }
      
      return { success: true };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-section-cards'] });
      queryClient.invalidateQueries({ queryKey: ['admin-all-cards'] });
      queryClient.invalidateQueries({ queryKey: ['admin-claim-stats'] });
      queryClient.invalidateQueries({ queryKey: ['reward-sections'] });
      queryClient.invalidateQueries({ queryKey: ['user-claims'] });
      queryClient.invalidateQueries({ queryKey: ['user-cooldowns'] });
    },
  });
}
