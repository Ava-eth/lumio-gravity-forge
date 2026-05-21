/**
 * LP Purchase API Service
 * Base URL: https://lumio-bot-production.up.railway.app/api/lp-purchase
 * 
 * Two-phase commit flow:
 * 1. Initiate (no LP deducted) → Returns transaction_id
 * 2. Onchain transaction completes
 * 3. Confirm (LP deducted) OR Cancel (no LP deducted)
 */

const LP_PURCHASE_API_BASE = 'https://lumio-bot-production.up.railway.app/api/lp-purchase';
const LP_AWARD_API_BASE = 'https://lumio-bot-production.up.railway.app/api/lp';

// =====================================================
// TYPES
// =====================================================

export interface LPBalanceResponse {
  success: boolean;
  wallet_address: string;
  discord_id: string;
  display_name: string;
  balance: number;
  campaigns_completed: number;
}

// LP Award Types (for Rewards Hub)
export interface LPAwardRequest {
  wallet_address: string;
  amount: number;
  reward_type: string;
  reward_card_id: string;
  reward_card_title?: string;
  claim_id: string;
}

export interface LPAwardResponse {
  success: boolean;
  wallet_address?: string;
  discord_id?: string;
  display_name?: string;
  amount_awarded?: number;
  previous_balance?: number;
  new_balance?: number;
  claim_id?: string;
  message?: string;
  error?: string;
  awarded_at?: string;
}

export interface LPAwardHistoryResponse {
  success: boolean;
  wallet_address: string;
  awards: Array<{
    id: number;
    claim_id: string;
    wallet_address: string;
    discord_id: string;
    amount: number;
    reward_type: string;
    reward_card_id: string;
    reward_card_title: string;
    created_at: string;
  }>;
  total: number;
}

export interface LPInitiateRequest {
  wallet_address: string;
  amount: number;
  purchase_type: 'nft' | 'item' | 'bundle' | 'reward';
  item_id: string;
  item_name?: string;
  item_description?: string;
}

export interface LPInitiateResponse {
  success: boolean;
  transaction_id: string;
  discord_id: string;
  current_balance: number;
  amount_to_debit: number;
  new_balance_after_confirm: number;
  message: string;
  note: string;
  // Error fields
  error?: string;
}

export interface LPConfirmRequest {
  transaction_id: string;
  onchain_tx_hash: string;
}

export interface LPConfirmResponse {
  success: boolean;
  message: string;
  transaction_id: string;
  amount_deducted: number;
  previous_balance: number;
  new_balance: number;
  onchain_tx_hash: string;
  // Error fields
  error?: string;
}

export interface LPCancelRequest {
  transaction_id: string;
  reason?: string;
}

export interface LPCancelResponse {
  success: boolean;
  message: string;
  transaction_id: string;
  // Error fields
  error?: string;
}

export interface LPRefundRequest {
  transaction_id: string;
  reason: string;
  refund_tx_id?: string;
}

export interface LPRefundResponse {
  success: boolean;
  message: string;
  transaction_id: string;
  amount_refunded: number;
  previous_balance: number;
  new_balance: number;
  refund_tx_id: string;
  // Error fields
  error?: string;
}

export interface LPPurchaseStatusResponse {
  success: boolean;
  purchase: {
    transaction_id: string;
    status: 'pending' | 'confirmed' | 'cancelled';
    amount: number;
    purchase_type: string;
    item_id: string;
    item_name: string | null;
    wallet_address: string;
    created_at: string;
    confirmed_at: string | null;
    onchain_tx_hash: string | null;
    refunded: boolean;
    refund_reason: string | null;
    refunded_at: string | null;
  };
  // Error fields
  error?: string;
}

export interface LPPurchaseHistoryResponse {
  success: boolean;
  wallet_address: string;
  discord_id: string;
  purchases: Array<{
    transaction_id: string;
    status: 'pending' | 'confirmed' | 'cancelled';
    amount: number;
    purchase_type: string;
    item_id: string;
    item_name: string | null;
    created_at: string;
    confirmed_at: string | null;
    onchain_tx_hash: string | null;
    refunded: boolean;
  }>;
  total: number;
  // Error fields
  error?: string;
}

export interface LPErrorResponse {
  success: false;
  error: string;
  message: string;
}

// =====================================================
// API FUNCTIONS
// =====================================================

/**
 * Check LP balance for a wallet address
 * GET /api/lp-purchase/balance/:wallet
 */
export async function getLPBalance(walletAddress: string): Promise<LPBalanceResponse> {
  const response = await fetch(
    `${LP_PURCHASE_API_BASE}/balance/${walletAddress.toLowerCase()}`
  );
  
  const data = await response.json();
  
  if (!response.ok || !data.success) {
    throw new Error(data.message || data.error || 'Failed to fetch LP balance');
  }
  
  return data;
}

/**
 * Initiate LP purchase - creates pending transaction, NO LP deducted
 * POST /api/lp-purchase/initiate
 */
export async function initiateLPPurchase(
  request: LPInitiateRequest
): Promise<LPInitiateResponse> {
  const response = await fetch(`${LP_PURCHASE_API_BASE}/initiate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      wallet_address: request.wallet_address.toLowerCase(),
      amount: request.amount,
      purchase_type: request.purchase_type,
      item_id: request.item_id,
      item_name: request.item_name,
      item_description: request.item_description,
    }),
  });
  
  const data = await response.json();
  
  if (!response.ok || !data.success) {
    throw new Error(data.message || data.error || 'Failed to initiate LP purchase');
  }
  
  return data;
}

/**
 * Confirm LP purchase after successful onchain transaction - DEDUCTS LP
 * POST /api/lp-purchase/confirm
 */
export async function confirmLPPurchase(
  request: LPConfirmRequest
): Promise<LPConfirmResponse> {
  const response = await fetch(`${LP_PURCHASE_API_BASE}/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });
  
  const data = await response.json();
  
  if (!response.ok || !data.success) {
    throw new Error(data.message || data.error || 'Failed to confirm LP purchase');
  }
  
  return data;
}

/**
 * Cancel pending LP purchase - NO LP was deducted
 * POST /api/lp-purchase/cancel
 */
export async function cancelLPPurchase(
  request: LPCancelRequest
): Promise<LPCancelResponse> {
  const response = await fetch(`${LP_PURCHASE_API_BASE}/cancel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });
  
  const data = await response.json();
  
  if (!response.ok || !data.success) {
    throw new Error(data.message || data.error || 'Failed to cancel LP purchase');
  }
  
  return data;
}

/**
 * Refund a confirmed purchase (Admin only) - RESTORES LP
 * POST /api/lp-purchase/refund
 */
export async function refundLPPurchase(
  request: LPRefundRequest
): Promise<LPRefundResponse> {
  const response = await fetch(`${LP_PURCHASE_API_BASE}/refund`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });
  
  const data = await response.json();
  
  if (!response.ok || !data.success) {
    throw new Error(data.message || data.error || 'Failed to refund LP purchase');
  }
  
  return data;
}

/**
 * Get status of a purchase transaction
 * GET /api/lp-purchase/status/:transaction_id
 */
export async function getLPPurchaseStatus(
  transactionId: string
): Promise<LPPurchaseStatusResponse> {
  const response = await fetch(
    `${LP_PURCHASE_API_BASE}/status/${transactionId}`
  );
  
  const data = await response.json();
  
  if (!response.ok || !data.success) {
    throw new Error(data.message || data.error || 'Failed to get purchase status');
  }
  
  return data;
}

/**
 * Get purchase history for a wallet
 * GET /api/lp-purchase/history/:wallet
 */
export async function getLPPurchaseHistory(
  walletAddress: string,
  options?: { limit?: number; status?: 'pending' | 'confirmed' | 'cancelled' }
): Promise<LPPurchaseHistoryResponse> {
  const params = new URLSearchParams();
  if (options?.limit) params.append('limit', options.limit.toString());
  if (options?.status) params.append('status', options.status);
  
  const url = `${LP_PURCHASE_API_BASE}/history/${walletAddress.toLowerCase()}${
    params.toString() ? `?${params.toString()}` : ''
  }`;
  
  const response = await fetch(url);
  const data = await response.json();
  
  if (!response.ok || !data.success) {
    throw new Error(data.message || data.error || 'Failed to get purchase history');
  }
  
  return data;
}

// =====================================================
// HELPER CLASS FOR PURCHASE FLOW
// =====================================================

export class LPPurchaseFlow {
  private transactionId: string | null = null;
  private walletAddress: string;
  
  constructor(walletAddress: string) {
    this.walletAddress = walletAddress.toLowerCase();
  }
  
  /**
   * Step 1: Initiate purchase (no LP deducted yet)
   */
  async initiate(params: {
    amount: number;
    purchaseType: 'nft' | 'item' | 'bundle' | 'reward';
    itemId: string;
    itemName?: string;
    itemDescription?: string;
  }): Promise<LPInitiateResponse> {
    const response = await initiateLPPurchase({
      wallet_address: this.walletAddress,
      amount: params.amount,
      purchase_type: params.purchaseType,
      item_id: params.itemId,
      item_name: params.itemName,
      item_description: params.itemDescription,
    });
    
    this.transactionId = response.transaction_id;
    
    // Store in localStorage for recovery
    localStorage.setItem('lp_pending_tx', JSON.stringify({
      transactionId: this.transactionId,
      walletAddress: this.walletAddress,
      amount: params.amount,
      itemId: params.itemId,
      createdAt: new Date().toISOString(),
    }));
    
    return response;
  }
  
  /**
   * Step 2a: Confirm after successful onchain transaction (LP deducted)
   */
  async confirm(onchainTxHash: string): Promise<LPConfirmResponse> {
    if (!this.transactionId) {
      throw new Error('No pending transaction to confirm');
    }
    
    const response = await confirmLPPurchase({
      transaction_id: this.transactionId,
      onchain_tx_hash: onchainTxHash,
    });
    
    // Clear localStorage
    localStorage.removeItem('lp_pending_tx');
    this.transactionId = null;
    
    return response;
  }
  
  /**
   * Step 2b: Cancel if onchain transaction failed (no LP deducted)
   */
  async cancel(reason?: string): Promise<LPCancelResponse> {
    if (!this.transactionId) {
      throw new Error('No pending transaction to cancel');
    }
    
    const response = await cancelLPPurchase({
      transaction_id: this.transactionId,
      reason,
    });
    
    // Clear localStorage
    localStorage.removeItem('lp_pending_tx');
    this.transactionId = null;
    
    return response;
  }
  
  /**
   * Get balance
   */
  async getBalance(): Promise<LPBalanceResponse> {
    return getLPBalance(this.walletAddress);
  }
  
  /**
   * Recover pending transaction from localStorage
   */
  static recoverPendingTransaction(): {
    transactionId: string;
    walletAddress: string;
    amount: number;
    itemId: string;
    createdAt: string;
  } | null {
    try {
      const stored = localStorage.getItem('lp_pending_tx');
      if (!stored) return null;
      return JSON.parse(stored);
    } catch {
      return null;
    }
  }
  
  /**
   * Clear pending transaction from localStorage
   */
  static clearPendingTransaction(): void {
    localStorage.removeItem('lp_pending_tx');
  }
}

// =====================================================
// LP AWARD API FUNCTIONS (for Rewards Hub)
// =====================================================

/**
 * Award LP to a user for claiming a reward
 * POST /api/lp/award
 * 
 * Uses claim_id as idempotency key - safe to retry on network errors
 */
export async function awardLP(request: LPAwardRequest): Promise<LPAwardResponse> {
  const response = await fetch(`${LP_AWARD_API_BASE}/award`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      wallet_address: request.wallet_address.toLowerCase(),
      amount: request.amount,
      reward_type: request.reward_type,
      reward_card_id: request.reward_card_id,
      reward_card_title: request.reward_card_title,
      claim_id: request.claim_id,
    }),
  });
  
  const data = await response.json();
  
  // 409 is "already_processed" - not a fatal error, LP was already awarded
  if (response.status === 409) {
    return {
      success: false,
      error: 'already_processed',
      message: data.message || 'This claim has already been awarded LP',
      claim_id: data.claim_id,
      awarded_at: data.awarded_at,
      amount_awarded: data.amount_awarded,
    };
  }
  
  if (!response.ok) {
    return {
      success: false,
      error: data.error || 'award_failed',
      message: data.message || 'Failed to award LP',
    };
  }
  
  return data;
}

/**
 * Get LP award history for a wallet (reward claims only)
 * GET /api/lp/award-history/:wallet
 */
export async function getLPAwardHistory(
  walletAddress: string,
  limit: number = 50
): Promise<LPAwardHistoryResponse> {
  const url = `${LP_AWARD_API_BASE}/award-history/${walletAddress.toLowerCase()}?limit=${limit}`;
  console.log('[getLPAwardHistory] Fetching:', url);
  
  const response = await fetch(url);
  const data = await response.json();
  
  console.log('[getLPAwardHistory] Response:', { status: response.status, data });
  
  if (!response.ok || !data.success) {
    throw new Error(data.message || data.error || 'Failed to fetch LP award history');
  }
  
  return data;
}
