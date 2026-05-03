/** Returns native currency ticker for a given chainId. */
export function getChainCurrency(chainId?: number | null): 'MON' | 'ETH' | 'G' {
  if (chainId === 143) return 'MON';
  if (chainId === 8453) return 'ETH';
  return 'G';
}
