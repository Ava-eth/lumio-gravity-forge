import { useState } from 'react';
import { useAccount, useWriteContract, useReadContract, useWaitForTransactionReceipt, useSwitchChain } from 'wagmi';
import { parseEther, formatEther } from 'viem';
import { NFT_COLLECTION_FACTORY_CONFIG } from '@/config/contracts';
import { gravityChain } from '@/config/wagmi';
import { useToast } from '@/hooks/use-toast';
import { useAdminPrivileges } from '@/hooks/useAdminPrivileges';

export interface CreateCollectionParams {
  name: string;
  symbol: string;
  baseURI: string;
  royaltyFee: number; // In basis points (500 = 5%)
  royaltyReceiver: string;
  mintPrice: string;
  maxSupply: number;
}

export const useNFTCollectionFactory = () => {
  const { address, chain } = useAccount();
  const { switchChain } = useSwitchChain();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const { canDeployFree } = useAdminPrivileges();
  
  // Contract write hook
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  
  // Wait for transaction
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  // Read deployment fee
  const { data: deploymentFee } = useReadContract({
    address: NFT_COLLECTION_FACTORY_CONFIG.address as `0x${string}`,
    abi: NFT_COLLECTION_FACTORY_CONFIG.abi,
    functionName: 'deploymentFee',
  });

  // Read deployed collections
  const { data: deployedCollections } = useReadContract({
    address: NFT_COLLECTION_FACTORY_CONFIG.address as `0x${string}`,
    abi: NFT_COLLECTION_FACTORY_CONFIG.abi,
    functionName: 'getDeployedCollections',
  });

  // Check if current user is admin in the contract
  const { data: isContractAdmin } = useReadContract({
    address: NFT_COLLECTION_FACTORY_CONFIG.address as `0x${string}`,
    abi: [...NFT_COLLECTION_FACTORY_CONFIG.abi, {
      type: 'function',
      name: 'isAdmin',
      stateMutability: 'view',
      inputs: [{ name: 'account', type: 'address' }],
      outputs: [{ type: 'bool' }]
    }],
    functionName: 'isAdmin',
    args: address ? [address] : undefined,
    query: { enabled: !!address }
  });

  const createCollection = async (params: CreateCollectionParams) => {
    if (!address) {
      toast({
        title: "Wallet not connected",
        description: "Please connect your wallet to create a collection",
        variant: "destructive",
      });
      return;
    }

    // Check if user is on Gravity network
    if (chain?.id !== gravityChain.id) {
      toast({
        title: "Wrong Network",
        description: "Please switch to Gravity network to deploy your collection",
        variant: "destructive",
      });
      
      try {
        await switchChain({ chainId: gravityChain.id });
      } catch (error) {
        console.error('Failed to switch network:', error);
        return;
      }
    }

    try {
      setIsLoading(true);
      
      // Ensure we're on the correct network before proceeding
      if (chain?.id !== gravityChain.id) {
        throw new Error("Please switch to Gravity network first");
      }
      
      // Platform fee: 1000G for collection deployment (waived for contract admins)
      const isAdminInContract = Boolean(isContractAdmin);
      const platformFee = (canDeployFree || isAdminInContract) ? parseEther("0") : parseEther("1000");
      
      writeContract({
        address: NFT_COLLECTION_FACTORY_CONFIG.address as `0x${string}`,
        abi: NFT_COLLECTION_FACTORY_CONFIG.abi,
        functionName: 'createCollection',
        args: [
          params.name,
          params.symbol,
          params.baseURI,
          BigInt(params.royaltyFee),
          params.royaltyReceiver as `0x${string}`,
          parseEther(params.mintPrice),
          BigInt(params.maxSupply)
        ],
        value: platformFee,
      } as any);

      toast({
        title: "Collection creation initiated",
        description: `Deploying on Gravity chain with ${(canDeployFree || isAdminInContract) ? '0G (Admin)' : '1000G'} platform fee + gas`,
      });
    } catch (error: any) {
      console.error('Collection creation error:', error);
      
      // Better error handling for wallet issues
      let errorMessage = "Failed to create collection";
      if (error?.message?.includes("User rejected")) {
        errorMessage = "Transaction was rejected by user";
      } else if (error?.message?.includes("insufficient funds")) {
        errorMessage = "Insufficient G tokens for transaction";
      } else if (error?.message?.includes("network")) {
        errorMessage = "Network connection issue. Please try again.";
      } else if (error?.message) {
        errorMessage = error.message;
      }
      
      toast({
        title: "Collection creation failed",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return {
    // Platform deployment fee (waived for admins)
    deploymentFee: (canDeployFree || Boolean(isContractAdmin)) ? "0" : "1000",
    deployedCollections: deployedCollections as string[] || [],
    
    // Transaction state
    hash,
    isPending,
    isConfirming,
    isSuccess,
    isLoading: isLoading || isPending || isConfirming,
    error,
    
    // Factory functions
    createCollection,
  };
};