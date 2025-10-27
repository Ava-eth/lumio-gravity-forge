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
        console.log('Checking admin privileges for:', address);
        
        // Ensure lowercase comparison for wallet addresses
        const normalizedAddress = address.toLowerCase();
        
        const { data, error } = await supabase
          .from('admin_wallets')
          .select('privileges')
          .eq('wallet_address', normalizedAddress)
          .maybeSingle();

        if (error && error.code !== 'PGRST116') {
          console.error('Error checking admin privileges:', error);
        }

        console.log('Admin privileges data:', data);

        if (data?.privileges && typeof data.privileges === 'object') {
          const adminPrivileges = data.privileges as unknown as AdminPrivileges;
          setPrivileges(adminPrivileges);
          console.log('✅ Admin privileges set:', adminPrivileges);
        } else {
          setPrivileges(null);
          console.log('❌ No admin privileges found for:', normalizedAddress);
        }
      } catch (error) {
        console.error('Error checking admin privileges:', error);
        setPrivileges(null);
      } finally {
        setIsLoading(false);
      }
    };

    checkAdminPrivileges();
    
    // Set up real-time subscription for admin_wallets changes only if address exists
    if (!address) return;
    
    const normalizedAddress = address.toLowerCase();
    
    const channel = supabase
      .channel('admin-privileges-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'admin_wallets',
          filter: `wallet_address=eq.${normalizedAddress}`
        },
        () => {
          console.log('Admin privileges changed, refreshing...');
          checkAdminPrivileges();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [address]);

  return {
    privileges,
    isLoading,
    isAdmin: !!privileges?.platform_admin,
    canDeployFree: !!privileges?.deploy_free,
    canManageUpcoming: !!privileges?.manage_upcoming,
  };
};