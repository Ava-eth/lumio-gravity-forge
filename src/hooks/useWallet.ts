import { useState, useEffect, createContext, useContext } from 'react';
import { supabase } from '@/lib/supabase';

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
  const [isConnected, setIsConnected] = useState(false);
  const [address, setAddress] = useState<string | null>(null);
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Check if wallet is already connected
    const savedAddress = localStorage.getItem('wallet_address');
    if (savedAddress) {
      setAddress(savedAddress);
      setIsConnected(true);
      fetchUser(savedAddress);
    }
  }, []);

  const fetchUser = async (walletAddress: string) => {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('wallet_address', walletAddress)
        .single();

      if (error && error.code !== 'PGRST116') {
        console.error('Error fetching user:', error);
        return;
      }

      setUser(data);
    } catch (error) {
      console.error('Error fetching user:', error);
    }
  };

  const connectWallet = async () => {
    setLoading(true);
    try {
      // Simulate wallet connection - in production, integrate with actual wallet provider
      const mockAddress = `0x${Math.random().toString(16).substring(2, 42)}`;
      
      setAddress(mockAddress);
      setIsConnected(true);
      localStorage.setItem('wallet_address', mockAddress);

      // Create or fetch user
      const { data: existingUser, error: fetchError } = await supabase
        .from('users')
        .select('*')
        .eq('wallet_address', mockAddress)
        .single();

      if (fetchError && fetchError.code === 'PGRST116') {
        // User doesn't exist, create new user
        const { data: newUser, error: createError } = await supabase
          .from('users')
          .insert([
            {
              wallet_address: mockAddress,
              display_name: `User_${mockAddress.substring(0, 8)}`,
            }
          ])
          .select()
          .single();

        if (createError) {
          console.error('Error creating user:', createError);
        } else {
          setUser(newUser);
        }
      } else if (!fetchError) {
        setUser(existingUser);
      }
    } catch (error) {
      console.error('Error connecting wallet:', error);
    } finally {
      setLoading(false);
    }
  };

  const disconnectWallet = () => {
    setAddress(null);
    setIsConnected(false);
    setUser(null);
    localStorage.removeItem('wallet_address');
  };

  return {
    isConnected,
    address,
    user,
    connectWallet,
    disconnectWallet,
    loading,
  };
};