import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWallet } from './useWallet';
import { toast } from 'sonner';

export interface CommissionSummary {
  staking_rewards: number;
  engagement_rewards: number;
  sales_commission: number;
  total_pending: number;
  lifetime_total: number;
}

export function useCommissions() {
  const { address } = useWallet();
  const queryClient = useQueryClient();

  // Fetch commission summary
  const { data: commissionSummary, isLoading } = useQuery<CommissionSummary>({
    queryKey: ['commissions', address],
    queryFn: async () => {
      if (!address) throw new Error('No wallet connected');

      const { data, error } = await supabase.rpc('get_user_commission_summary', {
        p_user_wallet: address.toLowerCase(),
      });

      if (error) throw error;

      // If no data exists, return zero values
      if (!data || data.length === 0) {
        return {
          staking_rewards: 0,
          engagement_rewards: 0,
          sales_commission: 0,
          total_pending: 0,
          lifetime_total: 0,
        };
      }

      return data[0];
    },
    enabled: !!address,
    refetchInterval: 3600000, // Refetch every 1 hour (reduced from 30s)
    staleTime: 3500000,
  });

  // Fetch staking rewards details
  const { data: stakingRewards } = useQuery({
    queryKey: ['staking-rewards', address],
    queryFn: async () => {
      if (!address) throw new Error('No wallet connected');

      const { data, error } = await supabase
        .from('nft_staking_rewards')
        .select('*')
        .eq('staker_wallet', address.toLowerCase())
        .eq('is_active', true);

      if (error) throw error;
      return data || [];
    },
    enabled: !!address,
  });

  // Calculate pending staking rewards for a specific NFT
  const calculateStakingReward = async (collectionAddress: string, tokenId: number) => {
    if (!address) return 0;

    const { data, error } = await supabase.rpc('calculate_staking_rewards', {
      p_staker_wallet: address.toLowerCase(),
      p_collection_address: collectionAddress.toLowerCase(),
      p_token_id: tokenId,
    });

    if (error) {
      console.error('Error calculating staking reward:', error);
      return 0;
    }

    return Number(data) || 0;
  };

  // Update commission summary
  const updateCommissionMutation = useMutation({
    mutationFn: async (updates: {
      pending_staking_rewards?: number;
      pending_engagement_rewards?: number;
      pending_sales_commission?: number;
      total_all_rewards?: number;
      lifetime_claimed?: number;
    }) => {
      if (!address) throw new Error('No wallet connected');

      // First, ensure the record exists
      const { data: existing } = await supabase
        .from('user_commissions')
        .select('id')
        .eq('user_wallet', address.toLowerCase())
        .single();

      if (!existing) {
        // Create initial record
        const { error: insertError } = await supabase.from('user_commissions').insert({
          user_wallet: address.toLowerCase(),
          ...updates,
        });
        if (insertError) throw insertError;
      } else {
        // Update existing record
        const { error: updateError } = await supabase
          .from('user_commissions')
          .update(updates)
          .eq('user_wallet', address.toLowerCase());
        if (updateError) throw updateError;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['commissions', address] });
      toast.success('Commission updated successfully');
    },
    onError: (error: any) => {
      console.error('Error updating commission:', error);
      toast.error('Failed to update commission');
    },
  });

  return {
    commissionSummary: commissionSummary || {
      staking_rewards: 0,
      engagement_rewards: 0,
      sales_commission: 0,
      total_pending: 0,
      lifetime_total: 0,
    },
    stakingRewards: stakingRewards || [],
    isLoading,
    calculateStakingReward,
    updateCommission: updateCommissionMutation.mutate,
  };
}
