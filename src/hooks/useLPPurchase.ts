import { useState, useCallback, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getLPBalance,
  initiateLPPurchase as apiInitiateLPPurchase,
  confirmLPPurchase as apiConfirmLPPurchase,
  cancelLPPurchase as apiCancelLPPurchase,
  LPBalanceResponse,
  LPInitiateResponse,
  LPConfirmResponse,
  LPCancelResponse,
  LPPurchaseFlow,
} from '@/services/lpPurchaseApi';

// Re-export types for convenience
export type { LPBalanceResponse, LPInitiateResponse, LPConfirmResponse, LPCancelResponse };

// Purchase state for tracking flow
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

/**
 * Hook to fetch and manage LP balance for a wallet
 * Uses the correct LP Purchase API endpoints
 */
export function useLPBalance(walletAddress: string | null | undefined) {
  return useQuery({
    queryKey: ['lp-balance', walletAddress?.toLowerCase()],
    queryFn: () => getLPBalance(walletAddress!),
    enabled: !!walletAddress,
    staleTime: 30_000, // 30 seconds
    refetchInterval: 60_000, // Refresh every minute
    retry: 2,
  });
}

/**
 * Hook to manage the full LP purchase flow for NFT minting
 * Two-phase commit: initiate (no deduction) → onchain tx → confirm (deduct) OR cancel
 */
export function useLPPurchaseFlow() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<LPPurchaseStatus>({ state: 'idle' });
  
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
  
  // Initiate mutation
  const initiateMutation = useMutation({
    mutationFn: async (params: {
      collectionAddress: string;
      walletAddress: string;
      lpCost: number;
      collectionName?: string;
      tokenId?: string;
    }) => {
      const itemId = params.tokenId 
        ? `${params.collectionAddress}/${params.tokenId}`
        : params.collectionAddress;
      
      return apiInitiateLPPurchase({
        wallet_address: params.walletAddress,
        amount: params.lpCost,
        purchase_type: 'nft',
        item_id: itemId,
        item_name: params.collectionName || 'NFT Mint',
        item_description: `Minting NFT from collection ${params.collectionAddress}`,
      });
    },
    onSuccess: (data) => {
      // Store for recovery
      localStorage.setItem('lp_pending_tx', JSON.stringify({
        transactionId: data.transaction_id,
        amount: data.amount_to_debit,
        createdAt: new Date().toISOString(),
      }));
      
      setStatus({
        state: 'awaiting-tx',
        transactionId: data.transaction_id,
        currentBalance: data.current_balance,
        amountToDebit: data.amount_to_debit,
        newBalanceAfterConfirm: data.new_balance_after_confirm,
      });
    },
    onError: (error: Error) => {
      setStatus({
        state: 'error',
        error: error.message,
      });
    },
  });
  
  // Confirm mutation
  const confirmMutation = useMutation({
    mutationFn: async (txHash: string) => {
      if (!status.transactionId) {
        throw new Error('No active transaction to confirm');
      }
      return apiConfirmLPPurchase({
        transaction_id: status.transactionId,
        onchain_tx_hash: txHash,
      });
    },
    onSuccess: (data) => {
      // Clear recovery data
      localStorage.removeItem('lp_pending_tx');
      
      setStatus((prev) => ({
        ...prev,
        state: 'success',
        txHash: data.onchain_tx_hash,
      }));
      // Invalidate balance cache
      queryClient.invalidateQueries({ queryKey: ['lp-balance'] });
    },
    onError: (error: Error) => {
      setStatus((prev) => ({
        ...prev,
        state: 'error',
        error: error.message,
      }));
    },
  });
  
  // Cancel mutation
  const cancelMutation = useMutation({
    mutationFn: async (reason?: string) => {
      if (!status.transactionId) {
        throw new Error('No active transaction to cancel');
      }
      return apiCancelLPPurchase({
        transaction_id: status.transactionId,
        reason,
      });
    },
    onSuccess: () => {
      // Clear recovery data
      localStorage.removeItem('lp_pending_tx');
      
      setStatus({
        state: 'cancelled',
      });
      // Invalidate balance cache
      queryClient.invalidateQueries({ queryKey: ['lp-balance'] });
    },
    onError: (error: Error) => {
      setStatus((prev) => ({
        ...prev,
        state: 'error',
        error: error.message,
      }));
    },
  });
  
  /**
   * Start LP purchase flow
   * @param collectionAddress - NFT collection address
   * @param walletAddress - User's wallet address
   * @param lpCost - LP amount to spend
   * @param collectionName - Optional collection name for display
   * @param tokenId - Optional token ID if minting specific token
   */
  const startPurchase = useCallback(
    async (
      collectionAddress: string,
      walletAddress: string,
      lpCost: number,
      collectionName?: string,
      tokenId?: string
    ) => {
      setStatus({ state: 'initiating' });
      
      return initiateMutation.mutateAsync({
        collectionAddress,
        walletAddress,
        lpCost,
        collectionName,
        tokenId,
      });
    },
    [initiateMutation]
  );
  
  /**
   * Confirm purchase after successful blockchain transaction
   * @param txHash - Transaction hash from the mint
   */
  const confirmPurchase = useCallback(
    async (txHash: string) => {
      setStatus((prev) => ({ ...prev, state: 'confirming' }));
      return confirmMutation.mutateAsync(txHash);
    },
    [confirmMutation]
  );
  
  /**
   * Cancel purchase - no LP will be deducted
   * @param reason - Optional reason for cancellation
   */
  const cancelPurchase = useCallback(
    async (reason?: string) => {
      return cancelMutation.mutateAsync(reason);
    },
    [cancelMutation]
  );
  
  /**
   * Reset the purchase flow to idle state
   */
  const reset = useCallback(() => {
    setStatus({ state: 'idle' });
    localStorage.removeItem('lp_pending_tx');
  }, []);
  
  return {
    status,
    startPurchase,
    confirmPurchase,
    cancelPurchase,
    reset,
    isLoading: 
      initiateMutation.isPending || 
      confirmMutation.isPending || 
      cancelMutation.isPending,
    // Expose mutation states for more granular control
    isInitiating: initiateMutation.isPending,
    isConfirming: confirmMutation.isPending,
    isCancelling: cancelMutation.isPending,
  };
}

/**
 * Hook to check if a collection has LP minting enabled
 */
export function useCollectionLPConfig(collectionAddress: string | null | undefined) {
  return useQuery({
    queryKey: ['collection-lp-config', collectionAddress?.toLowerCase()],
    queryFn: async () => {
      const { supabase } = await import('@/integrations/supabase/client');
      const { data, error } = await supabase
        .from('user_contracts')
        .select('lp_minting_enabled, lp_cost, contract_name')
        .eq('contract_address', collectionAddress!.toLowerCase())
        .single();
      
      if (error) throw error;
      return {
        lpMintingEnabled: data?.lp_minting_enabled ?? false,
        lpCost: data?.lp_cost ?? 0,
        collectionName: data?.contract_name ?? null,
      };
    },
    enabled: !!collectionAddress,
    staleTime: 60_000,
  });
}
