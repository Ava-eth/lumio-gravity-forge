import { useState } from 'react';
import { useAccount, useWriteContract, useReadContract, useWaitForTransactionReceipt } from 'wagmi';
import { parseEther, formatEther } from 'viem';
import { TEST_NFT_CONFIG } from '@/config/contracts';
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

  // Contract address check
  const contractAddress = TEST_NFT_CONFIG.address as `0x${string}`;
  const shouldSkipReads = !contractAddress || contractAddress.startsWith("0x...");

  // Read contract data with proper typing
  const { data: mintPrice } = useReadContract({
    address: contractAddress,
    abi: TEST_NFT_CONFIG.abi,
    functionName: 'mintPrice',
    query: { enabled: !shouldSkipReads }
  } as any);

  const { data: maxSupply } = useReadContract({
    address: contractAddress,
    abi: TEST_NFT_CONFIG.abi,
    functionName: 'maxSupply',
    query: { enabled: !shouldSkipReads }
  } as any);

  const { data: totalSupply } = useReadContract({
    address: contractAddress,
    abi: TEST_NFT_CONFIG.abi,
    functionName: 'totalSupply',
    query: { enabled: !shouldSkipReads }
  } as any);

  const { data: isMintEnabled } = useReadContract({
    address: contractAddress,
    abi: TEST_NFT_CONFIG.abi,
    functionName: 'isMintEnabled',
    query: { enabled: !shouldSkipReads }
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
      
      writeContract({
        address: contractAddress,
        abi: TEST_NFT_CONFIG.abi,
        functionName: 'mintNFT',
        args: [params.tokenURI],
        value: parseEther(params.price),
      } as any);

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
      
      writeContract({
        address: contractAddress,
        abi: TEST_NFT_CONFIG.abi,
        functionName: 'mintBatch',
        args: [BigInt(params.amount), params.baseURI],
        value: parseEther(params.price),
      } as any);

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