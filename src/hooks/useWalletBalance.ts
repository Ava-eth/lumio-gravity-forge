import { useState, useEffect } from 'react';
import { useAccount, useBalance } from 'wagmi';
import { GRAVITY_CHAIN_CONFIG } from '@/config/contracts';

export const useWalletBalance = () => {
  const { address, isConnected } = useAccount();
  const [gTokenBalance, setGTokenBalance] = useState<string>('0');
  const [loading, setLoading] = useState(false);

  // Get native G Token balance (G is the native currency on Gravity Chain)
  // Only fetch when wallet is connected
  const { data: nativeBalance, isLoading: nativeLoading } = useBalance({
    address: address,
    chainId: GRAVITY_CHAIN_CONFIG.chainId,
    query: { enabled: !!address && isConnected },
  });

  useEffect(() => {
    if (nativeBalance) {
      setGTokenBalance(parseFloat(nativeBalance.formatted).toFixed(2));
    }
  }, [nativeBalance]);

  const refreshBalances = async () => {
    // Balances are automatically refreshed by wagmi
  };

  return {
    address,
    isConnected,
    gTokenBalance,
    loading: nativeLoading,
    refreshBalances,
  };
};