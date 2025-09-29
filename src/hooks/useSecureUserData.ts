import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWallet } from './useWallet';

// Public user data that can be shown to anyone
export interface PublicUserData {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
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

// Hook to get public user data (safe for everyone to see)
export function usePublicUserData(userId: string | null) {
  return useQuery({
    queryKey: ['public-user-data', userId],
    queryFn: async (): Promise<PublicUserData | null> => {
      if (!userId) return null;

      const { data, error } = await supabase
        .from('users')
        .select('id, display_name, avatar_url, is_verified_creator, created_at')
        .eq('id', userId)
        .single();

      if (error) throw error;
      return data;
    },
    enabled: !!userId
  });
}

// Hook to get user's own private data (only if viewing own profile)
export function usePrivateUserData(targetWalletAddress: string | null) {
  const { address: currentUserAddress } = useWallet();
  
  return useQuery({
    queryKey: ['private-user-data', targetWalletAddress],
    queryFn: async (): Promise<PrivateUserData | null> => {
      if (!targetWalletAddress || !currentUserAddress) return null;
      
      // Only allow users to see their own private data
      if (targetWalletAddress.toLowerCase() !== currentUserAddress.toLowerCase()) {
        throw new Error('Unauthorized: Cannot access private user data');
      }

      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('wallet_address', targetWalletAddress)
        .single();

      if (error) throw error;
      return data;
    },
    enabled: !!targetWalletAddress && !!currentUserAddress
  });
}

// Hook to get user data by wallet address (returns public or private based on ownership)
export function useUserDataByWallet(walletAddress: string | null) {
  const { address: currentUserAddress } = useWallet();
  const isOwnProfile = currentUserAddress && walletAddress && 
    currentUserAddress.toLowerCase() === walletAddress.toLowerCase();

  // If viewing own profile, get private data
  const privateQuery = usePrivateUserData(isOwnProfile ? walletAddress : null);
  
  // If viewing someone else's profile, get public data only
  const publicQuery = useQuery({
    queryKey: ['public-user-data-by-wallet', walletAddress],
    queryFn: async (): Promise<PublicUserData | null> => {
      if (!walletAddress || isOwnProfile) return null;

      const { data, error } = await supabase
        .from('users')
        .select('id, display_name, avatar_url, is_verified_creator, created_at')
        .eq('wallet_address', walletAddress)
        .single();

      if (error) throw error;
      return data;
    },
    enabled: !!walletAddress && !isOwnProfile
  });

  if (isOwnProfile) {
    return {
      data: privateQuery.data,
      isLoading: privateQuery.isLoading,
      error: privateQuery.error,
      isOwnProfile: true
    };
  }

  return {
    data: publicQuery.data,
    isLoading: publicQuery.isLoading,
    error: publicQuery.error,
    isOwnProfile: false
  };
}

// Hook for secure follow relationships (only show own follows/followers)
export function useSecureFollowData() {
  const { address, user } = useWallet();

  const followingQuery = useQuery({
    queryKey: ['secure-following', address],
    queryFn: async () => {
      if (!address || !user?.id) return [];

      const { data, error } = await supabase
        .from('user_follows')
        .select(`
          following_id,
          created_at,
          following:following_id (
            id,
            display_name,
            avatar_url,
            is_verified_creator
          )
        `)
        .eq('follower_id', user.id);

      if (error) throw error;
      return data || [];
    },
    enabled: !!address && !!user?.id
  });

  const followersQuery = useQuery({
    queryKey: ['secure-followers', address],
    queryFn: async () => {
      if (!address || !user?.id) return [];

      const { data, error } = await supabase
        .from('user_follows')
        .select(`
          follower_id,
          created_at,
          follower:follower_id (
            id,
            display_name,
            avatar_url,
            is_verified_creator
          )
        `)
        .eq('following_id', user.id);

      if (error) throw error;
      return data || [];
    },
    enabled: !!address && !!user?.id
  });

  return {
    following: followingQuery.data || [],
    followers: followersQuery.data || [],
    isLoading: followingQuery.isLoading || followersQuery.isLoading,
    error: followingQuery.error || followersQuery.error
  };
}