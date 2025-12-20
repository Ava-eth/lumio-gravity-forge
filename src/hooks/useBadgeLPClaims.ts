import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { BadgeTier } from './useBadgeTier';

export interface BadgeLPClaim {
  id: number;
  tier_name: BadgeTier;
  lp_amount: number;
  cooldown_hours: number;
  button_label: string;
  enabled: boolean;
}

export interface BadgeClaimStatus {
  canClaim: boolean;
  nextAvailableAt: string | null;
  secondsRemaining: number;
  lpAmount: number;
  systemEnabled: boolean;
}

// Fetch all badge LP claim configurations
export function useBadgeLPClaims() {
  return useQuery({
    queryKey: ['badge-lp-claims'],
    queryFn: async () => {
      const { data, error } = await (supabase
        .from('badge_lp_claim_systems') as any)
        .select('*')
        .order('tier_name');
      
      if (error) throw error;
      return (data || []).map((item: any) => ({
        id: item.id,
        tier_name: item.tier_name,
        lp_amount: item.points_amount,
        cooldown_hours: item.interval_type === 'hours' ? item.interval_value : item.interval_value * 24,
        button_label: item.button_text,
        enabled: item.enabled,
      })) as BadgeLPClaim[];
    },
    staleTime: 0, // Always fresh for admin panel
    refetchOnWindowFocus: true,
  });
}

// Check claim status for a specific tier
export function useBadgeClaimStatus(walletAddress: string | undefined, tierName: BadgeTier | undefined) {
  return useQuery({
    queryKey: ['badge-claim-status', walletAddress, tierName],
    queryFn: async () => {
      if (!walletAddress || !tierName || tierName === 'None') return null;

      const { data, error } = await supabase.rpc('can_claim_badge_lp', {
        p_user_address: walletAddress,
        p_tier_name: tierName,
      });

      if (error) throw error;
      
      const result = data?.[0];
      if (!result) return null;
      
      return {
        canClaim: result.can_claim,
        nextAvailableAt: result.next_claim_at,
        secondsRemaining: Math.max(0, Math.floor(result.time_remaining_ms / 1000)),
        lpAmount: 0, // Retrieved from badge_lp_claim_systems
        systemEnabled: !result.cooldown_active || result.can_claim,
      } as BadgeClaimStatus;
    },
    enabled: !!walletAddress && !!tierName && tierName !== 'None',
    refetchInterval: 3600000, // 1 hour
    staleTime: 3500000,
  });
}

// Claim badge LP bonus
export function useClaimBadgeLP() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ walletAddress, tierName }: { walletAddress: string; tierName: BadgeTier }) => {
      const { data, error } = await supabase.functions.invoke('claim-badge-lp', {
        body: { walletAddress, tierName },
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error || data.message);
      
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['badge-claim-status', variables.walletAddress, variables.tierName] });
      queryClient.invalidateQueries({ queryKey: ['user-stats'] });
      queryClient.invalidateQueries({ queryKey: ['leaderboard'] });
    },
  });
}

// Format remaining time
export function formatTimeRemaining(seconds: number): string {
  if (seconds <= 0) return 'Available now';
  
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}
