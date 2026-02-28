import { ReactNode, useEffect, useRef } from 'react';
import { WagmiProvider, useAccount, useSwitchChain } from 'wagmi';
import { config } from '@/config/wagmi';
import { WalletContext, useWalletConnection } from '@/hooks/useWallet';
import { isSupportedChain, gravityChain } from '@/config/chains';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

interface WalletProviderProps {
  children: ReactNode;
}
const GRAVITY_CHAIN_ID_DEC = 1625;

function WalletMonitor({ children }: { children: ReactNode }) {
  const { address, chain, isConnected } = useAccount();
  const { switchChain } = useSwitchChain();
  const { toast } = useToast();
  const hasCheckedNetwork = useRef(false);
  const hasCheckedGDomain = useRef(false);

  // Log wallet changes and fetch .g domain
  useEffect(() => {
    if (address && !hasCheckedGDomain.current) {
      console.log('Wallet connected:', address);
      hasCheckedGDomain.current = true;
      
      const fetchGDomain = async () => {
        try {
          const res = await fetch(
            `https://nameapi.space.id/getName?chainid=${GRAVITY_CHAIN_ID_DEC}&address=${address}`
          );

          if (!res.ok) return;

          const data = await res.json();

          if (data.code === 0 && data.data?.name && data.data.name.endsWith(".g")) {
            await supabase
              .from('users')
              .update({ has_g_domain: true })
              .eq('wallet_address', address);
          } else {
            await supabase
              .from('users')
              .update({ has_g_domain: false })
              .eq('wallet_address', address);
          }
        } catch (error) {
          console.error('.g domain fetch error:', error);
        }
      };

      fetchGDomain();
    }
  }, [address]);

  // Prompt switch only if on an UNSUPPORTED chain (allow both Gravity & Base)
  useEffect(() => {
    if (address) {
      hasCheckedNetwork.current = false;
      hasCheckedGDomain.current = false;
    }

    if (isConnected && chain && !isSupportedChain(chain.id) && !hasCheckedNetwork.current) {
      hasCheckedNetwork.current = true;

      // Default to Gravity when on an unsupported chain
      switchChain({ chainId: gravityChain.id }, {
        onError: (error) => {
          console.error('Failed to switch to supported network:', error);
          toast({
            title: "Unsupported Network",
            description: "Please switch to Gravity or Base network in your wallet",
            variant: "destructive",
          });
        }
      });
    }
  }, [isConnected, chain, switchChain, toast, address]);

  // Reset flags when disconnected
  useEffect(() => {
    if (!isConnected || !address) {
      hasCheckedNetwork.current = false;
      hasCheckedGDomain.current = false;
    }
  }, [isConnected, address]);

  return <>{children}</>;
}

function WalletContextProvider({ children }: { children: ReactNode }) {
  const walletConnection = useWalletConnection();

  return (
    <WalletContext.Provider value={walletConnection}>
      <WalletMonitor>
        {children}
      </WalletMonitor>
    </WalletContext.Provider>
  );
}

export function WalletProvider({ children }: WalletProviderProps) {
  return (
    <WagmiProvider config={config}>
      <WalletContextProvider>
        {children}
      </WalletContextProvider>
    </WagmiProvider>
  );
}