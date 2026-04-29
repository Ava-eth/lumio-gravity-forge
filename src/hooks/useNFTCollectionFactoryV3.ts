import { useState, useMemo, useEffect } from 'react';
import { useAccount, useWriteContract, useReadContract, useWaitForTransactionReceipt, useSwitchChain } from 'wagmi';
import { parseEther, formatEther, decodeEventLog } from 'viem';
import { NFT_COLLECTION_FACTORY_V3_CONFIG, getFactoryV3ConfigForChain } from '@/config/contracts';
import { gravityChain, monadChain, isSupportedChain } from '@/config/chains';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

const DEBUG = import.meta.env.DEV && false;

export interface CreateCollectionV3Params {
  name: string;
  symbol: string;
  baseURI: string;
  royaltyFee: number; // In basis points (500 = 5%)
  royaltyRecipient: string;
  maxSupply: number;
  transferable?: boolean; // V3: Whether NFTs can be transferred (default: true)
}

/**
 * Hook for interacting with NFT Collection Factory V3
 * 
 * V3 Features:
 * - Multi-phase minting (OG, WL, Public, custom phases)
 * - Per-phase: name, price, maxPerWallet, maxSupply, startTime, endTime, allowlist
 * - Global controls: mintingPaused, globalMaxPerWallet, per-wallet tracking
 * - Collections are created without initial mint price - phases are configured after
 */
export const useNFTCollectionFactoryV3 = () => {
  const { address, chain } = useAccount();
  const { switchChain } = useSwitchChain();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);

  // Determine factory config based on connected chain
  const factoryConfig = useMemo(() => getFactoryV3ConfigForChain(chain?.id), [chain?.id]);
  
  // Contract write hook
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  
  // Wait for transaction
  const { isLoading: isConfirming, isSuccess, data: receipt } = useWaitForTransactionReceipt({
    hash,
  });

  // Read actual fees from the deployed V3 contract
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

  const { data: nftFeeData } = useReadContract({
    address: factoryConfig.address,
    abi: factoryConfig.abi,
    functionName: 'nftFee',
    chainId: chain?.id,
    query: { enabled: !!address && isSupportedChain(chain?.id) },
  });

  // Calculate total fee from contract or use default
  // V3: 50 deployment + 500 collection = 550 total (nftFee is per-mint, not for deployment)
  const TOTAL_DEPLOYMENT_FEE = (deploymentFeeData != null && collectionFeeData != null) 
    ? (deploymentFeeData as bigint) + (collectionFeeData as bigint)
    : parseEther('550'); // Fallback

  // Read user's deployed collections from V3 factory
  const { data: deployedCollections } = useReadContract({
    address: factoryConfig.address,
    abi: factoryConfig.abi,
    functionName: 'getDeployedCollections',
    args: undefined,
    chainId: chain?.id,
    query: { enabled: !!address && isSupportedChain(chain?.id) },
  });

  // Read deployed collections count
  const { data: collectionsCount } = useReadContract({
    address: factoryConfig.address,
    abi: factoryConfig.abi,
    functionName: 'getDeployedCollectionsCount',
    chainId: chain?.id,
    query: { enabled: isSupportedChain(chain?.id) },
  });

  // Extract deployed contract address from transaction receipt
  const deployedContractAddress = useMemo(() => {
    if (!receipt?.logs || !isSuccess) return null;
    
    DEBUG && console.log('🔍 [V3] Parsing receipt logs for CollectionDeployed event...');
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
        
        DEBUG && console.log('✅ [V3] CollectionDeployed event found!');
        DEBUG && console.log('Decoded args:', decoded.args);
        
        // Return the collection address from the event args
        return decoded.args?.collection as string || null;
      } else {
        DEBUG && console.log('⚠️ [V3] CollectionDeployed event not found in logs');
      }
    } catch (error) {
      DEBUG && console.error('[V3] Error extracting contract address:', error);
    }
    
    return null;
  }, [receipt, isSuccess, factoryConfig.abi]);

  // Track deployment fee and record activity when deployment succeeds
  useEffect(() => {
    const trackDeploymentFee = async () => {
      if (!isSuccess || !hash || !deployedContractAddress || !address) return;
      
      try {
        const feeAmount = TOTAL_DEPLOYMENT_FEE ? Number(formatEther(TOTAL_DEPLOYMENT_FEE)) : 550;
        
        // Check if this tx was already tracked
        const { data: existing } = await supabase
          .from('platform_fees')
          .select('id')
          .eq('transaction_hash', hash)
          .maybeSingle();
        
        if (existing) {
          DEBUG && console.log('📊 [V3] Deployment fee already tracked for tx:', hash);
          return;
        }
        
        const { error: feeError } = await supabase.from('platform_fees').insert({
          transaction_type: 'collection_deploy_v3',
          collection_address: deployedContractAddress.toLowerCase(),
          token_id: null,
          transaction_hash: hash,
          fee_amount: feeAmount,
          total_sale_amount: null,
          seller_address: address.toLowerCase(),
          buyer_address: null,
          currency: factoryConfig.nativeCurrency
        });
        
        if (feeError) {
          DEBUG && console.error('❌ [V3] Failed to record deployment fee:', feeError);
        } else {
          DEBUG && console.log('📊 [V3] Deployment fee recorded:', feeAmount, 'G for collection:', deployedContractAddress);
        }
        
        // Also record deploy activity directly (as backup to event listener)
        // Get user_id from users table
        const { data: userData } = await supabase
          .from('users')
          .select('id')
          .eq('wallet_address', address.toLowerCase())
          .maybeSingle();
        
        if (userData?.id) {
          // Check if activity already exists for this tx
          const { data: existingActivity } = await supabase
            .from('activities')
            .select('id')
            .eq('transaction_hash', hash)
            .eq('activity_type', 'deploy')
            .maybeSingle();
          
          if (!existingActivity) {
            await supabase.from('activities').insert({
              user_id: userData.id,
              activity_type: 'deploy',
              from_address: address.toLowerCase(),
              collection_address: deployedContractAddress.toLowerCase(),
              transaction_hash: hash,
              currency: factoryConfig.nativeCurrency
            });
            DEBUG && console.log('📊 [V3] Deploy activity recorded for:', deployedContractAddress);
          }
        }
      } catch (error) {
        DEBUG && console.error('❌ [V3] Error tracking deployment fee:', error);
      }
    };
    
    trackDeploymentFee();
  }, [isSuccess, hash, deployedContractAddress, address, TOTAL_DEPLOYMENT_FEE]);

  const createCollection = async (params: CreateCollectionV3Params) => {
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
      // Base uses different factory with $G token - default to Gravity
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
        DEBUG && console.error('[V3] Failed to switch network:', error);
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
        throw new Error("V3 Factory address not configured for this chain.");
      }
      
      const totalFee = TOTAL_DEPLOYMENT_FEE;
      const currencySymbol = factoryConfig.nativeCurrency;
      
      DEBUG && console.log('[V3] Creating collection with:', {
        factoryAddress: factoryConfig.address,
        params: {
          name: params.name,
          symbol: params.symbol,
          baseURI: params.baseURI,
          royaltyFee: BigInt(params.royaltyFee),
          royaltyRecipient: params.royaltyRecipient,
          maxSupply: BigInt(params.maxSupply),
          transferable: params.transferable ?? true,
        },
        value: totalFee.toString(),
        valueFormatted: formatEther(totalFee),
        currency: currencySymbol,
        chainId: chain?.id
      });
      
      // V3 Factory createCollection: no mintPrice parameter (phases handle pricing)
      const txConfig = {
        address: factoryConfig.address,
        abi: factoryConfig.abi,
        functionName: 'createCollection',
        args: [
          params.name,
          params.symbol,
          params.baseURI,
          BigInt(params.royaltyFee),
          params.royaltyRecipient as `0x${string}`,
          BigInt(params.maxSupply),
          params.transferable ?? true,
        ],
        value: totalFee,
      };
      
      DEBUG && console.log('[V3] Transaction config:', {
        ...txConfig,
        value: txConfig.value.toString(),
        valueFormatted: formatEther(txConfig.value)
      });
      
      writeContract(txConfig as any);

      const chainName = chain?.id === monadChain.id ? 'Monad' : 'Gravity';
      toast({
        title: "V3 Collection creation initiated",
        description: `Deploying multi-phase collection on ${chainName}. Fee: ${formatEther(totalFee)} ${currencySymbol}. Approve in wallet.`,
      });
    } catch (error: any) {
      DEBUG && console.error('[V3] Collection creation error:', error);
      
      let errorMessage = "Failed to create V3 collection";
      
      if (error?.message?.includes("simulation")) {
        errorMessage = "Transaction simulation failed. The V3 factory contract may not be deployed correctly, or you may have insufficient funds.";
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
        title: "V3 Collection creation failed",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return {
    // Factory version
    version: 'V3' as const,
    
    // Deployment fees in G tokens (formatted for display)
    deploymentFee: deploymentFeeData != null ? formatEther(deploymentFeeData as bigint) : "50",
    collectionFee: collectionFeeData != null ? formatEther(collectionFeeData as bigint) : "500",
    nftFee: nftFeeData != null ? formatEther(nftFeeData as bigint) : "50",
    totalFee: formatEther(TOTAL_DEPLOYMENT_FEE),
    
    // Collections data
    deployedCollections: deployedCollections as string[] || [],
    collectionsCount: collectionsCount ? Number(collectionsCount) : 0,
    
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
    
    // Factory address (for reference)
    factoryAddress: factoryConfig.address,
  };
};
