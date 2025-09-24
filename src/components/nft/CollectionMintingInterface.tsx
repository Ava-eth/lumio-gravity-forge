import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Coins, Loader2, Users, Lock } from "lucide-react";
import { useNFTCollection } from "@/hooks/useNFTCollection";
import { useWallet } from "@/hooks/useWallet";

interface CollectionMintingInterfaceProps {
  collectionAddress: string;
  collectionName: string;
  collectionSymbol: string;
}

export function CollectionMintingInterface({ 
  collectionAddress, 
  collectionName, 
  collectionSymbol 
}: CollectionMintingInterfaceProps) {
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
    error
  } = useNFTCollection(collectionAddress);

  const handleMint = () => {
    mint({
      amount: quantity,
      collectionAddress
    });
  };

  const totalCost = (parseFloat(mintPrice) * quantity).toFixed(4);
  const remainingSupply = maxSupply - totalMinted;
  const mintProgress = maxSupply > 0 ? (totalMinted / maxSupply) * 100 : 0;

  const canMint = mintEnabled && 
    (!whitelistEnabled || isWhitelisted) && 
    quantity <= remainingSupply &&
    isConnected;

  return (
    <Card className="w-full max-w-md mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Coins className="w-5 h-5" />
          Mint {collectionName}
        </CardTitle>
        <div className="flex items-center gap-2">
          <Badge variant="secondary">{collectionSymbol}</Badge>
          {!mintEnabled && <Badge variant="destructive">Minting Disabled</Badge>}
          {whitelistEnabled && (
            <Badge variant={isWhitelisted ? "default" : "destructive"}>
              <Lock className="w-3 h-3 mr-1" />
              Whitelist
            </Badge>
          )}
        </div>
      </CardHeader>
      
      <CardContent className="space-y-6">
        {/* Collection Stats */}
        <div className="space-y-3">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Minted</span>
            <span className="font-medium">{totalMinted} / {maxSupply}</span>
          </div>
          <Progress value={mintProgress} className="h-2" />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{remainingSupply} remaining</span>
            <span>{mintProgress.toFixed(1)}% minted</span>
          </div>
        </div>

        {/* Mint Controls */}
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="quantity">Quantity</Label>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                disabled={quantity <= 1}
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
                className="text-center"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => setQuantity(Math.min(quantity + 1, remainingSupply, 10))}
                disabled={quantity >= Math.min(10, remainingSupply)}
              >
                +
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">Max 10 per transaction</p>
          </div>

          <div className="bg-muted p-3 rounded-lg">
            <div className="flex justify-between items-center">
              <span className="text-sm font-medium">Total Cost</span>
              <div className="text-right">
                <p className="font-bold">{totalCost} G</p>
                <p className="text-xs text-muted-foreground">{mintPrice} G each</p>
              </div>
            </div>
          </div>

          {/* Whitelist Status */}
          {whitelistEnabled && (
            <div className="bg-muted p-3 rounded-lg">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4" />
                <span className="text-sm font-medium">Whitelist Status</span>
              </div>
              <p className="text-sm text-muted-foreground mt-1">
                {isWhitelisted 
                  ? "✓ You are whitelisted and can mint" 
                  : "✗ You are not on the whitelist"}
              </p>
            </div>
          )}

          {/* Mint Button */}
          <Button
            onClick={handleMint}
            disabled={!canMint || isLoading || quantity <= 0}
            className="w-full"
            size="lg"
          >
            {!isConnected ? (
              "Connect Wallet"
            ) : !mintEnabled ? (
              "Minting Disabled"
            ) : whitelistEnabled && !isWhitelisted ? (
              "Not Whitelisted"
            ) : remainingSupply <= 0 ? (
              "Sold Out"
            ) : isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Minting...
              </>
            ) : (
              `Mint ${quantity} NFT${quantity > 1 ? 's' : ''}`
            )}
          </Button>

          {error && (
            <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
              <p className="text-sm text-destructive">
                {error.message || "Minting failed"}
              </p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}