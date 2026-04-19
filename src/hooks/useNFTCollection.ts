import { useState, useEffect } from 'react';
import { useAccount, useWriteContract, useReadContract, useWaitForTransactionReceipt } from 'wagmi';
import { parseEther, formatEther, decodeEventLog } from 'viem';
import { NFT_COLLECTION_ABI } from '@/config/contracts';
import { useToast } from '@/hooks/use-toast';
import { useQueryClient } from '@tanstack/react-query';
import { nftCache } from '@/lib/indexeddb-cache';
import { supabase } from '@/integrations/supabase/client';

const DEBUG = import.meta.env.DEV && false;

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

export const useNFTCollection = (collectionAddress?: string, chainId?: number) => {
  const { address } = useAccount();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isLoading, setIsLoading] = useState(false);
  
  // Contract write hook
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  
  // Wait for transaction
  const { isLoading: isConfirming, isSuccess, data: receipt } = useWaitForTransactionReceipt({
    hash,
    chainId,
  });

  const contractAddr = collectionAddress as `0x${string}`;
  const enabled = !!collectionAddress;

  // Listen for successful transaction and refresh cache
  useEffect(() => {
    if (isSuccess && hash) {
      // Clear NFT cache for the minter's wallet
      if (address) {
        nftCache.invalidateWallet(address).then(() => {
          DEBUG && console.log('✅ NFT cache cleared after mint');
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
        if (collectionAddress && address) {
          // Wrap in async IIFE since useEffect callback can't be async
          (async () => {
            // Get or create user to ensure we have user_id
            const normalizedAddress = address.toLowerCase();
            let userId: string | null = null;
            
            // Try to get existing user
            const { data: existingUser } = await supabase
              .from('users')
              .select('id')
              .ilike('wallet_address', normalizedAddress)
              .single();
            
            if (existingUser) {
              userId = existingUser.id;
            } else {
              // Auto-create user profile
              const displayName = `User ${normalizedAddress.slice(0, 6)}...${normalizedAddress.slice(-4)}`;
              const { data: newUser } = await supabase
                .from('users')
                .insert({ 
                  wallet_address: normalizedAddress,
                  display_name: displayName,
                  bio: '',
                  avatar_url: '',
                  is_verified_creator: false,
                  galxe_passport_verified: false,
                  profile_completed: false
                })
                .select('id')
                .single();
              userId = newUser?.id || null;
            }
            
            if (userId) {
              // Try to extract token_id from transaction receipt logs
              let tokenId: number | null = null;
              const TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
              
              if (receipt?.logs) {
                // First try NFTMinted event
                for (const log of receipt.logs) {
                  try {
                    const decoded = decodeEventLog({
                      abi: NFT_COLLECTION_ABI,
                      chainId,
                      data: log.data,
                      topics: log.topics,
                    });
                    const decodedTyped = decoded as { eventName?: string; args?: { tokenId?: bigint } };
                    if (decodedTyped.eventName === 'NFTMinted' && decodedTyped.args?.tokenId !== undefined) {
                      tokenId = Number(decodedTyped.args.tokenId);
                      DEBUG && console.log('📦 Found token ID from NFTMinted event:', tokenId);
                      break;
                    }
                  } catch (e) {
                    // Not our event, continue
                  }
                }
                
                // Fallback: parse Transfer event (mint = from address 0x0)
                if (tokenId === null) {
                  for (const log of receipt.logs) {
                    if (
                      log.address.toLowerCase() === collectionAddress.toLowerCase() &&
                      log.topics[0] === TRANSFER_TOPIC &&
                      log.topics[1] === '0x0000000000000000000000000000000000000000000000000000000000000000'
                    ) {
                      // Token ID is in topics[3] for indexed Transfer events
                      const tokenIdHex = log.topics[3];
                      tokenId = parseInt(tokenIdHex, 16);
                      DEBUG && console.log('📦 Found token ID from Transfer event (fallback):', tokenId);
                      break;
                    }
                  }
                }
              }
              
              DEBUG && console.log('📦 Final token ID for activity:', tokenId);
              
              supabase
                .from('activities')
                .insert({
                  user_id: userId,
                  activity_type: 'mint',
                  from_address: normalizedAddress,
                  collection_address: collectionAddress.toLowerCase(),
                  token_id: tokenId,
                  transaction_hash: hash,
                  currency: 'G'
                })
                .then(({ error }) => {
                  if (error) {
                    DEBUG && console.error('Failed to record mint activity:', error);
                  } else {
                    DEBUG && console.log('✅ Mint activity recorded with user_id and token_id:', tokenId);
                  }
                });
            } else {
              DEBUG && console.warn('Could not get/create user_id for mint activity');
            }
          })();
        }
      }
      
      // CRITICAL: Invalidate contract state queries for admin operations
      // This ensures whitelistEnabled, mintEnabled, etc. refresh after toggle
      if (collectionAddress) {
        queryClient.invalidateQueries({
          queryKey: ['readContract', { address: collectionAddress.toLowerCase() }]
        });
        DEBUG && console.log('✅ Contract state cache invalidated');
      }
      
      toast({
        title: "Transaction successful!",
        description: "Your transaction has been confirmed.",
      });
      
      setIsLoading(false);
    }
  }, [isSuccess, hash, address, toast, queryClient, collectionAddress]);

  // Listen for errors (including user rejections) and reset loading state
  useEffect(() => {
    if (error) {
      DEBUG && console.error('Transaction error:', error);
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
    chainId,
    functionName: 'mintPrice',
    query: { enabled }
  });

  const { data: maxSupply } = useReadContract({
    address: contractAddr,
    abi: NFT_COLLECTION_ABI,
    chainId,
    functionName: 'maxSupply',
    query: { enabled }
  });

  const { data: tokenCounter } = useReadContract({
    address: contractAddr,
    abi: NFT_COLLECTION_ABI,
    chainId,
    functionName: 'tokenCounter',
    query: { enabled }
  });

  const { data: mintEnabled } = useReadContract({
    address: contractAddr,
    abi: NFT_COLLECTION_ABI,
    chainId,
    functionName: 'mintEnabled',
    query: { 
      enabled,
      refetchInterval: 3600000, // Auto-refresh every 1 hour (reduced from 5s)
      staleTime: 3500000,
    }
  });

  const { data: whitelistEnabled } = useReadContract({
    address: contractAddr,
    abi: NFT_COLLECTION_ABI,
    chainId,
    functionName: 'whitelistEnabled',
    query: { 
      enabled,
      refetchInterval: 3600000, // Auto-refresh every 1 hour (reduced from 5s)
      staleTime: 3500000,
    }
  });

  const { data: isWhitelisted } = useReadContract({
    address: contractAddr,
    abi: NFT_COLLECTION_ABI,
    chainId,
    functionName: 'whitelist',
    args: address ? [address as `0x${string}`] : undefined,
    query: { enabled: enabled && !!address }
  });

  const { data: owner } = useReadContract({
    address: contractAddr,
    abi: NFT_COLLECTION_ABI,
    chainId,
    functionName: 'owner',
    query: { enabled }
  });

  // Read NFT platform fee
  const { data: nftFeeData } = useReadContract({
    address: contractAddr,
    abi: NFT_COLLECTION_ABI,
    chainId,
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

    // Ensure mintPrice is loaded before proceeding
    if (mintPrice === undefined) {
      toast({
        title: "Loading...",
        description: "Please wait for contract data to load and try again",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsLoading(true);
      
      // Check if the user is the collection owner
      const isCollectionOwner = owner && address && (owner as string).toLowerCase() === address.toLowerCase();
      
      // Get the actual mint price from contract (already a bigint)
      const price = mintPrice as bigint;
      const platformFee = parseEther("50"); // 50G platform fee per NFT
      const mintCost = price * BigInt(params.amount);
      const totalFee = platformFee * BigInt(params.amount);
      const totalCost = mintCost + totalFee;
      
      DEBUG && console.log('🎯 Mint calculation:', {
        isOwner: isCollectionOwner,
        mintPrice: price.toString(),
        platformFee: platformFee.toString(),
        mintCost: mintCost.toString(),
        totalFee: totalFee.toString(),
        totalCost: totalCost.toString(),
        amount: params.amount
      });
      
      if (isCollectionOwner) {
        // Owner uses regular mint() function - must send full amount (mintPrice + platformFee)
        // Contract requires full payment, but owner gets mintPrice back via withdraw()
        // So effectively owner only pays platform fee
        writeContract({
          address: params.collectionAddress as `0x${string}`,
          abi: NFT_COLLECTION_ABI,
          chainId,
          functionName: 'mint',
          args: [BigInt(params.amount)],
          value: totalCost, // Full amount - owner can withdraw mintPrice later
        } as any);

        toast({
          title: "Transaction submitted",
          description: `Minting ${params.amount} NFT${params.amount > 1 ? 's' : ''} for ${formatEther(totalCost)} G. Please wait for confirmation...`,
        });
      } else {
        // Regular users pay: mint price + 50G platform fee (contract handles the split)
        // Send full payment to collection contract - it will automatically forward platform fee to factory
        writeContract({
          address: params.collectionAddress as `0x${string}`,
          abi: NFT_COLLECTION_ABI,
          chainId,
          functionName: 'mint',
          args: [BigInt(params.amount)],
          value: totalCost, // Full amount: mint price + platform fee
        } as any);

        toast({
          title: "Transaction submitted",
          description: `Minting ${params.amount} NFT${params.amount > 1 ? 's' : ''} for ${formatEther(totalCost)} G. Please wait for confirmation...`,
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
        chainId,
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
      writeContract({
        address: params.collectionAddress as `0x${string}`,
        abi: NFT_COLLECTION_ABI,
        chainId,
        functionName: 'toggleMinting',
        args: [params.enabled],
      } as any);
      
      // Immediate refetch to show pending state
      queryClient.invalidateQueries({
        queryKey: ['readContract', { address: params.collectionAddress.toLowerCase() }]
      });
    } catch (error: any) {
      toast({
        title: "Failed to toggle minting",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const toggleWhitelist = async (params: AdminUpdateParams & { enabled: boolean }) => {
    try {
      writeContract({
        address: params.collectionAddress as `0x${string}`,
        abi: NFT_COLLECTION_ABI,
        chainId,
        functionName: 'toggleWhitelist',
        args: [params.enabled],
      } as any);
      
      // Immediate refetch to show pending state
      queryClient.invalidateQueries({
        queryKey: ['readContract', { address: params.collectionAddress.toLowerCase() }]
      });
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
        chainId,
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
        chainId,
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

  // NFT Collection withdraw function (no params - sends to owner)
  const withdraw = async (params: AdminUpdateParams) => {
    try {
      writeContract({
        address: params.collectionAddress as `0x${string}`,
        abi: NFT_COLLECTION_ABI,
        chainId,
        functionName: 'withdraw',
        args: [],  // NFT Collection withdraw() takes no args - sends to caller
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
    receipt,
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