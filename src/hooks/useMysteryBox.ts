import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { MysteryBox, MysteryBoxItem, UserMysteryBoxPurchase } from './useMysteryBoxAdmin';

// Helper to get typed table
const getTable = (table: string) => (supabase as any).from(table);

// =====================================================
// USER QUERIES
// =====================================================

// Get all available mystery boxes
export function useMysteryBoxes() {
  return useQuery({
    queryKey: ['mystery-boxes'],
    queryFn: async () => {
      const { data, error } = await getTable('mystery_boxes')
        .select('*')
        .eq('is_active', true)
        .order('display_order');
      
      if (error) throw error;
      return data as MysteryBox[];
    },
  });
}

// Get user's mystery box purchases
export function useUserMysteryBoxes(walletAddress: string | null) {
  return useQuery({
    queryKey: ['user-mystery-boxes', walletAddress],
    queryFn: async () => {
      const { data, error } = await getTable('user_mystery_boxes')
        .select(`
          *,
          mystery_boxes (
            name,
            description,
            box_image_url,
            lp_cost
          )
        `)
        .eq('user_wallet', walletAddress?.toLowerCase())
        .order('purchased_at', { ascending: false })
        .limit(50);
      
      if (error) throw error;
      return data as UserMysteryBoxPurchase[];
    },
    enabled: !!walletAddress,
  });
}

// Get specific purchase by ID
export function useMysteryBoxPurchase(purchaseId: string | null, walletAddress: string | null) {
  return useQuery({
    queryKey: ['mystery-box-purchase', purchaseId],
    queryFn: async () => {
      const { data, error } = await getTable('user_mystery_boxes')
        .select(`
          *,
          mystery_boxes (
            name,
            description,
            box_image_url
          )
        `)
        .eq('id', purchaseId)
        .eq('user_wallet', walletAddress?.toLowerCase())
        .single();
      
      if (error) throw error;
      return data as UserMysteryBoxPurchase;
    },
    enabled: !!purchaseId && !!walletAddress,
    refetchInterval: (query) => {
      // Refetch while waiting to open
      const data = query.state.data;
      if (data?.status === 'purchased' && data?.can_open_at) {
        const canOpen = new Date(data.can_open_at);
        const now = new Date();
        if (canOpen > now) {
          return 1000; // Refetch every second for countdown
        }
      }
      return false;
    },
  });
}

// =====================================================
// USER MUTATIONS
// =====================================================

// Purchase a mystery box
export function usePurchaseMysteryBox() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ walletAddress, boxId }: { walletAddress: string; boxId: string }) => {
      const { data, error } = await (supabase as any)
        .rpc('purchase_mystery_box', {
          p_wallet_address: walletAddress as string,
          p_box_id: boxId as string,
        });
      
      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['user-mystery-boxes', variables.walletAddress] });
    },
  });
}

// Open a mystery box
export function useOpenMysteryBox() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ walletAddress, purchaseId }: { walletAddress: string; purchaseId: string }) => {
      const { data, error } = await (supabase as any)
        .rpc('open_mystery_box', {
          p_wallet_address: walletAddress as string,
          p_purchase_id: purchaseId as string,
        });
      
      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['user-mystery-boxes', variables.walletAddress] });
      queryClient.invalidateQueries({ queryKey: ['mystery-box-purchase', variables.purchaseId] });
    },
  });
}

// Claim mystery box reward
export function useClaimMysteryBoxReward() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ walletAddress, purchaseId }: { walletAddress: string; purchaseId: string }) => {
      const { data, error } = await (supabase as any)
        .rpc('claim_mystery_box_reward', {
          p_wallet_address: walletAddress as string,
          p_purchase_id: purchaseId as string,
        });
      
      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['user-mystery-boxes', variables.walletAddress] });
      queryClient.invalidateQueries({ queryKey: ['mystery-box-purchase', variables.purchaseId] });
    },
  });
}

// Helper to calculate time remaining
export function useBoxCooldown(canOpenAt: string | null) {
  return useQuery({
    queryKey: ['box-cooldown', canOpenAt],
    queryFn: () => {
      if (!canOpenAt) return null;
      
      const now = new Date();
      const openTime = new Date(canOpenAt);
      const diff = openTime.getTime() - now.getTime();
      
      if (diff <= 0) return null;
      
      const minutes = Math.floor(diff / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);
      
      return {
        minutes,
        seconds,
        totalSeconds: Math.floor(diff / 1000),
        canOpen: false,
      };
    },
    refetchInterval: 1000, // Update every second
    enabled: !!canOpenAt,
  });
}
