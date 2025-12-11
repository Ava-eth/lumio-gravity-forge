import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Loader2, Lock, ExternalLink, AlertCircle } from "lucide-react";
import { useNFTCollection } from "@/hooks/useNFTCollection";
import { useWallet } from "@/hooks/useWallet";
import { useCanWalletMint, useIncrementMintCount } from "@/hooks/useMintLimit";
import { useToast } from "@/hooks/use-toast";
import { usePublicClient } from "wagmi";
import { supabase } from "@/integrations/supabase/client";
import { NFT_COLLECTION_ABI } from "@/config/contracts";

interface PublicCollectionMintInterfaceProps {
  collectionAddress: string;
  collectionName: string;
  collectionSymbol: string;
  description?: string;
}

export function PublicCollectionMintInterface({ 
  collectionAddress, 
  collectionName, 
  collectionSymbol,
  description 
}: PublicCollectionMintInterfaceProps) {
  const [quantity, setQuantity] = useState(1);
  const { address, isConnected } = useWallet();
  const { toast } = useToast();
  const publicClient = usePublicClient();
  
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
    error
  } = useNFTCollection(collectionAddress);

  // Mint limit check
  const { data: mintLimitCheck, refetch: refetchMintLimit } = useCanWalletMint(
    collectionAddress,
    address || '',
    quantity
  );
  const incrementMintCount = useIncrementMintCount();

  // Sync minted NFT metadata to database
  const syncMintedNFTMetadata = async (txHash: string, minterAddress: string, mintQuantity: number) => {
    try {
      if (!publicClient) return;
      
      console.log(`🔄 Syncing metadata for ${mintQuantity} minted NFT(s)...`);
      
      // Get transaction receipt to find Transfer events (mint = transfer from 0x0)
      const receipt = await publicClient.getTransactionReceipt({ hash: txHash as `0x${string}` });
      
      // Parse Transfer events from the receipt
      // Transfer event topic: keccak256("Transfer(address,address,uint256)")
      const TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
      const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';
      
      const mintedTokenIds: number[] = [];
      
      for (const log of receipt.logs) {
        try {
          // Cast log to include topics property
          const logWithTopics = log as typeof log & { topics?: readonly string[] };
          
          // Check if this is a Transfer event from the collection contract
          if (
            log.address.toLowerCase() === collectionAddress.toLowerCase() && 
            logWithTopics.topics && 
            logWithTopics.topics.length >= 4 &&
            logWithTopics.topics[0] === TRANSFER_TOPIC
          ) {
            // topics[1] = from address (padded to 32 bytes)
            // topics[2] = to address (padded to 32 bytes)  
            // topics[3] = tokenId
            const fromAddress = '0x' + logWithTopics.topics[1].slice(26).toLowerCase();
            const toAddress = '0x' + logWithTopics.topics[2].slice(26).toLowerCase();
            
            // Check if this is a mint (from zero address) to our minter
            if (fromAddress === ZERO_ADDRESS && toAddress === minterAddress.toLowerCase()) {
              const tokenId = parseInt(logWithTopics.topics[3], 16);
              if (!isNaN(tokenId) && !mintedTokenIds.includes(tokenId)) {
                mintedTokenIds.push(tokenId);
                console.log(`   🎨 Found minted token ID: ${tokenId}`);
              }
            }
          }
        } catch (e) {
          // Skip logs that don't match
        }
      }
      
      // Fallback: If no events found, fetch fresh totalMinted and calculate
      if (mintedTokenIds.length === 0) {
        console.log('📝 Using totalMinted fallback to determine token IDs...');
        
        // Fetch fresh totalMinted from blockchain (not stale hook value)
        let currentTotal = totalMinted;
        try {
          // @ts-ignore - viem version type mismatch
          const freshTotalMinted = await publicClient.readContract({
            address: collectionAddress as `0x${string}`,
            abi: NFT_COLLECTION_ABI,
            functionName: 'totalMinted',
          } as any);
          currentTotal = Number(freshTotalMinted);
          console.log(`   📊 Fresh totalMinted from blockchain: ${currentTotal}`);
        } catch (e) {
          console.warn('   ⚠️ Could not fetch fresh totalMinted, using hook value:', totalMinted);
        }
        
        // Token IDs are 0-indexed, so if totalMinted is now X, the minted tokens are (X-mintQuantity) to (X-1)
        for (let i = 0; i < mintQuantity; i++) {
          mintedTokenIds.push(currentTotal - mintQuantity + i);
        }
      }
      
      console.log(`📋 Minted token IDs: ${mintedTokenIds.join(', ')}`);
      
      // Fetch and sync metadata for each minted token
      for (const tokenId of mintedTokenIds) {
        try {
          // Get tokenURI from blockchain
          let tokenURI = '';
          let metadata: any = {};

          
          try {
            // @ts-ignore - viem version type mismatch
            tokenURI = await publicClient.readContract({
              address: collectionAddress as `0x${string}`,
              abi: NFT_COLLECTION_ABI,
              functionName: 'tokenURI',
              args: [BigInt(tokenId)],
            } as any) as string;
            
            // Convert IPFS to HTTP gateway
            let fetchURI = tokenURI;
            if (tokenURI.startsWith('ipfs://')) {
              fetchURI = tokenURI.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/');
            }
            
            // Fetch metadata JSON
            const response = await fetch(fetchURI, { signal: AbortSignal.timeout(10000) });
            if (response.ok) {
              metadata = await response.json();
              console.log(`✅ Fetched metadata for token ${tokenId}:`, metadata.name);
            }
          } catch (e) {
            console.warn(`Could not fetch tokenURI for token ${tokenId}:`, e);
          }
          
          // Convert image URL if IPFS
          let imageUrl = metadata.image || '';
          if (imageUrl.startsWith('ipfs://')) {
            imageUrl = imageUrl.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/');
          }
          
          // Insert into nft_metadata
          const { error: upsertError } = await supabase
            .from('nft_metadata')
            .upsert({
              collection_address: collectionAddress.toLowerCase(),
              token_id: tokenId,
              owner_address: minterAddress.toLowerCase(),
              name: metadata.name || `${collectionName} #${tokenId}`,
              description: metadata.description || '',
              image_url: imageUrl || '',
              metadata_uri: tokenURI,
              attributes: metadata.attributes || [],
              is_listed: false,
              last_synced_at: new Date().toISOString(),
              chain_id: 1625,
            }, {
              onConflict: 'collection_address,token_id',
            });
          
          if (upsertError) {
            console.error(`❌ Error syncing token ${tokenId}:`, upsertError);
          } else {
            console.log(`✅ Synced token ${tokenId} to database`);
          }
        } catch (tokenError) {
          console.error(`Error processing token ${tokenId}:`, tokenError);
        }
      }
      
      // Update total_minted in user_contracts
      const { error: updateError } = await supabase
        .from('user_contracts')
        .update({ 
          total_minted: totalMinted,
          updated_at: new Date().toISOString()
        })
        .eq('contract_address', collectionAddress.toLowerCase());
      
      if (updateError) {
        console.error('Error updating total_minted:', updateError);
      }
      
      console.log(`✅ Metadata sync complete for ${mintedTokenIds.length} NFT(s)`);
      
    } catch (error) {
      console.error('Error syncing minted NFT metadata:', error);
    }
  };

  useEffect(() => {
    if (isSuccess && hash && address) {
      // Sync metadata for the minted NFTs
      syncMintedNFTMetadata(hash, address, quantity);
      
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
      // Reset quantity after successful mint
      setQuantity(1);
    }
  }, [isSuccess, hash]);

  const handleMint = () => {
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
  
  const canMint = mintEnabled && 
    (!whitelistEnabled || isWhitelisted) && 
    quantity <= remainingSupply &&
    quantity > 0 &&
    isConnected &&
    !mintLimitReached;

  return (
    <Card className="border-border/50 bg-card">
      <CardContent className="p-6 space-y-6">
        {/* Description */}
        {description && (
          <p className="text-sm text-center text-muted-foreground">{description}</p>
        )}

        {/* Status Badge */}
        <div className="flex flex-col items-center gap-2">
          {!mintEnabled ? (
            <Badge variant="destructive" className="text-sm px-4 py-1">
              Minting Disabled
            </Badge>
          ) : whitelistEnabled && !isWhitelisted ? (
            <Badge variant="destructive" className="text-sm px-4 py-1">
              <Lock className="w-3 h-3 mr-1" />
              Not Whitelisted
            </Badge>
          ) : mintLimitReached ? (
            <Badge variant="destructive" className="text-sm px-4 py-1">
              <AlertCircle className="w-3 h-3 mr-1" />
              Mint Limit Reached ({mintLimitCheck?.minted}/{mintLimitCheck?.limit})
            </Badge>
          ) : null}
          
          {/* Show remaining mints if there's a limit */}
          {mintLimitCheck?.limit && !mintLimitReached && (
            <Badge variant="secondary" className="text-xs px-3 py-0.5">
              {remainingMints} mint{remainingMints !== 1 ? 's' : ''} remaining per wallet
            </Badge>
          )}
        </div>

        {/* Minted Progress */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-sm font-medium text-foreground">Minted</span>
            <span className="text-sm font-bold">{totalMinted} / {maxSupply}</span>
          </div>
          <Progress value={mintProgress} className="h-2.5" />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{remainingSupply.toLocaleString()} remaining</span>
            <span>{mintProgress.toFixed(1)}% complete</span>
          </div>
        </div>

        {/* Quantity Controls */}
        <div className="space-y-3">
          <Label htmlFor="quantity" className="text-sm font-medium text-foreground">Quantity</Label>
          <div className="flex items-center justify-between gap-4">
            <Button
              variant="outline"
              size="lg"
              onClick={() => setQuantity(Math.max(1, quantity - 1))}
              disabled={quantity <= 1 || !canMint}
              className="flex-shrink-0 w-16 h-14 text-xl font-bold"
            >
              -
            </Button>
            <Input
              id="quantity"
              type="number"
              min="1"
              max={Math.min(10, remainingSupply)}
              value={quantity}
              onChange={(e) => setQuantity(Math.min(Math.max(1, parseInt(e.target.value) || 1), Math.min(10, remainingSupply)))}
              className="text-center text-2xl font-bold h-14 bg-background"
              disabled={!canMint}
            />
            <Button
              variant="outline"
              size="lg"
              onClick={() => setQuantity(Math.min(quantity + 1, remainingSupply, 10))}
              disabled={quantity >= Math.min(10, remainingSupply) || !canMint}
              className="flex-shrink-0 w-16 h-14 text-xl font-bold"
            >
              +
            </Button>
          </div>
          <p className="text-xs text-center text-muted-foreground">Maximum 10 NFTs per transaction</p>
        </div>

        {/* Cost Breakdown */}
        <div className="space-y-3 py-4">
          {isOwner ? (
            <div className="bg-primary/10 border-2 border-primary rounded-lg p-4">
              <div className="flex justify-between items-center">
                <span className="font-bold text-xl text-foreground">Owner Mint</span>
                <Badge variant="default" className="bg-primary text-primary-foreground text-lg px-4 py-1">
                  {(50 * quantity)} G
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground text-center mt-2">
                Platform fee only - mint price stays in your contract! 🎉
              </p>
              <div className="text-xs text-muted-foreground text-center mt-1">
                (Sends {(totalCost + (50 * quantity)).toFixed(2)} G, withdraw mint price later)
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">Mint Price</span>
                  <span className="font-semibold">{(mintPriceNum * quantity).toFixed(4)} G</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">Platform Fee</span>
                  <span className="font-semibold">{(50 * quantity).toFixed(0)} G</span>
                </div>
              </div>
              <div className="border-t border-border pt-4">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-xl text-foreground">Total Cost</span>
                  <div className="text-right">
                    <div className="font-bold text-3xl text-primary">{(totalCost + (50 * quantity)).toFixed(4)} G</div>
                    <div className="text-xs text-muted-foreground mt-1">
                      {mintPriceNum.toFixed(4)} G × {quantity} + 50 G fee × {quantity}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Mint Button */}
        <Button
            onClick={handleMint}
            disabled={!canMint || isLoading}
            className="w-full h-16 text-lg font-semibold"
            size="lg"
          >
            {!isConnected ? (
              <>
                <Lock className="w-4 h-4 mr-2" />
                Connect Wallet to Mint
              </>
            ) : !mintEnabled ? (
              "Minting Currently Disabled"
            ) : whitelistEnabled && !isWhitelisted ? (
              "You're Not Whitelisted"
            ) : remainingSupply <= 0 ? (
              "Collection Sold Out"
            ) : isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Minting {quantity} NFT{quantity > 1 ? 's' : ''}...
              </>
            ) : isOwner ? (
              `Mint ${quantity} NFT${quantity > 1 ? 's' : ''} (${50 * quantity} G platform fee)`
            ) : (
              `Mint ${quantity} NFT${quantity > 1 ? 's' : ''} for ${(totalCost + (50 * quantity)).toFixed(4)} G`
            )}
        </Button>

        {/* Success Message */}
        {isSuccess && hash && (
            <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-4">
              <p className="text-green-600 dark:text-green-400 text-sm font-medium mb-2">
                ✅ Successfully minted {quantity} NFT{quantity > 1 ? 's' : ''}!
              </p>
              <a
                href={`https://explorer.gravity.xyz/tx/${hash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-green-600 dark:text-green-400 hover:underline text-xs flex items-center gap-1"
              >
                View transaction on explorer
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
        )}

        {/* Error Message */}
        {error && (
            <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg">
              <p className="text-sm text-destructive font-medium">
                {error.message || "Minting failed. Please try again."}
              </p>
            </div>
        )}
      </CardContent>
    </Card>
  );
}
