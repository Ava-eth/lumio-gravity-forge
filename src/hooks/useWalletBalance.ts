import { useMemo } from 'react';
import { useAccount, useBalance } from 'wagmi';
import { gravityChain, monadChain } from '@/config/chains';

export const useWalletBalance = () => {
  const { address, isConnected, chain } = useAccount();

  const targetChainId = useMemo(() => {
    if (chain?.id === monadChain.id) return monadChain.id;
    return gravityChain.id;
  }, [chain?.id]);

  const { data: nativeBalance, isLoading: nativeLoading } = useBalance({
    address,
    chainId: targetChainId,
    query: { enabled: !!address && isConnected },
  });

  const gTokenBalance = nativeBalance
    ? parseFloat(nativeBalance.formatted).toFixed(2)
    : '0';

  const currencySymbol = chain?.id === 8453 ? 'ETH' : chain?.id === monadChain.id ? 'MON' : 'G';

  const refreshBalances = async () => {
    // Balances are automatically refreshed by wagmi
  };

  return {
    address,
    isConnected,
    gTokenBalance,
    currencySymbol,
    loading: nativeLoading,
    refreshBalances,
  };
};