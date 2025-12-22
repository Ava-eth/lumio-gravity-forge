import { useReadContract } from 'wagmi';
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI } from '@/config/contracts';

const DEBUG = import.meta.env.DEV && false;

/**
 * Hook to diagnose marketplace fee configuration
 * Use this to check if platform fees are properly configured
 */
export const useMarketplaceDiagnostics = () => {
  // Read marketplace fee (should be 250 = 2.5%)
  const { data: marketplaceFee } = useReadContract({
    address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
    abi: MARKETPLACE_ABI,
    functionName: 'marketplaceFee',
  });

  // Read treasury address
  const { data: treasury } = useReadContract({
    address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
    abi: MARKETPLACE_ABI,
    functionName: 'treasury',
  });

  // Calculate actual fee percentage
  const feePercentage = marketplaceFee ? Number(marketplaceFee) / 100 : 0;

  return {
    marketplaceFee: Number(marketplaceFee || 0),
    feePercentage,
    treasury: treasury as string,
    isConfigured: !!marketplaceFee && !!treasury,
    diagnostics: {
      feeIsZero: marketplaceFee === BigInt(0),
      treasuryIsZeroAddress: treasury === '0x0000000000000000000000000000000000000000',
      expectedFee: 250, // Should be 250 (2.5%)
      feeMatches: marketplaceFee === BigInt(250),
    }
  };
};

/**
 * Helper to log marketplace configuration to console
 */
export const logMarketplaceConfig = (diagnostics: ReturnType<typeof useMarketplaceDiagnostics>) => {
  DEBUG && console.log('🔍 MARKETPLACE DIAGNOSTICS:', {
    marketplaceFee: diagnostics.marketplaceFee,
    feePercentage: `${diagnostics.feePercentage}%`,
    treasury: diagnostics.treasury,
    isConfigured: diagnostics.isConfigured,
    '⚠️ Issues': {
      feeIsZero: diagnostics.diagnostics.feeIsZero ? '❌ FEE IS 0!' : '✅',
      treasuryIsZeroAddress: diagnostics.diagnostics.treasuryIsZeroAddress ? '❌ TREASURY IS 0x0!' : '✅',
      feeMatches: diagnostics.diagnostics.feeMatches ? '✅ Fee is correct (2.5%)' : `❌ Fee is ${diagnostics.marketplaceFee} (expected 250)`,
    }
  });
};
