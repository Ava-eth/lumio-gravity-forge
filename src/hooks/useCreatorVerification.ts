import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useWallet } from '@/hooks/useWallet';

export function useCreatorVerification() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { user } = useWallet();

  const checkProfileCompletion = (userData: any) => {
    // Must match database trigger requirements exactly
    return !!(
      userData?.display_name?.trim() &&
      userData?.avatar_url?.trim() &&
      userData?.banner_url?.trim()
    );
  };

  const verifyGalxePassport = async () => {
    if (!user?.wallet_address) {
      setError('No wallet address found');
      return false;
    }

    try {
      setLoading(true);
      setError(null);

      const { data, error: functionError } = await supabase.functions.invoke('verify-galxe-passport', {
        body: { walletAddress: user.wallet_address }
      });

      if (functionError) {
        throw functionError;
      }

      return data.verified;
    } catch (err) {
      console.error('Error verifying Galxe passport:', err);
      setError(err instanceof Error ? err.message : 'Failed to verify Galxe passport');
      return false;
    } finally {
      setLoading(false);
    }
  };

  const updateProfile = async (profileData: {
    display_name: string;
    bio: string;
    avatar_url: string;
    website_url?: string;
    twitter_url?: string;
    instagram_url?: string;
  }) => {
    if (!user?.wallet_address) {
      setError('No wallet address found');
      return false;
    }

    try {
      setLoading(true);
      setError(null);

      const { error: updateError } = await supabase
        .from('users')
        .update({
          ...profileData,
          updated_at: new Date().toISOString()
        })
        .eq('wallet_address', user.wallet_address.toLowerCase());

      if (updateError) {
        throw updateError;
      }

      return true;
    } catch (err) {
      console.error('Error updating profile:', err);
      setError(err instanceof Error ? err.message : 'Failed to update profile');
      return false;
    } finally {
      setLoading(false);
    }
  };

  const getVerificationStatus = async () => {
    if (!user?.wallet_address) {
      return null;
    }

    try {
      const { data, error: fetchError } = await supabase
        .from('users')
        .select('*')
        .eq('wallet_address', user.wallet_address.toLowerCase())
        .single();

      if (fetchError) {
        throw fetchError;
      }

      return {
        isVerifiedCreator: data.is_verified_creator,
        profileCompleted: data.profile_completed,
        galxePassportVerified: data.galxe_passport_verified,
        verificationDate: data.verification_date
      };
    } catch (err) {
      console.error('Error fetching verification status:', err);
      return null;
    }
  };

  return {
    loading,
    error,
    checkProfileCompletion,
    verifyGalxePassport,
    updateProfile,
    getVerificationStatus
  };
}