import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Coins, Loader2, Users, Lock, ExternalLink, Sparkles } from "lucide-react";
import { useNFTCollection } from "@/hooks/useNFTCollection";
import { useWallet } from "@/hooks/useWallet";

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
  
  const {
    mintPrice,
    maxSupply,
    totalMinted,
    mintEnabled,
    whitelistEnabled,
    isWhitelisted,
    mint,
    isLoading,
    isSuccess,
    hash,
    error
  } = useNFTCollection(collectionAddress);

  const handleMint = () => {
    mint({
      amount: quantity,
      collectionAddress
    });
  };

  const totalCost = (parseFloat(mintPrice) * quantity).toFixed(4);
  const platformFee = (50 * quantity).toFixed(0);
  const totalWithPlatformFee = (parseFloat(totalCost) + parseFloat(platformFee)).toFixed(4);
  const remainingSupply = maxSupply - totalMinted;
  const mintProgress = maxSupply > 0 ? (totalMinted / maxSupply) * 100 : 0;

  const canMint = mintEnabled && 
    (!whitelistEnabled || isWhitelisted) && 
    quantity <= remainingSupply &&
    isConnected;

  return (
    <Card className="border-primary/20 shadow-lg">
      <CardContent className="p-8 space-y-6">
        {/* Collection Header */}
        <div className="text-center space-y-2">
          <div className="flex items-center justify-center gap-2 mb-2">
            <Sparkles className="w-5 h-5 text-primary" />
            <h2 className="text-2xl font-bold">{collectionName}</h2>
          </div>
          <Badge variant="secondary" className="text-sm">{collectionSymbol}</Badge>
          {description && (
            <p className="text-sm text-muted-foreground mt-2">{description}</p>
          )}
        </div>

        {/* Status Badges */}
        <div className="flex items-center justify-center gap-2 flex-wrap">
          {!mintEnabled && <Badge variant="destructive">Minting Disabled</Badge>}
          {whitelistEnabled && (
            <Badge variant={isWhitelisted ? "default" : "destructive"}>
              <Lock className="w-3 h-3 mr-1" />
              {isWhitelisted ? "Whitelisted" : "Not Whitelisted"}
            </Badge>
          )}
          {mintEnabled && <Badge className="bg-green-500">Live Minting</Badge>}
        </div>

        {/* Collection Stats */}
        <div className="space-y-3 bg-muted/50 p-4 rounded-lg">
          <div className="flex justify-between text-sm">
            <span className="font-medium">Minted</span>
            <span className="font-bold">{totalMinted} / {maxSupply}</span>
          </div>
          <Progress value={mintProgress} className="h-2" />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{remainingSupply} remaining</span>
            <span>{mintProgress.toFixed(1)}% complete</span>
          </div>
        </div>

        {/* Mint Controls */}
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="quantity" className="text-base font-semibold">Quantity</Label>
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="lg"
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                disabled={quantity <= 1}
                className="w-12 h-12"
              >
                -
              </Button>
              <Input
                id="quantity"
                type="number"
                min="1"
                max={Math.min(10, remainingSupply)}
                value={quantity}
                onChange={(e) => setQuantity(Math.min(Math.max(1, parseInt(e.target.value) || 1), remainingSupply))}
                className="text-center text-lg font-bold h-12"
              />
              <Button
                variant="outline"
                size="lg"
                onClick={() => setQuantity(Math.min(quantity + 1, remainingSupply, 10))}
                disabled={quantity >= Math.min(10, remainingSupply)}
                className="w-12 h-12"
              >
                +
              </Button>
            </div>
            <p className="text-xs text-muted-foreground text-center">Maximum 10 NFTs per transaction</p>
          </div>

          {/* Cost Breakdown */}
          <div className="bg-gradient-to-br from-primary/10 to-primary/5 p-4 rounded-lg border border-primary/20">
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Mint Price</span>
                <span className="font-medium">{totalCost} G</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Platform Fee</span>
                <span className="font-medium">{platformFee} G</span>
              </div>
              <div className="border-t border-primary/20 pt-3">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-lg">Total Cost</span>
                  <div className="text-right">
                    <div className="font-bold text-2xl text-primary">{totalWithPlatformFee} G</div>
                    <div className="text-xs text-muted-foreground">
                      {mintPrice} G × {quantity} + {platformFee} G fee
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Whitelist Notice */}
          {whitelistEnabled && (
            <div className={`p-4 rounded-lg border ${isWhitelisted ? 'bg-green-500/10 border-green-500/20' : 'bg-destructive/10 border-destructive/20'}`}>
              <div className="flex items-start gap-2">
                <Users className="w-5 h-5 mt-0.5" />
                <div>
                  <p className="text-sm font-medium">
                    {isWhitelisted ? "✓ You're Whitelisted" : "Whitelist Required"}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {isWhitelisted 
                      ? "You have access to mint from this collection" 
                      : "This collection requires whitelist access"}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Mint Button */}
          <Button
            onClick={handleMint}
            disabled={!canMint || isLoading || quantity <= 0}
            className="w-full h-14 text-lg font-semibold"
            size="lg"
          >
            {!isConnected ? (
              <>
                <Lock className="w-5 h-5 mr-2" />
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
                <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                Minting {quantity} NFT{quantity > 1 ? 's' : ''}...
              </>
            ) : (
              <>
                <Coins className="w-5 h-5 mr-2" />
                Mint {quantity} NFT{quantity > 1 ? 's' : ''} for {totalWithPlatformFee} G
              </>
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
        </div>
      </CardContent>
    </Card>
  );
}
