import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useAccount, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { parseEther } from 'viem';
import { Zap, ExternalLink, Coins } from 'lucide-react';

const SINGLE_MINT_FEE = "30"; // 30G tokens
const COLLECTION_MINT_FEE = "90"; // 90G tokens

export function LiveMintInterface() {
  const { address } = useAccount();
  const { toast } = useToast();
  const [contractAddress, setContractAddress] = useState('');
  const [tokenId, setTokenId] = useState('');
  const [mintType, setMintType] = useState<'single' | 'collection'>('single');
  const [amount, setAmount] = useState('1');
  const [loading, setLoading] = useState(false);

  const { writeContract, data: hash, isPending } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  const handleLiveMint = async () => {
    if (!address) {
      toast({
        title: "Wallet not connected",
        description: "Please connect your wallet to mint NFTs",
        variant: "destructive",
      });
      return;
    }

    if (!contractAddress || !tokenId) {
      toast({
        title: "Missing information",
        description: "Please provide contract address and token ID",
        variant: "destructive",
      });
      return;
    }

    try {
      setLoading(true);
      
      // Basic ERC721 mint function call
      const mintFee = mintType === 'single' ? SINGLE_MINT_FEE : COLLECTION_MINT_FEE;
      
      writeContract({
        address: contractAddress as `0x${string}`,
        abi: [
          {
            name: 'mint',
            type: 'function',
            stateMutability: 'payable',
            inputs: [
              { name: 'to', type: 'address' },
              { name: 'tokenId', type: 'uint256' }
            ],
            outputs: []
          }
        ],
        functionName: 'mint',
        args: [address, BigInt(tokenId)],
        value: parseEther(mintFee),
      } as any);

      toast({
        title: "Live minting initiated",
        description: `Minting from contract with ${mintFee}G fee`,
      });
    } catch (error: any) {
      console.error('Live mint error:', error);
      toast({
        title: "Minting failed",
        description: error.message || "Failed to mint from contract",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const isLoading = loading || isPending || isConfirming;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Zap className="w-6 h-6 text-primary" />
        <h2 className="text-2xl font-bold">Live Mint</h2>
      </div>
      
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Coins className="w-5 h-5" />
            Mint from Existing Contracts
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Mint NFTs from already deployed contracts on Gravity Chain using G tokens
          </p>
        </CardHeader>
        
        <CardContent className="space-y-6">
          {/* Mint Type Selection */}
          <div className="space-y-3">
            <Label>Mint Type</Label>
            <div className="flex gap-3">
              <Button
                variant={mintType === 'single' ? 'default' : 'outline'}
                onClick={() => setMintType('single')}
                className="flex-1"
              >
                Single NFT
                <Badge variant="secondary" className="ml-2">
                  {SINGLE_MINT_FEE}G
                </Badge>
              </Button>
              <Button
                variant={mintType === 'collection' ? 'default' : 'outline'}
                onClick={() => setMintType('collection')}
                className="flex-1"
              >
                Collection
                <Badge variant="secondary" className="ml-2">
                  {COLLECTION_MINT_FEE}G
                </Badge>
              </Button>
            </div>
          </div>

          {/* Contract Address */}
          <div className="space-y-2">
            <Label htmlFor="contract-address">Contract Address</Label>
            <Input
              id="contract-address"
              placeholder="0x..."
              value={contractAddress}
              onChange={(e) => setContractAddress(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Enter the contract address of the NFT you want to mint
            </p>
          </div>

          {/* Token ID */}
          <div className="space-y-2">
            <Label htmlFor="token-id">Token ID</Label>
            <Input
              id="token-id"
              placeholder="1"
              type="number"
              value={tokenId}
              onChange={(e) => setTokenId(e.target.value)}
            />
          </div>

          {/* Amount (for collection mints) */}
          {mintType === 'collection' && (
            <div className="space-y-2">
              <Label htmlFor="amount">Amount</Label>
              <Input
                id="amount"
                placeholder="1"
                type="number"
                min="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
          )}

          {/* Fee Information */}
          <div className="bg-muted/50 p-4 rounded-lg">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Mint Fee:</span>
              <Badge variant="outline" className="font-mono">
                {mintType === 'single' ? SINGLE_MINT_FEE : COLLECTION_MINT_FEE}G
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Fee will be paid in G tokens on Gravity Chain
            </p>
          </div>

          {/* Mint Button */}
          <Button
            onClick={handleLiveMint}
            disabled={isLoading || !contractAddress || !tokenId}
            className="w-full"
          >
            {isLoading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                {isConfirming ? 'Confirming...' : 'Minting...'}
              </>
            ) : (
              <>
                <Zap className="w-4 h-4 mr-2" />
                Live Mint NFT
              </>
            )}
          </Button>

          {/* Success Message */}
          {isSuccess && (
            <div className="bg-success/10 border border-success/20 rounded-lg p-4">
              <p className="text-success text-sm font-medium">
                ✅ NFT minted successfully!
              </p>
              {hash && (
                <a
                  href={`https://explorer.gravity.xyz/tx/${hash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-success hover:text-success/80 text-xs flex items-center gap-1 mt-1"
                >
                  View transaction <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}