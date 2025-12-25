import { useState, useCallback } from 'react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

// LP API Base URL - External API
const LP_API_BASE = 'https://api.lumio.io/lp';

interface LPBalance {
  balance: number;
  totalEarned: number;
  totalSpent: number;
}

interface LPPurchaseInitiate {
  referenceId: string;
  lpAmount: number;
  expiresAt: string;
}

interface UseLPMintReturn {
  // State
  lpBalance: LPBalance | null;
  isLoadingBalance: boolean;
  isPurchasing: boolean;
  
  // Actions
  fetchLPBalance: (walletAddress: string) => Promise<LPBalance | null>;
  initiateLPPurchase: (params: {
    walletAddress: string;
    lpAmount: number;
    type: 'nft' | 'item';
    itemId: string;
  }) => Promise<LPPurchaseInitiate | null>;
  confirmLPPurchase: (referenceId: string, txHash: string) => Promise<boolean>;
  cancelLPPurchase: (referenceId: string) => Promise<boolean>;
  
  // Helpers
  checkSufficientBalance: (required: number) => boolean;
}

export function useLPMint(): UseLPMintReturn {
  const { toast } = useToast();
  const [lpBalance, setLPBalance] = useState<LPBalance | null>(null);
  const [isLoadingBalance, setIsLoadingBalance] = useState(false);
  const [isPurchasing, setIsPurchasing] = useState(false);

  // Fetch LP balance from external API
  const fetchLPBalance = useCallback(async (walletAddress: string): Promise<LPBalance | null> => {
    if (!walletAddress) return null;
    
    setIsLoadingBalance(true);
    try {
      const response = await fetch(`${LP_API_BASE}/balance/${walletAddress.toLowerCase()}`);
      
      if (!response.ok) {
        // If API is not available, try local cache
        const { data: localBalance } = await supabase
          .from('lp_balances')
          .select('balance, total_earned, total_spent')
          .eq('user_wallet', walletAddress.toLowerCase())
          .single();
        
        if (localBalance) {
          const balance = {
            balance: localBalance.balance,
            totalEarned: localBalance.total_earned,
            totalSpent: localBalance.total_spent,
          };
          setLPBalance(balance);
          return balance;
        }
        
        throw new Error('Failed to fetch LP balance');
      }
      
      const data = await response.json();
      const balance = {
        balance: data.balance || 0,
        totalEarned: data.totalEarned || 0,
        totalSpent: data.totalSpent || 0,
      };
      
      // Cache locally
      await supabase
        .from('lp_balances')
        .upsert({
          user_wallet: walletAddress.toLowerCase(),
          balance: balance.balance,
          total_earned: balance.totalEarned,
          total_spent: balance.totalSpent,
          last_synced_at: new Date().toISOString(),
        }, {
          onConflict: 'user_wallet',
        });
      
      setLPBalance(balance);
      return balance;
    } catch (error: any) {
      console.error('Error fetching LP balance:', error);
      // Return cached balance if available
      const { data: cachedBalance } = await supabase
        .from('lp_balances')
        .select('balance, total_earned, total_spent')
        .eq('user_wallet', walletAddress.toLowerCase())
        .single();
      
      if (cachedBalance) {
        const balance = {
          balance: cachedBalance.balance,
          totalEarned: cachedBalance.total_earned,
          totalSpent: cachedBalance.total_spent,
        };
        setLPBalance(balance);
        return balance;
      }
      
      return null;
    } finally {
      setIsLoadingBalance(false);
    }
  }, []);

  // Initiate LP purchase
  const initiateLPPurchase = useCallback(async (params: {
    walletAddress: string;
    lpAmount: number;
    type: 'nft' | 'item';
    itemId: string;
  }): Promise<LPPurchaseInitiate | null> => {
    setIsPurchasing(true);
    try {
      const response = await fetch(`${LP_API_BASE}/purchase/initiate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          wallet: params.walletAddress.toLowerCase(),
          amount: params.lpAmount,
          type: params.type,
          item_id: params.itemId,
        }),
      });
      
      if (!response.ok) {
        throw new Error('Failed to initiate LP purchase');
      }
      
      const data = await response.json();
      
      // Record transaction locally
      await supabase
        .from('lp_transactions')
        .insert({
          user_wallet: params.walletAddress.toLowerCase(),
          collection_address: params.itemId.split('/')[0] || params.itemId,
          token_id: params.itemId.split('/')[1] || null,
          transaction_type: 'mint',
          lp_amount: params.lpAmount,
          status: 'pending',
          external_reference_id: data.referenceId,
        });
      
      return {
        referenceId: data.referenceId,
        lpAmount: params.lpAmount,
        expiresAt: data.expiresAt,
      };
    } catch (error: any) {
      console.error('Error initiating LP purchase:', error);
      toast({
        title: 'LP Purchase Failed',
        description: error.message || 'Failed to initiate LP purchase',
        variant: 'destructive',
      });
      return null;
    } finally {
      setIsPurchasing(false);
    }
  }, [toast]);

  // Confirm LP purchase after successful on-chain tx
  const confirmLPPurchase = useCallback(async (referenceId: string, txHash: string): Promise<boolean> => {
    try {
      const response = await fetch(`${LP_API_BASE}/purchase/confirm`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          reference_id: referenceId,
          tx_hash: txHash,
        }),
      });
      
      if (!response.ok) {
        throw new Error('Failed to confirm LP purchase');
      }
      
      // Update local transaction
      await supabase
        .from('lp_transactions')
        .update({
          status: 'confirmed',
          tx_hash: txHash,
        })
        .eq('external_reference_id', referenceId);
      
      toast({
        title: 'LP Purchase Confirmed',
        description: 'Your NFT has been minted with LP!',
      });
      
      return true;
    } catch (error: any) {
      console.error('Error confirming LP purchase:', error);
      toast({
        title: 'Confirmation Failed',
        description: error.message || 'Failed to confirm LP purchase',
        variant: 'destructive',
      });
      return false;
    }
  }, [toast]);

  // Cancel LP purchase
  const cancelLPPurchase = useCallback(async (referenceId: string): Promise<boolean> => {
    try {
      const response = await fetch(`${LP_API_BASE}/purchase/cancel`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          reference_id: referenceId,
        }),
      });
      
      if (!response.ok) {
        throw new Error('Failed to cancel LP purchase');
      }
      
      // Update local transaction
      await supabase
        .from('lp_transactions')
        .update({
          status: 'cancelled',
        })
        .eq('external_reference_id', referenceId);
      
      return true;
    } catch (error: any) {
      console.error('Error cancelling LP purchase:', error);
      return false;
    }
  }, []);

  // Check if user has sufficient balance
  const checkSufficientBalance = useCallback((required: number): boolean => {
    return (lpBalance?.balance || 0) >= required;
  }, [lpBalance]);

  return {
    lpBalance,
    isLoadingBalance,
    isPurchasing,
    fetchLPBalance,
    initiateLPPurchase,
    confirmLPPurchase,
    cancelLPPurchase,
    checkSufficientBalance,
  };
}

// Hook to fetch LP-enabled collections
export function useLPEnabledCollections() {
  const [collections, setCollections] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchLPCollections = useCallback(async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('user_contracts')
        .select(`
          contract_address,
          contract_name,
          contract_symbol,
          display_image,
          lp_enabled,
          lp_price,
          max_supply,
          total_minted
        `)
        .eq('lp_enabled', true)
        .eq('is_public', true)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      setCollections(data || []);
    } catch (error) {
      console.error('Error fetching LP collections:', error);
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
