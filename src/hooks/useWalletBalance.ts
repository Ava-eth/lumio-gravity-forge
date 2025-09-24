import { useState, useEffect } from 'react';
import { useAccount, useBalance } from 'wagmi';
import { GRAVITY_CHAIN_CONFIG } from '@/config/contracts';

export const useWalletBalance = () => {
  const { address, isConnected } = useAccount();
  const [gTokenBalance, setGTokenBalance] = useState<string>('0');
  const [ethBalance, setEthBalance] = useState<string>('0');
  const [loading, setLoading] = useState(false);

  // Get native ETH balance
  const { data: nativeBalance, isLoading: nativeLoading } = useBalance({
    address: address,
    chainId: GRAVITY_CHAIN_CONFIG.chainId,
  });

  // Get G Token balance (assuming G token contract address)
  const { data: tokenBalance, isLoading: tokenLoading } = useBalance({
    address: address,
    token: '0x...', // TODO: Add G Token contract address
    chainId: GRAVITY_CHAIN_CONFIG.chainId,
  });

  useEffect(() => {
    if (nativeBalance) {
      setEthBalance(parseFloat(nativeBalance.formatted).toFixed(4));
    }
  }, [nativeBalance]);

  useEffect(() => {
    if (tokenBalance) {
      setGTokenBalance(parseFloat(tokenBalance.formatted).toFixed(2));
    }
  }, [tokenBalance]);

  const refreshBalances = async () => {
    // Balances are automatically refreshed by wagmi
  };

  return {
    address,
    isConnected,
    gTokenBalance,
    ethBalance,
    loading: nativeLoading || tokenLoading,
    refreshBalances,
  };
};