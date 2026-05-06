import { useState, useEffect, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

const NFT_CLAIMS_API_BASE = 'https://lumio-bot-production.up.railway.app/api';
const LUMIO_GUILD_ID = '1419996272906993787';

// Types based on the NFT Claims API documentation
export interface NFTClaimSystem {
  id: number;
  collection: string;
  points: number;
  interval: 'hourly' | 'daily' | 'weekly' | 'custom';
  intervalValue: number;
  cooldownType: 'per_user_per_system';
  createdAt: string;
}

export interface NFTClaimEligibility {
  eligible: boolean;
  reason?: string;
  requiredCollection?: string;
  nextClaimTime?: string;
  remainingTime?: {
    hours: number;
    minutes: number;
  };
  system?: {
    id: number;
    collection: string;
    points: number;
    interval: string;
  };
}

export interface NFTClaimResult {
  success: boolean;
  claimed?: boolean;
  pointsAwarded?: number;
  newTotal?: number;
  claimedAt?: string;
  nextClaimTime?: string;
  error?: string;
  requiredCollection?: string;
}

export interface NFTClaimHistory {
  systemId: number;
  collection: string;
  pointsAwarded: number;
  claimedAt: string;
  walletUsed: string;
}

// Fetch all NFT claim systems for the guild
async function fetchNFTClaimSystems(): Promise<NFTClaimSystem[]> {
  const response = await fetch(`${NFT_CLAIMS_API_BASE}/nft-claims/systems/${LUMIO_GUILD_ID}`);
  if (!response.ok) {
    throw new Error('Failed to fetch NFT claim systems');
  }
  const data = await response.json();
  return data.success ? data.systems : [];
}

// Check eligibility for a specific system
async function checkEligibility(
  systemId: number,
  discordId: string,
  walletAddress: string
): Promise<NFTClaimEligibility> {
  try {
    const response = await fetch(`${NFT_CLAIMS_API_BASE}/nft-claims/check-eligibility`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemId,
        discordId,
        walletAddress,
      }),
    });
    
    const data = await response.json();
    
    // If the response has an error, return it in the expected format
    if (data.error) {
      return {
        eligible: false,
        reason: data.error || 'Unknown error occurred',
      };
    }
    
    return data;
  } catch (error) {
    // Network or parsing error
    return {
      eligible: false,
      reason: error instanceof Error ? error.message : 'Failed to check eligibility',
    };
  }
}

// Process an NFT claim
async function processNFTClaim(
  systemId: number,
  discordId: string,
  walletAddress: string
): Promise<NFTClaimResult> {
  const response = await fetch(`${NFT_CLAIMS_API_BASE}/nft-claims/claim`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemId,
      discordId,
      walletAddress,
    }),
  });
  
  const data = await response.json();
  return data;
}

// Fetch claim history for a user
async function fetchClaimHistory(discordId: string): Promise<NFTClaimHistory[]> {
  const response = await fetch(
    `${NFT_CLAIMS_API_BASE}/nft-claims/history/${discordId}?guildId=${LUMIO_GUILD_ID}`
  );
  if (!response.ok) {
    throw new Error('Failed to fetch claim history');
  }
  const data = await response.json();
  return data.success ? data.history : [];
}

// Hook to get all NFT claim systems
export function useNFTClaimSystems() {
  return useQuery({
    queryKey: ['nft-claim-systems'],
    queryFn: fetchNFTClaimSystems,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });
}

// Hook to check eligibility for a specific system
export function useNFTClaimEligibility(
  systemId: number | null,
  discordId: string | null,
  walletAddress: string | null
) {
  return useQuery({
    queryKey: ['nft-claim-eligibility', systemId, discordId, walletAddress],
    queryFn: () => checkEligibility(systemId!, discordId!, walletAddress!),
    enabled: !!systemId && !!discordId && !!walletAddress,
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchInterval: 5 * 60 * 1000, // 5 minutes (was 1 min)
  });
}

// Hook to handle NFT claiming
export function useNFTClaim() {
  const queryClient = useQueryClient();
  const [claiming, setClaiming] = useState(false);

  const claimMutation = useMutation({
    mutationFn: ({
      systemId,
      discordId,
      walletAddress,
    }: {
      systemId: number;
      discordId: string;
      walletAddress: string;
    }) => processNFTClaim(systemId, discordId, walletAddress),
    onSuccess: (_, variables) => {
      // Invalidate eligibility and systems queries
      queryClient.invalidateQueries({
        queryKey: ['nft-claim-eligibility', variables.systemId],
      });
      queryClient.invalidateQueries({ queryKey: ['nft-claim-systems'] });
      queryClient.invalidateQueries({ queryKey: ['nft-claim-history'] });
    },
  });

  const claim = useCallback(
    async (systemId: number, discordId: string, walletAddress: string) => {
      setClaiming(true);
      try {
        const result = await claimMutation.mutateAsync({
          systemId,
          discordId,
          walletAddress,
        });
        return result;
      } finally {
        setClaiming(false);
      }
    },
    [claimMutation]
  );

  return {
    claim,
    claiming,
    isError: claimMutation.isError,
    error: claimMutation.error,
  };
}

// Hook to get claim history
export function useNFTClaimHistory(discordId: string | null) {
  return useQuery({
    queryKey: ['nft-claim-history', discordId],
    queryFn: () => fetchClaimHistory(discordId!),
    enabled: !!discordId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

// Combined hook for easy integration
export function useNFTClaimsForUser(
  discordId: string | null,
  walletAddress: string | null
) {
  const {
    data: systems,
    isLoading: systemsLoading,
    error: systemsError,
  } = useNFTClaimSystems();
  
  const [eligibilities, setEligibilities] = useState<Map<number, NFTClaimEligibility>>(
    new Map()
  );
  const [eligibilitiesLoading, setEligibilitiesLoading] = useState(false);

  // Fetch eligibility for all systems
  useEffect(() => {
    if (!discordId || !walletAddress || !systems || systems.length === 0) {
      setEligibilities(new Map());
      return;
    }

    const fetchAllEligibilities = async () => {
      setEligibilitiesLoading(true);
      try {
        const eligibilityPromises = systems.map((system) =>
          checkEligibility(system.id, discordId, walletAddress)
            .then((eligibility) => ({ systemId: system.id, eligibility }))
            .catch(() => ({ systemId: system.id, eligibility: null }))
        );

        const results = await Promise.all(eligibilityPromises);
        const newEligibilities = new Map<number, NFTClaimEligibility>();
        results.forEach(({ systemId, eligibility }) => {
          if (eligibility) {
            newEligibilities.set(systemId, eligibility);
          }
        });
        setEligibilities(newEligibilities);
      } catch (error) {
        console.error('Failed to fetch NFT claim eligibilities:', error);
      } finally {
        setEligibilitiesLoading(false);
      }
    };

    fetchAllEligibilities();

    // Refresh every 5 minutes (was 1 minute)
    const interval = setInterval(fetchAllEligibilities, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [discordId, walletAddress, systems]);

  return {
    systems,
    eligibilities,
    isLoading: systemsLoading || eligibilitiesLoading,
    error: systemsError,
    hasDiscord: !!discordId,
    hasWallet: !!walletAddress,
  };
}

// Utility: Format time remaining
export function formatNFTClaimTimeRemaining(nextClaimTime: string | undefined): string {
  if (!nextClaimTime) return 'Available now!';

  const now = Date.now();
  const target = new Date(nextClaimTime).getTime();
  const diff = target - now;

  if (diff <= 0) return 'Available now!';

  const seconds = Math.floor(diff / 1000);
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
export function useNFTClaimCountdown(targetDate: string | null | undefined) {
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
        setTimeLeft(formatNFTClaimTimeRemaining(targetDate));
        setIsExpired(false);
      }
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [targetDate]);

  return { timeLeft, isExpired };
}
