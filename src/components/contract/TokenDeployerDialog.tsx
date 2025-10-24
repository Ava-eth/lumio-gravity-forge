import { useState } from 'react';
import { useAccount, useWriteContract, useWaitForTransactionReceipt, useConfig } from 'wagmi';
import { parseEther } from 'viem';
import { gravityChain } from '@/config/wagmi';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent } from '@/components/ui/card';
import { Loader2, Coins } from 'lucide-react';
import { toast } from 'sonner';

const ERC20_FACTORY_ADDRESS = '0x03d6d90635454adc650ebbf2e7f3cc6cbe3ce5c0';
const DEPLOYMENT_FEE = '5000'; // 5000 G

const FACTORY_ABI = [
  {
    inputs: [
      { name: '_name', type: 'string' },
      { name: '_symbol', type: 'string' },
      { name: '_decimals', type: 'uint8' },
      { name: '_initialSupply', type: 'uint256' },
      { name: '_mintable', type: 'bool' },
      { name: '_burnable', type: 'bool' },
      { name: '_pausable', type: 'bool' },
      { name: '_maxSupply', type: 'uint256' },
    ],
    name: 'createToken',
    outputs: [],
    stateMutability: 'payable',
    type: 'function',
  },
] as const;

interface TokenDeployerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TokenDeployerDialog({ open, onOpenChange }: TokenDeployerDialogProps) {
  const config = useConfig();
  const { address, isConnected } = useAccount();
  const [tokenName, setTokenName] = useState('');
  const [tokenSymbol, setTokenSymbol] = useState('');
  const [decimals, setDecimals] = useState('18');
  const [initialSupply, setInitialSupply] = useState('');
  const [maxSupply, setMaxSupply] = useState('');
  const [isMintable, setIsMintable] = useState(false);
  const [isBurnable, setIsBurnable] = useState(false);
  const [isPausable, setIsPausable] = useState(false);

  const { writeContract, data: hash, isPending } = useWriteContract();
  const { isLoading: isConfirming } = useWaitForTransactionReceipt({ hash });

  const handleDeploy = async () => {
    if (!isConnected) {
      toast.error('Please connect your wallet');
      return;
    }

    if (!tokenName || !tokenSymbol || !initialSupply) {
      toast.error('Please fill in all required fields');
      return;
    }

    try {
      const initialSupplyWei = parseEther(initialSupply);
      const maxSupplyWei = maxSupply ? parseEther(maxSupply) : BigInt(0);

      writeContract({
        address: ERC20_FACTORY_ADDRESS as `0x${string}`,
        abi: FACTORY_ABI,
        functionName: 'createToken',
        args: [
          tokenName,
          tokenSymbol,
          parseInt(decimals),
          initialSupplyWei,
          isMintable,
          isBurnable,
          isPausable,
          maxSupplyWei,
        ],
        value: parseEther(DEPLOYMENT_FEE),
        account: address!,
        chain: gravityChain,
      });

      toast.success('Token deployment initiated!');
    } catch (error: any) {
      console.error('Deployment error:', error);
      toast.error(error.message || 'Failed to deploy token');
    }
  };

  const resetForm = () => {
    setTokenName('');
    setTokenSymbol('');
    setDecimals('18');
    setInitialSupply('');
    setMaxSupply('');
    setIsMintable(false);
    setIsBurnable(false);
    setIsPausable(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Coins className="h-6 w-6 text-primary" />
            <DialogTitle>Deploy Custom ERC20 Token</DialogTitle>
          </div>
          <DialogDescription>
            Create your own custom token on Gravity network. Deployment fee: {DEPLOYMENT_FEE} G
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Basic Info */}
          <Card>
            <CardContent className="pt-6 space-y-4">
              <h3 className="font-semibold text-lg">Basic Information</h3>
              
              <div className="space-y-2">
                <Label htmlFor="tokenName">Token Name *</Label>
                <Input
                  id="tokenName"
                  placeholder="e.g., My Token"
                  value={tokenName}
                  onChange={(e) => setTokenName(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="tokenSymbol">Token Symbol *</Label>
                <Input
                  id="tokenSymbol"
                  placeholder="e.g., MTK"
                  value={tokenSymbol}
                  onChange={(e) => setTokenSymbol(e.target.value.toUpperCase())}
                  maxLength={10}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="decimals">Decimals</Label>
                <Input
                  id="decimals"
                  type="number"
                  placeholder="18"
                  value={decimals}
                  onChange={(e) => setDecimals(e.target.value)}
                  min="0"
                  max="18"
                />
                <p className="text-xs text-muted-foreground">
                  Standard is 18 (same as ETH)
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Supply Settings */}
          <Card>
            <CardContent className="pt-6 space-y-4">
              <h3 className="font-semibold text-lg">Supply Settings</h3>
              
              <div className="space-y-2">
                <Label htmlFor="initialSupply">Initial Supply *</Label>
                <Input
                  id="initialSupply"
                  type="number"
                  placeholder="e.g., 1000000"
                  value={initialSupply}
                  onChange={(e) => setInitialSupply(e.target.value)}
                  min="0"
                />
                <p className="text-xs text-muted-foreground">
                  Tokens minted to your wallet on deployment
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="maxSupply">Max Supply (Optional)</Label>
                <Input
                  id="maxSupply"
                  type="number"
                  placeholder="Leave empty for unlimited"
                  value={maxSupply}
                  onChange={(e) => setMaxSupply(e.target.value)}
                  min="0"
                />
                <p className="text-xs text-muted-foreground">
                  Maximum tokens that can ever exist (0 = unlimited)
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Features */}
          <Card>
            <CardContent className="pt-6 space-y-4">
              <h3 className="font-semibold text-lg">Token Features</h3>
              
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="mintable">Mintable</Label>
                  <p className="text-xs text-muted-foreground">
                    Allow creating new tokens after deployment
                  </p>
                </div>
                <Switch
                  id="mintable"
                  checked={isMintable}
                  onCheckedChange={setIsMintable}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="burnable">Burnable</Label>
                  <p className="text-xs text-muted-foreground">
                    Allow holders to destroy their tokens
                  </p>
                </div>
                <Switch
                  id="burnable"
                  checked={isBurnable}
                  onCheckedChange={setIsBurnable}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="pausable">Pausable</Label>
                  <p className="text-xs text-muted-foreground">
                    Enable pause/unpause transfers (owner only)
                  </p>
                </div>
                <Switch
                  id="pausable"
                  checked={isPausable}
                  onCheckedChange={setIsPausable}
                />
              </div>
            </CardContent>
          </Card>

          {/* Deploy Button */}
          <div className="flex gap-3">
            <Button
              onClick={handleDeploy}
              disabled={isPending || isConfirming || !isConnected}
              className="flex-1"
              size="lg"
            >
              {isPending || isConfirming ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {isPending ? 'Deploying...' : 'Confirming...'}
                </>
              ) : (
                `Deploy Token (${DEPLOYMENT_FEE} G)`
              )}
            </Button>
            
            <Button
              variant="outline"
              onClick={resetForm}
              disabled={isPending || isConfirming}
            >
              Reset
            </Button>
          </div>

          {!isConnected && (
            <p className="text-sm text-muted-foreground text-center">
              Please connect your wallet to deploy a token
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
