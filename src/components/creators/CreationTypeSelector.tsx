import { useEffect, useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { useNFTCollectionFactory } from '@/hooks/useNFTCollectionFactory';
import { useNFTCollectionFactoryV3 } from '@/hooks/useNFTCollectionFactoryV3';
import { useWallet } from '@/hooks/useWallet';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Plus, Award, Palette, ShieldCheck, Layers, Sparkles, Check } from 'lucide-react';
import { useUserData, useDeploymentRequirements } from '@/hooks/useUserData';
import { monadChain } from '@/config/chains';
import { cn } from '@/lib/utils';
export function CreationTypeSelector() {
  const {
    address,
    chain
  } = useWallet();
  const isMonad = chain?.id === monadChain.id;
  const currencySymbol = isMonad ? 'MON' : 'G';
  const {
    toast
  } = useToast();

  // Use unified user data hook with auto-refresh
  const {
    data: userData
  } = useUserData(address);
  const {
    canDeploy,
    requirements
  } = useDeploymentRequirements(userData);

  // Factory version selection: default to V3 on Monad, V2 elsewhere
  const [factoryVersion, setFactoryVersion] = useState<'V2' | 'V3'>(chain?.id === monadChain.id ? 'V3' : 'V2');

  // Unified Collection Form
  const [collectionForm, setCollectionForm] = useState({
    name: '',
    symbol: '',
    description: '',
    baseURI: '',
    royaltyFee: 500,
    royaltyReceiver: address || '',
    mintPrice: '0.1',
    maxSupply: 10000,
    isNonTransferable: false,
    // SBT toggle (immutable)
    mintEnabled: true,
    // Start with minting enabled
    whitelistEnabled: false // Whitelist mode
  });

  // V2 Factory Hook
  const {
    createCollection: createCollectionV2,
    isLoading: isCreatingV2,
    isSuccess: createSuccessV2,
    hash: createHashV2,
    totalFee: totalFeeV2
  } = useNFTCollectionFactory();

  // V3 Factory Hook (multi-phase)
  const {
    createCollection: createCollectionV3,
    isLoading: isCreatingV3,
    isSuccess: createSuccessV3,
    hash: createHashV3,
    deployedContractAddress: deployedAddressV3,
    totalFee: totalFeeV3
  } = useNFTCollectionFactoryV3();

  // Determine which factory's state to use
  const isCreating = factoryVersion === 'V3' ? isCreatingV3 : isCreatingV2;
  const createSuccess = factoryVersion === 'V3' ? createSuccessV3 : createSuccessV2;
  const createHash = factoryVersion === 'V3' ? createHashV3 : createHashV2;

  useEffect(() => {
    if (chain?.id === monadChain.id) {
      setFactoryVersion('V3');
    }
  }, [chain?.id]);

  const handleCreateCollection = async () => {
    if (!address) {
      toast({
        title: "Wallet not connected",
        description: "Please connect your wallet to create a collection",
        variant: "destructive"
      });
      return;
    }
    if (!collectionForm.name || !collectionForm.symbol) {
      toast({
        title: "Missing required fields",
        description: "Please fill in all required fields",
        variant: "destructive"
      });
      return;
    }
    try {
      if (factoryVersion === 'V3') {
        // V3: Multi-phase collection - mint price is set per-phase after deployment
        await createCollectionV3({
          name: collectionForm.name,
          symbol: collectionForm.symbol,
          baseURI: collectionForm.baseURI || 'ipfs://',
          royaltyFee: collectionForm.royaltyFee,
          royaltyRecipient: collectionForm.royaltyReceiver || address,
          maxSupply: collectionForm.maxSupply,
          transferable: !collectionForm.isNonTransferable
        });
        toast({
          title: "V3 Collection Created!",
          description: "Configure mint phases in your collection settings",
        });
      } else {
        // V2: Standard collection with single mint price
        await createCollectionV2({
          name: collectionForm.name,
          symbol: collectionForm.symbol,
          baseURI: collectionForm.baseURI || 'ipfs://',
          royaltyFee: collectionForm.royaltyFee,
          royaltyRecipient: collectionForm.royaltyReceiver || address,
          mintPrice: collectionForm.mintPrice,
          maxSupply: collectionForm.maxSupply,
          transferable: !collectionForm.isNonTransferable
        });
      }
    } catch (error) {
      console.error('Error creating collection:', error);
    }
  };
  if (!canDeploy) {
    return <Card className="max-w-2xl mx-auto">
        <CardContent className="p-8 text-center">
          <Award className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
          <h2 className="text-2xl font-bold mb-2">Complete Requirements to Deploy</h2>
          <p className="text-muted-foreground mb-4">
            To deploy collections, you need to:
          </p>
          <div className="text-left max-w-sm mx-auto space-y-2">
            <p className={requirements.profileComplete ? "text-green-500" : "text-muted-foreground"}>
              {requirements.profileComplete ? "✓" : "○"} Complete your profile (name, avatar, banner)
            </p>
            <p className={requirements.passportVerified ? "text-green-500" : "text-muted-foreground"}>
              {requirements.passportVerified ? "✓" : "○"} Verify your Galxe Passport
            </p>
          </div>
          <Button onClick={() => window.location.href = '/create'} className="mt-6">
            Complete Requirements
          </Button>
        </CardContent>
      </Card>;
  }
  return <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="text-center space-y-4">
        <h1 className="text-3xl font-bold bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
          Create Your Collection
        </h1>
        <p className="text-muted-foreground">
          {collectionForm.isNonTransferable ? "Creating a Soulbound Token (SBT) - Non-transferable NFTs" : "Creating a standard NFT Collection - Tradeable tokens"}
        </p>
      </div>

      {/* Factory Version Selection - Monad only supports V3 */}
      {isMonad ? (
        <Card className="border-primary ring-2 ring-primary/20">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg flex items-center gap-2">
                <Layers className="w-5 h-5" />
                Multi-Phase Collection
              </CardTitle>
              <Check className="w-5 h-5 text-primary" />
            </div>
            <CardDescription>OG, Whitelist, Public phases on Monad</CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <ul className="text-sm text-muted-foreground space-y-1">
              <li>• Multiple mint phases (OG, WL, Public)</li>
              <li>• Different prices per phase</li>
              <li>• Phase-specific allowlists</li>
              <li className="text-xs opacity-70">Deployment: {totalFeeV3} MON</li>
            </ul>
          </CardContent>
        </Card>
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card 
          className={cn(
            "cursor-pointer transition-all hover:border-primary/50",
            factoryVersion === 'V2' && "border-primary ring-2 ring-primary/20"
          )}
          onClick={() => setFactoryVersion('V2')}
        >
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg flex items-center gap-2">
                <Palette className="w-5 h-5" />
                Standard Collection
              </CardTitle>
              {factoryVersion === 'V2' && <Check className="w-5 h-5 text-primary" />}
            </div>
            <CardDescription>Single mint price for all users</CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <ul className="text-sm text-muted-foreground space-y-1">
              <li>• Fixed mint price</li>
              <li>• Simple whitelist toggle</li>
              <li>• Traditional minting</li>
              <li className="text-xs opacity-70">Deployment: {totalFeeV2} {currencySymbol}</li>
            </ul>
          </CardContent>
        </Card>

        <Card 
          className={cn(
            "cursor-pointer transition-all hover:border-primary/50 relative overflow-hidden",
            factoryVersion === 'V3' && "border-primary ring-2 ring-primary/20"
          )}
          onClick={() => setFactoryVersion('V3')}
        >
          <Badge className="absolute top-2 right-2 bg-gradient-to-r from-purple-500 to-pink-500">
            <Sparkles className="w-3 h-3 mr-1" />
            NEW
          </Badge>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg flex items-center gap-2">
                <Layers className="w-5 h-5" />
                Multi-Phase Collection
              </CardTitle>
              {factoryVersion === 'V3' && <Check className="w-5 h-5 text-primary" />}
            </div>
            <CardDescription>OG, Whitelist, Public phases</CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <ul className="text-sm text-muted-foreground space-y-1">
              <li>• Multiple mint phases (OG, WL, Public)</li>
              <li>• Different prices per phase</li>
              <li>• Phase-specific allowlists</li>
              <li className="text-xs opacity-70">Deployment: {totalFeeV3} {currencySymbol}</li>
            </ul>
          </CardContent>
        </Card>
      </div>
      )}

      {factoryVersion === 'V3' && (
        <Alert className="bg-purple-500/10 border-purple-500/30">
          <Layers className="h-4 w-4 text-purple-500" />
          <AlertDescription>
            <strong>V3 Multi-Phase:</strong> After deployment, configure mint phases (OG, Whitelist, Public) with different prices and allowlists in your collection settings.
          </AlertDescription>
        </Alert>
      )}

      {/* Unified Collection Form */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {collectionForm.isNonTransferable ? <>
                <Award className="w-5 h-5 text-lumio-primary" />
                Soulbound Token Collection
              </> : <>
                <Palette className="w-5 h-5 text-lumio-primary" />
                NFT Collection
              </>}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Collection Features Toggles */}
          <div className="space-y-3">
            <h3 className="text-lg font-semibold">Collection Features</h3>
            
            {/* Non-Transferable Toggle */}
            <div className="flex items-center justify-between p-4 rounded-lg bg-transparent">
              <div className="space-y-1 flex-1">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-orange-600 dark:text-orange-400" />
                  <Label className="text-base font-semibold">Non-Transferable (Soulbound)</Label>
                </div>
                <p className="text-sm text-muted-foreground">
                  When enabled, creates Soulbound Tokens (SBTs) that cannot be transferred after minting
                </p>
              </div>
              <Switch checked={collectionForm.isNonTransferable} onCheckedChange={checked => setCollectionForm({
              ...collectionForm,
              isNonTransferable: checked
            })} />
            </div>

            {/* Mint Enabled Toggle - V2 only */}
            {factoryVersion === 'V2' && (
            <div className="flex items-center justify-between p-4 bg-card/50 rounded-lg">
              <div className="space-y-1 flex-1">
                <div className="flex items-center gap-2">
                  <Plus className="w-5 h-5" />
                  <Label className="text-base font-semibold">Enable Minting</Label>
                </div>
                <p className="text-sm text-muted-foreground">
                  Allow users to mint NFTs immediately after deployment (can be toggled later)
                </p>
              </div>
              <Switch checked={collectionForm.mintEnabled} onCheckedChange={checked => setCollectionForm({
              ...collectionForm,
              mintEnabled: checked
            })} />
            </div>
            )}

            {/* Whitelist Toggle - V2 only */}
            {factoryVersion === 'V2' && (
            <div className="flex items-center justify-between p-4 bg-card/50 rounded-lg">
              <div className="space-y-1 flex-1">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5" />
                  <Label className="text-base font-semibold">Whitelist Only</Label>
                </div>
                <p className="text-sm text-muted-foreground">
                  Restrict minting to whitelisted addresses only (can be configured later)
                </p>
              </div>
              <Switch checked={collectionForm.whitelistEnabled} onCheckedChange={checked => setCollectionForm({
              ...collectionForm,
              whitelistEnabled: checked
            })} />
            </div>
            )}
          </div>

          {collectionForm.isNonTransferable && <Alert className="bg-transparent">
              <Award className="h-4 w-4 text-orange-600 dark:text-orange-400" />
              <AlertDescription>
                🏆 <strong>SBT Mode Active:</strong> Tokens will be bound to the recipient's wallet and cannot be traded or transferred. Perfect for achievements, credentials, and identity tokens.
              </AlertDescription>
            </Alert>}

          <Separator />

          {/* Basic Information */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label htmlFor="collection-name">Collection Name *</Label>
              <Input id="collection-name" placeholder={collectionForm.isNonTransferable ? "Achievement Badges" : "My Awesome Collection"} value={collectionForm.name} onChange={e => setCollectionForm({
              ...collectionForm,
              name: e.target.value
            })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="collection-symbol">Symbol *</Label>
              <Input id="collection-symbol" placeholder={collectionForm.isNonTransferable ? "ACH" : "MAC"} value={collectionForm.symbol} onChange={e => setCollectionForm({
              ...collectionForm,
              symbol: e.target.value.toUpperCase()
            })} />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="collection-description">Description</Label>
            <Textarea id="collection-description" placeholder={collectionForm.isNonTransferable ? "Describe your soulbound token collection..." : "Describe your collection..."} value={collectionForm.description} onChange={e => setCollectionForm({
            ...collectionForm,
            description: e.target.value
          })} />
          </div>

          {/* Supply and Pricing */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {factoryVersion === 'V2' && (
              <div className="space-y-2">
                <Label htmlFor="mint-price">Mint Price ({currencySymbol})</Label>
                <Input id="mint-price" type="number" step="0.01" placeholder="0.1" value={collectionForm.mintPrice} onChange={e => setCollectionForm({
                ...collectionForm,
                mintPrice: e.target.value
              })} />
              </div>
            )}
            {factoryVersion === 'V3' && (
              <div className="space-y-2">
                <Label className="text-muted-foreground">Mint Price</Label>
                <div className="text-sm text-muted-foreground p-2 bg-muted rounded-md">
                  Prices are set per-phase after deployment
                </div>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="max-supply">Max Supply</Label>
              <Input id="max-supply" type="number" placeholder="10000" value={collectionForm.maxSupply} onChange={e => setCollectionForm({
              ...collectionForm,
              maxSupply: parseInt(e.target.value) || 0
            })} />
            </div>
          </div>

          {/* Royalty Settings */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label htmlFor="royalty-fee">Royalty Fee (%)</Label>
              <Input id="royalty-fee" type="number" min="0" max="10" step="0.1" placeholder="5" value={collectionForm.royaltyFee / 100} onChange={e => setCollectionForm({
              ...collectionForm,
              royaltyFee: parseFloat(e.target.value) * 100
            })} disabled={collectionForm.isNonTransferable} />
              {collectionForm.isNonTransferable && <p className="text-xs text-muted-foreground">Royalties not applicable for non-transferable tokens</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="base-uri">Base URI (Optional)</Label>
              <Input id="base-uri" placeholder="https://api.example.com/metadata/" value={collectionForm.baseURI} onChange={e => setCollectionForm({
              ...collectionForm,
              baseURI: e.target.value
            })} />
            </div>
          </div>

          <Separator />

          <Button onClick={handleCreateCollection} disabled={isCreating || !collectionForm.name || !collectionForm.symbol} className="w-full" size="lg">
            {isCreating ? <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Creating {collectionForm.isNonTransferable ? 'SBT' : 'NFT'} Collection...
              </> : <>
                <Plus className="w-4 h-4 mr-2" />
                Create {collectionForm.isNonTransferable ? 'SBT' : 'NFT'} Collection
              </>}
          </Button>

          {createSuccess && createHash && <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
              <p className="text-green-800 dark:text-green-200 text-sm">
                ✅ {collectionForm.isNonTransferable ? 'SBT' : 'NFT'} Collection created successfully! Transaction hash: {createHash}
              </p>
            </div>}
        </CardContent>
      </Card>
    </div>;
}