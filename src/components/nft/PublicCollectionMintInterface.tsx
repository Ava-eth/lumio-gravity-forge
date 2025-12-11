import { useState, useEffect, useRef } from "react";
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
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";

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
  const queryClient = useQueryClient();
  
  // Track the last synced transaction hash to prevent duplicate syncs
  const lastSyncedHashRef = useRef<string | null>(null);

  // Trigger full metadata sync via edge function (same as "Sync Metadata" button)
  const triggerMetadataSync = async () => {
    try {
      console.log(`🔄 Triggering metadata sync for collection: ${collectionAddress}`);
      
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
    // Only run if we have a successful transaction with a new hash
    if (isSuccess && hash && address && hash !== lastSyncedHashRef.current) {
      console.log(`🎉 Mint successful! Hash: ${hash}`);
      
      // Mark this hash as synced to prevent duplicate calls
      lastSyncedHashRef.current = hash;
      
      // Trigger full metadata sync via edge function
      // Add a 3-second delay to ensure blockchain state is fully updated
      const syncTimeout = setTimeout(() => {
        triggerMetadataSync();
      }, 3000);
      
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
      
      // Cleanup timeout on unmount
      return () => clearTimeout(syncTimeout);
    }
  }, [isSuccess, hash, address, collectionAddress]);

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
