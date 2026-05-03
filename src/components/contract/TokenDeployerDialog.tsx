import { useState, useEffect } from 'react';
import { useAccount, useWriteContract, useWaitForTransactionReceipt, useConfig } from 'wagmi';
import { parseEther, parseUnits } from 'viem';
import { gravityChain, monadChain } from '@/config/chains';
import { ERC20_FACTORY_CONFIG } from '@/config/contracts';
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
import { Loader2, Coins, Lock, Vote, Clock } from 'lucide-react';
import { toast } from 'sonner';

const DEPLOYMENT_FEE = '5000'; // 5000 G

interface TokenDeployerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TokenDeployerDialog({ open, onOpenChange }: TokenDeployerDialogProps) {
  const config = useConfig();
  const { address, isConnected, chain } = useAccount();
  const isMonad = chain?.id === monadChain.id;
  const currencySymbol = chain?.id === 8453 ? 'ETH' : (isMonad ? 'MON' : 'G');
  const txChain = isMonad ? (monadChain as any) : gravityChain;
  const [tokenName, setTokenName] = useState('');
  const [tokenSymbol, setTokenSymbol] = useState('');
  const [decimals, setDecimals] = useState('18');
  const [initialSupply, setInitialSupply] = useState('');
  const [maxSupply, setMaxSupply] = useState('');
  const [isMintable, setIsMintable] = useState(false);
  const [isBurnable, setIsBurnable] = useState(false);
  const [isPausable, setIsPausable] = useState(false);

  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  // Handle successful deployment
  useEffect(() => {
    if (isSuccess && hash) {
      toast.success('Token deployed successfully!', {
        description: 'Your token has been deployed to the network. You can manage it in your profile.'
      });
      resetForm();
      onOpenChange(false);
    }
  }, [isSuccess, hash]);

  // Handle errors (including user rejections)
  useEffect(() => {
    if (error) {
      console.error('Token deployment error:', error);
      
      const errorMessage = error.message || '';
      if (errorMessage.includes('User rejected') || errorMessage.includes('user rejected') || errorMessage.includes('User denied')) {
        toast.info('Transaction cancelled', {
          description: 'You cancelled the token deployment'
        });
      } else {
        toast.error('Deployment failed', {
          description: errorMessage || 'Failed to deploy token'
        });
      }
    }
  }, [error]);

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
      const decimalsNum = parseInt(decimals);
      const initialSupplyWei = parseUnits(initialSupply, decimalsNum);
      const maxSupplyWei = maxSupply ? parseUnits(maxSupply, decimalsNum) : BigInt(0);

      console.log('Deploying token with params:', {
        name: tokenName,
        symbol: tokenSymbol,
        decimals: decimalsNum,
        initialSupply: initialSupplyWei.toString(),
        maxSupply: maxSupplyWei.toString(),
        mintable: isMintable,
        burnable: isBurnable,
        pausable: isPausable,
        fee: DEPLOYMENT_FEE
      });

      writeContract({
        address: ERC20_FACTORY_CONFIG.address as `0x${string}`,
        abi: ERC20_FACTORY_CONFIG.abi,
        functionName: 'createToken',
        args: [
          tokenName,
          tokenSymbol,
          decimalsNum,
          initialSupplyWei,
          isMintable,
          isBurnable,
          isPausable,
          maxSupplyWei,
        ],
        value: parseEther(DEPLOYMENT_FEE),
        account: address!,
        chain: txChain,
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
            Create your own custom token on {isMonad ? 'Monad' : 'Gravity'} network. Deployment fee: {DEPLOYMENT_FEE} {currencySymbol}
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

          {/* V2 Advanced Features Info */}
          <Card className="border-primary/20 bg-primary/5">
            <CardContent className="pt-6 space-y-4">
              <h3 className="font-semibold text-lg flex items-center gap-2">
                <Coins className="h-5 w-5 text-primary" />
                Advanced V2 Features (Available After Deployment)
              </h3>
              
              <div className="space-y-3 text-sm">
                <div className="flex items-start gap-3">
                  <Clock className="h-5 w-5 text-primary mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="font-medium">Token Vesting</p>
                    <p className="text-muted-foreground text-xs">
                      Create vesting schedules for team members, advisors, or investors with customizable cliff periods and durations
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Lock className="h-5 w-5 text-primary mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="font-medium">Token Locking</p>
                    <p className="text-muted-foreground text-xs">
                      Lock your tokens for a specific period - perfect for staking, long-term holding, or demonstrating commitment
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Vote className="h-5 w-5 text-primary mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="font-medium">Governance & Voting</p>
                    <p className="text-muted-foreground text-xs">
                      Create proposals and vote on decisions using token-weighted voting (requires 1000 tokens to propose, 3-day voting period)
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-background/50 rounded-lg p-3 text-xs text-muted-foreground">
                <p className="font-medium mb-1">💡 How to access V2 features:</p>
                <p>After deploying your token, you can interact with it directly using your deployed token's contract address to access vesting, locking, and governance functions.</p>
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
                `Deploy Token (${DEPLOYMENT_FEE} ${currencySymbol})`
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
