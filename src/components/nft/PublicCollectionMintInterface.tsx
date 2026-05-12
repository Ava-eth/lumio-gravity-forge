import { useState, useEffect, useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, Lock, ExternalLink, AlertCircle, Minus, Plus, CheckCircle2, Info, Clock, Zap } from "lucide-react";
import { useNFTCollection } from "@/hooks/useNFTCollection";
import { useWallet } from "@/hooks/useWallet";
import { useCanWalletMint, useIncrementMintCount } from "@/hooks/useMintLimit";
import { useActivity } from "@/hooks/useActivity";
import { useSyncSingleToken } from "@/hooks/useNFTMetadata";
import { useLPBalance, useLPPurchaseFlow, useCollectionLPConfig } from "@/hooks/useLPPurchase";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { Link } from "react-router-dom";
import { isPast, isFuture } from "date-fns";
import { awardLP } from "@/services/lpPurchaseApi";
const uuidv4 = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
import { V3PhaseMintInterface } from "./V3PhaseMintInterface";
import { useCollectionChain } from "@/hooks/useCollectionChain";

interface PublicCollectionMintInterfaceProps {
  collectionAddress: string;
  collectionName: string;
  chainId?: number;
  collectionSymbol: string;
  description?: string;
  showProgressBar?: boolean;
  mintStartDate?: string | null;
  mintEndDate?: string | null;
}

/**
 * Wrapper component that routes to V3 or V2 mint interface
 * This avoids the React hooks rules violation by not calling V2 hooks when V3 is rendered
 */
export function PublicCollectionMintInterface(props: PublicCollectionMintInterfaceProps) {
  const { collectionAddress } = props;
  const { chainId: detectedChainId } = useCollectionChain(collectionAddress);

  // Normalize possibly string/undefined chain ids and fallback to detected chain.
  const normalizedChainId = Number(props.chainId);
  const resolvedChainId = Number.isFinite(normalizedChainId) && normalizedChainId > 0
    ? normalizedChainId
    : detectedChainId;

  // Detect if this is a V3 collection (multi-phase minting)
  const { data: factoryVersion, isLoading: isLoadingVersion } = useQuery({
    queryKey: ['collection-factory-version', collectionAddress],
    queryFn: async () => {
      const { data } = await supabase
        .from('user_contracts')
        .select('factory_version')
        .eq('contract_address', collectionAddress.toLowerCase())
        .single();
      return data?.factory_version || 'V2';
    },
    enabled: !!collectionAddress,
    staleTime: 60000, // Cache for 1 minute
  });

  const isV3Collection = factoryVersion === 'V3';

  // Show loading while determining version
  if (isLoadingVersion) {
    return (
      <Card className="border-2 border-primary/20 bg-card/50 backdrop-blur">
        <CardContent className="p-6 flex items-center justify-center min-h-[200px]">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </CardContent>
      </Card>
    );
  }

  // Route to appropriate interface based on factory version
  if (isV3Collection) {
    return (
      <V3PhaseMintInterface
        collectionAddress={props.collectionAddress}
        collectionName={props.collectionName}
        collectionSymbol={props.collectionSymbol}
        chainId={resolvedChainId}
      />
    );
  }

  // Render V2 interface
  return <V2MintInterface {...props} chainId={resolvedChainId} />;
}

/**
 * V2 Mint Interface - Single price, whitelist toggle
 */
function V2MintInterface({ 
  collectionAddress, 
  collectionName, 
  collectionSymbol,
  description,
  showProgressBar = false,
  mintStartDate,
  mintEndDate,
  chainId,
}: PublicCollectionMintInterfaceProps) {
  const [quantity, setQuantity] = useState(1);
  const [hasDiscordLinked, setHasDiscordLinked] = useState<boolean | null>(null);
  const { address, isConnected } = useWallet();
  const { toast } = useToast();
  const { recordActivity } = useActivity();
  const { getTxUrl } = useCollectionChain(collectionAddress);
  
  // Special handling for LUMIO OG Badge collection
  const isOGBadge = collectionAddress.toLowerCase() === '0xe869068f5ebf5796a98a22007f1a0786e015734c';
  
  // Fetch collection owner's wallet address for LP award
  const { data: collectionOwner } = useQuery({
    queryKey: ['collection-owner', collectionAddress],
    queryFn: async () => {
      const { data } = await supabase
        .from('user_contracts')
        .select('user_id, users!inner(wallet_address)')
        .eq('contract_address', collectionAddress.toLowerCase())
        .single();
      return (data as any)?.users?.wallet_address || null;
    },
    enabled: !!collectionAddress,
  });

  const {
    mintPrice,
    maxSupply,
    totalMinted,
    mintEnabled,
    whitelistEnabled,
    isWhitelisted,
    isOwner,
    mint,
    isLoading,
    isSuccess,
    hash,
    receipt,
    error
  } = useNFTCollection(collectionAddress, chainId);

  // LP Minting hooks
  const { data: lpConfig } = useCollectionLPConfig(collectionAddress);
  const { data: lpBalance, refetch: refetchLPBalance } = useLPBalance(address);
  const { 
    status: lpPurchaseStatus, 
    startPurchase, 
    confirmPurchase, 
    cancelPurchase, 
    reset: resetLPPurchase,
    isLoading: isLPLoading 
  } = useLPPurchaseFlow();
  
  const lpMintingEnabled = lpConfig?.lpMintingEnabled ?? false;
  const lpCost = lpConfig?.lpCost ?? 0;
  const userLPBalance = lpBalance?.balance ?? 0;
  const totalLPCost = lpCost * quantity;
  const hasEnoughLP = userLPBalance >= totalLPCost;

  // Check if user has Discord linked (required for LP minting)
  const [discordId, setDiscordId] = useState<string | null>(null);
  useEffect(() => {
    const checkDiscord = async () => {
      if (!address) {
        setHasDiscordLinked(null);
        setDiscordId(null);
        return;
      }
      
      // IMPORTANT: Use ilike for case-insensitive match since DB stores lowercase
      const { data: user } = await supabase
        .from('users')
        .select('discord_id')
        .ilike('wallet_address', address)
        .single();
      
      setHasDiscordLinked(!!user?.discord_id);
      setDiscordId(user?.discord_id || null);
    };
    
    checkDiscord();
  }, [address]);

  // Mint limit check
  const { data: mintLimitCheck, refetch: refetchMintLimit } = useCanWalletMint(
    collectionAddress,
    address || '',
    quantity
  );
  const incrementMintCount = useIncrementMintCount();
  const queryClient = useQueryClient();
  
  // Single token sync for fast mint syncing
  const { syncSingleToken, isSyncing: isSyncingToken } = useSyncSingleToken();
  
  // Track the last synced transaction hash to prevent duplicate syncs
  const lastSyncedHashRef = useRef<string | null>(null);

  // Sync individual minted token (fast path - only syncs the new token)
  const syncMintedToken = async (mintedTokenId: number) => {
    try {
      console.log(`🔄 Syncing newly minted token ${mintedTokenId} for collection: ${collectionAddress}`);
      
      toast({
        title: "Syncing NFT...",
        description: `Fetching metadata for token #${mintedTokenId}...`,
      });
      
      syncSingleToken({
        collectionAddress,
        tokenId: mintedTokenId
      });
      
    } catch (error) {
      console.error('❌ Error syncing minted token:', error);
    }
  };

  // DEPRECATED: Full collection sync - keeping for fallback only
  const triggerMetadataSync = async () => {
    try {
      console.log(`🔄 Triggering full metadata sync for collection: ${collectionAddress}`);
      
      toast({
        title: "Syncing NFT...",
        description: "Fetching metadata from blockchain...",
      });
      
      const { data, error } = await supabase.functions.invoke('sync-nft-metadata', {
        body: { collectionAddress }
      });

      if (error) {
        console.error('❌ Metadata sync failed:', error);
        toast({
          title: "Sync Issue",
          description: "Auto-sync had an issue. You can manually sync from your profile.",
          variant: "destructive",
        });
        return;
      }

      console.log(`✅ Metadata sync completed:`, data);
      
      // Invalidate related queries to refresh UI
      queryClient.invalidateQueries({ queryKey: ['nft-metadata'] });
      queryClient.invalidateQueries({ queryKey: ['sync-status'] });
      queryClient.invalidateQueries({ queryKey: ['wallet-nfts'] });
      queryClient.invalidateQueries({ queryKey: ['collection-nfts'] });
      
      if (data?.synced > 0) {
        toast({
          title: "NFT Synced!",
          description: `Successfully synced ${data.synced} NFT${data.synced > 1 ? 's' : ''} from blockchain`,
        });
      } else {
        toast({
          title: "Sync Complete",
          description: "NFT metadata is up to date.",
        });
      }
    } catch (error) {
      console.error('❌ Error triggering metadata sync:', error);
      toast({
        title: "Sync Error",
        description: "Failed to sync. Try manually from your profile.",
        variant: "destructive",
      });
    }
  };

  // Effect to trigger sync after successful mint
  useEffect(() => {
    // Only run if we have a successful transaction with receipt and new hash
    if (isSuccess && hash && receipt && address && hash !== lastSyncedHashRef.current) {
      console.log(`🎉 Mint successful! Hash: ${hash}`);
      
      // Mark this hash as synced to prevent duplicate calls
      lastSyncedHashRef.current = hash;
      
      // Parse Transfer events from receipt to get exact token IDs
      // ERC721 Transfer event: Transfer(address from, address to, uint256 tokenId)
      // Topic[0] = keccak256("Transfer(address,address,uint256)")
      const TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
      
      const mintedTokenIds: number[] = [];
      for (const log of receipt.logs) {
        // Check if this is a Transfer event from the collection contract
        if (
          log.address.toLowerCase() === collectionAddress.toLowerCase() &&
          log.topics[0] === TRANSFER_TOPIC &&
          log.topics[1] === '0x0000000000000000000000000000000000000000000000000000000000000000' // from = 0x0 (mint)
        ) {
          // Token ID is in topics[3] for indexed Transfer events
          const tokenIdHex = log.topics[3];
          const tokenId = parseInt(tokenIdHex, 16);
          mintedTokenIds.push(tokenId);
          console.log(`📦 Found minted token ID: ${tokenId}`);
        }
      }
      
      // Fallback: if no Transfer events found, use the old calculation
      if (mintedTokenIds.length === 0) {
        console.warn('⚠️ No Transfer events found in receipt, using fallback calculation');
        const startTokenId = totalMinted - quantity;
        for (let i = 0; i < quantity; i++) {
          mintedTokenIds.push(startTokenId + i);
        }
      }
      
      // Sync minted tokens (fast path - only syncs the new tokens)
      const syncTimeout = setTimeout(async () => {
        for (let i = 0; i < mintedTokenIds.length; i++) {
          const tokenId = mintedTokenIds[i];
          console.log(`🔄 Syncing minted token #${tokenId}`);
          syncMintedToken(tokenId);
          // Small delay between syncs for multiple mints
          if (mintedTokenIds.length > 1 && i < mintedTokenIds.length - 1) {
            await new Promise(resolve => setTimeout(resolve, 500));
          }
        }
      }, 2000); // 2 second delay to ensure blockchain state is updated
      
      // Increment mint count in database after successful mint
      incrementMintCount.mutate({
        collectionAddress,
        walletAddress: address,
        amount: quantity,
      }, {
        onSuccess: () => {
          refetchMintLimit();
        }
      });
      
      // Confirm LP purchase if this was an LP mint
      if (lpPurchaseStatus.state === 'awaiting-tx' && lpPurchaseStatus.transactionId) {
        console.log('🎫 Confirming LP purchase with tx hash:', hash);
        confirmPurchase(hash).then(async () => {
          refetchLPBalance();
          toast({
            title: "LP Mint Complete!",
            description: `Successfully spent ${totalLPCost} LP to mint ${quantity} NFT${quantity > 1 ? 's' : ''}!`,
          });
          
          // Get minter's user_id for activity recording
          const { data: minterData } = await supabase
            .from('users')
            .select('id')
            .ilike('wallet_address', address!)
            .single();
          
          // Record activity for minter (they minted with LP)
          if (minterData) {
            try {
              console.log('📦 LP Mint - mintedTokenIds array:', mintedTokenIds);
              console.log('📦 LP Mint - mintedTokenIds length:', mintedTokenIds.length);
              
              if (mintedTokenIds.length === 0) {
                console.warn('⚠️ LP Mint - No token IDs found! Recording activity without token_id');
                // Fallback: record without token_id (will show as null)
                recordActivity({
                  user_id: minterData.id,
                  activity_type: 'mint',
                  collection_address: collectionAddress,
                  transaction_hash: hash,
                  price: totalLPCost,
                  currency: 'LP',
                  nft_name: `${collectionName} (LP Mint)`,
                  from_address: address,
                });
              } else {
                // Record activity for each minted token
                for (const tokenId of mintedTokenIds) {
                  console.log('📦 LP Mint - Recording activity for token:', tokenId);
                  recordActivity({
                    user_id: minterData.id,
                    activity_type: 'mint',
                    collection_address: collectionAddress,
                    token_id: tokenId,
                    transaction_hash: hash,
                    price: Math.floor(totalLPCost / mintedTokenIds.length), // LP cost per NFT
                    currency: 'LP',
                    nft_name: `${collectionName} #${tokenId}`,
                    from_address: address,
                  });
                }
              }
              console.log('📢 Recorded LP mint activity for minter');
            } catch (err) {
              console.error('Failed to record minter activity:', err);
            }
          }
          
          // Award LP to collection owner
          if (collectionOwner && collectionOwner !== address?.toLowerCase()) {
            try {
              console.log(`💰 Awarding ${totalLPCost} LP to collection owner: ${collectionOwner}`);
              const awardResult = await awardLP({
                wallet_address: collectionOwner,
                amount: totalLPCost,
                reward_type: 'lp_mint_revenue',
                reward_card_id: `lp-mint-${collectionAddress}`,
                reward_card_title: `LP Mint Revenue: ${collectionName}`,
                claim_id: `lp-mint-${hash}-${uuidv4()}`,
              });
              
              if (awardResult.success) {
                console.log(`✅ LP awarded to collection owner: ${awardResult.amount_awarded} LP`);
                // Note: We don't record a 'sale' activity for LP revenue - the LP award itself is the record
              } else {
                console.warn(`⚠️ Failed to award LP to owner: ${awardResult.error}`);
              }
            } catch (err) {
              console.error('Failed to award LP to collection owner:', err);
            }
          }
        }).catch((err) => {
          console.error('Failed to confirm LP purchase:', err);
        });
      }
      
      // Reset quantity after successful mint
      setQuantity(1);
      
      // Cleanup timeout on unmount
      return () => clearTimeout(syncTimeout);
    }
  }, [isSuccess, hash, receipt, address, collectionAddress]);

  // Handle LP mint flow
  const handleLPMint = async () => {
    if (!address) {
      toast({
        title: "Wallet not connected",
        description: "Please connect your wallet to mint.",
        variant: "destructive",
      });
      return;
    }

    if (!discordId) {
      toast({
        title: "Discord Not Linked",
        description: "You must link your Discord account to mint with LP. Go to your profile settings.",
        variant: "destructive",
      });
      return;
    }

    if (!hasEnoughLP) {
      toast({
        title: "Insufficient LP",
        description: `You need ${totalLPCost} LP but only have ${userLPBalance} LP.`,
        variant: "destructive",
      });
      return;
    }

    // Check mint limit before proceeding
    if (mintLimitCheck && !mintLimitCheck.can_mint) {
      toast({
        title: "Mint Limit Reached",
        description: `You have already minted ${mintLimitCheck.minted} NFT${mintLimitCheck.minted !== 1 ? 's' : ''} from this collection (limit: ${mintLimitCheck.limit})`,
        variant: "destructive",
      });
      return;
    }

    try {
      // Step 1: Initiate LP purchase (no LP deducted yet, two-phase commit)
      toast({
        title: "Initiating LP Mint...",
        description: "Preparing your LP purchase...",
      });

      await startPurchase(collectionAddress, address, totalLPCost, collectionName);

      // Step 2: Trigger the blockchain mint (price is 0 for LP-enabled collections)
      toast({
        title: "Please confirm transaction",
        description: "Sign the mint transaction in your wallet",
      });

      mint({
        amount: quantity,
        collectionAddress
      });

    } catch (err: any) {
      console.error('LP mint failed:', err);
      toast({
        title: "LP Mint Failed",
        description: err.message || "Failed to initiate LP mint. Please try again.",
        variant: "destructive",
      });
    }
  };

  // Cancel LP purchase if transaction fails
  useEffect(() => {
    if (error && lpPurchaseStatus.state === 'awaiting-tx' && lpPurchaseStatus.transactionId) {
      console.log('❌ Transaction failed, cancelling LP purchase...');
      cancelPurchase('Transaction failed').then(() => {
        refetchLPBalance();
        toast({
          title: "LP Purchase Cancelled",
          description: "Your LP was not deducted since the transaction failed.",
        });
        resetLPPurchase();
      }).catch((err) => {
        console.error('Failed to cancel LP purchase:', err);
      });
    }
  }, [error, lpPurchaseStatus]);

  const handleMint = () => {
    // If LP minting is enabled, use LP flow
    if (lpMintingEnabled && !isOwner) {
      handleLPMint();
      return;
    }

    // Regular mint flow
    // Check mint limit before proceeding
    if (mintLimitCheck && !mintLimitCheck.can_mint) {
      toast({
        title: "Mint Limit Reached",
        description: `You have already minted ${mintLimitCheck.minted} NFT${mintLimitCheck.minted !== 1 ? 's' : ''} from this collection (limit: ${mintLimitCheck.limit})`,
        variant: "destructive",
      });
      return;
    }
    
    mint({
      amount: quantity,
      collectionAddress
    });
  };

  const mintPriceNum = parseFloat(mintPrice);
  const totalCost = (mintPriceNum * quantity);
  
  const remainingSupply = maxSupply - totalMinted;
  const mintProgress = maxSupply > 0 ? (totalMinted / maxSupply) * 100 : 0;

  const mintLimitReached = mintLimitCheck && !mintLimitCheck.can_mint;
  const remainingMints = mintLimitCheck?.limit ? mintLimitCheck.limit - (mintLimitCheck.minted || 0) : null;

  // Check mint schedule
  const mintNotStarted = mintStartDate ? isFuture(new Date(mintStartDate)) : false;
  const mintEnded = mintEndDate ? isPast(new Date(mintEndDate)) : false;
  
  // LP-specific requirements for non-owner LP minting
  const lpRequirementsMet = !lpMintingEnabled || isOwner || (hasDiscordLinked && hasEnoughLP);
  
  const canMint = mintEnabled && 
    (!whitelistEnabled || isWhitelisted) && 
    quantity <= remainingSupply &&
    quantity > 0 &&
    isConnected &&
    !mintLimitReached &&
    !mintNotStarted &&
    !mintEnded &&
    lpRequirementsMet;
  
  const isAnyLoading = isLoading || isLPLoading || lpPurchaseStatus.state === 'initiating' || lpPurchaseStatus.state === 'confirming';

  return (
    <Card className="border-border/50 bg-card/80 backdrop-blur-sm">
      <CardContent className="p-5 space-y-5">
        {/* Minted Progress - Optional, shown if showProgressBar is true */}
        {showProgressBar && (
          <div className="space-y-2">
            <div className="flex justify-between items-center text-sm">
              <span className="text-muted-foreground">Minted</span>
              <span className="font-semibold">{totalMinted} / {maxSupply}</span>
            </div>
            <Progress value={mintProgress} className="h-2" />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{remainingSupply.toLocaleString()} remaining</span>
              <span>{mintProgress.toFixed(1)}% complete</span>
            </div>
          </div>
        )}

        {/* Status Badges */}
        {(!mintEnabled || (whitelistEnabled && !isWhitelisted) || mintLimitReached || mintNotStarted || mintEnded) && (
          <div className="flex flex-wrap gap-2 justify-center">
            {!mintEnabled && (
              <Badge variant="destructive" className="text-sm px-4 py-1">
                Minting Disabled
              </Badge>
            )}
            {mintEnabled && mintNotStarted && (
              <Badge variant="secondary" className="text-sm px-4 py-1 bg-yellow-500/20 text-yellow-400 border-yellow-500/30">
                <Clock className="w-3 h-3 mr-1" />
                Mint Not Started Yet
              </Badge>
            )}
            {mintEnabled && mintEnded && (
              <Badge variant="destructive" className="text-sm px-4 py-1">
                <AlertCircle className="w-3 h-3 mr-1" />
                Mint Has Ended
              </Badge>
            )}
            {mintEnabled && !mintNotStarted && !mintEnded && whitelistEnabled && !isWhitelisted && (
              <Badge variant="destructive" className="text-sm px-4 py-1">
                <Lock className="w-3 h-3 mr-1" />
                Not Whitelisted
              </Badge>
            )}
            {mintEnabled && !mintNotStarted && !mintEnded && mintLimitReached && (
              <Badge variant="destructive" className="text-sm px-4 py-1">
                <AlertCircle className="w-3 h-3 mr-1" />
                Mint Limit Reached ({mintLimitCheck?.minted}/{mintLimitCheck?.limit})
              </Badge>
            )}
          </div>
        )}
        
        {/* Remaining mints notice */}
        {mintLimitCheck?.limit && !mintLimitReached && (
          <div className="text-center">
            <Badge variant="secondary" className="text-xs px-3 py-0.5 bg-muted/50">
              {remainingMints} mint{remainingMints !== 1 ? 's' : ''} remaining per wallet
            </Badge>
          </div>
        )}

        {/* LP Minting Info */}
        {lpMintingEnabled && !isOwner && (
          <div className="space-y-3">
            <Alert className="bg-lumio-primary/10 border-lumio-primary/30">
              <Zap className="h-4 w-4 text-lumio-primary" />
              <AlertDescription className="text-sm">
                <div className="flex items-center justify-between">
                  <span>This collection uses <strong>LP Minting</strong></span>
                  <Badge className="bg-lumio-primary/20 text-lumio-primary border-lumio-primary/30">
                    {lpCost} LP / mint
                  </Badge>
                </div>
              </AlertDescription>
            </Alert>
            
            {isConnected && (
              <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-lumio-primary" />
                  <span className="text-sm">Your LP Balance</span>
                </div>
                <div className="text-right">
                  <span className={cn(
                    "font-bold",
                    hasEnoughLP ? "text-lumio-primary" : "text-destructive"
                  )}>
                    {userLPBalance.toLocaleString()} LP
                  </span>
                  {!hasEnoughLP && (
                    <p className="text-xs text-destructive">Need {totalLPCost} LP</p>
                  )}
                </div>
              </div>
            )}
            
            {isConnected && !hasDiscordLinked && (
              <Alert variant="destructive" className="bg-destructive/10">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription className="text-sm">
                  <Link to={`/profile/${address}`} className="underline font-medium">
                    Link your Discord
                  </Link>
                  {" "}to mint with LP
                </AlertDescription>
              </Alert>
            )}
          </div>
        )}

        {/* Mint Fee Display - Show for regular mints, or platform fee for LP mints */}
        <div className="flex items-center justify-between py-2 border-b border-border/30">
          <span className="text-sm text-muted-foreground">
            {lpMintingEnabled && !isOwner ? "Platform Fee" : "Mint Fee"}
          </span>
          <span className="text-sm font-medium">{(50 * quantity)} G</span>
        </div>

        {/* Mint Button - Large and prominent */}
        <Button
          onClick={handleMint}
          disabled={!canMint || isAnyLoading}
          className={cn(
            "w-full h-14 text-lg font-bold rounded-xl transition-all",
            lpMintingEnabled && !isOwner && canMint && !isAnyLoading
              ? "bg-gradient-to-r from-lumio-primary to-lumio-secondary hover:opacity-90 text-white shadow-lg shadow-lumio-primary/25"
              : canMint && !isAnyLoading
              ? "bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg shadow-primary/25"
              : ""
          )}
          size="lg"
        >
          {!isConnected ? (
            "Connect Wallet to mint"
          ) : !mintEnabled ? (
            "Minting Currently Disabled"
          ) : mintNotStarted ? (
            "Mint Not Started Yet"
          ) : mintEnded ? (
            "Mint Has Ended"
          ) : whitelistEnabled && !isWhitelisted ? (
            "You're Not Whitelisted"
          ) : remainingSupply <= 0 ? (
            "Collection Sold Out"
          ) : lpMintingEnabled && !isOwner && !hasDiscordLinked ? (
            "Link Discord to Mint"
          ) : lpMintingEnabled && !isOwner && !hasEnoughLP ? (
            `Need ${totalLPCost} LP`
          ) : isAnyLoading || lpPurchaseStatus.state === 'awaiting-tx' ? (
            <span className="flex items-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin" />
              {lpPurchaseStatus.state === 'initiating' ? "Deducting LP..." :
               lpPurchaseStatus.state === 'awaiting-tx' ? "Confirm in wallet..." :
               lpPurchaseStatus.state === 'confirming' ? "Confirming..." :
               "Minting..."}
            </span>
          ) : lpMintingEnabled && !isOwner ? (
            <span className="flex items-center gap-2">
              <Zap className="w-5 h-5" />
              Mint with {totalLPCost} LP
            </span>
          ) : (
            "Mint"
          )}
        </Button>

        {/* Quantity Controls - Below mint button like Magic Eden */}
        {!isOGBadge && (
          <>
            <div className="flex items-center justify-center gap-4 pt-2">
              <Button
                variant="outline"
                size="icon"
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                disabled={quantity <= 1 || !canMint}
                className="w-12 h-12 rounded-xl text-xl font-bold"
              >
                <Minus className="w-5 h-5" />
              </Button>
              <div className="w-20 text-center">
                <Input
                  type="number"
                  min="1"
                  max={Math.min(10, remainingSupply)}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.min(Math.max(1, parseInt(e.target.value) || 1), Math.min(10, remainingSupply)))}
                  className="text-center text-2xl font-bold h-12 bg-transparent border-0 focus-visible:ring-0"
                  disabled={!canMint}
                />
              </div>
              <Button
                variant="outline"
                size="icon"
                onClick={() => setQuantity(Math.min(quantity + 1, remainingSupply, 10))}
                disabled={quantity >= Math.min(10, remainingSupply) || !canMint}
                className="w-12 h-12 rounded-xl text-xl font-bold"
              >
                <Plus className="w-5 h-5" />
              </Button>
            </div>
            <p className="text-xs text-center text-muted-foreground">Maximum 10 NFTs per transaction</p>
          </>
        )}

        {/* Discord not linked warning - subtle (only show for non-LP mints) */}
        {isConnected && hasDiscordLinked === false && !lpMintingEnabled && (
          <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground/70">
            <Info className="w-3 h-3" />
            <span>
              <Link to={`/profile/${address}`} className="underline hover:text-muted-foreground">
                Link Discord
              </Link>
              {" "}to earn LP from mints
            </span>
          </div>
        )}

        {/* Owner Mint Notice */}
        {isOwner && (
          <div className="bg-primary/10 border border-primary/20 rounded-xl p-4 text-center">
            <div className="flex items-center justify-center gap-2 mb-1">
              <CheckCircle2 className="w-4 h-4 text-primary" />
              <span className="font-bold text-primary">Owner Mint</span>
            </div>
            <p className="text-sm text-muted-foreground">
              Platform fee only - mint price stays in your contract! 🎉
            </p>
          </div>
        )}

        {/* Total Cost Summary - Show LP cost for LP minting, G cost for regular */}
        {!isOwner && lpMintingEnabled ? (
          <div className="flex items-center justify-between pt-3 border-t border-border/30">
            <span className="text-sm text-muted-foreground">Total Cost</span>
            <div className="text-right">
              <div className="font-bold text-xl bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
                {totalLPCost} LP + {50 * quantity} G
              </div>
              <div className="text-xs text-muted-foreground">
                {lpCost} LP × {quantity} + {50 * quantity} G platform fee
              </div>
            </div>
          </div>
        ) : !isOwner && mintPriceNum > 0 ? (
          <div className="flex items-center justify-between pt-3 border-t border-border/30">
            <span className="text-sm text-muted-foreground">Total Cost</span>
            <div className="text-right">
              <div className="font-bold text-xl text-primary">
                {(totalCost + (50 * quantity)).toFixed(2)} G
              </div>
              <div className="text-xs text-muted-foreground">
                {mintPriceNum} G × {quantity} + {50 * quantity} G fee
              </div>
            </div>
          </div>
        ) : null}

        {/* Success Message */}
        {isSuccess && hash && (
          <div className="bg-green-500/10 border border-green-500/20 rounded-xl p-4">
            <div className="flex items-center gap-2 text-green-500 mb-2">
              <CheckCircle2 className="w-5 h-5" />
              <span className="font-semibold">Successfully minted {quantity} NFT{quantity > 1 ? 's' : ''}!</span>
            </div>
            <a
              href={getTxUrl(hash)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-green-500/80 hover:text-green-500 text-sm flex items-center gap-1"
            >
              View transaction on explorer
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-xl">
            <p className="text-sm text-destructive font-medium">
              {error.message || "Minting failed. Please try again."}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
