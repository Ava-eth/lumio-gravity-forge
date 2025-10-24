import { ReactNode, useEffect, useRef } from 'react';
import { WagmiProvider, useAccount, useSwitchChain } from 'wagmi';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { config } from '@/config/wagmi';
import { WalletContext, useWalletConnection } from '@/hooks/useWallet';
import { gravityChain } from '@/config/wagmi';
import { useToast } from '@/hooks/use-toast';
import { useNavigate } from 'react-router-dom';

interface WalletProviderProps {
  children: ReactNode;
}

const queryClient = new QueryClient();

function WalletMonitor({ children }: { children: ReactNode }) {
  const { address, chain, isConnected } = useAccount();
  const { switchChain } = useSwitchChain();
  const { toast } = useToast();
  const navigate = useNavigate();
  const previousAddress = useRef<string | undefined>(address);
  const hasCheckedNetwork = useRef(false);

  // Navigate to home when wallet address changes
  useEffect(() => {
    if (address && previousAddress.current && address !== previousAddress.current) {
      console.log('Wallet changed from', previousAddress.current, 'to', address);
      navigate('/');
    }
    previousAddress.current = address;
  }, [address, navigate]);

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