import { useState, useCallback, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import {
  getLPBalance,
  initiateLPPurchase,
  confirmLPPurchase,
  cancelLPPurchase,
  getLPPurchaseHistory,
  LPInitiateResponse,
  LPConfirmResponse,
  LPPurchaseFlow,
} from '@/services/lpPurchaseApi';

// =====================================================
// TYPES
// =====================================================

export interface LPBalance {
  balance: number;
  discordId: string | null;
  displayName: string | null;
  campaignsCompleted: number;
}

export type LPPurchaseState =
  | 'idle'
  | 'checking-balance'
  | 'initiating'
  | 'awaiting-tx'
  | 'confirming'
  | 'success'
  | 'cancelled'
  | 'error';

export interface LPPurchaseStatus {
  state: LPPurchaseState;
  transactionId?: string;
  currentBalance?: number;
  amountToDebit?: number;
  newBalanceAfterConfirm?: number;
  txHash?: string;
  error?: string;
}

// =====================================================
// HOOKS
// =====================================================

/**
 * Hook to fetch LP balance for a wallet
 */
export function useLPBalance(walletAddress: string | null | undefined) {
  return useQuery({
    queryKey: ['lp-balance', walletAddress?.toLowerCase()],
    queryFn: async (): Promise<LPBalance> => {
      const response = await getLPBalance(walletAddress!);
      return {
        balance: response.balance,
        discordId: response.discord_id,
        displayName: response.display_name,
        campaignsCompleted: response.campaigns_completed,
      };
    },
    enabled: !!walletAddress,
    staleTime: 30_000, // 30 seconds
    refetchInterval: 60_000, // Refresh every minute
    retry: 2,
  });
}

/**
 * Hook for the complete LP minting flow
 * Handles: balance check → initiate → await tx → confirm/cancel
 */
export function useLPMint() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<LPPurchaseStatus>({ state: 'idle' });
  const [lpBalance, setLPBalance] = useState<LPBalance | null>(null);
  const [isLoadingBalance, setIsLoadingBalance] = useState(false);

  // Fetch LP balance
  const fetchLPBalance = useCallback(async (walletAddress: string): Promise<LPBalance | null> => {
    if (!walletAddress) return null;
    
    setIsLoadingBalance(true);
    try {
      const response = await getLPBalance(walletAddress);
      const balance: LPBalance = {
        balance: response.balance,
        discordId: response.discord_id,
        displayName: response.display_name,
        campaignsCompleted: response.campaigns_completed,
      };
      setLPBalance(balance);
      return balance;
    } catch (error: any) {
      console.error('Error fetching LP balance:', error);
      // Check if wallet not linked
      if (error.message?.includes('not linked')) {
        toast({
          title: 'Discord Not Connected',
          description: 'Please connect your Discord account in Settings to use LP features.',
          variant: 'destructive',
        });
      }
      return null;
    } finally {
      setIsLoadingBalance(false);
    }
  }, [toast]);

  // Check sufficient balance
  const checkSufficientBalance = useCallback((required: number): boolean => {
    return (lpBalance?.balance || 0) >= required;
  }, [lpBalance]);

  // Initiate LP purchase
  const initiatePurchase = useCallback(async (params: {
    walletAddress: string;
    amount: number;
    collectionAddress: string;
    collectionName?: string;
    tokenId?: string;
  }): Promise<LPInitiateResponse | null> => {
    setStatus({ state: 'initiating' });
    
    try {
      const itemId = params.tokenId 
        ? `${params.collectionAddress}/${params.tokenId}`
        : params.collectionAddress;
      
      const response = await initiateLPPurchase({
        wallet_address: params.walletAddress,
        amount: params.amount,
        purchase_type: 'nft',
        item_id: itemId,
        item_name: params.collectionName || 'NFT Mint',
        item_description: `Minting NFT from collection ${params.collectionAddress}`,
      });
      
      // Store transaction ID for recovery
      localStorage.setItem('lp_pending_tx', JSON.stringify({
        transactionId: response.transaction_id,
        walletAddress: params.walletAddress,
        amount: params.amount,
        itemId,
        createdAt: new Date().toISOString(),
      }));
      
      setStatus({
        state: 'awaiting-tx',
        transactionId: response.transaction_id,
        currentBalance: response.current_balance,
        amountToDebit: response.amount_to_debit,
        newBalanceAfterConfirm: response.new_balance_after_confirm,
      });
      
      return response;
    } catch (error: any) {
      console.error('Error initiating LP purchase:', error);
      setStatus({
        state: 'error',
        error: error.message,
      });
      
      toast({
        title: 'LP Purchase Failed',
        description: error.message || 'Failed to initiate LP purchase',
        variant: 'destructive',
      });
      
      return null;
    }
  }, [toast]);

  // Confirm LP purchase after successful onchain tx
  const confirmPurchase = useCallback(async (txHash: string): Promise<LPConfirmResponse | null> => {
    if (!status.transactionId) {
      toast({
        title: 'Error',
        description: 'No pending transaction to confirm',
        variant: 'destructive',
      });
      return null;
    }
    
    setStatus(prev => ({ ...prev, state: 'confirming' }));
    
    try {
      const response = await confirmLPPurchase({
        transaction_id: status.transactionId,
        onchain_tx_hash: txHash,
      });
      
      // Clear localStorage
      localStorage.removeItem('lp_pending_tx');
      
      // Update balance
      setLPBalance(prev => prev ? {
        ...prev,
        balance: response.new_balance,
      } : null);
      
      // Invalidate queries
      queryClient.invalidateQueries({ queryKey: ['lp-balance'] });
      
      setStatus({
        state: 'success',
        transactionId: response.transaction_id,
        txHash: response.onchain_tx_hash,
      });
      
      toast({
        title: 'LP Purchase Confirmed! 🎉',
        description: `${response.amount_deducted} LP deducted. New balance: ${response.new_balance} LP`,
      });
      
      return response;
    } catch (error: any) {
      console.error('Error confirming LP purchase:', error);
      setStatus(prev => ({
        ...prev,
        state: 'error',
        error: error.message,
      }));
      
      toast({
        title: 'Confirmation Failed',
        description: error.message || 'Failed to confirm LP purchase',
        variant: 'destructive',
      });
      
      return null;
    }
  }, [status.transactionId, toast, queryClient]);

  // Cancel LP purchase
  const cancelPurchase = useCallback(async (reason?: string): Promise<boolean> => {
    if (!status.transactionId) {
      return false;
    }
    
    try {
      await cancelLPPurchase({
        transaction_id: status.transactionId,
        reason,
      });
      
      // Clear localStorage
      localStorage.removeItem('lp_pending_tx');
      
      setStatus({
        state: 'cancelled',
      });
      
      toast({
        title: 'Purchase Cancelled',
        description: 'No LP was deducted.',
      });
      
      return true;
    } catch (error: any) {
      console.error('Error cancelling LP purchase:', error);
      return false;
    }
  }, [status.transactionId, toast]);

  // Reset state
  const reset = useCallback(() => {
    setStatus({ state: 'idle' });
  }, []);

  // Recover pending transaction on mount
  useEffect(() => {
    const pending = LPPurchaseFlow.recoverPendingTransaction();
    if (pending) {
      setStatus({
        state: 'awaiting-tx',
        transactionId: pending.transactionId,
        amountToDebit: pending.amount,
      });
    }
  }, []);

  return {
    // State
    lpBalance,
    isLoadingBalance,
    status,
    isPurchasing: ['initiating', 'awaiting-tx', 'confirming'].includes(status.state),
    
    // Actions
    fetchLPBalance,
    initiatePurchase,
    confirmPurchase,
    cancelPurchase,
    reset,
    
    // Helpers
    checkSufficientBalance,
  };
}

/**
 * Hook to get purchase history
 */
export function useLPPurchaseHistory(walletAddress: string | null | undefined) {
  return useQuery({
    queryKey: ['lp-purchase-history', walletAddress?.toLowerCase()],
    queryFn: async () => {
      const response = await getLPPurchaseHistory(walletAddress!, { limit: 50 });
      return response.purchases;
    },
    enabled: !!walletAddress,
    staleTime: 60_000,
  });
}

/**
 * Hook to check if LP minting is enabled for a collection
 */
export function useLPMintingConfig(collectionAddress: string | null | undefined) {
  return useQuery({
    queryKey: ['lp-minting-config', collectionAddress?.toLowerCase()],
    queryFn: async () => {
      const { supabase } = await import('@/integrations/supabase/client');
      const { data, error } = await supabase
        .from('user_contracts')
        .select('lp_minting_enabled, lp_cost, contract_name')
        .eq('contract_address', collectionAddress!.toLowerCase())
        .single();
      
      if (error) {
        console.error('Error fetching LP minting config:', error);
        return { enabled: false, cost: 0, name: null };
      }
      
      return {
        enabled: data?.lp_minting_enabled ?? false,
        cost: data?.lp_cost ?? 0,
        name: data?.contract_name ?? null,
      };
    },
    enabled: !!collectionAddress,
    staleTime: 60_000,
  });
}

/**
 * Hook to fetch all LP-enabled collections
 */
export function useLPEnabledCollections() {
  const [collections, setCollections] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchLPCollections = useCallback(async () => {
    setIsLoading(true);
    try {
      const { supabase } = await import('@/integrations/supabase/client');
      const { data, error } = await supabase
        .from('user_contracts')
        .select('*')
        .eq('lp_minting_enabled', true)
        .gt('lp_cost', 0)
        .order('created_at', { ascending: false });
      
      if (error) {
        console.error('Error fetching LP collections:', error);
        return;
      }
      
      setCollections(data || []);
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    collections,
    isLoading,
    fetchLPCollections,
  };
}
