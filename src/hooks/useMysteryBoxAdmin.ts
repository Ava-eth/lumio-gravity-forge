import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

// Types
export interface MysteryBox {
  id: string;
  name: string;
  description: string | null;
  box_image_url: string;
  lp_cost: number;
  cooldown_minutes: number;
  is_active: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface MysteryBoxItem {
  id: string;
  box_id: string;
  item_name: string;
  item_description: string | null;
  item_image_url: string;
  item_type: 'lp_gain' | 'lp_loss' | 'g_token' | 'merchandise' | 'nft' | 'game_skin' | 'discord_role' | 'mystery_box' | 'nothing';
  item_value: Record<string, any>;
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
  drop_weight: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface UserMysteryBoxPurchase {
  id: string;
  user_wallet: string;
  box_id: string;
  purchased_at: string;
  can_open_at: string;
  opened_at: string | null;
  claimed_at: string | null;
  item_id: string | null;
  item_snapshot: any;
  status: 'purchased' | 'opened' | 'claimed' | 'expired';
  mystery_boxes?: MysteryBox;
}

// Helper to get typed table
const getTable = (table: string) => (supabase as any).from(table);

// =====================================================
// MYSTERY BOXES QUERIES
// =====================================================

export function useAdminMysteryBoxes() {
  return useQuery({
    queryKey: ['admin-mystery-boxes'],
    queryFn: async () => {
      const { data, error } = await getTable('mystery_boxes')
        .select('*')
        .order('display_order');
      
      if (error) throw error;
      return data as MysteryBox[];
    },
  });
}

export function useAdminBoxItems(boxId: string | null) {
  return useQuery({
    queryKey: ['admin-box-items', boxId],
    queryFn: async () => {
      const { data, error } = await getTable('mystery_box_items')
        .select('*')
        .eq('box_id', boxId)
        .order('rarity', { ascending: false });
      
      if (error) throw error;
      return data as MysteryBoxItem[];
    },
    enabled: !!boxId,
  });
}

export function useAdminBoxPurchases() {
  return useQuery({
    queryKey: ['admin-box-purchases'],
    queryFn: async () => {
      const { data, error } = await getTable('user_mystery_boxes')
        .select(`
          *,
          mystery_boxes (
            name,
            lp_cost
          )
        `)
        .order('purchased_at', { ascending: false })
        .limit(100);
      
      if (error) throw error;
      return data as UserMysteryBoxPurchase[];
    },
  });
}

// =====================================================
// MYSTERY BOX MUTATIONS
// =====================================================

export function useCreateMysteryBox() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (params: Partial<MysteryBox>) => {
      const { data, error } = await getTable('mystery_boxes')
        .insert({
          name: params.name,
          description: params.description,
          box_image_url: params.box_image_url,
          lp_cost: params.lp_cost,
          cooldown_minutes: params.cooldown_minutes || 5,
          is_active: params.is_active ?? true,
          display_order: params.display_order || 0,
        })
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-mystery-boxes'] });
    },
  });
}

export function useUpdateMysteryBox() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ id, params }: { id: string; params: Partial<MysteryBox> }) => {
      const { data, error } = await getTable('mystery_boxes')
        .update({
          ...params,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-mystery-boxes'] });
    },
  });
}

export function useDeleteMysteryBox() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await getTable('mystery_boxes')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-mystery-boxes'] });
    },
  });
}

// =====================================================
// MYSTERY BOX ITEM MUTATIONS
// =====================================================

export function useCreateBoxItem() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (params: Partial<MysteryBoxItem>) => {
      const { data, error } = await getTable('mystery_box_items')
        .insert({
          box_id: params.box_id,
          item_name: params.item_name,
          item_description: params.item_description,
          item_image_url: params.item_image_url,
          item_type: params.item_type,
          item_value: params.item_value || {},
          rarity: params.rarity,
          drop_weight: params.drop_weight || 100,
          is_active: params.is_active ?? true,
        })
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['admin-box-items', variables.box_id] });
    },
  });
}

export function useUpdateBoxItem() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ id, params }: { id: string; params: Partial<MysteryBoxItem> }) => {
      const { data, error } = await getTable('mystery_box_items')
        .update({
          ...params,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['admin-box-items', data.box_id] });
    },
  });
}

export function useDeleteBoxItem() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ id, boxId }: { id: string; boxId: string }) => {
      const { error } = await getTable('mystery_box_items')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
      return boxId;
    },
    onSuccess: (boxId) => {
      queryClient.invalidateQueries({ queryKey: ['admin-box-items', boxId] });
    },
  });
}
