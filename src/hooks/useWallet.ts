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
    console.log('Wallet state changed:', { wagmiConnected, address });
    if (wagmiConnected && address) {
      console.log('Fetching user for address:', address);
      fetchUser(address);
    } else {
      console.log('Wallet not connected or no address');
      setUser(null);
    }
  }, [wagmiConnected, address, fetchAndUpdateGDomain]);

  const fetchUser = async (walletAddress: string, retryCount = 0) => {
    console.log('fetchUser called with address:', walletAddress, 'retryCount:', retryCount);
    
    if (!walletAddress) {
      console.error('fetchUser called with undefined walletAddress');
      return;
    }
    
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('wallet_address', walletAddress.toLowerCase())
        .single();

      console.log('User fetch result:', { data, error, code: error?.code });

      if (error && error.code === 'PGRST116') {
        // User doesn't exist, create new profile
        console.log('User not found, creating new profile');
        const created = await createUserProfile(walletAddress.toLowerCase());
        // After creating, fetch the user data again (max 1 retry)
        if (retryCount < 1 && created) {
          console.log('Retrying fetch after user creation...');
          await new Promise(resolve => setTimeout(resolve, 100)); // Small delay for DB sync
          await fetchUser(walletAddress, retryCount + 1);
        }
        return;
      }

      if (error) {
        console.error('Error fetching user:', error);
        return;
      }

      if (!data) {
        console.error('No user data returned');
        return;
      }

      console.log('User found, setting user data:', data);
      setUser(data);
      
      // Fetch and update .g domain if user doesn't have one set or has default name
      if (!data.display_name || data.display_name.startsWith('User 0x')) {
        console.log('Checking for .g domain for user...');
        const result = await fetchAndUpdateGDomain(walletAddress.toLowerCase());
        
        if (result?.success && result.domainName) {
          // Refresh user data to get updated display name
          const { data: updatedUser } = await supabase
            .from('users')
            .select('*')
            .eq('wallet_address', walletAddress.toLowerCase())
            .single();
          if (updatedUser) setUser(updatedUser);
        }
      }
    } catch (error) {
      console.error('Error fetching user:', error);
    }
  };

  const createUserProfile = async (walletAddress: string): Promise<boolean> => {
    console.log('Creating user profile for address:', walletAddress);
    
    if (!walletAddress) {
      console.error('createUserProfile called with undefined walletAddress');
      return false;
    }
    
    try {
      const displayName = `User ${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`;
      console.log('Generated display name:', displayName);
      
      const { data, error } = await supabase
        .from('users')
        .insert([{
          wallet_address: walletAddress.toLowerCase(),
          display_name: displayName,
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
        return false;
      }

      if (!data) {
        console.error('No data returned from user creation');
        return false;
      }

      console.log('User profile created successfully:', data);
      // Ensure user state is set with complete data
      setUser(data);
      return true;
    } catch (error) {
      console.error('Error creating user profile:', error);
      return false;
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
  // Clear all wallet state
  disconnect();
  setUser(null);
  setLoading(false);
  
  // Clear any cached data (optional but recommended)
  if (typeof window !== 'undefined') {
    sessionStorage.clear();
  }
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