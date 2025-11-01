import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";
import { Coins, Loader2, Users, Lock, Tag } from "lucide-react";
import { useNFTCollection } from "@/hooks/useNFTCollection";
import { useWallet } from "@/hooks/useWallet";

interface CollectionMintingInterfaceProps {
  collectionAddress: string;
  collectionName: string;
  collectionSymbol: string;
}

const NFT_CATEGORIES = [
  { id: 'live', label: 'LIVE', icon: '🔴' },
  { id: 'digital-art', label: 'Digital Art', icon: '🎨' },
  { id: 'photography', label: 'Photography', icon: '📷' },
  { id: '3d-art', label: '3D Art', icon: '🧊' },
  { id: 'abstract', label: 'Abstract', icon: '🎭' },
  { id: 'gaming', label: 'Gaming', icon: '🎮' },
  { id: 'music', label: 'Music', icon: '🎵' },
  { id: 'sbt', label: 'SBT', icon: '🏆' },
  { id: 'oats', label: 'OATS', icon: '🥇' }
];

export function CollectionMintingInterface({ 
  collectionAddress, 
  collectionName, 
  collectionSymbol 
}: CollectionMintingInterfaceProps) {
  const [quantity, setQuantity] = useState(1);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const { address, isConnected } = useWallet();
  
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
    error
  } = useNFTCollection(collectionAddress);

  const handleTagToggle = (tagId: string) => {
    setSelectedTags(prev => {
      if (prev.includes(tagId)) {
        return prev.filter(id => id !== tagId);
      } else if (prev.length < 3) {
        return [...prev, tagId];
      } else {
        return prev;
      }
    });
  };

  const handleMint = () => {
    if (selectedTags.length < 1 || selectedTags.length > 3) {
      // Add toast notification here if available
      return;
    }
    
    mint({
      amount: quantity,
      collectionAddress
    });
  };

  const totalCost = (parseFloat(mintPrice) * quantity).toFixed(4);
  const platformFee = (50 * quantity).toFixed(0); // 50G platform fee per NFT
  const totalWithPlatformFee = (parseFloat(totalCost) + parseFloat(platformFee)).toFixed(4);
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

          {/* Category Tags */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Tag className="w-4 h-4" />
                <Label>Category Tags *</Label>
              </div>
              <Badge variant={selectedTags.length >= 1 && selectedTags.length <= 3 ? "default" : "destructive"}>
                {selectedTags.length}/3 selected
              </Badge>
            </div>
            
            <div className="text-sm text-muted-foreground">
              Select 1-3 categories for your NFTs
            </div>
            
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {NFT_CATEGORIES.map((category) => (
                <div
                  key={category.id}
                  className={`relative cursor-pointer rounded-lg border p-2 transition-all text-sm ${
                    selectedTags.includes(category.id)
                      ? 'border-primary bg-primary/10'
                      : 'border-muted hover:border-muted-foreground/20'
                  } ${selectedTags.length >= 3 && !selectedTags.includes(category.id) ? 'opacity-50 cursor-not-allowed' : ''}`}
                  onClick={() => handleTagToggle(category.id)}
                >
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      checked={selectedTags.includes(category.id)}
                      disabled={selectedTags.length >= 3 && !selectedTags.includes(category.id)}
                      className="pointer-events-none h-3 w-3"
                    />
                    <span className="text-sm">{category.icon}</span>
                    <span className="text-xs font-medium">{category.label}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-muted p-3 rounded-lg">
            <div className="space-y-2">
              {isOwner ? (
                <>
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-bold">Owner Mint</span>
                    <Badge variant="default" className="bg-green-600">FREE</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground text-center">
                    You're the collection owner - mint for free! 🎉
                  </p>
                </>
              ) : (
                <>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">NFT Cost</span>
                    <span className="font-medium">{totalCost} G</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Platform Fee</span>
                    <span className="font-medium">{platformFee} G</span>
                  </div>
                  <div className="border-t pt-2">
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-bold">Total Cost</span>
                      <span className="font-bold text-lg">{totalWithPlatformFee} G</span>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground text-center">
                    {mintPrice} G per NFT + 50G platform fee each
                  </p>
                </>
              )}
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
            disabled={!canMint || isLoading || quantity <= 0 || selectedTags.length < 1 || selectedTags.length > 3}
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
            ) : selectedTags.length < 1 ? (
              "Select Category Tags"
            ) : selectedTags.length > 3 ? (
              "Too Many Tags Selected"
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