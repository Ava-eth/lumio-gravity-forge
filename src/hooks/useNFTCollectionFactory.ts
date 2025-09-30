import { useState, useMemo } from 'react';
import { useAccount, useWriteContract, useReadContract, useWaitForTransactionReceipt, useSwitchChain, usePublicClient } from 'wagmi';
import { parseEther, formatEther, decodeEventLog } from 'viem';
import { NFT_COLLECTION_FACTORY_CONFIG } from '@/config/contracts';
import { gravityChain } from '@/config/wagmi';
import { useToast } from '@/hooks/use-toast';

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
  const publicClient = usePublicClient();
  
  // Contract write hook
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  
  // Wait for transaction
  const { isLoading: isConfirming, isSuccess, data: receipt } = useWaitForTransactionReceipt({
    hash,
  });

  // Extract deployed contract address from transaction receipt
  const deployedContractAddress = useMemo(() => {
    if (!receipt?.logs || !isSuccess) return null;
    
    try {
      // Look for CollectionDeployed event in the transaction logs
      const collectionDeployedEvent = receipt.logs.find(log => {
        try {
          const decoded = decodeEventLog({
            abi: NFT_COLLECTION_FACTORY_CONFIG.abi,
            data: log.data,
            topics: log.topics,
          });
          return (decoded as any).eventName === 'CollectionDeployed';
        } catch {
          return false;
        }
      });

      if (collectionDeployedEvent) {
        const decoded = decodeEventLog({
          abi: NFT_COLLECTION_FACTORY_CONFIG.abi,
          data: collectionDeployedEvent.data,
          topics: collectionDeployedEvent.topics,
        }) as any;
        
        // Return the collection address from the event args
        return decoded.args?.collectionAddress as string || null;
      }
    } catch (error) {
      console.error('Error extracting contract address:', error);
    }
    
    return null;
  }, [receipt, isSuccess]);

  // Fixed deployment fee: 1000G (platform fee to treasury)
  // This matches the DEPLOYMENT_FEE constant in the contract
  const FIXED_DEPLOYMENT_FEE = parseEther("1000");

  // Read deployed collections
  const { data: deployedCollections } = useReadContract({
    address: NFT_COLLECTION_FACTORY_CONFIG.address as `0x${string}`,
    abi: NFT_COLLECTION_FACTORY_CONFIG.abi,
    functionName: 'getDeployedCollections',
  });

  const createCollection = async (params: CreateCollectionParams) => {
    console.log('=== STARTING CONTRACT DEPLOYMENT ===');
    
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
      
      // First, verify the factory contract exists
      console.log('Checking if factory contract exists at:', NFT_COLLECTION_FACTORY_CONFIG.address);
      
      if (publicClient) {
        const bytecode = await publicClient.getBytecode({
          address: NFT_COLLECTION_FACTORY_CONFIG.address as `0x${string}`
        });
        
        if (!bytecode || bytecode === '0x') {
          throw new Error(`Factory contract not found at ${NFT_COLLECTION_FACTORY_CONFIG.address}. Please verify the contract address.`);
        }
        
        console.log('✓ Factory contract verified, bytecode length:', bytecode.length);
      }
      
      // Ensure we're on the correct network before proceeding
      if (chain?.id !== gravityChain.id) {
        throw new Error("Please switch to Gravity network first");
      }
      
      // Fixed platform fee: 1000G to treasury
      const platformFee = FIXED_DEPLOYMENT_FEE;
      
      console.log('=== CONTRACT DEPLOYMENT DEBUG ===');
      console.log('Factory address:', NFT_COLLECTION_FACTORY_CONFIG.address);
      console.log('Chain ID:', chain?.id);
      console.log('Platform fee (wei):', platformFee.toString());
      console.log('Args:', {
        name: params.name,
        symbol: params.symbol,
        baseURI: params.baseURI,
        royaltyFee: params.royaltyFee,
        royaltyReceiver: params.royaltyReceiver,
        mintPrice: params.mintPrice,
        maxSupply: params.maxSupply
      });
      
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
        description: "Deploying on Gravity chain with 1000G platform fee + gas",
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
    // Platform deployment fee
    deploymentFee: "1000",
    deployedCollections: deployedCollections as string[] || [],
    
    // Transaction state
    hash,
    isPending,
    isConfirming,
    isSuccess,
    isLoading: isLoading || isPending || isConfirming,
    error,
    
    // Deployed contract address
    deployedContractAddress,
    
    // Factory functions
    createCollection,
  };
};