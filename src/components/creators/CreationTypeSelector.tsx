import { useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useNFTCollectionFactory } from '@/hooks/useNFTCollectionFactory';
import { useSBTFactory } from '@/hooks/useSBTFactory';
import { useWallet } from '@/hooks/useWallet';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Plus, Coins, Award, Palette, Zap } from 'lucide-react';

export function CreationTypeSelector() {
  const { address, user } = useWallet();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState('nft');

  // Check if user is verified creator
  if (!user?.is_verified_creator) {
    return (
      <Card className="max-w-2xl mx-auto">
        <CardContent className="p-8 text-center">
          <Award className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
          <h2 className="text-2xl font-bold mb-2">Verification Required</h2>
          <p className="text-muted-foreground">
            You need to be a verified creator to access creation tools.
          </p>
        </CardContent>
      </Card>
    );
  }

  // NFT Collection Form
  const [nftForm, setNftForm] = useState({
    name: '',
    symbol: '',
    description: '',
    baseURI: '',
    royaltyFee: 500, // 5%
    royaltyReceiver: address || '',
    mintPrice: '0.1',
    maxSupply: 10000,
  });

  // SBT Form
  const [sbtForm, setSbtForm] = useState({
    name: '',
    symbol: '',
    description: '',
    burnable: false,
    revocable: false,
  });

  const {
    createCollection,
    isLoading: isCreatingNFT,
    isSuccess: nftSuccess,
    hash: nftHash
  } = useNFTCollectionFactory();

  const {
    createSBT,
    isLoading: isCreatingSBT,
    isSuccess: sbtSuccess,
    hash: sbtHash
  } = useSBTFactory();

  const handleCreateNFTCollection = async () => {
    if (!address) {
      toast({
        title: "Wallet not connected",
        description: "Please connect your wallet to create a collection",
        variant: "destructive",
      });
      return;
    }

    if (!nftForm.name || !nftForm.symbol) {
      toast({
        title: "Missing required fields",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }

    try {
      await createCollection({
        name: nftForm.name,
        symbol: nftForm.symbol,
        baseURI: nftForm.baseURI || `https://api.lumio.dev/metadata/${nftForm.symbol.toLowerCase()}/`,
        royaltyFee: nftForm.royaltyFee,
        royaltyReceiver: nftForm.royaltyReceiver || address,
        mintPrice: nftForm.mintPrice,
        maxSupply: nftForm.maxSupply,
      });
    } catch (error) {
      console.error('Error creating NFT collection:', error);
    }
  };

  const handleCreateSBT = async () => {
    if (!address) {
      toast({
        title: "Wallet not connected",
        description: "Please connect your wallet to create an SBT",
        variant: "destructive",
      });
      return;
    }

    if (!sbtForm.name || !sbtForm.symbol) {
      toast({
        title: "Missing required fields",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }

    try {
      await createSBT({
        name: sbtForm.name,
        symbol: sbtForm.symbol,
        burnable: sbtForm.burnable,
        revocable: sbtForm.revocable,
      });
    } catch (error) {
      console.error('Error creating SBT:', error);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="text-center space-y-4">
        <h1 className="text-3xl font-bold bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
          Create Your Collection
        </h1>
        <p className="text-muted-foreground max-w-2xl mx-auto">
          Choose between creating a traditional NFT collection or a Soulbound Token (SBT) collection
        </p>
      </div>

      {/* Creation Type Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-2 max-w-md mx-auto">
          <TabsTrigger value="nft" className="flex items-center gap-2">
            <Palette className="w-4 h-4" />
            NFT Collection
          </TabsTrigger>
          <TabsTrigger value="sbt" className="flex items-center gap-2">
            <Award className="w-4 h-4" />
            SBT Collection
          </TabsTrigger>
        </TabsList>

        {/* NFT Collection Tab */}
        <TabsContent value="nft" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Palette className="w-5 h-5 text-lumio-primary" />
                NFT Collection Details
              </CardTitle>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-lumio-primary border-lumio-primary">
                  <Coins className="w-3 h-3 mr-1" />
                  Platform Fee: 1000 G
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="nft-name">Collection Name *</Label>
                  <Input
                    id="nft-name"
                    placeholder="My Awesome Collection"
                    value={nftForm.name}
                    onChange={(e) => setNftForm({ ...nftForm, name: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="nft-symbol">Symbol *</Label>
                  <Input
                    id="nft-symbol"
                    placeholder="MAC"
                    value={nftForm.symbol}
                    onChange={(e) => setNftForm({ ...nftForm, symbol: e.target.value.toUpperCase() })}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="nft-description">Description</Label>
                <Textarea
                  id="nft-description"
                  placeholder="Describe your collection..."
                  value={nftForm.description}
                  onChange={(e) => setNftForm({ ...nftForm, description: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="mint-price">Mint Price (G)</Label>
                  <Input
                    id="mint-price"
                    type="number"
                    step="0.01"
                    placeholder="0.1"
                    value={nftForm.mintPrice}
                    onChange={(e) => setNftForm({ ...nftForm, mintPrice: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="max-supply">Max Supply</Label>
                  <Input
                    id="max-supply"
                    type="number"
                    placeholder="10000"
                    value={nftForm.maxSupply}
                    onChange={(e) => setNftForm({ ...nftForm, maxSupply: parseInt(e.target.value) || 0 })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="royalty-fee">Royalty Fee (%)</Label>
                  <Input
                    id="royalty-fee"
                    type="number"
                    min="0"
                    max="10"
                    step="0.1"
                    placeholder="5"
                    value={nftForm.royaltyFee / 100}
                    onChange={(e) => setNftForm({ ...nftForm, royaltyFee: parseFloat(e.target.value) * 100 })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="base-uri">Base URI (Optional)</Label>
                  <Input
                    id="base-uri"
                    placeholder="https://api.example.com/metadata/"
                    value={nftForm.baseURI}
                    onChange={(e) => setNftForm({ ...nftForm, baseURI: e.target.value })}
                  />
                </div>
              </div>

              <Separator />

              <Button 
                onClick={handleCreateNFTCollection}
                disabled={isCreatingNFT || !nftForm.name || !nftForm.symbol}
                className="w-full"
                size="lg"
              >
                {isCreatingNFT ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Creating Collection...
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4 mr-2" />
                    Create NFT Collection
                  </>
                )}
              </Button>

              {nftSuccess && nftHash && (
                <div className="p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
                  <p className="text-green-800 dark:text-green-200 text-sm">
                    ✅ Collection created successfully! Transaction hash: {nftHash}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* SBT Collection Tab */}
        <TabsContent value="sbt" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Award className="w-5 h-5 text-lumio-primary" />
                SBT Collection Details
              </CardTitle>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-lumio-primary border-lumio-primary">
                  <Coins className="w-3 h-3 mr-1" />
                  Platform Fee: 2500 G
                </Badge>
                <Badge variant="secondary">
                  <Zap className="w-3 h-3 mr-1" />
                  Soulbound
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="sbt-name">SBT Name *</Label>
                  <Input
                    id="sbt-name"
                    placeholder="Achievement Badge"
                    value={sbtForm.name}
                    onChange={(e) => setSbtForm({ ...sbtForm, name: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="sbt-symbol">Symbol *</Label>
                  <Input
                    id="sbt-symbol"
                    placeholder="ACH"
                    value={sbtForm.symbol}
                    onChange={(e) => setSbtForm({ ...sbtForm, symbol: e.target.value.toUpperCase() })}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="sbt-description">Description</Label>
                <Textarea
                  id="sbt-description"
                  placeholder="Describe your soulbound token collection..."
                  value={sbtForm.description}
                  onChange={(e) => setSbtForm({ ...sbtForm, description: e.target.value })}
                />
              </div>

              <div className="space-y-4">
                <h3 className="text-lg font-semibold">SBT Properties</h3>
                
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="space-y-1">
                    <Label>Burnable</Label>
                    <p className="text-sm text-muted-foreground">
                      Allow token holders to burn their SBTs
                    </p>
                  </div>
                  <Switch
                    checked={sbtForm.burnable}
                    onCheckedChange={(checked) => setSbtForm({ ...sbtForm, burnable: checked })}
                  />
                </div>

                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="space-y-1">
                    <Label>Revocable</Label>
                    <p className="text-sm text-muted-foreground">
                      Allow contract owner to revoke SBTs
                    </p>
                  </div>
                  <Switch
                    checked={sbtForm.revocable}
                    onCheckedChange={(checked) => setSbtForm({ ...sbtForm, revocable: checked })}
                  />
                </div>
              </div>

              <Separator />

              <Button 
                onClick={handleCreateSBT}
                disabled={isCreatingSBT || !sbtForm.name || !sbtForm.symbol}
                className="w-full"
                size="lg"
              >
                {isCreatingSBT ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Creating SBT...
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4 mr-2" />
                    Create SBT Collection
                  </>
                )}
              </Button>

              {sbtSuccess && sbtHash && (
                <div className="p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
                  <p className="text-green-800 dark:text-green-200 text-sm">
                    ✅ SBT created successfully! Transaction hash: {sbtHash}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}