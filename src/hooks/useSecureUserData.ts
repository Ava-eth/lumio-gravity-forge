import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWallet } from './useWallet';

// Public user data that can be shown to anyone
export interface PublicUserData {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  banner_url: string | null;
  is_verified_creator: boolean;
  created_at: string;
}

// Private user data that only the owner can see
export interface PrivateUserData extends PublicUserData {
  wallet_address: string;
  bio: string | null;
  banner_url: string | null;
  website_url: string | null;
  twitter_url: string | null;
  instagram_url: string | null;
  profile_completed: boolean;
  galxe_passport_verified: boolean;
  verification_date: string | null;
}

// Hook to get user data using secure functions (returns public or private based on ownership)
export function useUserDataByWallet(walletAddress: string | null) {
  const { address: currentUserAddress } = useWallet();

  return useQuery({
    queryKey: ['secure-user-data', walletAddress, currentUserAddress],
    queryFn: async () => {
      if (!walletAddress) return null;

      const { data, error } = await supabase
        .rpc('get_safe_user_profile_by_wallet', {
          target_wallet: walletAddress,
          viewer_wallet: currentUserAddress || null
        });

      if (error) throw error;
      return data as any;
    },
    enabled: !!walletAddress,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });
}

// Hook to get public user data by ID
export function usePublicUserData(userId: string | null) {
  const { address: currentUserAddress } = useWallet();

  return useQuery({
    queryKey: ['public-user-data', userId],
    queryFn: async (): Promise<PublicUserData | null> => {
      if (!userId) return null;

      const { data, error } = await supabase
        .rpc('get_safe_user_profile', {
          target_user_id: userId,
          viewer_wallet: currentUserAddress || null
        });

      if (error) throw error;
      return data as unknown as PublicUserData | null;
    },
    enabled: !!userId,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });
}

// Hook for secure follow relationships (only show own follows/followers)
export function useSecureFollowData() {
  const { address } = useWallet();

  const followingQuery = useQuery({
    queryKey: ['secure-following', address],
    queryFn: async () => {
      if (!address) return [];

      const { data, error } = await supabase
        .rpc('get_user_following', {
          user_wallet: address
        });

      if (error) throw error;
      return data || [];
    },
    enabled: !!address,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });

  const followersQuery = useQuery({
    queryKey: ['secure-followers', address],
    queryFn: async () => {
      if (!address) return [];

      const { data, error } = await supabase
        .rpc('get_user_followers', {
          user_wallet: address
        });

      if (error) throw error;
      return data || [];
    },
    enabled: !!address,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });

  return {
    following: followingQuery.data || [],
    followers: followersQuery.data || [],
    isLoading: followingQuery.isLoading || followersQuery.isLoading,
    error: followingQuery.error || followersQuery.error
  };
}