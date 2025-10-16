import { useState } from 'react';
import { useAccount, useWriteContract, useReadContract, useWaitForTransactionReceipt } from 'wagmi';
import { parseEther, formatEther } from 'viem';
import { NFT_COLLECTION_ABI } from '@/config/contracts';
import { useToast } from '@/hooks/use-toast';

export interface MintParams {
  amount: number;
  collectionAddress: string;
}

export interface OwnerMintParams {
  to: string;
  amount: number;
  collectionAddress: string;
}

export interface AdminUpdateParams {
  collectionAddress: string;
}

export const useNFTCollection = (collectionAddress?: string) => {
  const { address } = useAccount();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  
  // Contract write hook
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  
  // Wait for transaction
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  const contractAddr = collectionAddress as `0x${string}`;
  const enabled = !!collectionAddress;

  // Read collection data
  const { data: mintPrice } = useReadContract({
    address: contractAddr,
    abi: NFT_COLLECTION_ABI,
    functionName: 'mintPrice',
    query: { enabled }
  });

  const { data: maxSupply } = useReadContract({
    address: contractAddr,
    abi: NFT_COLLECTION_ABI,
    functionName: 'maxSupply',
    query: { enabled }
  });

  const { data: tokenCounter } = useReadContract({
    address: contractAddr,
    abi: NFT_COLLECTION_ABI,
    functionName: 'tokenCounter',
    query: { enabled }
  });

  const { data: mintEnabled } = useReadContract({
    address: contractAddr,
    abi: NFT_COLLECTION_ABI,
    functionName: 'mintEnabled',
    query: { enabled }
  });

  const { data: whitelistEnabled } = useReadContract({
    address: contractAddr,
    abi: NFT_COLLECTION_ABI,
    functionName: 'whitelistEnabled',
    query: { enabled }
  });

  const { data: isWhitelisted } = useReadContract({
    address: contractAddr,
    abi: NFT_COLLECTION_ABI,
    functionName: 'whitelist',
    args: address ? [address] : undefined,
    query: { enabled: enabled && !!address }
  });

  const { data: owner } = useReadContract({
    address: contractAddr,
    abi: NFT_COLLECTION_ABI,
    functionName: 'owner',
    query: { enabled }
  });

  // Read NFT platform fee
  const { data: nftFeeData } = useReadContract({
    address: contractAddr,
    abi: NFT_COLLECTION_ABI,
    functionName: 'factory',
    query: { enabled }
  });

  // Public minting function
  const mint = async (params: MintParams) => {
    if (!address) {
      toast({
        title: "Wallet not connected",
        description: "Please connect your wallet to mint NFTs",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsLoading(true);
      
      // Calculate total cost: (mintPrice * amount) + (NFT_FEE * amount)
      const price = mintPrice ? mintPrice as bigint : parseEther("0");
      const nftFee = parseEther("0.00005"); // 0.00005 G per NFT (50 wei = 0.00005 ETH in standard units)
      const totalCost = (price * BigInt(params.amount)) + (nftFee * BigInt(params.amount));
      
      writeContract({
        address: params.collectionAddress as `0x${string}`,
        abi: NFT_COLLECTION_ABI,
        functionName: 'mint',
        args: [BigInt(params.amount)],
        value: totalCost,
      } as any);

      toast({
        title: "Minting initiated",
        description: `Minting ${params.amount} NFT${params.amount > 1 ? 's' : ''}. Total cost: ${formatEther(totalCost)}G`,
      });
    } catch (error: any) {
      console.error('Mint error:', error);
      toast({
        title: "Minting failed",
        description: error.message || "Failed to mint NFTs",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Owner minting function
  const ownerMint = async (params: OwnerMintParams) => {
    if (!address) {
      toast({
        title: "Wallet not connected",
        description: "Please connect your wallet",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsLoading(true);
      
      writeContract({
        address: params.collectionAddress as `0x${string}`,
        abi: NFT_COLLECTION_ABI,
        functionName: 'ownerMint',
        args: [params.to as `0x${string}`, BigInt(params.amount)],
      } as any);

      toast({
        title: "Owner mint initiated",
        description: `Minting ${params.amount} NFT${params.amount > 1 ? 's' : ''} to ${params.to}`,
      });
    } catch (error: any) {
      console.error('Owner mint error:', error);
      toast({
        title: "Owner mint failed",
        description: error.message || "Failed to mint NFTs",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Admin functions
  const toggleMinting = async (params: AdminUpdateParams & { enabled: boolean }) => {
    try {
      setIsLoading(true);
      console.log('toggleMinting called with params:', params);
      
      const result = writeContract({
        address: params.collectionAddress as `0x${string}`,
        abi: NFT_COLLECTION_ABI,
        functionName: 'toggleMinting',
        args: [params.enabled],
      } as any);

      console.log('toggleMinting writeContract result:', result);
      return result;
    } catch (error: any) {
      console.error('toggleMinting error:', error);
      toast({
        title: "Failed to toggle minting",
        description: error.message,
        variant: "destructive",
      });
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const toggleWhitelist = async (params: AdminUpdateParams & { enabled: boolean }) => {
    try {
      writeContract({
        address: params.collectionAddress as `0x${string}`,
        abi: NFT_COLLECTION_ABI,
        functionName: 'toggleWhitelist',
        args: [params.enabled],
      } as any);
    } catch (error: any) {
      toast({
        title: "Failed to toggle whitelist",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const updateWhitelist = async (params: AdminUpdateParams & { account: string; allowed: boolean }) => {
    try {
      writeContract({
        address: params.collectionAddress as `0x${string}`,
        abi: NFT_COLLECTION_ABI,
        functionName: 'updateWhitelist',
        args: [params.account as `0x${string}`, params.allowed],
      } as any);
    } catch (error: any) {
      toast({
        title: "Failed to update whitelist",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const setMintPrice = async (params: AdminUpdateParams & { newPrice: string }) => {
    try {
      writeContract({
        address: params.collectionAddress as `0x${string}`,
        abi: NFT_COLLECTION_ABI,
        functionName: 'setMintPrice',
        args: [parseEther(params.newPrice)],
      } as any);
    } catch (error: any) {
      toast({
        title: "Failed to update mint price",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const withdraw = async (params: AdminUpdateParams & { to: string }) => {
    try {
      writeContract({
        address: params.collectionAddress as `0x${string}`,
        abi: NFT_COLLECTION_ABI,
        functionName: 'withdraw',
        args: [params.to as `0x${string}`],
      } as any);
    } catch (error: any) {
      toast({
        title: "Failed to withdraw funds",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  return {
    // Collection data
    mintPrice: mintPrice ? formatEther(mintPrice as bigint) : '0',
    maxSupply: maxSupply ? Number(maxSupply) : 0,
    totalMinted: tokenCounter ? Number(tokenCounter) : 0,
    mintEnabled: Boolean(mintEnabled),
    whitelistEnabled: Boolean(whitelistEnabled),
    isWhitelisted: Boolean(isWhitelisted),
    owner: owner as string,
    isOwner: owner === address,
    
    // Transaction state
    hash,
    isPending,
    isConfirming,
    isSuccess,
    isLoading: isLoading || isPending || isConfirming,
    error,
    
    // Collection functions
    mint,
    ownerMint,
    toggleMinting,
    toggleWhitelist,
    updateWhitelist,
    setMintPrice,
    withdraw,
  };
};