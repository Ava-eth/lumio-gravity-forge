import { ReactNode, useEffect, useRef } from 'react';
import { WagmiProvider, useAccount, useSwitchChain } from 'wagmi';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { config } from '@/config/wagmi';
import { WalletContext, useWalletConnection } from '@/hooks/useWallet';
import { gravityChain } from '@/config/wagmi';
import { useToast } from '@/hooks/use-toast';
import { useGDomain } from '@/hooks/useGDomain';

interface WalletProviderProps {
  children: ReactNode;
}

const queryClient = new QueryClient();

function WalletMonitor({ children }: { children: ReactNode }) {
  const { address, chain, isConnected } = useAccount();
  const { switchChain } = useSwitchChain();
  const { toast } = useToast();
  const { fetchAndUpdateGDomain } = useGDomain();
  const hasCheckedNetwork = useRef(false);
  const hasCheckedGDomain = useRef(false);

  // Log wallet changes and fetch .g domain
  useEffect(() => {
    if (address) {
      console.log('Wallet connected:', address);
      
      // Auto-fetch .g domain if not already checked
      if (!hasCheckedGDomain.current) {
        hasCheckedGDomain.current = true;
        fetchAndUpdateGDomain(address, false).then(result => {
          if (result?.success && result.domainName) {
            toast({
              title: ".g Domain Found!",
              description: `Your display name has been updated to ${result.domainName}`,
            });
          }
        }).catch(err => {
          console.error('Failed to fetch .g domain:', err);
        });
      }
    } else {
      // Reset flag when disconnected
      hasCheckedGDomain.current = false;
    }
  }, [address, fetchAndUpdateGDomain, toast]);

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