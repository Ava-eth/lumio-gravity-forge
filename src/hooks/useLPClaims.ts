import { useState, useEffect, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

const LP_CLAIMS_API_BASE = 'https://lumio-bot-production.up.railway.app';
const LUMIO_GUILD_ID = '1419996272906993787';

// Types based on the API documentation
export interface LPClaimSystem {
  id: number;
  guild_id: string;
  points_amount: number;
  interval_type: 'hours' | 'days';
  interval_value: number;
  cooldown_type: 'per-user' | 'global';
  button_text: string;
  enabled: boolean;
  created_at: string;
}

export interface LPClaimStatus {
  can_claim: boolean;
  system: {
    id: number;
    points_amount: number;
    interval_type: string;
    interval_value: number;
    cooldown_type: string;
    button_text: string;
  };
  cooldown: {
    active: boolean;
    time_remaining_ms: number;
    next_claim_at: string | null;
    last_claimed_at: string | null;
    period_start?: string;
    period_end?: string;
  };
}

export interface LPClaimResult {
  success: boolean;
  points_awarded?: number;
  message: string;
  total_lp?: number | null;
  next_claim_at?: string;
  error?: string;
  cooldown?: {
    time_remaining_ms: number;
    next_claim_at: string;
  };
}

export interface SystemsResponse {
  guild_id: string;
  total_systems: number;
  systems: LPClaimSystem[];
}

// Fetch all active LP claim systems for the guild
async function fetchLPClaimSystems(): Promise<LPClaimSystem[]> {
  const response = await fetch(`${LP_CLAIMS_API_BASE}/api/lp-claims/systems/${LUMIO_GUILD_ID}`);
  if (!response.ok) {
    throw new Error('Failed to fetch LP claim systems');
  }
  const data: SystemsResponse = await response.json();
  return data.systems.filter(s => s.enabled);
}

// Check if user can claim from a specific system
async function checkClaimStatus(systemId: number, discordId: string): Promise<LPClaimStatus> {
  const response = await fetch(`${LP_CLAIMS_API_BASE}/api/lp-claims/check/${systemId}/${discordId}`);
  if (!response.ok) {
    throw new Error('Failed to check claim status');
  }
  return response.json();
}

// Process a claim
async function processClaim(systemId: number, discordId: string): Promise<LPClaimResult> {
  const response = await fetch(`${LP_CLAIMS_API_BASE}/api/lp-claims/claim`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      system_id: systemId,
      user_id: discordId,
      guild_id: LUMIO_GUILD_ID,
    }),
  });
  
  const data = await response.json();
  
  // Handle both success and error responses
  if (!response.ok) {
    return {
      success: false,
      message: data.message || data.error || 'Claim failed',
      error: data.error,
      cooldown: data.cooldown,
    };
  }
  
  return data;
}

// Hook to get all LP claim systems
export function useLPClaimSystems() {
  return useQuery({
    queryKey: ['lp-claim-systems'],
    queryFn: fetchLPClaimSystems,
    staleTime: 3500000,
    refetchInterval: 3600000, // 1 hour
  });
}

// Hook to check claim status for a specific system
export function useLPClaimStatus(systemId: number | null, discordId: string | null) {
  return useQuery({
    queryKey: ['lp-claim-status', systemId, discordId],
    queryFn: () => checkClaimStatus(systemId!, discordId!),
    enabled: !!systemId && !!discordId,
    staleTime: 3500000,
    refetchInterval: 3600000, // 1 hour
  });
}

// Hook to handle claiming LP
export function useLPClaim() {
  const queryClient = useQueryClient();
  const [claiming, setClaiming] = useState(false);

  const claimMutation = useMutation({
    mutationFn: ({ systemId, discordId }: { systemId: number; discordId: string }) =>
      processClaim(systemId, discordId),
    onSuccess: (data, variables) => {
      // Invalidate claim status queries to refresh UI
      queryClient.invalidateQueries({ queryKey: ['lp-claim-status', variables.systemId] });
      queryClient.invalidateQueries({ queryKey: ['lp-claim-systems'] });
      // Also invalidate marketplace leaderboard to update LP totals
      queryClient.invalidateQueries({ queryKey: ['marketplace-leaderboard'] });
    },
  });

  const claim = useCallback(async (systemId: number, discordId: string) => {
    setClaiming(true);
    try {
      const result = await claimMutation.mutateAsync({ systemId, discordId });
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

// Combined hook for easy integration - gets systems and status for a user
export function useLPClaimsForUser(discordId: string | null) {
  const { data: systems, isLoading: systemsLoading, error: systemsError } = useLPClaimSystems();
  const [statuses, setStatuses] = useState<Map<number, LPClaimStatus>>(new Map());
  const [statusesLoading, setStatusesLoading] = useState(false);

  // Fetch status for all systems when user's discord ID is available
  useEffect(() => {
    if (!discordId || !systems || systems.length === 0) {
      setStatuses(new Map());
      return;
    }

    const fetchAllStatuses = async () => {
      setStatusesLoading(true);
      try {
        const statusPromises = systems.map(system =>
          checkClaimStatus(system.id, discordId)
            .then(status => ({ systemId: system.id, status }))
            .catch(() => ({ systemId: system.id, status: null }))
        );
        
        const results = await Promise.all(statusPromises);
        const newStatuses = new Map<number, LPClaimStatus>();
        results.forEach(({ systemId, status }) => {
          if (status) {
            newStatuses.set(systemId, status);
          }
        });
        setStatuses(newStatuses);
      } catch (error) {
        console.error('Failed to fetch LP claim statuses:', error);
      } finally {
        setStatusesLoading(false);
      }
    };

    fetchAllStatuses();
    
    // Set up polling - reduced from 30s to 1 hour
    const interval = setInterval(fetchAllStatuses, 3600000);
    return () => clearInterval(interval);
  }, [discordId, systems]);

  return {
    systems,
    statuses,
    isLoading: systemsLoading || statusesLoading,
    error: systemsError,
    hasDiscord: !!discordId,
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
export function useCountdown(targetDate: string | null) {
  const [timeLeft, setTimeLeft] = useState<string>('');
  const [isExpired, setIsExpired] = useState(false);

  useEffect(() => {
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
  }, [targetDate]);

  return { timeLeft, isExpired };
}
