import { useState, useEffect, createContext, useContext } from 'react';
import { useAccount, useConnect, useDisconnect, useSwitchChain } from 'wagmi';
import type { Connector } from 'wagmi';
import { supabase } from '@/integrations/supabase/client';
import { gravityChain } from '@/config/wagmi';
import { useGDomain } from './useGDomain';

// Debug mode - disabled in production
const DEBUG = import.meta.env.DEV && false;

// Discord API base for checking wallet-discord links
const DISCORD_API_BASE = 'https://lumio-bot-production.up.railway.app';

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
  const { connectAsync, connectors, error: connectError } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain } = useSwitchChain();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const { fetchAndUpdateGDomain } = useGDomain();

  useEffect(() => {
    if (wagmiConnected && address) {
      fetchUser(address);
    } else {
      setUser(null);
    }
  }, [wagmiConnected, address, fetchAndUpdateGDomain]);

  const fetchUser = async (walletAddress: string, retryCount = 0) => {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('wallet_address', walletAddress.toLowerCase())
        .single();

      if (error && error.code === 'PGRST116') {
        // User doesn't exist, create new profile
        const created = await createUserProfile(walletAddress.toLowerCase());
        // After creating, fetch the user data again (max 1 retry)
        if (retryCount < 1 && created) {
          await new Promise(resolve => setTimeout(resolve, 100)); // Small delay for DB sync
          await fetchUser(walletAddress, retryCount + 1);
        }
        return;
      }

      if (error || !data) {
        return;
      }

      // If user exists but doesn't have Discord linked, check Bot API
      // This handles users who linked Discord via bot but not through site OAuth
      if (!data.discord_id) {
        try {
          const response = await fetch(`${DISCORD_API_BASE}/api/roles/user-roles?wallet=${walletAddress}`);
          if (response.ok) {
            const discordData = await response.json();
            if (discordData.linked && discordData.discordId) {
              // Update user with Discord info from bot
              const { data: updatedUser } = await supabase
                .from('users')
                .update({
                  discord_id: discordData.discordId,
                  discord_username: discordData.discordUsername || null,
                  updated_at: new Date().toISOString(),
                })
                .eq('wallet_address', walletAddress.toLowerCase())
                .select('*')
                .single();
              
              if (updatedUser) {
                setUser(updatedUser);
                return;
              }
            }
          }
        } catch (apiError) {
          // Silently fail - Discord check is optional enhancement
          if (DEBUG) console.warn('Discord API check failed:', apiError);
        }
      }

      setUser(data);
      
      // Fetch and update .g domain if user doesn't have one set or has default name
      if (!data.display_name || data.display_name.startsWith('User 0x')) {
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
      // User fetch failed silently
    }
  };

  const createUserProfile = async (walletAddress: string): Promise<boolean> => {
    try {
      const displayName = `User ${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`;
      
      // Check if user has Discord linked via bot before creating profile
      let discordId: string | null = null;
      let discordUsername: string | null = null;
      
      try {
        const response = await fetch(`${DISCORD_API_BASE}/api/roles/user-roles?wallet=${walletAddress}`);
        if (response.ok) {
          const discordData = await response.json();
          if (discordData.linked && discordData.discordId) {
            discordId = discordData.discordId;
            discordUsername = discordData.discordUsername || null;
          }
        }
      } catch (apiError) {
        // Silently fail - Discord check is optional
        if (DEBUG) console.warn('Discord API check failed during profile creation:', apiError);
      }
      
      const { data, error } = await supabase
        .from('users')
        .insert([{
          wallet_address: walletAddress.toLowerCase(),
          display_name: displayName,
          bio: '',
          avatar_url: '',
          is_verified_creator: false,
          galxe_passport_verified: false,
          profile_completed: false,
          discord_id: discordId,
          discord_username: discordUsername,
        }])
        .select('*')
        .single();

      if (error || !data) {
        return false;
      }

      setUser(data);
      return true;
    } catch (error) {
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
        await connectAsync({ connector });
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