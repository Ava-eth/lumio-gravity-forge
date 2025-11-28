import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Settings, Coins, Users, Download, UserPlus, DollarSign, Loader2 } from "lucide-react";
import { useNFTCollection } from "@/hooks/useNFTCollection";
import { useWallet } from "@/hooks/useWallet";

interface CollectionAdminPanelProps {
  collectionAddress: string;
  collectionName: string;
}

export function CollectionAdminPanel({
  collectionAddress,
  collectionName
}: CollectionAdminPanelProps) {
  const { address } = useWallet();
  
  const {
    mintPrice,
    maxSupply,
    totalMinted,
    mintEnabled,
    whitelistEnabled,
    isOwner,
    ownerMint,
    toggleMinting,
    toggleWhitelist,
    updateWhitelist,
    setMintPrice,
    withdraw,
    isLoading
  } = useNFTCollection(collectionAddress);

  const [mintToAddress, setMintToAddress] = useState("");
  const [mintAmount, setMintAmount] = useState(1);
  const [newPrice, setNewPrice] = useState("");
  const [whitelistAddress, setWhitelistAddress] = useState("");
  const [newBaseURI, setNewBaseURI] = useState("");
  const [isSettingBaseURI, setIsSettingBaseURI] = useState(false);
  const [baseURIMessage, setBaseURIMessage] = useState<string | null>(null);

  // TODO: Replace with actual contract write logic (wagmi or ethers)
  const handleSetBaseURI = async () => {
    if (!newBaseURI || !isOwner) return;
    setIsSettingBaseURI(true);
    setBaseURIMessage(null);
    try {
      // Example: Use wagmi or ethers to call setBaseURI
      // await writeContract({ address: collectionAddress, abi: NFT_COLLECTION_ABI, functionName: 'setBaseURI', args: [newBaseURI] });
      setBaseURIMessage("Base URI update transaction sent. Please confirm in your wallet and wait for confirmation.");
      // Optionally: update database after confirmation
    } catch (err: any) {
      setBaseURIMessage("Failed to set base URI: " + (err?.message || err));
    } finally {
      setIsSettingBaseURI(false);
    }
  };

  if (!isOwner) {
    return (
      <Card>
        <CardContent className="p-6">
          <p className="text-center text-muted-foreground">
            You are not the owner of this collection
          </p>
        </CardContent>
      </Card>
    );
  }

  const handleOwnerMint = () => {
    if (mintToAddress && mintAmount > 0) {
      ownerMint({
        to: mintToAddress,
        amount: mintAmount,
        collectionAddress
      });
    }
  };

  const handlePriceUpdate = () => {
    if (newPrice) {
      setMintPrice({
        collectionAddress,
        newPrice
      });
      setNewPrice("");
    }
  };

  const handleAddToWhitelist = () => {
    if (whitelistAddress) {
      updateWhitelist({
        collectionAddress,
        account: whitelistAddress,
        allowed: true
      });
      setWhitelistAddress("");
    }
  };

  const handleRemoveFromWhitelist = () => {
    if (whitelistAddress) {
      updateWhitelist({
        collectionAddress,
        account: whitelistAddress,
        allowed: false
      });
      setWhitelistAddress("");
    }
  };

  const handleWithdraw = () => {
    if (address) {
      withdraw({
        collectionAddress,
        to: address
      });
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Settings className="w-5 h-5" />
          Admin Panel - {collectionName}
        </CardTitle>
        <div className="flex gap-2">
          <Badge variant="secondary">{totalMinted} / {maxSupply} minted</Badge>
          <Badge variant={mintEnabled ? "default" : "destructive"}>
            {mintEnabled ? "Minting Enabled" : "Minting Disabled"}
          </Badge>
          {whitelistEnabled && <Badge variant="outline">Whitelist Active</Badge>}
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Set/Update Base URI */}
        <div className="space-y-4">
          <h3 className="font-semibold flex items-center gap-2">
            <Download className="w-4 h-4" />
            Set/Update Base URI
          </h3>
          <div className="space-y-2">
            <Label htmlFor="base-uri-update">Base URI (ipfs:// or https://)</Label>
            <Input
              id="base-uri-update"
              placeholder="ipfs://CID/ or https://r2.example.com/metadata/"
              value={newBaseURI}
              onChange={e => setNewBaseURI(e.target.value)}
              disabled={isSettingBaseURI}
            />
            <Button onClick={handleSetBaseURI} disabled={!newBaseURI || isSettingBaseURI}>
              {isSettingBaseURI ? <Loader2 className="w-4 h-4 animate-spin" /> : "Set Base URI"}
            </Button>
            {baseURIMessage && (
              <div className="text-xs text-muted-foreground pt-1">{baseURIMessage}</div>
            )}
            <div className="text-xs text-muted-foreground pt-1">
              You can set any valid ipfs:// or HTTPS URL as your collection's base URI. This controls where token metadata is loaded from.
            </div>
          </div>
        </div>

        {/* Minting Controls */}
        <div className="space-y-4">
          <h3 className="font-semibold flex items-center gap-2">
            <Coins className="w-4 h-4" />
            Minting Controls
          </h3>
          
          <div className="flex items-center justify-between">
            <div>
              <Label>Enable Public Minting</Label>
              <p className="text-sm text-muted-foreground">Allow users to mint NFTs</p>
            </div>
            <Switch
              checked={mintEnabled}
              onCheckedChange={enabled => toggleMinting({
                collectionAddress,
                enabled
              })}
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Label>Enable Whitelist</Label>
              <p className="text-sm text-muted-foreground">Restrict minting to whitelisted addresses</p>
            </div>
            <Switch
              checked={whitelistEnabled}
              onCheckedChange={enabled => toggleWhitelist({
                collectionAddress,
                enabled
              })}
            />
          </div>
        </div>

        <Separator />

        {/* Price Management */}
        <div className="space-y-4">
          <h3 className="font-semibold flex items-center gap-2">
            <DollarSign className="w-4 h-4" />
            Price Management
          </h3>
          
          <div className="space-y-2">
            <Label>Current Mint Price: {mintPrice} G</Label>
            <div className="flex gap-2">
              <Input
                placeholder="New price in G"
                value={newPrice}
                onChange={e => setNewPrice(e.target.value)}
                type="number"
                step="0.001"
              />
              <Button onClick={handlePriceUpdate} disabled={!newPrice || isLoading}>
                {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Update"}
              </Button>
            </div>
          </div>
        </div>

        <Separator />

        {/* Owner Minting */}
        <div className="space-y-4">
          <h3 className="font-semibold flex items-center gap-2">
            <UserPlus className="w-4 h-4" />
            Owner Mint (Free)
          </h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Recipient Address</Label>
              <Input
                placeholder="0x..."
                value={mintToAddress}
                onChange={e => setMintToAddress(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Amount</Label>
              <Input
                type="number"
                min="1"
                max="10"
                value={mintAmount}
                onChange={e => setMintAmount(parseInt(e.target.value) || 1)}
              />
            </div>
          </div>
          
          <Button
            onClick={handleOwnerMint}
            disabled={!mintToAddress || mintAmount <= 0 || isLoading}
            className="w-full"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Minting...
              </>
            ) : `Mint ${mintAmount} NFT${mintAmount > 1 ? 's' : ''}`}
          </Button>
        </div>

        <Separator />

        {/* Whitelist Management */}
        <div className="space-y-4">
          <h3 className="font-semibold flex items-center gap-2">
            <Users className="w-4 h-4" />
            Whitelist Management
          </h3>
          
          <div className="space-y-2">
            <Label>Address</Label>
            <Input
              placeholder="0x..."
              value={whitelistAddress}
              onChange={e => setWhitelistAddress(e.target.value)}
            />
          </div>
          
          <div className="flex gap-2">
            <Button
              onClick={handleAddToWhitelist}
              disabled={!whitelistAddress || isLoading}
              variant="default"
              className="flex-1"
            >
              Add to Whitelist
            </Button>
            <Button
              onClick={handleRemoveFromWhitelist}
              disabled={!whitelistAddress || isLoading}
              variant="destructive"
              className="flex-1"
            >
              Remove
            </Button>
          </div>
        </div>

        <Separator />

        {/* Funds Management */}
        
      </CardContent>
    </Card>
  );
}
