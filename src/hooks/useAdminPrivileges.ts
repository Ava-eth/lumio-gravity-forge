import { useState, useEffect } from 'react';
import { useAccount } from 'wagmi';
import { supabase } from '@/integrations/supabase/client';

interface AdminPrivileges {
  deploy_free: boolean;
  manage_upcoming: boolean;
  platform_admin: boolean;
}

export const useAdminPrivileges = () => {
  const { address } = useAccount();
  const [privileges, setPrivileges] = useState<AdminPrivileges | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const checkAdminPrivileges = async () => {
      if (!address) {
        setPrivileges(null);
        setIsLoading(false);
        return;
      }

      try {
        const { data, error } = await supabase
          .from('admin_wallets')
          .select('privileges')
          .eq('wallet_address', address)
          .maybeSingle(); // Use maybeSingle to handle no results gracefully

        if (error && error.code !== 'PGRST116') {
          // PGRST116 is "no rows returned", which is expected for non-admins
          console.error('Error checking admin privileges:', error);
        }

        if (data?.privileges && typeof data.privileges === 'object') {
          setPrivileges(data.privileges as unknown as AdminPrivileges);
        } else {
          setPrivileges(null);
        }
      } catch (error) {
        console.error('Error checking admin privileges:', error);
        setPrivileges(null);
      } finally {
        setIsLoading(false);
      }
    };

    checkAdminPrivileges();
  }, [address]);

  return {
    privileges,
    isLoading,
    isAdmin: !!privileges?.platform_admin,
    canDeployFree: !!privileges?.deploy_free,
    canManageUpcoming: !!privileges?.manage_upcoming,
  };
};