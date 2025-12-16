import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useEffect } from 'react';

export type BadgeTier = 'None' | 'Bronze' | 'Silver' | 'Gold' | 'Platinum';

export interface BadgeTierData {
  tier: BadgeTier;
  tierLevel: number;
  ownedCollections: string[];
  lpMultiplier: number;
  loading: boolean;
  error: Error | null;
}

/**
 * Hook to fetch and calculate user's honor badge tier based on NFT collection ownership
 * 
 * Badge Tiers:
 * - Bronze: Owns Collection A (2x LP multiplier)
 * - Silver: Owns Collection B (3x LP multiplier)
 * - Gold: Owns Collection C (4x LP multiplier)
 * - Platinum: Owns all three collections (5x LP multiplier)
 * - None: Owns no badge-eligible collections (1x LP multiplier)
 */
export function useBadgeTier(walletAddress: string | undefined) {
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ['badgeTier', walletAddress?.toLowerCase()],
    queryFn: async () => {
      if (!walletAddress) {
        return {
          tier: 'None' as BadgeTier,
          tierLevel: 0,
          ownedCollections: [],
          lpMultiplier: 1.0,
        };
      }

      // First, refresh the user's badge tier (recalculates from nft_metadata)
      const { error: refreshError } = await supabase.rpc('refresh_user_badge', {
        wallet_address: walletAddress.toLowerCase(),
      });

      if (refreshError) {
        console.error('Error refreshing badge tier:', refreshError);
      }

      // Then fetch the cached badge data
      const { data: badgeData, error: badgeError } = await supabase
        .from('user_badges')
        .select('current_tier, tier_level, owned_collections, lp_multiplier')
        .eq('user_address', walletAddress.toLowerCase())
        .single();

      if (badgeError && badgeError.code !== 'PGRST116') { // PGRST116 = no rows returned
        throw badgeError;
      }

      // If no badge data exists yet, calculate it directly
      if (!badgeData) {
        const { data: calculatedData, error: calcError } = await supabase.rpc(
          'calculate_user_badge_tier',
          { wallet_address: walletAddress.toLowerCase() }
        );

        if (calcError) throw calcError;

        const result = calculatedData?.[0];
        return {
          tier: (result?.tier_name || 'None') as BadgeTier,
          tierLevel: result?.tier_level || 0,
          ownedCollections: result?.owned_collections || [],
          lpMultiplier: parseFloat(result?.lp_multiplier?.toString() || '1.0'),
        };
      }

      return {
        tier: badgeData.current_tier as BadgeTier,
        tierLevel: badgeData.tier_level,
        ownedCollections: badgeData.owned_collections || [],
        lpMultiplier: parseFloat(badgeData.lp_multiplier?.toString() || '1.0'),
      };
    },
    enabled: !!walletAddress,
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
    refetchOnMount: true,
  });

  // Subscribe to nft_metadata changes to auto-refresh badge tier
  useEffect(() => {
    if (!walletAddress) return;

    const channel = supabase
      .channel(`badge-tier-${walletAddress.toLowerCase()}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'nft_metadata',
          filter: `owner_address=eq.${walletAddress.toLowerCase()}`,
        },
        () => {
          // Invalidate and refetch badge tier when NFT ownership changes
          queryClient.invalidateQueries({ 
            queryKey: ['badgeTier', walletAddress.toLowerCase()] 
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [walletAddress, queryClient]);

  return {
    tier: data?.tier || 'None',
    tierLevel: data?.tierLevel || 0,
    ownedCollections: data?.ownedCollections || [],
    lpMultiplier: data?.lpMultiplier || 1.0,
    loading: isLoading,
    error: error as Error | null,
  } as BadgeTierData;
}

/**
 * Hook to fetch all badge tier configurations
 */
export function useBadgeTierConfig() {
  return useQuery({
    queryKey: ['badgeTierConfig'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('badge_tiers')
        .select('*')
        .order('tier_level', { ascending: true });

      if (error) throw error;
      return data;
    },
    staleTime: 60 * 60 * 1000, // Cache config for 1 hour
  });
}
