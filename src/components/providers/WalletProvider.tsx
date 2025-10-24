import { ReactNode, useEffect, useRef } from 'react';
import { WagmiProvider, useAccount, useSwitchChain } from 'wagmi';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { config } from '@/config/wagmi';
import { WalletContext, useWalletConnection } from '@/hooks/useWallet';
import { gravityChain } from '@/config/wagmi';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

interface WalletProviderProps {
  children: ReactNode;
}

const queryClient = new QueryClient();
const GRAVITY_CHAIN_ID_DEC = 1625;

function WalletMonitor({ children }: { children: ReactNode }) {
  const { address, chain, isConnected } = useAccount();
  const { switchChain } = useSwitchChain();
  const { toast } = useToast();
  const hasCheckedNetwork = useRef(false);
  const hasCheckedGDomain = useRef(false);

  // Log wallet changes and fetch .g domain
  useEffect(() => {
    if (address) {
      console.log('Wallet connected:', address);
      
      // Auto-fetch .g domain if not already checked
      if (!hasCheckedGDomain.current) {
        hasCheckedGDomain.current = true;
        
        const fetchGDomain = async () => {
          try {
            const res = await fetch(
              `https://nameapi.space.id/getName?chainid=${GRAVITY_CHAIN_ID_DEC}&address=${address}`
            );

            if (!res.ok) return;

            const data = await res.json();

            if (data.code === 0 && data.data?.name && data.data.name.endsWith(".g")) {
              const gDomain = data.data.name;
              
              // Domain found - set flag to true
              const { error } = await supabase
                .from('users')
                .update({ 
                  has_g_domain: true 
                })
                .eq('wallet_address', address);

              if (!error) {
                toast({
                  title: "✅ .g Domain Found",
                  description: `Your .g domain: ${gDomain}`,
                });
              }
            } else {
              // No domain found - set flag to false
              await supabase
                .from('users')
                .update({ 
                  has_g_domain: false 
                })
                .eq('wallet_address', address);
            }
          } catch (error) {
            console.error('.g domain fetch error:', error);
          }
        };

        fetchGDomain();
      }
    } else {
      // Reset flag when disconnected
      hasCheckedGDomain.current = false;
    }
  }, [address, toast]);

  // Force switch to Gravity network on connection
  useEffect(() => {
    if (isConnected && chain && chain.id !== gravityChain.id && !hasCheckedNetwork.current) {
      hasCheckedNetwork.current = true;
      
      toast({
        title: "Switching to Gravity Network",
        description: "Please approve the network switch in your wallet",
      });

      switchChain({ chainId: gravityChain.id }, {
        onError: (error) => {
          console.error('Failed to switch to Gravity network:', error);
          toast({
            title: "Network Switch Required",
            description: "Please manually switch to Gravity network in your wallet",
            variant: "destructive",
          });
        }
      });
    }

    // Reset flag when disconnected
    if (!isConnected) {
      hasCheckedNetwork.current = false;
    }
  }, [isConnected, chain, switchChain, toast]);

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
      <QueryClientProvider client={queryClient}>
        <WalletContextProvider>
          {children}
        </WalletContextProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}