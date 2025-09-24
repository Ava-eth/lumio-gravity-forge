import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Rocket, Loader2, CheckCircle, ExternalLink } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useWallet } from "@/hooks/useWallet";
import { supabase } from "@/integrations/supabase/client";

interface ContractData {
  name: string;
  symbol: string;
  description: string;
  maxSupply: string;
  mintPrice: string;
  royaltyFee: string;
}

export function ContractDeploymentInterface() {
  const [contractData, setContractData] = useState<ContractData>({
    name: "",
    symbol: "",
    description: "",
    maxSupply: "10000",
    mintPrice: "30",
    royaltyFee: "5"
  });
  const [isDeploying, setIsDeploying] = useState(false);
  const [deployedContract, setDeployedContract] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  
  const { toast } = useToast();
  const { address, isConnected } = useWallet();

  const handleInputChange = (field: keyof ContractData, value: string) => {
    setContractData(prev => ({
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

    // Validate inputs
    if (!contractData.name || !contractData.symbol) {
      toast({
        title: "Missing information",
        description: "Please fill in all required fields",
        variant: "destructive"
      });
      return;
    }

    setIsDeploying(true);
    
    try {
      // Call edge function to deploy contract
      const { data, error } = await supabase.functions.invoke('deploy-nft-contract', {
        body: {
          name: contractData.name,
          symbol: contractData.symbol,
          description: contractData.description,
          maxSupply: parseInt(contractData.maxSupply),
          mintPrice: contractData.mintPrice,
          royaltyFee: parseInt(contractData.royaltyFee) * 100, // Convert to basis points
          deployerAddress: address
        }
      });

      if (error) {
        console.error('Edge function error:', error);
        throw new Error(error.message || 'Failed to deploy contract');
      }

      if (!data || !data.contractAddress) {
        throw new Error('Invalid response from deployment service');
      }

      setDeployedContract(data.contractAddress);
      setTxHash(data.transactionHash);
      
      toast({
        title: "Contract deployed successfully!",
        description: `Your NFT contract has been deployed at ${data.contractAddress}`,
      });

    } catch (error: any) {
      console.error('Contract deployment error:', error);
      
      let errorMessage = "Failed to deploy contract";
      if (error.message) {
        errorMessage = error.message;
      } else if (typeof error === 'string') {
        errorMessage = error;
      }
      
      toast({
        title: "Deployment failed",
        description: errorMessage,
        variant: "destructive"
      });
    } finally {
      setIsDeploying(false);
    }
  };

  const resetForm = () => {
    setContractData({
      name: "",
      symbol: "",
      description: "",
      maxSupply: "10000",
      mintPrice: "30",
      royaltyFee: "5"
    });
    setDeployedContract(null);
    setTxHash(null);
  };

  if (deployedContract) {
    return (
      <Card className="w-full max-w-2xl mx-auto">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <CheckCircle className="w-16 h-16 text-green-500" />
          </div>
          <CardTitle className="text-2xl">Contract Deployed Successfully!</CardTitle>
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
                <Label className="text-sm font-medium">Mint Price</Label>
                <p className="font-semibold">{contractData.mintPrice}G</p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <Label className="text-sm font-medium">Contract Address</Label>
              <div className="flex items-center gap-2 mt-1">
                <code className="flex-1 p-2 bg-muted rounded text-sm font-mono">
                  {deployedContract}
                </code>
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => navigator.clipboard.writeText(deployedContract)}
                >
                  Copy
                </Button>
              </div>
            </div>

            {txHash && (
              <div>
                <Label className="text-sm font-medium">Transaction Hash</Label>
                <div className="flex items-center gap-2 mt-1">
                  <code className="flex-1 p-2 bg-muted rounded text-sm font-mono">
                    {txHash}
                  </code>
                  <Button 
                    variant="outline" 
                    size="sm"
                    asChild
                  >
                    <a 
                      href={`https://explorer.gravity.xyz/tx/${txHash}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1"
                    >
                      <ExternalLink className="w-3 h-3" />
                      View
                    </a>
                  </Button>
                </div>
              </div>
            )}
          </div>

          <div className="flex gap-3">
            <Button onClick={resetForm} variant="outline" className="flex-1">
              Deploy Another Contract
            </Button>
            <Button 
              onClick={() => window.location.href = '/create'}
              className="flex-1"
            >
              Start Minting NFTs
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center gap-3">
          <Rocket className="w-6 h-6" />
          Deploy Your NFT Contract
        </CardTitle>
        <p className="text-muted-foreground">
          Create your own NFT smart contract on Gravity Chain. Once deployed, you can mint and sell NFTs from your collection.
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="name">Collection Name *</Label>
            <Input
              id="name"
              placeholder="My Awesome Collection"
              value={contractData.name}
              onChange={(e) => handleInputChange('name', e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="symbol">Symbol *</Label>
            <Input
              id="symbol"
              placeholder="MAC"
              value={contractData.symbol}
              onChange={(e) => handleInputChange('symbol', e.target.value.toUpperCase())}
              maxLength={10}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="description">Description</Label>
          <Textarea
            id="description"
            placeholder="Describe your NFT collection..."
            value={contractData.description}
            onChange={(e) => handleInputChange('description', e.target.value)}
            rows={3}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label htmlFor="maxSupply">Max Supply</Label>
            <Input
              id="maxSupply"
              type="number"
              min="1"
              max="100000"
              value={contractData.maxSupply}
              onChange={(e) => handleInputChange('maxSupply', e.target.value)}
            />
            <p className="text-xs text-muted-foreground">Maximum NFTs that can be minted</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="mintPrice">Mint Price (G)</Label>
            <Input
              id="mintPrice"
              type="number"
              min="0"
              step="0.1"
              value={contractData.mintPrice}
              onChange={(e) => handleInputChange('mintPrice', e.target.value)}
            />
            <p className="text-xs text-muted-foreground">Price per NFT in G tokens</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="royaltyFee">Royalty Fee (%)</Label>
            <Input
              id="royaltyFee"
              type="number"
              min="0"
              max="10"
              step="0.1"
              value={contractData.royaltyFee}
              onChange={(e) => handleInputChange('royaltyFee', e.target.value)}
            />
            <p className="text-xs text-muted-foreground">Fee on secondary sales</p>
          </div>
        </div>

        <div className="bg-muted p-4 rounded-lg">
          <h4 className="font-medium mb-2">Deployment Details</h4>
          <div className="space-y-1 text-sm text-muted-foreground">
            <p>• Network: Gravity Chain</p>
            <p>• Deployment Fee: ~0.1G (estimated)</p>
            <p>• Contract Type: ERC-721 with royalties</p>
            <p>• Your contract will be verified automatically</p>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          {!isConnected ? (
            <Badge variant="destructive" className="justify-center p-3">
              Please connect your wallet to deploy a contract
            </Badge>
          ) : (
            <Button 
              onClick={deployContract}
              disabled={isDeploying || !contractData.name || !contractData.symbol}
              className="w-full"
              size="lg"
            >
              {isDeploying ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Deploying Contract...
                </>
              ) : (
                <>
                  <Rocket className="w-4 h-4 mr-2" />
                  Deploy NFT Contract
                </>
              )}
            </Button>
          )}
          
          <p className="text-xs text-center text-muted-foreground">
            By deploying, you agree that the contract will be publicly viewable on the Gravity blockchain
          </p>
        </div>
      </CardContent>
    </Card>
  );
}