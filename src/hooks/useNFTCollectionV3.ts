import { useState, useMemo, useEffect } from 'react';
import { useAccount, useWriteContract, useReadContract, useWaitForTransactionReceipt, usePublicClient } from 'wagmi';
import { parseEther, formatEther, decodeEventLog } from 'viem';
import { NFT_COLLECTION_V3_ABI } from '@/config/contracts';
import { monadChain } from '@/config/chains';
import { useToast } from '@/hooks/use-toast';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { nftCache } from '@/lib/indexeddb-cache';
import { usePlatformFee } from '@/hooks/usePlatformFee';

const DEBUG = false; // Set to true for debugging

/**
 * Phase configuration for V3 NFT Collections
 */
export interface PhaseConfig {
  id?: number; // Phase ID (assigned by contract)
  name: string;
  price: bigint | string; // In wei or G tokens
  maxPerWallet: number;
  maxSupply: number;
  startTime: number; // Unix timestamp
  endTime: number; // Unix timestamp
  isActive?: boolean;
  totalMinted?: number;
  allowlistOnly?: boolean; // Whether phase requires allowlist
}

/**
 * Phase data returned from contract
 */
export interface PhaseData {
  id: number;
  name: string;
  price: bigint;
  maxPerWallet: bigint;
  maxSupply: bigint;
  startTime: bigint;
  endTime: bigint;
  isActive: boolean;
  requiresAllowlist: boolean;
  totalMinted: bigint;
}

/**
 * User mint status for a collection
 */
export interface UserMintStatus {
  totalMinted: number;
  canMint: boolean;
  remainingGlobal: number;
  eligiblePhases: number[];
}

/**
 * Hook for managing V3 NFT Collection phases and minting
 * 
 * Features:
 * - Create, update, and manage mint phases
 * - Set allowlists for phases
 * - Pause/unpause minting
 * - Track user mint status
 * - Execute mints on specific phases
 */
export const useNFTCollectionV3 = (collectionAddress: string | null | undefined, chainId?: number) => {
  const { address } = useAccount();
  const { toast } = useToast();
  // CRITICAL: bind publicClient to the collection's chainId so phase reads
  // hit Monad RPC for Monad collections (not the wallet's connected chain).
  const publicClient = usePublicClient({ chainId });
  const queryClient = useQueryClient();
  const [isLoading, setIsLoading] = useState(false);
  const currency = chainId === monadChain.id ? 'MON' : 'G';

  // Get address as proper type
  const contractAddress = collectionAddress as `0x${string}` | undefined;

  // Contract write hook
  const { writeContract: _writeContract, data: hash, isPending, error } = useWriteContract();
  const writeContract = _writeContract as (args: any) => void;
  
  // Wait for transaction
  const { isLoading: isConfirming, isSuccess, data: receipt } = useWaitForTransactionReceipt({
    hash,
    chainId,
  });

  // ============ SUCCESS HANDLER - Record activity, sync metadata ============
  useEffect(() => {
    if (isSuccess && hash && address && contractAddress) {
      // Clear NFT cache for the minter's wallet
      nftCache.invalidateWallet(address).then(() => {
        DEBUG && console.log('[V3] ✅ NFT cache cleared after mint');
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
      queryClient.invalidateQueries({
        queryKey: ['v3-phases', contractAddress]
      });
      
      // Record mint activity in database
      (async () => {
        try {
          const normalizedAddress = address.toLowerCase();
          let userId: string | null = null;
          
          // Get or create user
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
            // Extract token IDs from BulkMinted event
            let tokenId: number | null = null;
            const TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
            
            if (receipt?.logs) {
              // Try to find BulkMinted event first (V3 specific)
              for (const log of receipt.logs) {
                try {
                  const decoded = decodeEventLog({
                    abi: NFT_COLLECTION_V3_ABI,
                    data: log.data,
                    topics: log.topics,
                  });
                  const decodedTyped = decoded as { eventName?: string; args?: { startTokenId?: bigint; amount?: bigint } };
                  if (decodedTyped.eventName === 'BulkMinted' && decodedTyped.args?.startTokenId !== undefined) {
                    tokenId = Number(decodedTyped.args.startTokenId);
                    DEBUG && console.log('[V3] 📦 Found token ID from BulkMinted event:', tokenId);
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
                    log.address.toLowerCase() === contractAddress.toLowerCase() &&
                    log.topics[0] === TRANSFER_TOPIC &&
                    log.topics[1] === '0x0000000000000000000000000000000000000000000000000000000000000000'
                  ) {
                    const tokenIdHex = log.topics[3];
                    tokenId = parseInt(tokenIdHex, 16);
                    DEBUG && console.log('[V3] 📦 Found token ID from Transfer event:', tokenId);
                    break;
                  }
                }
              }
            }
            
            // Record activity
            const { error: activityError } = await supabase
              .from('activities')
              .insert({
                user_id: userId,
                activity_type: 'mint',
                from_address: normalizedAddress,
                collection_address: contractAddress.toLowerCase(),
                token_id: tokenId,
                transaction_hash: hash,
                currency
              });
            
            if (activityError) {
              DEBUG && console.error('[V3] Failed to record mint activity:', activityError);
            } else {
              DEBUG && console.log('[V3] ✅ Mint activity recorded, token_id:', tokenId);
            }
            
            // Trigger NFT metadata sync for this collection
            try {
              await supabase.functions.invoke('sync-nft-metadata', {
                body: { 
                  collectionAddress: contractAddress.toLowerCase(),
                  tokenIds: tokenId !== null ? [tokenId] : undefined
                }
              });
              DEBUG && console.log('[V3] ✅ Triggered metadata sync');
            } catch (syncError) {
              DEBUG && console.error('[V3] Metadata sync failed:', syncError);
            }
          }
        } catch (error) {
          DEBUG && console.error('[V3] Error recording mint activity:', error);
        }
      })();
      
      toast({
        title: "Transaction successful!",
        description: "Your NFT has been minted.",
      });
      
      setIsLoading(false);
    }
  }, [isSuccess, hash, address, contractAddress, receipt, toast, queryClient]);

  // ============ READ FUNCTIONS ============

  // Read minting status
  const { data: mintingPaused, refetch: refetchPaused } = useReadContract({
    address: contractAddress,
    abi: NFT_COLLECTION_V3_ABI,
    functionName: 'mintingPaused',
    chainId,
    query: { enabled: !!contractAddress },
  });

  // Read global max per wallet
  const { data: globalMaxPerWallet, refetch: refetchGlobalMax } = useReadContract({
    address: contractAddress,
    abi: NFT_COLLECTION_V3_ABI,
    functionName: 'globalMaxPerWallet',
    chainId,
    query: { enabled: !!contractAddress },
  });

  // Read total minted (V3 uses tokenCounter, not totalSupply)
  const { data: totalSupply, refetch: refetchTotalSupply } = useReadContract({
    address: contractAddress,
    abi: NFT_COLLECTION_V3_ABI,
    functionName: 'tokenCounter',
    chainId,
    query: { enabled: !!contractAddress },
  });

  // Read max supply
  const { data: maxSupply } = useReadContract({
    address: contractAddress,
    abi: NFT_COLLECTION_V3_ABI,
    functionName: 'maxSupply',
    chainId,
    query: { enabled: !!contractAddress },
  });

  // Read phase count
  const { data: phaseCount, refetch: refetchPhaseCount } = useReadContract({
    address: contractAddress,
    abi: NFT_COLLECTION_V3_ABI,
    functionName: 'getPhaseCount',
    chainId,
    query: { enabled: !!contractAddress },
  });

  // Read user mint count
  const { data: userMintCount, refetch: refetchUserMintCount } = useReadContract({
    address: contractAddress,
    abi: NFT_COLLECTION_V3_ABI,
    functionName: 'mintedPerWallet' as any,
    args: address ? [address] : undefined,
    chainId,
    query: { enabled: !!contractAddress && !!address },
  });

  // Read owner
  const { data: owner } = useReadContract({
    address: contractAddress,
    abi: NFT_COLLECTION_V3_ABI,
    functionName: 'owner' as any,
    chainId,
    query: { enabled: !!contractAddress },
  });

  // Check if current user is owner
  const isOwner = useMemo(() => {
    if (!address || !owner) return false;
    return address.toLowerCase() === (owner as string).toLowerCase();
  }, [address, owner]);

  // ============ PHASE MANAGEMENT FUNCTIONS ============

  /**
   * Create a new mint phase
   */
  const createPhase = async (phase: Omit<PhaseConfig, 'id' | 'isActive' | 'totalMinted'>) => {
    if (!contractAddress || !address) {
      toast({
        title: "Error",
        description: "Collection address or wallet not available",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsLoading(true);
      
      const priceInWei = typeof phase.price === 'string' 
        ? parseEther(phase.price) 
        : phase.price;

      DEBUG && console.log('[V3 Phase] Creating phase:', {
        name: phase.name,
        price: priceInWei.toString(),
        maxPerWallet: phase.maxPerWallet,
        maxSupply: phase.maxSupply,
        startTime: phase.startTime,
        endTime: phase.endTime,
        requiresAllowlist: phase.allowlistOnly || false,
      });

      writeContract({
        address: contractAddress,
        abi: NFT_COLLECTION_V3_ABI,
        chainId,
        functionName: 'createPhase',
        args: [
          phase.name,
          priceInWei,
          BigInt(phase.maxPerWallet),
          BigInt(phase.maxSupply),
          BigInt(phase.startTime),
          BigInt(phase.endTime),
          phase.allowlistOnly || false,
        ],
      });

      toast({
        title: "Creating phase",
        description: `Creating "${phase.name}" phase. Approve in wallet.`,
      });
    } catch (error: any) {
      DEBUG && console.error('[V3 Phase] Create phase error:', error);
      toast({
        title: "Failed to create phase",
        description: error?.message || "Unknown error",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Update an existing phase
   */
  const updatePhase = async (phaseId: number, phase: Omit<PhaseConfig, 'id' | 'isActive' | 'totalMinted'>) => {
    if (!contractAddress || !address) {
      toast({
        title: "Error",
        description: "Collection address or wallet not available",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsLoading(true);
      
      const priceInWei = typeof phase.price === 'string' 
        ? parseEther(phase.price) 
        : phase.price;

      writeContract({
        address: contractAddress,
        abi: NFT_COLLECTION_V3_ABI,
        chainId,
        functionName: 'updatePhase',
        args: [
          BigInt(phaseId),
          phase.name,
          priceInWei,
          BigInt(phase.maxPerWallet),
          BigInt(phase.maxSupply),
          BigInt(phase.startTime),
          BigInt(phase.endTime),
          phase.allowlistOnly || false,
        ],
      });

      toast({
        title: "Updating phase",
        description: `Updating phase ${phaseId}. Approve in wallet.`,
      });
    } catch (error: any) {
      DEBUG && console.error('[V3 Phase] Update phase error:', error);
      toast({
        title: "Failed to update phase",
        description: error?.message || "Unknown error",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Set phase active status
   */
  const setPhaseActive = async (phaseId: number, active: boolean) => {
    if (!contractAddress || !address) return;

    try {
      setIsLoading(true);

      writeContract({
        address: contractAddress,
        abi: NFT_COLLECTION_V3_ABI,
        chainId,
        functionName: 'setPhaseActive',
        args: [BigInt(phaseId), active],
      });

      toast({
        title: active ? "Activating phase" : "Deactivating phase",
        description: `${active ? 'Activating' : 'Deactivating'} phase ${phaseId}. Approve in wallet.`,
      });
    } catch (error: any) {
      DEBUG && console.error('[V3 Phase] Set active error:', error);
      toast({
        title: "Failed to update phase status",
        description: error?.message || "Unknown error",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Update single address on allowlist
   */
  const updateAllowlist = async (phaseId: number, account: string, allowed: boolean) => {
    if (!contractAddress || !address) return;

    try {
      setIsLoading(true);

      writeContract({
        address: contractAddress,
        abi: NFT_COLLECTION_V3_ABI,
        chainId,
        functionName: 'updatePhaseAllowlist',
        args: [
          BigInt(phaseId),
          account as `0x${string}`,
          allowed,
        ],
      });

      toast({
        title: allowed ? "Adding to allowlist" : "Removing from allowlist",
        description: `${allowed ? 'Adding' : 'Removing'} address. Approve in wallet.`,
      });
    } catch (error: any) {
      DEBUG && console.error('[V3 Phase] Update allowlist error:', error);
      toast({
        title: "Failed to update allowlist",
        description: error?.message || "Unknown error",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Bulk add/remove addresses to allowlist (same status for all)
   * This is the main function used by the UI
   */
  const setAllowlist = async (phaseId: number, addresses: string[], allowed: boolean) => {
    if (!contractAddress || !address) return;

    try {
      setIsLoading(true);

      writeContract({
        address: contractAddress,
        abi: NFT_COLLECTION_V3_ABI,
        chainId,
        functionName: 'bulkUpdatePhaseAllowlist',
        args: [
          BigInt(phaseId),
          addresses as `0x${string}`[],
          allowed,
        ],
      });

      toast({
        title: allowed ? "Adding to allowlist" : "Removing from allowlist",
        description: `${allowed ? 'Adding' : 'Removing'} ${addresses.length} addresses. Approve in wallet.`,
      });
    } catch (error: any) {
      DEBUG && console.error('[V3 Phase] Set allowlist error:', error);
      toast({
        title: "Failed to update allowlist",
        description: error?.message || "Unknown error",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Alias for setAllowlist with allowed=true (for backward compatibility)
   */
  const addToAllowlist = async (phaseId: number, addresses: string[]) => {
    return setAllowlist(phaseId, addresses, true);
  };

  /**
   * Batch update with individual statuses per address
   */
  const batchUpdateAllowlist = async (phaseId: number, addresses: string[], statuses: boolean[]) => {
    if (!contractAddress || !address) return;
    if (addresses.length !== statuses.length) {
      toast({
        title: "Array length mismatch",
        description: "Addresses and statuses arrays must be the same length",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsLoading(true);

      writeContract({
        address: contractAddress,
        abi: NFT_COLLECTION_V3_ABI,
        chainId,
        functionName: 'batchUpdatePhaseAllowlist',
        args: [
          BigInt(phaseId),
          addresses as `0x${string}`[],
          statuses,
        ],
      });

      toast({
        title: "Updating allowlist",
        description: `Updating ${addresses.length} addresses with individual statuses. Approve in wallet.`,
      });
    } catch (error: any) {
      DEBUG && console.error('[V3 Phase] Batch update allowlist error:', error);
      toast({
        title: "Failed to update allowlist",
        description: error?.message || "Unknown error",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Pause/unpause all minting
   */
  const setMintingPaused = async (paused: boolean) => {
    if (!contractAddress || !address) return;

    try {
      setIsLoading(true);

      writeContract({
        address: contractAddress,
        abi: NFT_COLLECTION_V3_ABI,
        chainId,
        functionName: 'setMintingPaused',
        args: [paused],
      });

      toast({
        title: paused ? "Pausing minting" : "Resuming minting",
        description: `${paused ? 'Pausing' : 'Resuming'} all minting. Approve in wallet.`,
      });
    } catch (error: any) {
      DEBUG && console.error('[V3] Set paused error:', error);
      toast({
        title: "Failed to update minting status",
        description: error?.message || "Unknown error",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Set global max per wallet
   */
  const setGlobalMaxPerWallet = async (max: number) => {
    if (!contractAddress || !address) return;

    try {
      setIsLoading(true);

      writeContract({
        address: contractAddress,
        abi: NFT_COLLECTION_V3_ABI,
        chainId,
        functionName: 'setGlobalMaxPerWallet',
        args: [BigInt(max)],
      });

      toast({
        title: "Updating global limit",
        description: `Setting global max per wallet to ${max}. Approve in wallet.`,
      });
    } catch (error: any) {
      DEBUG && console.error('[V3] Set global max error:', error);
      toast({
        title: "Failed to update global limit",
        description: error?.message || "Unknown error",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // ============ MINTING FUNCTIONS ============

  // Platform fee per NFT — read dynamically from the collection's factory.
  // Different chains (Gravity / Monad / Base) have different per-NFT fees.
  const { platformFee: PLATFORM_FEE } = usePlatformFee(collectionAddress, chainId);


  /**
   * Mint from a specific phase
   */
  const mintPhase = async (phaseId: number, amount: number, price: bigint) => {
    if (!contractAddress || !address) {
      toast({
        title: "Error",
        description: "Collection address or wallet not available",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsLoading(true);
      
      // Calculate: (phase price + platform fee) * amount
      const mintCost = price * BigInt(amount);
      const platformFee = PLATFORM_FEE * BigInt(amount);
      const totalValue = mintCost + platformFee;

      DEBUG && console.log('[V3 Mint] Minting:', {
        phaseId,
        amount,
        price: price.toString(),
        mintCost: mintCost.toString(),
        platformFee: platformFee.toString(),
        totalValue: totalValue.toString(),
      });

      writeContract({
        address: contractAddress,
        abi: NFT_COLLECTION_V3_ABI,
        chainId,
        functionName: 'mintPhase',
        args: [BigInt(phaseId), BigInt(amount)],
        value: totalValue,
      });

      toast({
        title: "Minting NFT",
        description: `Minting ${amount} NFT(s) for ${formatEther(totalValue)} ${currency} (includes ${formatEther(PLATFORM_FEE)} ${currency} platform fee). Approve in wallet.`,
      });
    } catch (error: any) {
      DEBUG && console.error('[V3 Mint] Mint error:', error);
      toast({
        title: "Failed to mint",
        description: error?.message || "Unknown error",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Auto-mint from cheapest eligible phase
   */
  const mint = async (amount: number) => {
    if (!contractAddress || !address) {
      toast({
        title: "Error",
        description: "Collection address or wallet not available",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsLoading(true);

      // First, find the best phase for this user
      const bestPhase = await publicClient?.readContract({
        address: contractAddress,
        abi: NFT_COLLECTION_V3_ABI,
        functionName: 'findBestPhase',
        args: [address],
      } as any) as [bigint, bigint] | null;

      if (!bestPhase || bestPhase[0] === BigInt(0) && bestPhase[1] === BigInt(0)) {
        toast({
          title: "No eligible phase",
          description: "You're not eligible for any active mint phase",
          variant: "destructive",
        });
        return;
      }

      const [phaseId, price] = bestPhase;
      const mintCost = price * BigInt(amount);
      const platformFee = PLATFORM_FEE * BigInt(amount);
      const totalValue = mintCost + platformFee;

      DEBUG && console.log('[V3 Mint] Auto-minting from best phase:', {
        phaseId: phaseId.toString(),
        price: price.toString(),
        amount,
        mintCost: mintCost.toString(),
        platformFee: platformFee.toString(),
        totalValue: totalValue.toString(),
      });

      writeContract({
        address: contractAddress,
        abi: NFT_COLLECTION_V3_ABI,
        chainId,
        functionName: 'mint',
        args: [BigInt(amount)],
        value: totalValue,
      });

      toast({
        title: "Minting NFT",
        description: `Minting ${amount} NFT(s) for ${formatEther(totalValue)} ${currency} (includes ${formatEther(PLATFORM_FEE)} ${currency} platform fee). Approve in wallet.`,
      });
    } catch (error: any) {
      DEBUG && console.error('[V3 Mint] Auto-mint error:', error);
      toast({
        title: "Failed to mint",
        description: error?.message || "Unknown error",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // ============ OWNER FUNCTIONS ============

  /**
   * Owner mint to a specific address
   */
  const ownerMint = async (to: string, amount: number) => {
    if (!contractAddress || !address) return;

    try {
      setIsLoading(true);

      writeContract({
        address: contractAddress,
        abi: NFT_COLLECTION_V3_ABI,
        chainId,
        functionName: 'ownerMint',
        args: [to as `0x${string}`, BigInt(amount)],
      });

      toast({
        title: "Owner minting",
        description: `Minting ${amount} NFT(s) to ${to.slice(0, 6)}...${to.slice(-4)}. Approve in wallet.`,
      });
    } catch (error: any) {
      DEBUG && console.error('[V3] Owner mint error:', error);
      toast({
        title: "Failed to owner mint",
        description: error?.message || "Unknown error",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Bulk airdrop to multiple addresses
   */
  const bulkAirdrop = async (recipients: string[], amounts: number[]) => {
    if (!contractAddress || !address) return;
    if (recipients.length !== amounts.length) {
      toast({
        title: "Array length mismatch",
        description: "Recipients and amounts arrays must be the same length",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsLoading(true);

      writeContract({
        address: contractAddress,
        abi: NFT_COLLECTION_V3_ABI,
        chainId,
        functionName: 'bulkAirdrop',
        args: [
          recipients as `0x${string}`[],
          amounts.map(a => BigInt(a)),
        ],
      });

      const totalAmount = amounts.reduce((a, b) => a + b, 0);
      toast({
        title: "Bulk airdropping",
        description: `Airdropping ${totalAmount} NFT(s) to ${recipients.length} recipients. Approve in wallet.`,
      });
    } catch (error: any) {
      DEBUG && console.error('[V3] Bulk airdrop error:', error);
      toast({
        title: "Failed to airdrop",
        description: error?.message || "Unknown error",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Burn a single token
   */
  const burn = async (tokenId: number) => {
    if (!contractAddress || !address) return;

    try {
      setIsLoading(true);

      writeContract({
        address: contractAddress,
        abi: NFT_COLLECTION_V3_ABI,
        chainId,
        functionName: 'burn',
        args: [BigInt(tokenId)],
      });

      toast({
        title: "Burning token",
        description: `Burning token #${tokenId}. Approve in wallet.`,
      });
    } catch (error: any) {
      DEBUG && console.error('[V3] Burn error:', error);
      toast({
        title: "Failed to burn",
        description: error?.message || "Unknown error",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Bulk burn multiple tokens
   */
  const bulkBurn = async (tokenIds: number[]) => {
    if (!contractAddress || !address) return;

    try {
      setIsLoading(true);

      writeContract({
        address: contractAddress,
        abi: NFT_COLLECTION_V3_ABI,
        chainId,
        functionName: 'bulkBurn',
        args: [tokenIds.map(id => BigInt(id))],
      });

      toast({
        title: "Bulk burning tokens",
        description: `Burning ${tokenIds.length} tokens. Approve in wallet.`,
      });
    } catch (error: any) {
      DEBUG && console.error('[V3] Bulk burn error:', error);
      toast({
        title: "Failed to bulk burn",
        description: error?.message || "Unknown error",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Withdraw contract balance to owner
   */
  const withdraw = async () => {
    if (!contractAddress || !address) return;

    try {
      setIsLoading(true);

      writeContract({
        address: contractAddress,
        abi: NFT_COLLECTION_V3_ABI,
        chainId,
        functionName: 'withdraw',
        args: [],
      });

      toast({
        title: "Withdrawing",
        description: "Withdrawing contract balance. Approve in wallet.",
      });
    } catch (error: any) {
      DEBUG && console.error('[V3] Withdraw error:', error);
      toast({
        title: "Failed to withdraw",
        description: error?.message || "Unknown error",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Update base URI for metadata
   */
  const setBaseURI = async (newURI: string) => {
    if (!contractAddress || !address) return;

    try {
      setIsLoading(true);

      writeContract({
        address: contractAddress,
        abi: NFT_COLLECTION_V3_ABI,
        chainId,
        functionName: 'setBaseURI',
        args: [newURI],
      });

      toast({
        title: "Updating base URI",
        description: "Setting new base URI. Approve in wallet.",
      });
    } catch (error: any) {
      DEBUG && console.error('[V3] Set base URI error:', error);
      toast({
        title: "Failed to update base URI",
        description: error?.message || "Unknown error",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Update royalty settings
   */
  const setRoyaltyInfo = async (receiver: string, feeBps: number) => {
    if (!contractAddress || !address) return;

    try {
      setIsLoading(true);

      writeContract({
        address: contractAddress,
        abi: NFT_COLLECTION_V3_ABI,
        chainId,
        functionName: 'setRoyaltyInfo',
        args: [receiver as `0x${string}`, BigInt(feeBps)],
      });

      toast({
        title: "Updating royalty info",
        description: `Setting royalty to ${feeBps / 100}% for ${receiver.slice(0, 6)}...${receiver.slice(-4)}. Approve in wallet.`,
      });
    } catch (error: any) {
      DEBUG && console.error('[V3] Set royalty info error:', error);
      toast({
        title: "Failed to update royalty info",
        description: error?.message || "Unknown error",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // ============ HELPER FUNCTIONS ============

  /**
   * Get phase data by ID
   */
  const getPhase = async (phaseId: number): Promise<PhaseData | null> => {
    if (!contractAddress || !publicClient) return null;

    try {
      const phase = await publicClient.readContract({
        address: contractAddress,
        abi: NFT_COLLECTION_V3_ABI,
        functionName: 'getPhase',
        args: [BigInt(phaseId)],
      } as any) as any;

      // The contract returns a struct: (name, price, maxPerWallet, maxSupply, startTime, endTime, requiresAllowlist, active, minted)
      return {
        id: phaseId,
        name: phase.name ?? phase[0] ?? '',
        price: phase.price ?? phase[1] ?? BigInt(0),
        maxPerWallet: phase.maxPerWallet ?? phase[2] ?? BigInt(0),
        maxSupply: phase.maxSupply ?? phase[3] ?? BigInt(0),
        startTime: phase.startTime ?? phase[4] ?? BigInt(0),
        endTime: phase.endTime ?? phase[5] ?? BigInt(0),
        requiresAllowlist: phase.requiresAllowlist ?? phase[6] ?? false,
        isActive: phase.active ?? phase[7] ?? false,
        totalMinted: phase.minted ?? phase[8] ?? BigInt(0),
      };
    } catch (error) {
      DEBUG && console.error('[V3] Error getting phase:', error);
      return null;
    }
  };

  /**
   * Get all phases using the contract's getAllPhases function
   */
  const getAllPhases = async (): Promise<PhaseData[]> => {
    if (!contractAddress || !publicClient) return [];

    try {
      const phasesData = await publicClient.readContract({
        address: contractAddress,
        abi: NFT_COLLECTION_V3_ABI,
        functionName: 'getAllPhases',
        args: [],
      } as any) as any[];

      if (!phasesData || !Array.isArray(phasesData)) return [];

      return phasesData.map((phase, index) => ({
        id: index,
        name: phase.name ?? phase[0] ?? '',
        price: phase.price ?? phase[1] ?? BigInt(0),
        maxPerWallet: phase.maxPerWallet ?? phase[2] ?? BigInt(0),
        maxSupply: phase.maxSupply ?? phase[3] ?? BigInt(0),
        startTime: phase.startTime ?? phase[4] ?? BigInt(0),
        endTime: phase.endTime ?? phase[5] ?? BigInt(0),
        requiresAllowlist: phase.requiresAllowlist ?? phase[6] ?? false,
        isActive: phase.active ?? phase[7] ?? false,
        totalMinted: phase.minted ?? phase[8] ?? BigInt(0),
      }));
    } catch (error) {
      DEBUG && console.error('[V3] Error getting all phases:', error);
      // Fallback to fetching individually
      if (!phaseCount) return [];
      const phases: PhaseData[] = [];
      const count = Number(phaseCount);
      for (let i = 0; i < count; i++) {
        const phase = await getPhase(i);
        if (phase) phases.push(phase);
      }
      return phases;
    }
  };

  /**
   * Get user's eligible phases
   * @param amount - The amount the user wants to mint (default 1)
   */
  const getEligiblePhases = async (amount: number = 1): Promise<number[]> => {
    if (!contractAddress || !publicClient || !address) return [];

    try {
      const result = await publicClient.readContract({
        address: contractAddress,
        abi: NFT_COLLECTION_V3_ABI,
        functionName: 'getEligiblePhases',
        args: [address, BigInt(amount)],
      } as any) as [bigint[], string[], bigint[], bigint[]];

      // Contract returns [phaseIds, names, prices, remainingAmounts]
      const phaseIds = result[0];
      return phaseIds.map(id => Number(id));
    } catch (error) {
      DEBUG && console.error('[V3] Error getting eligible phases:', error);
      return [];
    }
  };

  /**
   * Check if address is on allowlist for a phase
   */
  const isOnAllowlist = async (phaseId: number, checkAddress?: string): Promise<boolean> => {
    if (!contractAddress || !publicClient) return false;
    const addressToCheck = checkAddress || address;
    if (!addressToCheck) return false;

    try {
      const result = await publicClient.readContract({
        address: contractAddress,
        abi: NFT_COLLECTION_V3_ABI,
        functionName: 'isOnAllowlist',
        args: [BigInt(phaseId), addressToCheck as `0x${string}`],
      } as any);

      return result as boolean;
    } catch (error) {
      DEBUG && console.error('[V3] Error checking allowlist:', error);
      return false;
    }
  };

  /**
   * Refetch all data
   */
  const refetchAll = () => {
    refetchPaused();
    refetchGlobalMax();
    refetchTotalSupply();
    refetchPhaseCount();
    refetchUserMintCount();
  };

  return {
    // Collection data
    collectionAddress: contractAddress,
    owner: owner as string | undefined,
    isOwner,
    mintingPaused: mintingPaused as boolean | undefined,
    globalMaxPerWallet: globalMaxPerWallet ? Number(globalMaxPerWallet) : undefined,
    totalSupply: totalSupply ? Number(totalSupply) : undefined,
    maxSupply: maxSupply ? Number(maxSupply) : undefined,
    phaseCount: phaseCount ? Number(phaseCount) : 0,
    userMintCount: userMintCount ? Number(userMintCount) : 0,

    // Transaction state
    hash,
    isPending,
    isConfirming,
    isSuccess,
    isLoading: isLoading || isPending || isConfirming,
    error,
    receipt,

    // Phase management (owner only)
    createPhase,
    updatePhase,
    setPhaseActive,
    setAllowlist,
    addToAllowlist, // Alias for setAllowlist(phaseId, addresses, true)
    updateAllowlist, // Single address update
    batchUpdateAllowlist, // Individual statuses per address
    setMintingPaused,
    setGlobalMaxPerWallet,

    // Minting
    mint,
    mintPhase,

    // Owner functions
    ownerMint,
    bulkAirdrop,
    burn,
    bulkBurn,
    withdraw,
    setBaseURI,
    setRoyaltyInfo,

    // Query functions
    getPhase,
    getAllPhases,
    getEligiblePhases,
    isOnAllowlist,

    // Refresh
    refetchAll,
  };
};

export default useNFTCollectionV3;
