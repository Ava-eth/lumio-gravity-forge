import { useState, useEffect, createContext, useContext } from 'react';
import { useAccount, useConnect, useDisconnect, useSwitchChain } from 'wagmi';
import type { Connector } from 'wagmi';
import { supabase } from '@/integrations/supabase/client';
import { gravityChain } from '@/config/wagmi';
import { useGDomain } from './useGDomain';

interface WalletContextType {
  isConnected: boolean;
  address: string | null;
  user: any;
  chain: any;
  connectWallet: (connectorId?: string) => Promise<void>;
  disconnectWallet: () => void;
  refreshUser: () => Promise<void>;
  loading: boolean;
  connectors: readonly Connector[];
}

export const WalletContext = createContext<WalletContextType>({
  isConnected: false,
  address: null,
  user: null,
  chain: null,
  connectWallet: async () => {},
  disconnectWallet: () => {},
  refreshUser: async () => {},
  loading: false,
  connectors: [],
});

export const useWallet = () => {
  const context = useContext(WalletContext);
  if (!context) {
    throw new Error('useWallet must be used within WalletProvider');
  }
  return context;
};

export const useWalletConnection = () => {
  const { address, isConnected: wagmiConnected, chain } = useAccount();
  const { connect, connectors, error: connectError } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain } = useSwitchChain();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const { fetchAndUpdateGDomain } = useGDomain();

  useEffect(() => {
    console.log('Wallet state changed:', { wagmiConnected, address, chainId: chain?.id });
    if (wagmiConnected && address) {
      console.log('Fetching user for address:', address);
      
      // Check if user is on Gravity network and switch if needed
      if (chain?.id && chain.id !== gravityChain.id) {
        console.log('Wrong network detected, switching to Gravity...');
        try {
          switchChain({ chainId: gravityChain.id });
        } catch (error) {
          console.error('Failed to switch network:', error);
        }
      }
      
      fetchUser(address);
    } else {
      console.log('Wallet not connected or no address');
      setUser(null);
    }
  }, [wagmiConnected, address, chain?.id]);

  const fetchUser = async (walletAddress: string) => {
    console.log('fetchUser called with address:', walletAddress);
    try {
      // Ensure lowercase for database query
      const normalizedAddress = walletAddress.toLowerCase();
      
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('wallet_address', normalizedAddress)
        .maybeSingle();

      console.log('User fetch result:', { data, error });

      if (error && error.code === 'PGRST116') {
        // User doesn't exist, create new profile
        console.log('User not found, creating new profile');
        await createUserProfile(normalizedAddress);
        return;
      }

      if (error) {
        console.error('Error fetching user:', error);
        return;
      }

      console.log('User found, setting user data:', data);
      setUser(data);
      
      // Fetch and update .g domain if user doesn't have one set or has default name
      if (!data.display_name || data.display_name.startsWith('User 0x')) {
        console.log('Checking for .g domain for user...');
        const result = await fetchAndUpdateGDomain(normalizedAddress);
        
        if (result?.success && result.domainName) {
          // Refresh user data to get updated display name
          const { data: updatedUser } = await supabase
            .from('users')
            .select('*')
            .eq('wallet_address', normalizedAddress)
            .maybeSingle();
          if (updatedUser) setUser(updatedUser);
        }
      }
    } catch (error) {
      console.error('Error fetching user:', error);
    }
  };

  const createUserProfile = async (walletAddress: string) => {
    console.log('Creating user profile for address:', walletAddress);
    try {
      // Ensure lowercase for consistency
      const normalizedAddress = walletAddress.toLowerCase();
      
      const { data, error } = await supabase
        .from('users')
        .insert([{
          wallet_address: normalizedAddress,
          display_name: `User ${normalizedAddress.slice(0, 6)}...${normalizedAddress.slice(-4)}`,
          bio: '',
          avatar_url: '',
          is_verified_creator: false,
          galxe_passport_verified: false,
          profile_completed: false
        }])
        .select('*')
        .single();

      console.log('User creation result:', { data, error });

      if (error) {
        console.error('Error creating user profile:', error);
        return;
      }

      console.log('User profile created successfully:', data);
      setUser(data);
    } catch (error) {
      console.error('Error creating user profile:', error);
    }
  };

  const connectWallet = async (connectorId?: string) => {
    setLoading(true);
    try {
      const connector = connectorId 
        ? connectors.find(c => c.id === connectorId) || connectors[0]
        : connectors[0];
      if (connector) {
        await connect({ connector });
      }
    } catch (error) {
      console.error('Error connecting wallet:', error);
    } finally {
      setLoading(false);
    }
  };

  const disconnectWallet = () => {
    disconnect();
    setUser(null);
  };

  const refreshUser = async () => {
    if (address) {
      await fetchUser(address);
    }
  };

  return {
    isConnected: wagmiConnected,
    address: address || null,
    user,
    connectWallet,
    disconnectWallet,
    refreshUser,
    loading,
    connectors,
    chain,
  };
};