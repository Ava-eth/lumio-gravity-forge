import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/**
 * Unified hook for fetching user data with automatic refresh
 * Replaces fragmented queries across VerificationPanel, useGalxePassportCheck, and useWallet
 * 
 * @param address - Wallet address to fetch user data for
 * @returns User data with React Query cache management
 */
export function useUserData(address: string | undefined | null) {
  return useQuery({
    queryKey: ['user-data', address?.toLowerCase()],
    queryFn: async () => {
      if (!address) return null;
      
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('wallet_address', address.toLowerCase())
        .single();

      if (error) {
        // User doesn't exist - return null instead of throwing
        if (error.code === 'PGRST116') {
          return null;
        }
        throw error;
      }

      return data;
    },
    enabled: !!address,
    staleTime: 3500000, // Data stays fresh for 58 minutes
    refetchInterval: 3600000, // Auto-refresh every 1 hour (reduced from 30s)
    refetchOnWindowFocus: true, // Refresh when user returns to tab
    refetchOnMount: true, // Always fetch latest on component mount
  });
}

/**
 * Hook to check deployment requirements (not full verification)
 * Users need profile_completed + galxe_passport_verified to deploy collections
 * Full verification badge requires additional criteria checked by backend trigger
 */
export function useDeploymentRequirements(user: any) {
  const canDeploy = !!(
    user?.profile_completed &&
    user?.galxe_passport_verified
  );

  const hasVerifiedBadge = user?.is_verified_creator === true;

  // Individual requirement checks for UI feedback
  const requirements = {
    profileComplete: user?.profile_completed === true,
    passportVerified: user?.galxe_passport_verified === true,
    hasCollections: (user?.collections_deployed ?? 0) >= 1,
    hasDiscord: !!(user?.discord_username && user?.discord_id),
  };

  return {
    canDeploy,
    hasVerifiedBadge,
    requirements,
    missingForDeployment: Object.entries({
      'Complete Profile': requirements.profileComplete,
      'Verify Galxe Passport': requirements.passportVerified,
    })
      .filter(([_, met]) => !met)
      .map(([name]) => name),
    missingForVerification: Object.entries({
      'Complete Profile': requirements.profileComplete,
      'Verify Galxe Passport': requirements.passportVerified,
      'Deploy Collection': requirements.hasCollections,
      'Connect Discord': requirements.hasDiscord,
    })
      .filter(([_, met]) => !met)
      .map(([name]) => name),
  };
}
