import { useState, useEffect, createContext, useContext } from 'react';
import { useAccount, useConnect, useDisconnect } from 'wagmi';
import { supabase } from '@/integrations/supabase/client';

interface WalletContextType {
  isConnected: boolean;
  address: string | null;
  user: any;
  connectWallet: () => Promise<void>;
  disconnectWallet: () => void;
  loading: boolean;
}

export const WalletContext = createContext<WalletContextType>({
  isConnected: false,
  address: null,
  user: null,
  connectWallet: async () => {},
  disconnectWallet: () => {},
  loading: false,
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
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (wagmiConnected && address) {
      fetchUser(address);
    }
  }, [wagmiConnected, address]);

  const fetchUser = async (walletAddress: string) => {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('wallet_address', walletAddress)
        .single();

      if (error && error.code === 'PGRST116') {
        // User doesn't exist, create new profile
        await createUserProfile(walletAddress);
        return;
      }

      if (error) {
        console.error('Error fetching user:', error);
        return;
      }

      setUser(data);
    } catch (error) {
      console.error('Error fetching user:', error);
    }
  };

  const createUserProfile = async (walletAddress: string) => {
    try {
      const { data, error } = await supabase
        .from('users')
        .insert([{
          wallet_address: walletAddress,
          display_name: `User ${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`,
          bio: '',
          avatar_url: '',
          is_verified_creator: false,
          galxe_passport_verified: false,
          profile_completed: false
        }])
        .select('*')
        .single();

      if (error) {
        console.error('Error creating user profile:', error);
        return;
      }

      setUser(data);
    } catch (error) {
      console.error('Error creating user profile:', error);
    }
  };

  const connectWallet = async () => {
    setLoading(true);
    try {
      const connector = connectors[0]; // Use first available connector (MetaMask)
      if (connector) {
        connect({ connector });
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

  return {
    isConnected: wagmiConnected,
    address: address || null,
    user,
    connectWallet,
    disconnectWallet,
    loading,
    chain,
  };
};