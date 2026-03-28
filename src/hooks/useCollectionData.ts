import { useReadContract, useAccount } from 'wagmi';
import { NFT_COLLECTION_ABI } from '@/config/contracts';
import { formatEther } from 'viem';
import { gravityChain, monadChain } from '@/config/chains';

/**
 * Resolve the correct chainId for reading collection data.
 * If a chainId hint is provided (e.g. from DB), use it.
 * Otherwise fall back to the connected chain, defaulting to Gravity.
 */
function useCollectionChainId(chainIdHint?: number) {
  const { chain } = useAccount();
  if (chainIdHint) return chainIdHint;
  if (chain?.id === monadChain.id) return monadChain.id;
  return gravityChain.id;
}

/**
 * Hook to fetch real-time collection data from blockchain
 * @param collectionAddress - The NFT collection contract address
 * @param chainIdHint - Optional chain ID hint (e.g. from DB metadata)
 */
export function useCollectionData(collectionAddress: string | undefined, chainIdHint?: number) {
  const chainId = useCollectionChainId(chainIdHint);

  // Read collection name
  const { data: name, isLoading: nameLoading } = useReadContract({
    address: collectionAddress as `0x${string}`,
    abi: NFT_COLLECTION_ABI,
    functionName: 'name',
    chainId,
    query: { enabled: !!collectionAddress }
  });

  // Read collection symbol
  const { data: symbol, isLoading: symbolLoading } = useReadContract({
    address: collectionAddress as `0x${string}`,
    abi: NFT_COLLECTION_ABI,
    functionName: 'symbol',
    chainId,
    query: { enabled: !!collectionAddress }
  });

  // Read current token counter (minted count)
  const { data: tokenCounter, isLoading: counterLoading, refetch: refetchCounter } = useReadContract({
    address: collectionAddress as `0x${string}`,
    abi: NFT_COLLECTION_ABI,
    functionName: 'tokenCounter',
    chainId,
    query: { enabled: !!collectionAddress }
  });

  // Read max supply
  const { data: maxSupply, isLoading: supplyLoading } = useReadContract({
    address: collectionAddress as `0x${string}`,
    abi: NFT_COLLECTION_ABI,
    functionName: 'maxSupply',
    chainId,
    query: { enabled: !!collectionAddress }
  });

  // Read mint price
  const { data: mintPrice, isLoading: priceLoading } = useReadContract({
    address: collectionAddress as `0x${string}`,
    abi: NFT_COLLECTION_ABI,
    functionName: 'mintPrice',
    chainId,
    query: { enabled: !!collectionAddress }
  });

  // Read mint enabled status
  const { data: mintEnabled, isLoading: mintEnabledLoading } = useReadContract({
    address: collectionAddress as `0x${string}`,
    abi: NFT_COLLECTION_ABI,
    functionName: 'mintEnabled',
    chainId,
    query: { enabled: !!collectionAddress }
  });

  // Read paused status
  const { data: paused, isLoading: pausedLoading } = useReadContract({
    address: collectionAddress as `0x${string}`,
    abi: NFT_COLLECTION_ABI,
    functionName: 'paused',
    chainId,
    query: { enabled: !!collectionAddress }
  });

  // Read whitelist enabled status
  const { data: whitelistEnabled, isLoading: whitelistLoading } = useReadContract({
    address: collectionAddress as `0x${string}`,
    abi: NFT_COLLECTION_ABI,
    functionName: 'whitelistEnabled',
    chainId,
    query: { enabled: !!collectionAddress }
  });

  // Read owner address
  const { data: owner, isLoading: ownerLoading } = useReadContract({
    address: collectionAddress as `0x${string}`,
    abi: NFT_COLLECTION_ABI,
    functionName: 'owner',
    chainId,
    query: { enabled: !!collectionAddress }
  });

  // Read base URI
  const { data: baseURI, isLoading: baseURILoading } = useReadContract({
    address: collectionAddress as `0x${string}`,
    abi: NFT_COLLECTION_ABI,
    functionName: 'baseURI_',
    chainId,
    query: { enabled: !!collectionAddress }
  });

  // Read factory address
  const { data: factory, isLoading: factoryLoading } = useReadContract({
    address: collectionAddress as `0x${string}`,
    abi: NFT_COLLECTION_ABI,
    functionName: 'factory',
    chainId,
    query: { enabled: !!collectionAddress }
  });

  // Read owner minted count
  const { data: ownerMintedCount, isLoading: ownerMintedLoading } = useReadContract({
    address: collectionAddress as `0x${string}`,
    abi: NFT_COLLECTION_ABI,
    functionName: 'ownerMintedCount',
    chainId,
    query: { enabled: !!collectionAddress }
  });

  // Read MAX_OWNER_MINT constant
  const { data: maxOwnerMint, isLoading: maxOwnerMintLoading } = useReadContract({
    address: collectionAddress as `0x${string}`,
    abi: NFT_COLLECTION_ABI,
    functionName: 'MAX_OWNER_MINT',
    chainId,
    query: { enabled: !!collectionAddress }
  });

  // Read MAX_MINT_PER_TX constant
  const { data: maxMintPerTx, isLoading: maxMintPerTxLoading } = useReadContract({
    address: collectionAddress as `0x${string}`,
    abi: NFT_COLLECTION_ABI,
    functionName: 'MAX_MINT_PER_TX',
    chainId,
    query: { enabled: !!collectionAddress }
  });

  const isLoading = 
    nameLoading || 
    symbolLoading || 
    counterLoading || 
    supplyLoading || 
    priceLoading || 
    mintEnabledLoading || 
    pausedLoading || 
    whitelistLoading || 
    ownerLoading ||
    baseURILoading ||
    factoryLoading ||
    ownerMintedLoading ||
    maxOwnerMintLoading ||
    maxMintPerTxLoading;

  // Calculate progress
  const mintedCount = tokenCounter ? Number(tokenCounter) : 0;
  const totalSupply = maxSupply ? Number(maxSupply) : 0;
  const progress = totalSupply > 0 ? (mintedCount / totalSupply) * 100 : 0;
  const remaining = totalSupply - mintedCount;
  
  // Format mint price
  const formattedMintPrice = mintPrice ? formatEther(mintPrice) : '0';
  
  // Check if minting is available
  const isMintingAvailable = mintEnabled && !paused && remaining > 0;

  return {
    // Collection info
    name: name as string || '',
    symbol: symbol as string || '',
    owner: owner as string || '',
    baseURI: baseURI as string || '',
    factory: factory as string || '',
    
    // Supply data
    mintedCount,
    totalSupply,
    remaining,
    progress,
    
    // Minting data
    mintPrice: mintPrice ? mintPrice as bigint : BigInt(0),
    formattedMintPrice,
    mintEnabled: mintEnabled as boolean || false,
    paused: paused as boolean || false,
    whitelistEnabled: whitelistEnabled as boolean || false,
    isMintingAvailable,
    
    // Owner limits
    ownerMintedCount: ownerMintedCount ? Number(ownerMintedCount) : 0,
    maxOwnerMint: maxOwnerMint ? Number(maxOwnerMint) : 0,
    maxMintPerTx: maxMintPerTx ? Number(maxMintPerTx) : 0,
    
    // Chain
    chainId,
    
    // Status
    isLoading,
    
    // Refetch functions
    refetchCounter,
  };
}
