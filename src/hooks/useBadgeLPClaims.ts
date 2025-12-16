import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { BadgeTier } from './useBadgeTier';

export interface BadgeLPClaimSystem {
  id: number;
  tier_name: BadgeTier;
  points_amount: number;
  interval_type: 'hours' | 'days';
  interval_value: number;
  button_text: string;
  enabled: boolean;
}

export interface BadgeLPClaimStatus {
  can_claim: boolean;
  cooldown_active: boolean;
  time_remaining_ms: number;
  next_claim_at: string | null;
  last_claimed_at: string | null;
}

// Fetch badge LP claim systems
async function fetchBadgeLPClaimSystems(): Promise<BadgeLPClaimSystem[]> {
  const { data, error } = await supabase.rpc('get_badge_lp_claim_systems');
  
  if (error) throw error;
  return (data || []).map((item: any) => ({
    ...item,
    tier_name: item.tier_name as BadgeTier,
    interval_type: item.interval_type as 'hours' | 'days',
  }));
}

// Check if user can claim badge LP
async function checkBadgeLPClaimStatus(
  walletAddress: string,
  tierName: BadgeTier
): Promise<BadgeLPClaimStatus> {
  const { data, error } = await supabase.rpc('can_claim_badge_lp', {
    p_user_address: walletAddress,
    p_tier_name: tierName,
  });

  if (error) throw error;
  
  const result = data?.[0];
  return {
    can_claim: result?.can_claim ?? false,
    cooldown_active: result?.cooldown_active ?? false,
    time_remaining_ms: result?.time_remaining_ms ?? 0,
    next_claim_at: result?.next_claim_at ?? null,
    last_claimed_at: result?.last_claimed_at ?? null,
  };
}

// Process badge LP claim via edge function (syncs with external leaderboard)
async function processBadgeLPClaim(
  walletAddress: string,
  discordId: string,
  tierName: BadgeTier
): Promise<{
  success: boolean;
  points_awarded: number;
  message: string;
  next_claim_at: string | null;
}> {
  const { data, error } = await supabase.functions.invoke('award-badge-lp', {
    body: {
      wallet_address: walletAddress,
      discord_id: discordId,
      tier_name: tierName,
    },
  });

  if (error) throw error;
  
  return {
    success: data?.success ?? false,
    points_awarded: data?.points_awarded ?? 0,
    message: data?.message ?? 'Unknown error',
    next_claim_at: data?.next_claim_at ?? null,
  };
}

// Hook to get all badge LP claim systems
export function useBadgeLPClaimSystems() {
  return useQuery({
    queryKey: ['badge-lp-claim-systems'],
    queryFn: fetchBadgeLPClaimSystems,
    staleTime: 0, // Always fetch fresh data for admin panel
    refetchOnWindowFocus: true,
  });
}

// Hook to check badge LP claim status
export function useBadgeLPClaimStatus(
  walletAddress: string | undefined,
  tierName: BadgeTier | undefined
) {
  return useQuery({
    queryKey: ['badge-lp-claim-status', walletAddress, tierName],
    queryFn: () => checkBadgeLPClaimStatus(walletAddress!, tierName!),
    enabled: !!walletAddress && !!tierName && tierName !== 'None',
    staleTime: 30 * 1000, // 30 seconds
    refetchInterval: 30 * 1000,
  });
}

// Hook to handle claiming badge LP
export function useBadgeLPClaim() {
  const queryClient = useQueryClient();
  const [claiming, setClaiming] = useState(false);

  const claimMutation = useMutation({
    mutationFn: ({ walletAddress, discordId, tierName }: { 
      walletAddress: string; 
      discordId: string;
      tierName: BadgeTier 
    }) => processBadgeLPClaim(walletAddress, discordId, tierName),
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ 
        queryKey: ['badge-lp-claim-status', variables.walletAddress, variables.tierName] 
      });
      queryClient.invalidateQueries({ queryKey: ['badge-lp-claim-systems'] });
      // Also invalidate leaderboard to show updated LP
      queryClient.invalidateQueries({ queryKey: ['marketplace-leaderboard'] });
    },
  });

  const claim = useCallback(async (walletAddress: string, discordId: string, tierName: BadgeTier) => {
    setClaiming(true);
    try {
      const result = await claimMutation.mutateAsync({ walletAddress, discordId, tierName });
      return result;
    } finally {
      setClaiming(false);
    }
  }, [claimMutation]);

  return {
    claim,
    claiming,
    isError: claimMutation.isError,
    error: claimMutation.error,
  };
}

// Utility function to format time remaining
export function formatTimeRemaining(ms: number): string {
  if (ms <= 0) return 'Available now!';
  
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) {
    const remainingHours = hours % 24;
    return `${days}d ${remainingHours}h`;
  }
  if (hours > 0) {
    const remainingMinutes = minutes % 60;
    return `${hours}h ${remainingMinutes}m`;
  }
  if (minutes > 0) {
    const remainingSeconds = seconds % 60;
    return `${minutes}m ${remainingSeconds}s`;
  }
  return `${seconds}s`;
}

// Hook for countdown timer
export function useBadgeLPCountdown(targetDate: string | null) {
  const [timeLeft, setTimeLeft] = useState<string>('');
  const [isExpired, setIsExpired] = useState(false);

  useState(() => {
    if (!targetDate) {
      setTimeLeft('');
      setIsExpired(true);
      return;
    }

    const updateCountdown = () => {
      const now = Date.now();
      const target = new Date(targetDate).getTime();
      const diff = target - now;

      if (diff <= 0) {
        setTimeLeft('Available now!');
        setIsExpired(true);
      } else {
        setTimeLeft(formatTimeRemaining(diff));
        setIsExpired(false);
      }
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  });

  return { timeLeft, isExpired };
}
