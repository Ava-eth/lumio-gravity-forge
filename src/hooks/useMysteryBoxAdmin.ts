import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

// Types aligned with public.mystery_boxes + public.mystery_box_items
export interface MysteryBox {
  id: string;
  name: string;
  description: string | null;
  lp_cost: number;
  theme_color: string | null;
  image_url: string | null;
  stock_limit: number | null;
  stock_remaining: number | null;
  priority: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type MysteryBoxItemType =
  | 'lp_gain'
  | 'lp_loss'
  | 'g_token'
  | 'merchandise'
  | 'nft'
  | 'game_skin'
  | 'discord_role'
  | 'mystery_box'
  | 'nothing';

export type MysteryBoxItemRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export interface MysteryBoxItem {
  id: string;
  box_id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  item_type: MysteryBoxItemType;
  rarity: MysteryBoxItemRarity;
  drop_weight: number;
  value_data: any | null;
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
  mystery_boxes?: { name: string; lp_cost: number; box_image_url?: string } | null;
}
  opened_at: string | null;
  claimed_at: string | null;
  item_id: string | null;
  item_snapshot: any;
  status: 'purchased' | 'opened' | 'claimed' | 'expired';
  mystery_boxes?: { name: string; lp_cost: number } | null;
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
        .order('priority', { ascending: false });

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

export function useAdminBoxPurchases(boxId?: string | null) {
  return useQuery({
    queryKey: ['admin-box-purchases', boxId ?? 'all'],
    queryFn: async () => {
      let query = getTable('user_mystery_boxes')
        .select(
          `
          *,
          mystery_boxes (
            name,
            lp_cost
          )
        `
        )
        .order('purchased_at', { ascending: false })
        .limit(100);

      if (boxId) query = query.eq('box_id', boxId);

      const { data, error } = await query;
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
          description: params.description ?? null,
          lp_cost: params.lp_cost,
          theme_color: params.theme_color ?? null,
          image_url: params.image_url ?? null,
          stock_limit: params.stock_limit ?? null,
          stock_remaining: params.stock_remaining ?? null,
          priority: params.priority ?? 0,
          is_active: params.is_active ?? true,
        })
        .select()
        .single();

      if (error) throw error;
      return data as MysteryBox;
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
      return data as MysteryBox;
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
      const { error } = await getTable('mystery_boxes').delete().eq('id', id);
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
          name: params.name,
          description: params.description ?? null,
          image_url: params.image_url ?? null,
          item_type: params.item_type,
          rarity: params.rarity,
          drop_weight: params.drop_weight ?? 1,
          value_data: params.value_data ?? null,
          is_active: params.is_active ?? true,
        })
        .select()
        .single();

      if (error) throw error;
      return data as MysteryBoxItem;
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
      return data as MysteryBoxItem;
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
      const { error } = await getTable('mystery_box_items').delete().eq('id', id);
      if (error) throw error;
      return boxId;
    },
    onSuccess: (boxId) => {
      queryClient.invalidateQueries({ queryKey: ['admin-box-items', boxId] });
    },
  });
}
