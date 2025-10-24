import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWallet } from './useWallet';
import { toast } from '@/hooks/use-toast';

interface CommissionData {
  id: string;
  collection_address: string;
  token_id: number;
  owner_wallet: string;
  total_likes: number;
  total_views: number;
  commission_balance: number;
  last_calculated_at: string;
}

export function useNFTCommission(ownerWallet?: string) {
  const { address } = useWallet();
  const queryClient = useQueryClient();

  // Get user's total commissions
  const { data: commissions = [], isLoading } = useQuery({
    queryKey: ['nft-commissions', ownerWallet || address],
    queryFn: async () => {
      const wallet = ownerWallet || address;
      if (!wallet) return [];

      const { data, error } = await supabase
        .from('nft_commissions')
        .select('*')
        .eq('owner_wallet', wallet.toLowerCase());

      if (error) throw error;
      return data as CommissionData[];
    },
    enabled: !!(ownerWallet || address),
  });

  // Get total commission balance
  const totalCommission = commissions.reduce((sum, c) => sum + Number(c.commission_balance), 0);

  // Get withdrawal requests
  const { data: withdrawalRequests = [] } = useQuery({
    queryKey: ['withdrawal-requests', address],
    queryFn: async () => {
      if (!address) return [];

      const { data, error } = await supabase
        .from('commission_withdrawals')
        .select('*')
        .eq('user_wallet', address.toLowerCase())
        .order('requested_at', { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: !!address,
  });

  // Request withdrawal
  const requestWithdrawal = useMutation({
    mutationFn: async (amount: number) => {
      if (!address) throw new Error('Please connect your wallet');
      if (amount > totalCommission) throw new Error('Insufficient commission balance');

      // Create withdrawal request
      const { error } = await supabase
        .from('commission_withdrawals')
        .insert({
          user_wallet: address.toLowerCase(),
          amount: amount,
          status: 'pending',
          nft_details: commissions.map(c => ({
            collection_address: c.collection_address,
            token_id: c.token_id,
            commission: c.commission_balance,
          })),
        });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['withdrawal-requests'] });
      toast({
        title: "Withdrawal Requested",
        description: "Your withdrawal request has been submitted to admin for approval.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to request withdrawal",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return {
    commissions,
    totalCommission,
    withdrawalRequests,
    requestWithdrawal,
    isLoading,
    isRequesting: requestWithdrawal.isPending,
  };
}
