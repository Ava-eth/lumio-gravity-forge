import { useState, useEffect } from 'react';
import { useAccount, useWriteContract, useReadContract, useWaitForTransactionReceipt } from 'wagmi';
import { parseEther, formatEther } from 'viem';
import { 
  NFT_COLLECTION_ABI, 
  NFT_COLLECTION_FACTORY_CONFIG 
} from '@/config/contracts';
import { useToast } from '@/hooks/use-toast';
import { useQueryClient } from '@tanstack/react-query';
import { nftCache } from '@/lib/indexeddb-cache';
import { supabase } from '@/integrations/supabase/client';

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
  const queryClient = useQueryClient();
  const [isLoading, setIsLoading] = useState(false);
  
  // Contract write hook
  const { writeContract, writeContractAsync, data: hash, isPending, error } = useWriteContract();
  
  // Wait for transaction
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  const contractAddr = collectionAddress as `0x${string}`;
  const enabled = !!collectionAddress;

  // Listen for successful transaction and refresh cache
  useEffect(() => {
    if (isSuccess && hash) {
      // Clear NFT cache for the minter's wallet
      if (address) {
        nftCache.invalidateWallet(address).then(() => {
          console.log('✅ NFT cache cleared after mint');
        });
        
        // Invalidate React Query caches
        queryClient.invalidateQueries({
          queryKey: ['wallet-nfts', address.toLowerCase()]
        });
        queryClient.invalidateQueries({
          queryKey: ['wallet-nfts-hybrid-supabase', address.toLowerCase()]
        });
        queryClient.invalidateQueries({
          queryKey: ['nft_metadata']
        });
        queryClient.invalidateQueries({
          queryKey: ['contract-nft-counts']
        });
        
        // Record mint activity in database
        if (collectionAddress) {
          supabase
            .from('activities')
            .insert({
              activity_type: 'mint',
              from_address: address.toLowerCase(),
              collection_address: collectionAddress.toLowerCase(),
              transaction_hash: hash,
              currency: 'G'
            })
            .then(({ error }) => {
              if (error) {
                console.error('Failed to record mint activity:', error);
              } else {
                console.log('✅ Mint activity recorded');
              }
            });
        }
      }
      
      toast({
        title: "Mint successful!",
        description: "Your NFT has been minted. Refreshing your wallet...",
      });
      
      setIsLoading(false);
    }
  }, [isSuccess, hash, address, toast, queryClient, collectionAddress]);

  // Listen for errors (including user rejections) and reset loading state
  useEffect(() => {
    if (error) {
      console.error('Transaction error:', error);
      setIsLoading(false);
      
      // Check if it's a user rejection
      const errorMessage = error.message || '';
      if (errorMessage.includes('User rejected') || errorMessage.includes('user rejected') || errorMessage.includes('User denied')) {
        toast({
          title: "Transaction cancelled",
          description: "You cancelled the transaction in your wallet",
        });
      } else {
        toast({
          title: "Transaction failed",
          description: errorMessage || "An error occurred during the transaction",
          variant: "destructive",
        });
      }
    }
  }, [error, toast]);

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
      
      // Check if the user is the collection owner
      const isCollectionOwner = owner && address && (owner as string).toLowerCase() === address.toLowerCase();
      
      if (isCollectionOwner) {
        // Owner mints for free
        writeContract({
          address: params.collectionAddress as `0x${string}`,
          abi: NFT_COLLECTION_ABI,
          functionName: 'ownerMint',
          args: [address as `0x${string}`, BigInt(params.amount)],
        } as any);

        toast({
          title: "Transaction submitted",
          description: `Minting ${params.amount} NFT${params.amount > 1 ? 's' : ''} for FREE as collection owner. Please wait for confirmation...`,
        });
      } else {
        // Regular users pay: mint price (to collection) + 50G platform fee (to factory)
        const price = mintPrice ? mintPrice as bigint : parseEther("0");
        const platformFee = parseEther("50"); // 50G platform fee
        const mintCost = price * BigInt(params.amount);
        const totalFee = platformFee * BigInt(params.amount);
        const totalCost = mintCost + totalFee;

        // First, pay platform fee to factory
        try {
          const factoryTx = await writeContractAsync({
            address: NFT_COLLECTION_FACTORY_CONFIG.address as `0x${string}`,
            abi: NFT_COLLECTION_FACTORY_CONFIG.abi,
            functionName: 'collectMintFees',
            args: [BigInt(params.amount)],
            value: totalFee,
          } as any);

          console.log('Platform fee paid to factory:', factoryTx);
        } catch (feeError: any) {
          console.error('Failed to pay platform fee:', feeError);
          toast({
            title: "Transaction failed",
            description: "Failed to pay platform fee to factory",
            variant: "destructive",
          });
          setIsLoading(false);
          return;
        }

        // Then, mint NFTs (payment goes to collection contract, owner can withdraw)
        writeContract({
          address: params.collectionAddress as `0x${string}`,
          abi: NFT_COLLECTION_ABI,
          functionName: 'mint',
          args: [BigInt(params.amount)],
          value: mintCost,
        } as any);

        toast({
          title: "Transactions submitted",
          description: `Paid 50G fee and minting ${params.amount} NFT${params.amount > 1 ? 's' : ''}. Please wait for confirmation...`,
        });
      }
      
      // Don't set isLoading to false here - let the useEffect handle it after confirmation
    } catch (error: any) {
      console.error('Mint error:', error);
      toast({
        title: "Minting failed",
        description: error.message || "Failed to mint NFTs",
        variant: "destructive",
      });
      setIsLoading(false); // Only set to false on error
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
        title: "Transaction submitted",
        description: `Minting ${params.amount} NFT${params.amount > 1 ? 's' : ''} to ${params.to}. Please wait for confirmation...`,
      });
      
      // Don't set isLoading to false here - let the useEffect handle it after confirmation
    } catch (error: any) {
      console.error('Owner mint error:', error);
      toast({
        title: "Owner mint failed",
        description: error.message || "Failed to mint NFTs",
        variant: "destructive",
      });
      setIsLoading(false); // Only set to false on error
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