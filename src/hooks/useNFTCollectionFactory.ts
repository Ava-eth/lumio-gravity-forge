import { useState, useMemo, useEffect } from 'react';
import { useAccount, useWriteContract, useReadContract, useWaitForTransactionReceipt, useSwitchChain, useSimulateContract } from 'wagmi';
import { parseEther, formatEther, decodeEventLog } from 'viem';
import { NFT_COLLECTION_FACTORY_CONFIG, getFactoryConfigForChain } from '@/config/contracts';
import { gravityChain, monadChain, isSupportedChain } from '@/config/chains';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

const DEBUG = import.meta.env.DEV && false;

export interface CreateCollectionParams {
  name: string;
  symbol: string;
  baseURI: string;
  royaltyFee: number; // In basis points (500 = 5%)
  royaltyRecipient: string;
  mintPrice: string;
  maxSupply: number;
  transferable?: boolean; // V2: Whether NFTs can be transferred (default: true)
}

export const useNFTCollectionFactory = () => {
  const { address, chain } = useAccount();
  const { switchChain } = useSwitchChain();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);

  // Determine factory config based on connected chain (Gravity default, Monad supported)
  const factoryConfig = useMemo(() => getFactoryConfigForChain(chain?.id), [chain?.id]);
  
  // Contract write hook
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  
  // Wait for transaction
  const { isLoading: isConfirming, isSuccess, data: receipt } = useWaitForTransactionReceipt({
    hash,
  });

  // Read actual fees from the deployed contract
  const { data: deploymentFeeData } = useReadContract({
    address: factoryConfig.address,
    abi: factoryConfig.abi,
    functionName: 'deploymentFee',
    chainId: chain?.id,
    query: { enabled: !!address && isSupportedChain(chain?.id) },
  });

  const { data: collectionFeeData } = useReadContract({
    address: factoryConfig.address,
    abi: factoryConfig.abi,
    functionName: 'collectionFee',
    chainId: chain?.id,
    query: { enabled: !!address && isSupportedChain(chain?.id) },
  });

  // Calculate total fee from contract or use default
  const TOTAL_DEPLOYMENT_FEE = (deploymentFeeData != null && collectionFeeData != null) 
    ? (deploymentFeeData as bigint) + (collectionFeeData as bigint)
    : parseEther('1500'); // Fallback

  // Read user's deployed collections
  const { data: deployedCollections } = useReadContract({
    address: factoryConfig.address,
    abi: factoryConfig.abi,
    functionName: 'getDeployedCollections',
    chainId: chain?.id,
    args: undefined,
    query: { enabled: !!address && isSupportedChain(chain?.id) },
  });

  // Extract deployed contract address from transaction receipt
  const deployedContractAddress = useMemo(() => {
    if (!receipt?.logs || !isSuccess) return null;
    
    DEBUG && console.log('🔍 Parsing receipt logs for CollectionDeployed event...');
    DEBUG && console.log('Receipt logs count:', receipt.logs.length);
    
    try {
      // Look for CollectionDeployed event in the transaction logs
      const contractDeployedEvent = receipt.logs.find(log => {
        try {
          const decoded = decodeEventLog({
            abi: factoryConfig.abi,
            data: log.data,
            topics: log.topics,
          });
          DEBUG && console.log('Decoded event:', (decoded as any).eventName);
          return (decoded as any).eventName === 'CollectionDeployed';
        } catch (e) {
          // Not this event
          return false;
        }
      });

      if (contractDeployedEvent) {
        const decoded = decodeEventLog({
          abi: factoryConfig.abi,
          data: contractDeployedEvent.data,
          topics: contractDeployedEvent.topics,
        }) as any;
        
        DEBUG && console.log('✅ CollectionDeployed event found!');
        DEBUG && console.log('Decoded args:', decoded.args);
        
        // Return the collection address from the event args
        return decoded.args?.collection as string || null;
      } else {
        DEBUG && console.log('⚠️ CollectionDeployed event not found in logs');
      }
    } catch (error) {
      DEBUG && console.error('Error extracting contract address:', error);
    }
    
    return null;
  }, [receipt, isSuccess]);

  // Track deployment fee in database when deployment succeeds
  useEffect(() => {
    const trackDeploymentFee = async () => {
      if (!isSuccess || !hash || !deployedContractAddress || !address) return;
      
      try {
        const feeAmount = TOTAL_DEPLOYMENT_FEE ? Number(formatEther(TOTAL_DEPLOYMENT_FEE)) : 1500;
        
        // Check if this tx was already tracked
        const { data: existing } = await supabase
          .from('platform_fees')
          .select('id')
          .eq('transaction_hash', hash)
          .maybeSingle();
        
        if (existing) {
          DEBUG && console.log('📊 Deployment fee already tracked for tx:', hash);
          return;
        }
        
        const { error: feeError } = await supabase.from('platform_fees').insert({
          transaction_type: 'collection_deploy',
          collection_address: deployedContractAddress.toLowerCase(),
          token_id: null,
          transaction_hash: hash,
          fee_amount: feeAmount,
          total_sale_amount: null,
          seller_address: address.toLowerCase(),
          buyer_address: null,
          currency: 'G'
        });
        
        if (feeError) {
          DEBUG && console.error('❌ Failed to record deployment fee:', feeError);
        } else {
          DEBUG && console.log('📊 Deployment fee recorded:', feeAmount, 'G for collection:', deployedContractAddress);
        }
      } catch (error) {
        DEBUG && console.error('❌ Error tracking deployment fee:', error);
      }
    };
    
    trackDeploymentFee();
  }, [isSuccess, hash, deployedContractAddress, address, TOTAL_DEPLOYMENT_FEE]);

  const createCollection = async (params: CreateCollectionParams) => {
    if (!address) {
      toast({
        title: "Wallet not connected",
        description: "Please connect your wallet to create a collection",
        variant: "destructive",
      });
      return;
    }

    // Check if user is on a supported chain (Gravity or Monad)
    if (!isSupportedChain(chain?.id) || chain?.id === 8453) {
      // Default to Gravity if on unsupported chain or Base (Base uses different factory with $G token)
      toast({
        title: "Switching to Gravity Network",
        description: "Please approve the network switch in your wallet",
      });
      
      try {
        await switchChain({ chainId: gravityChain.id });
        toast({
          title: "Network Switched",
          description: "You're now on Gravity network. Click Deploy again to continue.",
        });
        return;
      } catch (error) {
        DEBUG && console.error('Failed to switch network:', error);
        toast({
          title: "Switch Failed",
          description: "Please manually switch to Gravity or Monad network in your wallet",
          variant: "destructive",
        });
        return;
      }
    }

    try {
      setIsLoading(true);
      
      // Validate factory address
      if (!factoryConfig.address) {
        throw new Error("Factory address not configured for this chain. Please check contracts.ts");
      }
      
      // Total fee from contract readings or fallback
      const totalFee = TOTAL_DEPLOYMENT_FEE;
      
      DEBUG && console.log('Creating collection with:', {
        factoryAddress: factoryConfig.address,
        chain: chain?.name,
        currency: factoryConfig.nativeCurrency,
        params: {
          name: params.name,
          symbol: params.symbol,
          baseURI: params.baseURI,
          royaltyFee: BigInt(params.royaltyFee),
          royaltyRecipient: params.royaltyRecipient,
          mintPrice: parseEther(params.mintPrice).toString(),
          maxSupply: BigInt(params.maxSupply),
          transferable: params.transferable ?? true,
        },
        value: totalFee.toString(),
        valueFormatted: formatEther(totalFee),
        chainId: chain!.id
      });
      
      // Write contract transaction
      const txConfig = {
        address: factoryConfig.address,
        abi: factoryConfig.abi,
        functionName: 'createCollection',
        chainId: chain!.id,
        args: [
          params.name,
          params.symbol,
          params.baseURI,
          BigInt(params.royaltyFee),
          params.royaltyRecipient as `0x${string}`,
          parseEther(params.mintPrice),
          BigInt(params.maxSupply),
          params.transferable ?? true,
        ],
        value: totalFee,
      };
      
      DEBUG && console.log('Transaction config:', {
        ...txConfig,
        value: txConfig.value.toString(),
        valueFormatted: formatEther(txConfig.value)
      });
      
      writeContract(txConfig as any);

      toast({
        title: "Collection creation initiated",
        description: `Deploying on ${chain?.name}. Fee: ${formatEther(totalFee)} ${factoryConfig.nativeCurrency}. Approve in wallet.`,
      });
    } catch (error: any) {
      DEBUG && console.error('Collection creation error:', error);
      DEBUG && console.error('Error details:', {
        message: error?.message,
        code: error?.code,
        data: error?.data,
        cause: error?.cause
      });
      
      // Better error handling for wallet issues
      let errorMessage = "Failed to create collection";
      
      if (error?.message?.includes("simulation")) {
        errorMessage = "Transaction simulation failed. The factory contract may not be deployed correctly at this address, or you may have insufficient funds.";
      } else if (error?.message?.includes("User rejected")) {
        errorMessage = "Transaction was rejected by user";
      } else if (error?.message?.includes("insufficient funds")) {
        errorMessage = `Insufficient ${factoryConfig.nativeCurrency} tokens. You need ${formatEther(TOTAL_DEPLOYMENT_FEE)} ${factoryConfig.nativeCurrency} + gas.`;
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
    // Deployment fee (formatted for display)
    deploymentFee: deploymentFeeData != null ? formatEther(deploymentFeeData as bigint) : "1000",
    collectionFee: collectionFeeData != null ? formatEther(collectionFeeData as bigint) : "500",
    totalFee: formatEther(TOTAL_DEPLOYMENT_FEE),
    feeCurrency: factoryConfig.nativeCurrency,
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
    
    // Connected chain info
    connectedChainId: chain?.id,
    factoryAddress: factoryConfig.address,
    
    // Factory functions
    createCollection,
  };
};