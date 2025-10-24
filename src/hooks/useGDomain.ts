import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface GDomainResult {
  success: boolean;
  domainName?: string;
  message?: string;
}

export const useGDomain = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * Fetches .g domain for a wallet address and automatically updates the user's display name
   * @param walletAddress - The wallet address to check
   * @param forceUpdate - If true, updates display name even if one already exists
   * @returns Domain information if found
   */
  const fetchAndUpdateGDomain = useCallback(async (
    walletAddress: string,
    forceUpdate = false
  ): Promise<GDomainResult | null> => {
    if (!walletAddress) {
      setError('Wallet address is required');
      return null;
    }

    setLoading(true);
    setError(null);

    try {
      console.log('Fetching .g domain for:', walletAddress);

      // Check if user already has a custom display name (unless forcing update)
      if (!forceUpdate) {
        const { data: userData } = await supabase
          .from('users')
          .select('display_name')
          .eq('wallet_address', walletAddress)
          .single();

        if (userData?.display_name && !userData.display_name.startsWith('User 0x')) {
          console.log('User already has a custom display name, skipping .g domain fetch');
          return { success: false, message: 'User already has custom name' };
        }
      }

      // Call edge function to fetch .g domain and update database
      const { data, error: invokeError } = await supabase.functions.invoke('fetch-g-domain', {
        body: { walletAddress }
      });

      if (invokeError) {
        throw invokeError;
      }

      if (data?.success && data.domainName) {
        console.log('Successfully updated display name to .g domain:', data.domainName);
        return data;
      }

      console.log('No .g domain found for wallet');
      return { success: false, message: 'No .g domain found' };

    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch .g domain';
      console.error('Error fetching .g domain:', err);
      setError(errorMessage);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Fetches .g domain without updating the database
   * Useful for displaying domain info in search results or previews
   */
  const checkGDomain = useCallback(async (walletAddress: string): Promise<string | null> => {
    if (!walletAddress) return null;

    try {
      const GRAVITY_CHAIN_ID = 1625;
      const response = await fetch(
        `https://nameapi.space.id/getName?chainid=${GRAVITY_CHAIN_ID}&address=${walletAddress}`
      );

      if (!response.ok) {
        console.error('Space ID API error:', response.statusText);
        return null;
      }

      const data = await response.json();

      if (data.code === 0 && data.data?.name && data.data.name.endsWith('.g')) {
        return data.data.name;
      }

      return null;
    } catch (err) {
      console.error('Error checking .g domain:', err);
      return null;
    }
  }, []);

  return {
    fetchAndUpdateGDomain,
    checkGDomain,
    loading,
    error
  };
};
