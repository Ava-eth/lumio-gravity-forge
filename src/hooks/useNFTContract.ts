// Legacy contract hook - updated for new collection system
import { useState } from 'react';
import { useAccount, useWriteContract, useReadContract, useWaitForTransactionReceipt } from 'wagmi';
import { parseEther, formatEther } from 'viem';
import { NFT_COLLECTION_ABI } from '@/config/contracts';
import { useToast } from '@/hooks/use-toast';

export interface MintNFTParams {
  tokenURI: string;
  price: string;
}

export interface BatchMintParams {
  amount: number;
  baseURI: string;
  price: string;
}

export const useNFTContract = () => {
  const { address } = useAccount();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  
  // Contract write hook
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  
  // Wait for transaction
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  // Legacy hook - kept for compatibility but points to empty state
  const contractAddress = "" as `0x${string}`;
  const shouldSkipReads = true;

  // Placeholder read operations (disabled)
  const { data: mintPrice } = useReadContract({
    address: contractAddress,
    abi: NFT_COLLECTION_ABI,
    functionName: 'mintPrice',
    query: { enabled: false }
  } as any);

  const { data: maxSupply } = useReadContract({
    address: contractAddress,
    abi: NFT_COLLECTION_ABI,
    functionName: 'maxSupply',
    query: { enabled: false }
  } as any);

  const { data: totalSupply } = useReadContract({
    address: contractAddress,
    abi: NFT_COLLECTION_ABI,
    functionName: 'tokenCounter',
    query: { enabled: false }
  } as any);

  const { data: isMintEnabled } = useReadContract({
    address: contractAddress,
    abi: NFT_COLLECTION_ABI,
    functionName: 'mintEnabled',
    query: { enabled: false }
  } as any);

  const mintNFT = async (params: MintNFTParams) => {
    if (!address) {
      toast({
        title: "Wallet not connected",
        description: "Please connect your wallet to mint NFTs",
        variant: "destructive",
      });
      return;
    }

    if (shouldSkipReads) {
      toast({
        title: "Contract not configured",
        description: "Please deploy the contract and update the address in config/contracts.ts",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsLoading(true);
      
      // Legacy function - no longer functional
      toast({
        title: "Legacy function",
        description: "Please use the new collection-based minting interface",
        variant: "destructive",
      });

      toast({
        title: "Minting initiated",
        description: "Your NFT is being minted. Please wait for confirmation.",
      });
    } catch (error: any) {
      console.error('Mint error:', error);
      toast({
        title: "Minting failed",
        description: error.message || "Failed to mint NFT",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const mintBatch = async (params: BatchMintParams) => {
    if (!address) {
      toast({
        title: "Wallet not connected", 
        description: "Please connect your wallet to mint NFTs",
        variant: "destructive",
      });
      return;
    }

    if (shouldSkipReads) {
      toast({
        title: "Contract not configured",
        description: "Please deploy the contract and update the address in config/contracts.ts",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsLoading(true);
      
      // Legacy function - no longer functional
      toast({
        title: "Legacy function",
        description: "Please use the new collection-based minting interface",
        variant: "destructive",
      });

      toast({
        title: "Batch minting initiated",
        description: `Minting ${params.amount} NFTs. Please wait for confirmation.`,
      });
    } catch (error: any) {
      console.error('Batch mint error:', error);
      toast({
        title: "Batch minting failed",
        description: error.message || "Failed to mint NFTs",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return {
    // Contract data with fallback values for demo (using G tokens)
    mintPrice: mintPrice ? formatEther(mintPrice as bigint) : '30', // 30G default
    maxSupply: maxSupply ? Number(maxSupply) : 10000,
    totalSupply: totalSupply ? Number(totalSupply) : 0,
    isMintEnabled: shouldSkipReads ? true : Boolean(isMintEnabled), // Default to true for demo
    
    // Transaction state
    hash,
    isPending,
    isConfirming,
    isSuccess,
    isLoading: isLoading || isPending || isConfirming,
    error,
    
    // Contract functions
    mintNFT,
    mintBatch,
    
    // Configuration state
    contractConfigured: !shouldSkipReads,
  };
};