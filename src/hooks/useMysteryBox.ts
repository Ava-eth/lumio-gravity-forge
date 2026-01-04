import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { MysteryBox, MysteryBoxItem, UserMysteryBoxPurchase } from './useMysteryBoxAdmin';
import { 
  getLPBalance, 
  initiateLPPurchase, 
  confirmLPPurchase,
  cancelLPPurchase 
} from '@/services/lpPurchaseApi';

// Helper to get typed table
const getTable = (table: string) => (supabase as any).from(table);

// Extended types for multi-item support
// These fields are optional since they may not exist in the current DB schema
export interface MysteryBoxWithConfig extends MysteryBox {
  min_items?: number;
  max_items?: number;
  display_order?: number;
  box_image_url?: string | null;
}

export interface WonItem {
  id: string;
  name: string;
  description: string | null;
  item_type: string;
  reward_type?: string; // Alias for item_type
  rarity: string;
  value_data: any;
  image_url: string | null;
  glow_color?: string;
  animation_url?: string;
}

export interface UserMysteryBoxPurchaseExtended extends UserMysteryBoxPurchase {
  items_won: WonItem[];
  can_open_at: string;
}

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
        .order('priority');
      
      if (error) throw error;
      return data as MysteryBoxWithConfig[];
    },
  });
}

// Get user's mystery box purchases
export function useUserMysteryBoxes(walletAddress: string | null) {
  return useQuery({
    queryKey: ['user-mystery-boxes', walletAddress],
    queryFn: async () => {
      console.log('🎁 Fetching mystery boxes for wallet:', walletAddress?.toLowerCase());
      
      const { data, error } = await getTable('user_mystery_boxes')
        .select(`
          *,
          mystery_boxes (
            name,
            description,
            lp_cost
          )
        `)
        .ilike('user_wallet', walletAddress || '')
        .neq('status', 'claimed') // Hide claimed boxes
        .order('created_at', { ascending: false })
        .limit(50);
      
      console.log('🎁 Mystery boxes result:', { data, error });
      
      if (error) {
        console.error('🎁 Mystery boxes fetch error:', error);
        throw error;
      }
      return data as UserMysteryBoxPurchaseExtended[];
    },
    enabled: !!walletAddress,
    staleTime: 10000,
    retry: 2,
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
            lp_cost
          )
        `)
        .eq('id', purchaseId)
        .ilike('user_wallet', walletAddress || '')
        .single();
      
      if (error) throw error;
      return data as UserMysteryBoxPurchaseExtended;
    },
    enabled: !!purchaseId && !!walletAddress,
    refetchInterval: (query) => {
      // Refetch while waiting to open
      const data = query.state.data;
      if (data?.status === 'purchased') {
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

// Get user's active LP boost
export function useActiveLPBoost(walletAddress: string | null) {
  return useQuery({
    queryKey: ['active-lp-boost', walletAddress],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .rpc('get_active_lp_boost', { p_wallet_address: walletAddress });
      
      if (error) throw error;
      return data as {
        has_boost: boolean;
        multiplier: number;
        expires_at?: string;
        days_remaining?: number;
      };
    },
    enabled: !!walletAddress,
    staleTime: 60000,
  });
}

// Get user's mystery box history (claimed)
export function useUserMysteryBoxHistory(walletAddress: string | null) {
  return useQuery({
    queryKey: ['user-mystery-box-history', walletAddress],
    queryFn: async () => {
      const { data, error } = await getTable('user_mystery_boxes')
        .select(`
          *,
          mystery_boxes (
            name,
            description,
            lp_cost
          )
        `)
        .ilike('user_wallet', walletAddress || '')
        .eq('status', 'claimed')
        .order('created_at', { ascending: false })
        .limit(20);
      
      if (error) {
        console.error('🎁 History fetch error:', error);
        throw error;
      }
      return data as UserMysteryBoxPurchaseExtended[];
    },
    enabled: !!walletAddress,
    staleTime: 30000,
  });
}

// =====================================================
// USER MUTATIONS
// =====================================================

// Purchase a mystery box (integrates with LP API)
export function usePurchaseMysteryBox() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ walletAddress, boxId }: { walletAddress: string; boxId: string }) => {
      // Step 1: Get box details
      const { data: box, error: boxError } = await getTable('mystery_boxes')
        .select('*')
        .eq('id', boxId)
        .eq('is_active', true)
        .single();
      
      if (boxError || !box) {
        return { success: false, reason: 'Box not available' };
      }
      
      // Step 2: Check LP balance via bot API
      try {
        const balanceResponse = await getLPBalance(walletAddress);
        if (balanceResponse.balance < box.lp_cost) {
          return { 
            success: false, 
            reason: `Insufficient LP balance. You have ${balanceResponse.balance} LP, need ${box.lp_cost} LP.`
          };
        }
      } catch (err: any) {
        return { 
          success: false, 
          reason: err.message || 'Failed to check LP balance. Make sure you have linked your wallet to Discord.'
        };
      }
      
      // Step 3: Initiate LP purchase (no deduction yet)
      let lpTransaction;
      try {
        lpTransaction = await initiateLPPurchase({
          wallet_address: walletAddress,
          amount: box.lp_cost,
          purchase_type: 'item',
          item_id: `mystery-box-${boxId}`,
          item_name: `Mystery Box: ${box.name}`,
          item_description: box.description || 'Mystery box purchase',
        });
      } catch (err: any) {
        return { 
          success: false, 
          reason: err.message || 'Failed to initiate LP purchase'
        };
      }
      
      // Step 4: Create purchase record in Supabase
      const { data: purchaseResult, error: purchaseError } = await (supabase as any)
        .rpc('purchase_mystery_box', {
          p_wallet_address: walletAddress,
          p_box_id: boxId,
        });
      
      if (purchaseError || !purchaseResult?.success) {
        // Cancel the LP transaction
        await cancelLPPurchase({ 
          transaction_id: lpTransaction.transaction_id,
          reason: purchaseError?.message || purchaseResult?.reason || 'Failed to create purchase record'
        });
        return { 
          success: false, 
          reason: purchaseResult?.reason || purchaseError?.message || 'Failed to purchase box'
        };
      }
      
      // Step 5: Confirm LP deduction (this actually deducts LP)
      try {
        await confirmLPPurchase({
          transaction_id: lpTransaction.transaction_id,
          onchain_tx_hash: `mystery-box-${purchaseResult.purchase_id}`, // Use purchase ID as reference
        });
      } catch (err: any) {
        // LP confirmation failed - purchase record exists but LP not deducted
        // This is a rare edge case that admins should handle
        console.error('LP confirmation failed:', err);
        return {
          success: true,
          message: purchaseResult.message,
          purchase_id: purchaseResult.purchase_id,
          warning: 'LP deduction may have failed. Please contact support if your LP was not deducted.'
        };
      }
      
      return {
        success: true,
        message: purchaseResult.message,
        purchase_id: purchaseResult.purchase_id,
        cooldown_minutes: purchaseResult.cooldown_minutes,
        can_open_at: purchaseResult.can_open_at,
        lp_cost: purchaseResult.lp_cost,
      };
    },
    onSuccess: (result, variables) => {
      if (result.success) {
        queryClient.invalidateQueries({ queryKey: ['user-mystery-boxes', variables.walletAddress] });
        queryClient.invalidateQueries({ queryKey: ['lp-balance', variables.walletAddress.toLowerCase()] });
      }
    },
  });
}

// Open a mystery box (V2 - uses shared pool)
export function useOpenMysteryBox() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ walletAddress, purchaseId }: { walletAddress: string; purchaseId: string }) => {
      // Try V2 first (shared pool), fall back to V1
      let result;
      try {
        const { data, error } = await (supabase as any)
          .rpc('open_mystery_box_v2', {
            p_wallet_address: walletAddress as string,
            p_purchase_id: purchaseId as string,
          });
        
        if (error) {
          // V2 not available, try V1
          const { data: v1Data, error: v1Error } = await (supabase as any)
            .rpc('open_mystery_box', {
              p_wallet_address: walletAddress as string,
              p_purchase_id: purchaseId as string,
            });
          if (v1Error) throw v1Error;
          result = v1Data;
        } else {
          result = data;
        }
      } catch (error: any) {
        throw error;
      }
      
      // Normalize response - handle both 'items' and 'rewards' keys
      // Also normalize item_type/reward_type fields
      if (result?.success) {
        const rawItems = result.items || result.rewards || [];
        const items = rawItems.map((item: any) => ({
          ...item,
          item_type: item.item_type || item.reward_type,
          reward_type: item.reward_type || item.item_type,
        }));
        return {
          ...result,
          rewards: items,
          item: items[0], // For backward compat
        };
      }
      
      return result;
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
