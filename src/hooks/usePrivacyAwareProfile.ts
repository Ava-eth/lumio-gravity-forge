import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useWallet } from "./useWallet";

export interface PrivacySettings {
  show_wallet_address: boolean;
  show_bio: boolean;
  show_social_links: boolean;
  show_nft_collection: boolean;
  show_activity: boolean;
  profile_visibility: "public" | "public";
}

export interface UserProfileWithPrivacy {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  banner_url?: string | null;
  bio?: string | null;
  website_url?: string | null;
  twitter_url?: string | null;
  instagram_url?: string | null;
  wallet_address?: string | null;
  is_verified_creator: boolean;
  created_at: string;
  privacy_settings: PrivacySettings;
  profile_visibility?: "public";
}

// Hook to get user profile with privacy controls
export function usePrivacyAwareProfile(targetWallet: string | null) {
  const { address: currentUserAddress } = useWallet();

  return useQuery({
    queryKey: ["privacy-aware-profile", targetWallet, currentUserAddress],
    queryFn: async (): Promise<UserProfileWithPrivacy | null> => {
      if (!targetWallet || targetWallet === "undefined") return null;

      const { data, error } = await supabase.rpc("get_user_profile_with_privacy", {
        target_wallet: targetWallet,
        viewer_wallet: currentUserAddress || null,
      });

      if (error) throw error;
      return data as unknown as UserProfileWithPrivacy | null;
    },
    enabled: !!targetWallet && targetWallet !== "undefined",
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });
}

// Hook to get user's NFTs with privacy controls
export function usePrivacyAwareNFTs(targetWallet: string | null) {
  const { address: currentUserAddress } = useWallet();

  return useQuery({
    queryKey: ["privacy-aware-nfts", targetWallet, currentUserAddress],
    queryFn: async () => {
      if (!targetWallet || targetWallet === "undefined") return [];

      const { data, error } = await supabase.rpc("get_user_nfts_with_privacy", {
        target_wallet: targetWallet,
        viewer_wallet: currentUserAddress || null,
      });

      if (error) throw error;
      return data || [];
    },
    enabled: !!targetWallet && targetWallet !== "undefined",
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });
}

// Hook to get user activities with privacy controls
export function usePrivacyAwareActivities(targetWallet: string | null) {
  const { address: currentUserAddress } = useWallet();

  return useQuery({
    queryKey: ["privacy-aware-activities", targetWallet, currentUserAddress],
    queryFn: async () => {
      if (!targetWallet || targetWallet === "undefined") return [];

      const { data, error } = await supabase.rpc("get_user_activities_with_privacy", {
        target_wallet: targetWallet,
        viewer_wallet: currentUserAddress || null,
      });

      if (error) throw error;
      return data || [];
    },
    enabled: !!targetWallet && targetWallet !== "undefined",
  });
}
