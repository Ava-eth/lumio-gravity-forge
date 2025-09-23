import { ReactNode } from 'react';
import { WalletContext, useWalletConnection } from '@/hooks/useWallet';

interface WalletProviderProps {
  children: ReactNode;
}

export function WalletProvider({ children }: WalletProviderProps) {
  const walletConnection = useWalletConnection();

  return (
    <WalletContext.Provider value={walletConnection}>
      {children}
    </WalletContext.Provider>
  );
}