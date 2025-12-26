import { useState, useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

const LP_PURCHASE_API_BASE = 'https://lumio-bot-production.up.railway.app';

// Types for LP Purchase API
export interface LPBalanceResponse {
  wallet_address: string;
  balance: number;
  last_updated: string;
}

export interface LPPurchaseInitiateRequest {
  type: 'nft';
  item_id: string; // Collection address for NFT minting
  wallet_address: string;
  discord_id?: string;
  lp_amount: number;
}

export interface LPPurchaseInitiateResponse {
  success: boolean;
  purchase_id: string;
  lp_deducted: number;
  new_balance: number;
  expires_at: string;
  message?: string;
  error?: string;
}

export interface LPPurchaseConfirmRequest {
  purchase_id: string;
  tx_hash: string;
}

export interface LPPurchaseConfirmResponse {
  success: boolean;
  message: string;
  purchase_id: string;
  tx_hash?: string;
  error?: string;
}

export interface LPPurchaseCancelRequest {
  purchase_id: string;
}

export interface LPPurchaseCancelResponse {
  success: boolean;
  message: string;
  lp_refunded: number;
  new_balance: number;
  error?: string;
}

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
  purchaseId?: string;
  lpDeducted?: number;
  newBalance?: number;
  expiresAt?: Date;
  txHash?: string;
  error?: string;
}

// Fetch LP balance for a wallet
async function fetchLPBalance(walletAddress: string): Promise<LPBalanceResponse> {
  const response = await fetch(
    `${LP_PURCHASE_API_BASE}/api/lp-purchase/balance/${walletAddress}`
  );
  
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || 'Failed to fetch LP balance');
  }
  
  return response.json();
}

// Initiate LP purchase (deduct LP)
async function initiateLPPurchase(
  request: LPPurchaseInitiateRequest
): Promise<LPPurchaseInitiateResponse> {
  const response = await fetch(`${LP_PURCHASE_API_BASE}/api/lp-purchase/initiate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });
  
  const data = await response.json();
  
  if (!response.ok) {
    throw new Error(data.error || data.message || 'Failed to initiate LP purchase');
  }
  
  return data;
}

// Confirm LP purchase with transaction hash
async function confirmLPPurchase(
  request: LPPurchaseConfirmRequest
): Promise<LPPurchaseConfirmResponse> {
  const response = await fetch(`${LP_PURCHASE_API_BASE}/api/lp-purchase/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });
  
  const data = await response.json();
  
  if (!response.ok) {
    throw new Error(data.error || data.message || 'Failed to confirm LP purchase');
  }
  
  return data;
}

// Cancel LP purchase and refund
async function cancelLPPurchase(
  request: LPPurchaseCancelRequest
): Promise<LPPurchaseCancelResponse> {
  const response = await fetch(`${LP_PURCHASE_API_BASE}/api/lp-purchase/cancel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });
  
  const data = await response.json();
  
  if (!response.ok) {
    throw new Error(data.error || data.message || 'Failed to cancel LP purchase');
  }
  
  return data;
}

/**
 * Hook to fetch and manage LP balance for a wallet
 */
export function useLPBalance(walletAddress: string | null | undefined) {
  return useQuery({
    queryKey: ['lp-balance', walletAddress],
    queryFn: () => fetchLPBalance(walletAddress!),
    enabled: !!walletAddress,
    staleTime: 30_000, // 30 seconds
    refetchInterval: 60_000, // Refresh every minute
    retry: 2,
  });
}

/**
 * Hook to manage the full LP purchase flow for NFT minting
 * Handles: balance check → initiate → await tx → confirm/cancel
 */
export function useLPPurchaseFlow() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<LPPurchaseStatus>({ state: 'idle' });
  
  // Initiate mutation
  const initiateMutation = useMutation({
    mutationFn: initiateLPPurchase,
    onSuccess: (data) => {
      setStatus({
        state: 'awaiting-tx',
        purchaseId: data.purchase_id,
        lpDeducted: data.lp_deducted,
        newBalance: data.new_balance,
        expiresAt: new Date(data.expires_at),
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
    mutationFn: confirmLPPurchase,
    onSuccess: (data) => {
      setStatus((prev) => ({
        ...prev,
        state: 'success',
        txHash: data.tx_hash,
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
    mutationFn: cancelLPPurchase,
    onSuccess: (data) => {
      setStatus({
        state: 'cancelled',
        newBalance: data.new_balance,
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
   * @param discordId - Optional Discord ID for linking
   */
  const startPurchase = useCallback(
    async (
      collectionAddress: string,
      walletAddress: string,
      lpCost: number,
      discordId?: string
    ) => {
      setStatus({ state: 'initiating' });
      
      return initiateMutation.mutateAsync({
        type: 'nft',
        item_id: collectionAddress,
        wallet_address: walletAddress,
        discord_id: discordId,
        lp_amount: lpCost,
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
      if (!status.purchaseId) {
        throw new Error('No active purchase to confirm');
      }
      
      setStatus((prev) => ({ ...prev, state: 'confirming' }));
      
      return confirmMutation.mutateAsync({
        purchase_id: status.purchaseId,
        tx_hash: txHash,
      });
    },
    [status.purchaseId, confirmMutation]
  );
  
  /**
   * Cancel purchase and get LP refunded
   */
  const cancelPurchase = useCallback(async () => {
    if (!status.purchaseId) {
      throw new Error('No active purchase to cancel');
    }
    
    return cancelMutation.mutateAsync({
      purchase_id: status.purchaseId,
    });
  }, [status.purchaseId, cancelMutation]);
  
  /**
   * Reset the purchase flow to idle state
   */
  const reset = useCallback(() => {
    setStatus({ state: 'idle' });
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
  };
}

/**
 * Hook to check if a collection has LP minting enabled
 */
export function useCollectionLPConfig(collectionAddress: string | null | undefined) {
  return useQuery({
    queryKey: ['collection-lp-config', collectionAddress],
    queryFn: async () => {
      const { supabase } = await import('@/integrations/supabase/client');
      const { data, error } = await supabase
        .from('user_contracts')
        .select('lp_minting_enabled, lp_cost')
        .eq('contract_address', collectionAddress!.toLowerCase())
        .single();
      
      if (error) throw error;
      return {
        lpMintingEnabled: data?.lp_minting_enabled ?? false,
        lpCost: data?.lp_cost ?? 0,
      };
    },
    enabled: !!collectionAddress,
    staleTime: 60_000,
  });
}
