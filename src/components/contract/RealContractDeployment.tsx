import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Rocket, Loader2, CheckCircle, ExternalLink, Wallet, Settings, AlertTriangle, Layers, Sparkles } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useWallet } from "@/hooks/useWallet";
import { useWriteContract, useWaitForTransactionReceipt, useSwitchChain } from 'wagmi';
import { parseEther } from 'viem';
import { supabase } from "@/integrations/supabase/client";
import { useReadContract } from 'wagmi';

import { useActivity } from "@/hooks/useActivity";
import { gravityChain, monadChain, isSupportedChain } from "@/config/chains";
import { useGalxePassportCheck } from "@/hooks/useGalxePassportCheck";
import { useQueryClient } from '@tanstack/react-query';
import { useUserData, useDeploymentRequirements } from "@/hooks/useUserData";

type FactoryVersion = 'V2' | 'V3';

interface ContractData {
  name: string;
  symbol: string;
  description: string;
  baseURI: string;
  maxSupply: string;
  mintPrice: string;
  royaltyFee: string;
  // Collection features
  enablePublicMinting: boolean;
  enableWhitelist: boolean;
  enableOwnerMinting: boolean;
  enablePriceUpdates: boolean;
  enableWithdrawals: boolean;
  isSoulbound: boolean; // V2: Non-transferable (SBT) toggle
}

import { NFT_COLLECTION_FACTORY_CONFIG, NFT_COLLECTION_FACTORY_V3_CONFIG } from "@/config/contracts";
import { useNFTCollectionFactory } from "@/hooks/useNFTCollectionFactory";
import { useNFTCollectionFactoryV3 } from "@/hooks/useNFTCollectionFactoryV3";

export function RealContractDeployment() {
  const { recordActivity } = useActivity();
  const { toast } = useToast();
  const { address, isConnected, chain } = useWallet();
  const { switchChain } = useSwitchChain();
  const queryClient = useQueryClient();

  // Factory version selection - V3 offers multi-phase minting; Monad only supports V3
  const isMonad = chain?.id === monadChain.id;
  const [factoryVersion, setFactoryVersion] = useState<FactoryVersion>(isMonad ? 'V3' : 'V2');

  // Auto-switch to V3 when on Monad
  useEffect(() => {
    if (isMonad) setFactoryVersion('V3');
  }, [isMonad]);

  // Use unified user data hook with auto-refresh
  const { data: userData } = useUserData(address);
  const { canDeploy, requirements } = useDeploymentRequirements(userData);

  // Check Galxe Passport status
  const { data: passportData } = useGalxePassportCheck(address);

  const [contractData, setContractData] = useState<ContractData>({
    name: "",
    symbol: "",
    description: "",
    baseURI: "ipfs://", // Pinata handles IPFS metadata automatically
    maxSupply: "10000",
    mintPrice: "0.01",
    royaltyFee: "5",
    // Default feature settings
    enablePublicMinting: true,
    enableWhitelist: false,
    enableOwnerMinting: true,
    enablePriceUpdates: true,
    enableWithdrawals: true,
    isSoulbound: false // V2: Default to transferable NFTs
  });

  const {
    createCollection,
    deploymentFee,
    collectionFee,
    totalFee,
    hash,
    isPending: isDeploying,
    isConfirming,
    isSuccess: isConfirmed,
    deployedContractAddress,
    error: deployError
  } = useNFTCollectionFactory();

  // V3 Factory hook for multi-phase minting
  const {
    createCollection: createCollectionV3,
    deploymentFee: deploymentFeeV3,
    collectionFee: collectionFeeV3,
    totalFee: totalFeeV3,
    hash: hashV3,
    isPending: isDeployingV3,
    isConfirming: isConfirmingV3,
    isSuccess: isConfirmedV3,
    deployedContractAddress: deployedContractAddressV3,
    error: deployErrorV3
  } = useNFTCollectionFactoryV3();

  // Unified state based on selected factory version
  const currentHash = factoryVersion === 'V3' ? hashV3 : hash;
  const currentIsDeploying = factoryVersion === 'V3' ? isDeployingV3 : isDeploying;
  const currentIsConfirming = factoryVersion === 'V3' ? isConfirmingV3 : isConfirming;
  const currentIsConfirmed = factoryVersion === 'V3' ? isConfirmedV3 : isConfirmed;
  const currentDeployedAddress = factoryVersion === 'V3' ? deployedContractAddressV3 : deployedContractAddress;
  const currentDeployError = factoryVersion === 'V3' ? deployErrorV3 : deployError;
  const currentTotalFee = factoryVersion === 'V3' ? totalFeeV3 : totalFee;
  const currentDeploymentFee = factoryVersion === 'V3' ? deploymentFeeV3 : deploymentFee;
  const currentCollectionFee = factoryVersion === 'V3' ? collectionFeeV3 : collectionFee;

  // Fetch all deployed collections from Factory contract
  const { data: deployedCollections, refetch } = useReadContract({
    ...NFT_COLLECTION_FACTORY_CONFIG,
    functionName: 'getDeployedCollections'
  });

  // Read treasury address from factory contract
  const { data: treasuryAddress } = useReadContract({
    ...NFT_COLLECTION_FACTORY_CONFIG,
    functionName: 'treasury'
  });

  const handleInputChange = (field: keyof ContractData, value: string | boolean) => {
    setContractData((prev) => ({
      ...prev,
      [field]: value
    }));
  };

  const deployContract = async () => {
    if (!isConnected || !address) {
      toast({
        title: "Wallet not connected",
        description: "Please connect your wallet to deploy a contract",
        variant: "destructive"
      });
      return;
    }

    // Profile/Passport are no longer hard requirements; unverified deployments
    // are allowed but the resulting collection won't be marked as verified.


    // Check if user is on a supported network (Gravity or Monad)
    const isOnSupportedChain = chain?.id === gravityChain.id || chain?.id === monadChain.id;
    if (!isOnSupportedChain) {
      const targetChain = gravityChain; // Default to Gravity for unsupported chains
      toast({
        title: `Switching to ${targetChain.name}`,
        description: "Please approve the network switch in your wallet"
      });

      try {
        await switchChain({ chainId: targetChain.id });
        toast({
          title: "Network Switched",
          description: `You're now on ${targetChain.name}. Click Deploy again to continue.`
        });
        return;
      } catch (error) {
        console.error('Failed to switch network:', error);
        toast({
          title: "Network Switch Failed",
          description: "Please manually switch to Gravity or Monad network in your wallet",
          variant: "destructive"
        });
        return;
      }
    }

    // Validate inputs
    if (!contractData.name || !contractData.symbol) {
      toast({
        title: "Missing information",
        description: "Please fill in collection name and symbol",
        variant: "destructive"
      });
      return;
    }

    try {
      console.log('Deploying with fees:', {
        factoryVersion,
        deploymentFee: currentDeploymentFee,
        collectionFee: currentCollectionFee,
        totalFee: currentTotalFee
      });

      // Show deployment confirmation toast with actual fees
      const cs = chain?.id === 8453 ? 'ETH' : chain?.id === monadChain.id ? 'MON' : 'G';
      toast({
        title: `⚙️ ${factoryVersion} Contract Deployment Started`,
        description: `Deploying "${contractData.name}" - Fee: ${currentTotalFee}${cs} (${currentDeploymentFee}${cs} + ${currentCollectionFee}${cs}). Confirm in your wallet.`
      });

      console.log('Deploying collection with params:', {
        factoryVersion,
        name: contractData.name,
        symbol: contractData.symbol,
        baseURI: contractData.baseURI,
        royaltyFee: parseInt(contractData.royaltyFee) * 100,
        royaltyRecipient: address,
        mintPrice: factoryVersion === 'V2' ? contractData.mintPrice : 'N/A (multi-phase)',
        maxSupply: parseInt(contractData.maxSupply),
        totalFee: currentTotalFee
      });

      if (factoryVersion === 'V3') {
        // V3: Multi-phase minting - no initial mint price
        await createCollectionV3({
          name: contractData.name,
          symbol: contractData.symbol,
          baseURI: contractData.baseURI,
          royaltyFee: parseInt(contractData.royaltyFee) * 100, // Convert to basis points
          royaltyRecipient: address,
          maxSupply: parseInt(contractData.maxSupply),
          transferable: !contractData.isSoulbound
        });
      } else {
        // V2: Simple single mint price
        await createCollection({
          name: contractData.name,
          symbol: contractData.symbol,
          baseURI: contractData.baseURI,
          royaltyFee: parseInt(contractData.royaltyFee) * 100, // Convert to basis points
          royaltyRecipient: address,
          mintPrice: contractData.mintPrice,
          maxSupply: parseInt(contractData.maxSupply),
          transferable: !contractData.isSoulbound // V2: Pass transferable flag (inverted from isSoulbound)
        });
      }
    } catch (error: any) {
      console.error('Contract deployment error:', error);

      // Provide specific error messages for better UX
      let errorMessage = "Contract deployment failed";
      if (error?.message?.includes("User rejected")) {
        errorMessage = "Transaction was rejected. Please try again.";
      } else if (error?.message?.includes("insufficient funds")) {
        errorMessage = `Insufficient G tokens. You need ${currentTotalFee}G + gas fees.`;
      } else if (error?.message?.includes("network")) {
        errorMessage = "Network issue. Please check your connection to Gravity chain.";
      } else if (error?.message?.includes("Unknown transaction")) {
        errorMessage = "Wallet compatibility issue. Try using a different wallet or refresh the page.";
      }

      toast({
        title: "Deployment Failed",
        description: errorMessage,
        variant: "destructive"
      });
    }
  };

  // Handle successful deployment - save to database
  const handleDeploymentSuccess = async () => {
    if (!currentHash || !currentIsConfirmed || !currentDeployedAddress) return;

    try {
      console.log('💾 Saving deployed contract to database...');
      console.log('Factory Version:', factoryVersion);
      console.log('Contract Address:', currentDeployedAddress);
      console.log('Transaction Hash:', currentHash);

      // Check if contract already saved to avoid duplicates
      const { data: existing } = await supabase.
      from('user_contracts').
      select('id').
      eq('contract_address', currentDeployedAddress.toLowerCase()).
      maybeSingle();

      if (existing) {
        console.log('✓ Contract already saved to database');
        return;
      }

      // Get user UUID from wallet address (case-insensitive)
      const { data: userData, error: userError } = await supabase.
      from('users').
      select('id').
      ilike('wallet_address', address).
      maybeSingle();

      if (userError || !userData) {
        console.error('User lookup error:', userError);
        throw new Error('User not found. Please make sure you have a profile.');
      }

      console.log('✓ User found:', userData.id);

      // STEP 1: Insert to user_contracts table FIRST (before triggering verification check)
      // This triggers sync_lumio_factory_collection which adds to marketplace_collections
      // For V3, mint_price is 0 since phases handle pricing
      const { data: inserted, error: insertError } = await supabase.
      from('user_contracts').
      insert({
        user_id: userData.id,
        contract_address: currentDeployedAddress.toLowerCase(),
        contract_name: contractData.name,
        contract_symbol: contractData.symbol,
        deployment_tx_hash: currentHash,
        max_supply: parseInt(contractData.maxSupply),
        mint_price: factoryVersion === 'V3' ? 0 : parseFloat(contractData.mintPrice),
        royalty_fee: parseFloat(contractData.royaltyFee) * 100,
        is_public: true, // Required for marketplace_collections sync trigger
        factory_version: factoryVersion, // Track which factory was used
        // V3 factory deploys to Monad (143); V2 to Gravity (1625). Force per factory
        // so the wallet's currently-connected chain can't mislabel the contract.
        chain_id: factoryVersion === 'V3' ? 143 : (chain?.id || 1625)
      } as any).
      select().
      single();

      if (insertError) {
        console.error('Database insert error:', insertError);
        throw insertError;
      }

      console.log('✅ Contract successfully saved to database!', inserted);

      // STEP 2: Increment collections count AFTER insert (this triggers verification check)
      const { error: incrementError } = await supabase.rpc('increment_user_collections', {
        user_wallet: address.toLowerCase()
      });

      if (incrementError) {
        console.error('Error incrementing collections count:', incrementError);
      } else {
        console.log('✓ Collections count incremented');
      }

      // STEP 3: Invalidate user data cache to refresh verification status immediately
      queryClient.invalidateQueries({ queryKey: ['user-data', address.toLowerCase()] });
      queryClient.invalidateQueries({ queryKey: ['userVerification', address] });
      queryClient.invalidateQueries({ queryKey: ['galxePassport', address] });

      // Record deployment activity with full data to avoid duplicates
      await recordActivity({
        user_id: userData.id,
        activity_type: 'deploy',
        from_address: address,
        collection_address: currentDeployedAddress.toLowerCase(),
        nft_name: `${contractData.name} (${contractData.symbol})${factoryVersion === 'V3' ? ' [Multi-Phase]' : ''}`,
        transaction_hash: currentHash,
        currency: 'G'
      });

      toast({
        title: "🎉 Contract Deployed Successfully!",
        description: `Your ${factoryVersion} NFT contract is live at ${currentDeployedAddress.slice(0, 6)}...${currentDeployedAddress.slice(-4)}${factoryVersion === 'V3' ? '. Set up mint phases to enable minting!' : ''}`
      });

      // Trigger automatic metadata sync
      try {
        console.log('Triggering auto-sync for deployed collection:', currentDeployedAddress);
        await supabase.functions.invoke('sync-nft-metadata', {
          body: { collectionAddress: currentDeployedAddress }
        });
        toast({
          title: "Metadata Sync Started",
          description: "NFT data is being synced from blockchain"
        });
      } catch (syncError) {
        console.error('Auto-sync failed:', syncError);
        // Don't fail deployment if sync fails
      }

    } catch (error: any) {
      console.error('❌ Error saving contract:', error);
      toast({
        title: "Contract Deployed but Save Failed",
        description: error.message || "The contract was deployed but couldn't be saved to your profile. Please contact support.",
        variant: "destructive"
      });
    }
  };

  // Track if we've already saved this contract to prevent duplicate saves
  const [savedContractAddress, setSavedContractAddress] = useState<string | null>(null);

  // Auto-save when deployment confirmed - use useEffect for proper async handling
  useEffect(() => {
    const saveContract = async () => {
      if (currentIsConfirmed && currentDeployedAddress && currentHash && savedContractAddress !== currentDeployedAddress) {
        setSavedContractAddress(currentDeployedAddress); // Mark as being saved
        await handleDeploymentSuccess();
      }
    };
    saveContract();
  }, [currentIsConfirmed, currentDeployedAddress, currentHash, savedContractAddress]);

  const resetForm = () => {
    setContractData({
      name: "",
      symbol: "",
      description: "",
      baseURI: "ipfs://", // Pinata handles IPFS metadata automatically
      maxSupply: "10000",
      mintPrice: "0.01",
      royaltyFee: "5",
      enablePublicMinting: true,
      enableWhitelist: false,
      enableOwnerMinting: true,
      enablePriceUpdates: true,
      enableWithdrawals: true,
      isSoulbound: false
    });
    setFactoryVersion(isMonad ? 'V3' : 'V2'); // Reset to default factory for current chain
  };

  // Show success UI when contract is deployed and saved
  if (currentIsConfirmed && currentDeployedAddress) {
    return (
      <Card className="w-full max-w-2xl mx-auto">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <CheckCircle className="w-16 h-16 text-green-500" />
          </div>
          <CardTitle className="text-2xl">
            {factoryVersion === 'V3' ? '🎉 Multi-Phase Collection Deployed!' : 'Contract Deployed Successfully!'}
          </CardTitle>
          {factoryVersion === 'V3' &&
          <p className="text-muted-foreground mt-2">
              Your V3 collection is live! Now set up mint phases to enable minting.
            </p>
          }
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="bg-muted p-4 rounded-lg">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label className="text-sm font-medium">Contract Name</Label>
                <p className="font-semibold">{contractData.name}</p>
              </div>
              <div>
                <Label className="text-sm font-medium">Symbol</Label>
                <p className="font-semibold">{contractData.symbol}</p>
              </div>
              <div>
                <Label className="text-sm font-medium">Max Supply</Label>
                <p className="font-semibold">{contractData.maxSupply} NFTs</p>
              </div>
               <div>
                <Label className="text-sm font-medium">{factoryVersion === 'V3' ? 'Pricing' : 'Mint Price'}</Label>
                <p className="font-semibold">
                  {factoryVersion === 'V3' ? 'Multi-phase (configure below)' : `${contractData.mintPrice}${chain?.id === 8453 ? 'ETH' : chain?.id === monadChain.id ? 'MON' : 'G'}`}
                </p>
              </div>
              <div>
                <Label className="text-sm font-medium">Factory Version</Label>
                <Badge variant={factoryVersion === 'V3' ? 'default' : 'secondary'}>
                  {factoryVersion} {factoryVersion === 'V3' && '✨'}
                </Badge>
              </div>
            </div>
          </div>

          <div className="space-y-3">
              <div>
                <Label className="text-sm font-medium">Contract Address</Label>
                <div className="flex items-center gap-2 mt-1">
                  <code className="flex-1 p-2 bg-muted rounded text-sm font-mono">
                    {currentDeployedAddress}
                  </code>
                  <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigator.clipboard.writeText(currentDeployedAddress)}>
                  
                    Copy
                  </Button>
                </div>
              </div>

            {currentHash &&
            <div>
                <Label className="text-sm font-medium">Transaction Hash</Label>
                <div className="flex items-center gap-2 mt-1">
                  <code className="flex-1 p-2 bg-muted rounded text-sm font-mono">
                    {currentHash}
                  </code>
                  <Button
                  variant="outline"
                  size="sm"
                  asChild>
                  
                    <a
                    href={`${chain?.id === monadChain.id ? 'https://explorer.monad.xyz' : 'https://explorer.gravity.xyz'}/tx/${currentHash}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1">
                    
                      <ExternalLink className="w-3 h-3" />
                      View
                    </a>
                  </Button>
                </div>
              </div>
            }
          </div>

          {/* V3 Phase Setup Prompt */}
          {factoryVersion === 'V3' &&
          <div className="bg-purple-50 dark:bg-purple-950/30 p-4 rounded-lg border border-purple-200 dark:border-purple-800">
              <div className="flex items-start gap-3">
                <Layers className="w-5 h-5 text-purple-600 flex-shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-medium text-purple-900 dark:text-purple-100">Next Step: Configure Mint Phases</h4>
                  <p className="text-sm text-purple-700 dark:text-purple-300 mt-1">
                    Your V3 collection supports multiple mint phases (OG, Whitelist, Public, etc.). 
                    Go to your collection page to set up phases with different prices, limits, and allowlists.
                  </p>
                </div>
              </div>
            </div>
          }

          <div className="flex gap-3">
            <Button onClick={resetForm} variant="outline" className="flex-1">
              Deploy Another Contract
            </Button>
            {factoryVersion === 'V3' ?
            <Button
              onClick={() => window.location.href = `/collection/${currentDeployedAddress}?setup=phases`}
              className="flex-1">
              
                <Layers className="w-4 h-4 mr-2" />
                Configure Mint Phases
              </Button> :

            <Button
              onClick={() => window.location.href = `/create?contract=${currentDeployedAddress}`}
              className="flex-1">
              
                Start Minting NFTs
              </Button>
            }
          </div>
        </CardContent>
      </Card>);

  }

  return (
    <Card className="w-full max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center gap-3">
          <Rocket className="w-6 h-6" />
          Deploy Your {contractData.isSoulbound ? 'SBT' : 'NFT'} Collection
        </CardTitle>
        <p className="text-muted-foreground">
          Create your own {contractData.isSoulbound ? 'Soulbound Token (non-transferable)' : 'NFT'} smart contract on {chain?.id === monadChain.id ? 'Monad' : 'Gravity Chain'}. You'll pay gas fees with your {chain?.id === 8453 ? 'ETH' : chain?.id === monadChain.id ? 'MON' : 'G'} tokens.
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Factory Version Selector - hide V2 on Monad */}
        {isMonad ?
        <div className="p-4 rounded-lg border-2 border-primary bg-primary/5">
            <div className="flex items-center gap-2 mb-1">
              <Layers className="w-5 h-5" />
              <span className="font-medium">Multi-Phase (V3)</span>
              <Badge variant="secondary" className="text-xs">Monad</Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Multiple mint phases: OG, Whitelist, Public with different prices & limits.
            </p>
            <div className="text-xs text-muted-foreground mt-2">
              Fee: {totalFeeV3}MON ({deploymentFeeV3}MON + {collectionFeeV3}MON)
            </div>
          </div> :

        <div className="space-y-3">
          <Label className="text-base font-semibold flex items-center gap-2">
            <Sparkles className="w-4 h-4" />
            Collection Type
          </Label>
          <RadioGroup
            value={factoryVersion}
            onValueChange={(value) => setFactoryVersion(value as FactoryVersion)}
            className="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            <div className={`flex items-start space-x-3 p-4 rounded-lg border-2 cursor-pointer transition-all ${
            factoryVersion === 'V2' ?
            'border-primary bg-primary/5' :
            'border-muted hover:border-muted-foreground/50'}`
            }>
              <RadioGroupItem value="V2" id="v2" className="mt-1" />
              <Label htmlFor="v2" className="cursor-pointer flex-1">
                <div className="font-medium">Standard (V2)</div>
                <p className="text-sm text-muted-foreground mt-1">
                  Simple fixed price minting. Best for straightforward launches.
                </p>
                <div className="text-xs text-muted-foreground mt-2">
                  Fee: {totalFee}{chain?.id === 8453 ? 'ETH' : chain?.id === monadChain.id ? 'MON' : 'G'} ({deploymentFee}{chain?.id === 8453 ? 'ETH' : chain?.id === monadChain.id ? 'MON' : 'G'} + {collectionFee}{chain?.id === 8453 ? 'ETH' : chain?.id === monadChain.id ? 'MON' : 'G'})
                </div>
              </Label>
            </div>
            
            <div className={`flex items-start space-x-3 p-4 rounded-lg border-2 cursor-pointer transition-all ${
            factoryVersion === 'V3' ?
            'border-primary bg-primary/5' :
            'border-muted hover:border-muted-foreground/50'}`
            }>
              <RadioGroupItem value="V3" id="v3" className="mt-1" />
              <Label htmlFor="v3" className="cursor-pointer flex-1">
                <div className="font-medium flex items-center gap-2">
                  Multi-Phase (V3) 
                  <Badge variant="secondary" className="text-xs">NEW</Badge>
                </div>
                <p className="text-sm text-muted-foreground mt-1">
                  Multiple mint phases: OG, Whitelist, Public with different prices & limits.
                </p>
                <div className="text-xs text-muted-foreground mt-2">
                  Fee: {totalFeeV3}{chain?.id === 8453 ? 'ETH' : chain?.id === monadChain.id ? 'MON' : 'G'} ({deploymentFeeV3}{chain?.id === 8453 ? 'ETH' : chain?.id === monadChain.id ? 'MON' : 'G'} + {collectionFeeV3}{chain?.id === 8453 ? 'ETH' : chain?.id === monadChain.id ? 'MON' : 'G'})
                </div>
              </Label>
            </div>
          </RadioGroup>
        </div>
        }

        {/* V3 Info Banner */}
        {factoryVersion === 'V3' &&
        <div className="bg-purple-50 dark:bg-purple-950/30 p-4 rounded-lg border border-purple-200 dark:border-purple-800">
            <div className="flex items-start gap-3">
              <Layers className="w-5 h-5 text-purple-600 flex-shrink-0 mt-0.5" />
              <div>
                <h4 className="font-medium text-purple-900 dark:text-purple-100">Multi-Phase Minting</h4>
                <p className="text-sm text-purple-700 dark:text-purple-300 mt-1">collections support unlimited mint phases with independent settings:

              </p>
                <ul className="text-sm text-purple-700 dark:text-purple-300 mt-2 space-y-1 list-disc list-inside">
                  <li>Different prices per phase (OG: free, WL: 10{chain?.id === 8453 ? 'ETH' : chain?.id === monadChain.id ? 'MON' : 'G'}, Public: 50{chain?.id === 8453 ? 'ETH' : chain?.id === monadChain.id ? 'MON' : 'G'})</li>
                  <li>Per-phase and global wallet limits</li>
                  <li>Time-based phases (start/end dates)</li>
                  <li>Allowlist management for each phase</li>
                </ul>
                <p className="text-xs text-purple-600 dark:text-purple-400 mt-2 italic">
                  Deploy first, then configure phases on your collection page.
                </p>
              </div>
            </div>
          </div>
        }

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="name">Collection Name *</Label>
            <Input
              id="name"
              placeholder="My Awesome Collection"
              value={contractData.name}
              onChange={(e) => handleInputChange('name', e.target.value)} />
            
          </div>
          <div className="space-y-2">
            <Label htmlFor="symbol">Symbol *</Label>
            <Input
              id="symbol"
              placeholder="MAC"
              value={contractData.symbol}
              onChange={(e) => handleInputChange('symbol', e.target.value.toUpperCase())}
              maxLength={10} />
            
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="description">Description</Label>
          <Textarea
            id="description"
            placeholder="Describe your NFT collection..."
            value={contractData.description}
            onChange={(e) => handleInputChange('description', e.target.value)}
            rows={3} />
          
          <p className="text-xs text-muted-foreground">This will be displayed on collection pages</p>
        </div>

        <div className={`grid grid-cols-1 ${factoryVersion === 'V3' ? 'md:grid-cols-2' : 'md:grid-cols-3'} gap-4`}>
          <div className="space-y-2">
            <Label htmlFor="maxSupply">Max Supply</Label>
            <Input
              id="maxSupply"
              type="number"
              min="1"
              max="100000"
              value={contractData.maxSupply}
              onChange={(e) => handleInputChange('maxSupply', e.target.value)} />
            
            <p className="text-xs text-muted-foreground">Maximum NFTs that can be minted</p>
          </div>
          {/* Only show fixed mint price for V2 */}
          {factoryVersion === 'V2' &&
           <div className="space-y-2">
              <Label htmlFor="mintPrice">Mint Price ({chain?.id === 8453 ? 'ETH' : chain?.id === monadChain.id ? 'MON' : 'G'})</Label>
              <Input
              id="mintPrice"
              type="number"
              min="0"
              step="0.001"
              value={contractData.mintPrice}
              onChange={(e) => handleInputChange('mintPrice', e.target.value)} />
            
              <p className="text-xs text-muted-foreground">Price per NFT in {chain?.id === 8453 ? 'ETH' : chain?.id === monadChain.id ? 'MON' : 'G'} tokens</p>
            </div>
          }
          <div className="space-y-2">
            <Label htmlFor="royaltyFee">Royalty Fee (%)</Label>
            <Input
              id="royaltyFee"
              type="number"
              min="0"
              max="10"
              step="0.1"
              value={contractData.royaltyFee}
              onChange={(e) => handleInputChange('royaltyFee', e.target.value)} />
            
            <p className="text-xs text-muted-foreground">Fee on secondary sales</p>
          </div>
        </div>

        {/* Collection Features */}
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4" />
            <Label className="text-base font-semibold">Collection Features</Label>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-muted/50 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <Label className="font-medium">Public Minting</Label>
                <p className="text-xs text-muted-foreground">Allow anyone to mint NFTs</p>
              </div>
              <Switch
                checked={contractData.enablePublicMinting}
                onCheckedChange={(checked) => handleInputChange('enablePublicMinting', checked)} />
              
            </div>
            
            <div className="flex items-center justify-between">
              <div>
                <Label className="font-medium">Whitelist System</Label>
                <p className="text-xs text-muted-foreground">Control who can mint</p>
              </div>
              <Switch
                checked={contractData.enableWhitelist}
                onCheckedChange={(checked) => handleInputChange('enableWhitelist', checked)} />
              
            </div>
            
            <div className="flex items-center justify-between">
              <div>
                <Label className="font-medium">Owner Minting</Label>
                <p className="text-xs text-muted-foreground">Free minting for collection owner</p>
              </div>
              <Switch
                checked={contractData.enableOwnerMinting}
                onCheckedChange={(checked) => handleInputChange('enableOwnerMinting', checked)} />
              
            </div>
            
            <div className="flex items-center justify-between">
              <div>
                <Label className="font-medium">Price Updates</Label>
                <p className="text-xs text-muted-foreground">Change mint price after deployment</p>
              </div>
              <Switch
                checked={contractData.enablePriceUpdates}
                onCheckedChange={(checked) => handleInputChange('enablePriceUpdates', checked)} />
              
            </div>
            
            <div className="flex items-center justify-between">
              <div>
                <Label className="font-medium">Revenue Withdrawal</Label>
                <p className="text-xs text-muted-foreground">Withdraw collected {chain?.id === 8453 ? 'ETH' : chain?.id === monadChain.id ? 'MON' : 'G'} tokens</p>
              </div>
              <Switch
                checked={contractData.enableWithdrawals}
                onCheckedChange={(checked) => handleInputChange('enableWithdrawals', checked)} />
              
            </div>
            
            <div className="flex items-center justify-between col-span-full">
              <div>
                <Label className="font-medium">🏆 Soulbound Token (SBT)</Label>
                <p className="text-xs text-muted-foreground">Non-transferable NFTs (can mint and burn, but not transfer)</p>
              </div>
              <Switch
                checked={contractData.isSoulbound}
                onCheckedChange={(checked) => handleInputChange('isSoulbound', checked)} />
              
            </div>
          </div>
        </div>
        
        {/* SBT Info Banner */}
        {contractData.isSoulbound &&
        <div className="bg-orange-50 p-4 rounded-lg">
            <div className="flex items-start gap-3">
              <span className="text-2xl">🏆</span>
              <div>
                <h4 className="font-medium text-orange-900">Soulbound Token (SBT) Mode</h4>
                <p className="text-sm text-orange-700 mt-1">
                  This collection will create <strong>non-transferable NFTs</strong>. Once minted, tokens cannot be transferred or sold. 
                  Perfect for achievements, certifications, credentials, and identity-based assets. Tokens can still be burned by the owner.
                </p>
              </div>
            </div>
          </div>
        }

        {/* Galxe Passport Advisory (non-blocking) */}
        {!passportData?.verified && (
          <div className="rounded-lg border border-warning/30 bg-warning/10 p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-warning flex-shrink-0 mt-0.5" />
              <div className="flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="font-medium text-foreground">Heads up — unverified deployment</h4>
                  <Badge variant="outline" className="border-warning/40 text-warning text-[10px] uppercase tracking-wide">
                    Optional
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  You can deploy this collection now, but without a verified Galxe Passport it
                  won't receive the verified badge on Lumio. Verified collections get better
                  discovery placement and more buyer trust.
                </p>
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  className="h-auto p-0 text-warning hover:text-warning/80"
                  onClick={() => (window.location.href = "/create")}
                >
                  Verify Galxe Passport →
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Transaction Status Display */}
        {currentIsDeploying &&
        <div className="bg-blue-50 p-4 rounded-lg">
            <div className="flex items-center gap-3">
              <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
              <div>
                <h4 className="font-medium text-blue-900">📋 {factoryVersion} Contract Deployment in Progress</h4>
                <p className="text-sm text-blue-700">
                  You are deploying a {contractData.isSoulbound ? 'Soulbound Token (SBT)' : 'NFT'} Collection Contract to {chain?.id === monadChain.id ? 'Monad' : 'Gravity Chain'}.
                  <br />
                  <strong>Contract:</strong> {contractData.name} ({contractData.symbol})
                  <br />
                  <strong>Factory:</strong> {factoryVersion} {factoryVersion === 'V3' && '(Multi-Phase Minting)'}
                  <br />
                  <strong>Type:</strong> {contractData.isSoulbound ? 'Non-Transferable (Soulbound)' : 'Transferable (Standard NFT)'}
                  <br />
                  <strong>Network:</strong> {chain?.id === monadChain.id ? 'Monad' : 'Gravity Chain'} (Secure & Verified)
                </p>
              </div>
            </div>
          </div>
        }

        {currentIsConfirming &&
        <div className="bg-yellow-50 p-4 rounded-lg">
            <div className="flex items-center gap-3">
              <Loader2 className="w-5 h-5 animate-spin text-yellow-600" />
              <div>
                <h4 className="font-medium text-yellow-900">⏳ Confirming {factoryVersion} Contract Deployment</h4>
                <p className="text-sm text-yellow-700">
                  Your {factoryVersion} contract deployment transaction is being confirmed on {chain?.id === monadChain.id ? 'Monad' : 'Gravity Chain'}.
                  <br />
                  This may take a few moments. Please do not close this page.
                  {factoryVersion === 'V3' &&
                <>
                      <br />
                      After deployment, configure mint phases on your collection page.
                    </>
                }
                </p>
              </div>
            </div>
          </div>
        }

        <div className="flex flex-col gap-3">
          {!isConnected ?
          <Badge variant="destructive" className="justify-center p-3">
              <Wallet className="w-4 h-4 mr-2" />
              Please connect your wallet to deploy a contract
            </Badge> :

          <Button
            onClick={deployContract}
            disabled={currentIsDeploying || currentIsConfirming || !contractData.name || !contractData.symbol}
            className="w-full"
            size="lg">
            
              {currentIsDeploying ?
            <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Awaiting Wallet Confirmation...
                </> :
            currentIsConfirming ?
            <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Deploying {factoryVersion} Collection on {chain?.id === monadChain.id ? 'Monad' : 'Gravity'}...
                </> :
            chain?.id !== gravityChain.id && chain?.id !== monadChain.id ?
            <>
                  <Rocket className="w-4 h-4 mr-2" />
                  Switch Network & Deploy ({currentTotalFee}{chain?.id === 8453 ? 'ETH' : chain?.id === monadChain.id ? 'MON' : 'G'} + gas)
                </> :

            <>
                  {factoryVersion === 'V3' ? <Layers className="w-4 h-4 mr-2" /> : <Rocket className="w-4 h-4 mr-2" />}
                  Deploy {factoryVersion} Collection ({currentTotalFee}{chain?.id === 8453 ? 'ETH' : chain?.id === monadChain.id ? 'MON' : 'G'} + gas)
                </>
            }
            </Button>
          }
          
          <p className="text-xs text-center text-muted-foreground">
            Platform fee: {currentTotalFee}{chain?.id === 8453 ? 'ETH' : chain?.id === monadChain.id ? 'MON' : 'G'} ({currentDeploymentFee}{chain?.id === 8453 ? 'ETH' : chain?.id === monadChain.id ? 'MON' : 'G'} + {currentCollectionFee}{chain?.id === 8453 ? 'ETH' : chain?.id === monadChain.id ? 'MON' : 'G'}) • Gas fees additional • All fees paid in {chain?.id === 8453 ? 'ETH' : chain?.id === monadChain.id ? 'MON' : 'G'} tokens
            {factoryVersion === 'V3' && ' • Configure mint phases after deployment'}
          </p>
        </div>

        {currentDeployError &&
        <div className="p-3 bg-destructive/10 rounded-lg">
            <p className="text-sm text-destructive">
              {currentDeployError?.message || "Deployment failed"}
            </p>
          </div>
        }
      </CardContent>
    </Card>);

}