import { useState, useEffect } from 'react';
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { ERC20_FACTORY_CONFIG, ERC20_TOKEN_ABI } from '@/config/contracts';
import { gravityChain, monadChain } from '@/config/chains';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Coins, Clock, Lock, Vote, RefreshCw, AlertCircle, CheckCircle2, ExternalLink } from 'lucide-react';
import { formatEther, parseEther } from 'viem';
import { CopyableAddress } from '@/components/ui/copyable-address';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

export function UserERC20Manager() {
  const { address, chain } = useAccount();
  const { toast } = useToast();
  const [selectedToken, setSelectedToken] = useState<string>('');
  const [discordLinked, setDiscordLinked] = useState(false);
  const [userTokens, setUserTokens] = useState<string[]>([]);

  // Resolve active chain for write operations
  const isMonad = chain?.id === monadChain.id;
  const activeChain = isMonad ? monadChain : gravityChain;
  const rpcUrl = isMonad ? monadChain.rpcUrls.default.http[0] : 'https://rpc.gravity.xyz';
  const explorerBase = isMonad ? monadChain.blockExplorers?.default?.url || 'https://monadexplorer.com' : 'https://explorer.gravity.xyz';
  const currencySymbol = isMonad ? 'MON' : 'G';

  // Check Discord linking
  useEffect(() => {
    const checkDiscord = async () => {
      if (!address) return;
      
      const { data: user } = await supabase
        .from('users')
        .select('discord_id')
        .eq('wallet_address', address)
        .single();
      
      setDiscordLinked(!!user?.discord_id);
    };
    
    checkDiscord();
  }, [address]);

  // Read all deployed tokens
  const { data: allTokens, refetch: refetchTokens } = useReadContract({
    address: ERC20_FACTORY_CONFIG.address as `0x${string}`,
    abi: ERC20_FACTORY_CONFIG.abi,
    functionName: 'getDeployedTokens',
  });

  // Filter tokens owned by current user
  useEffect(() => {
    const filterUserTokens = async () => {
      if (!allTokens || !address) return;
      
      const tokens = allTokens as string[];
      const ownedTokens: string[] = [];
      
      for (const token of tokens) {
        try {
          // Check ownership via contract read
          const response = await fetch(rpcUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              jsonrpc: '2.0',
              method: 'eth_call',
              params: [{
                to: token,
                data: '0x8da5cb5b' // owner() selector
              }, 'latest'],
              id: 1
            })
          });
          
          const result = await response.json();
          const owner = result.result ? `0x${result.result.slice(-40)}` : null;
          
          if (owner?.toLowerCase() === address.toLowerCase()) {
            ownedTokens.push(token);
          }
        } catch (error) {
          console.error('Error checking token owner:', error);
        }
      }
      
      setUserTokens(ownedTokens);
    };
    
    filterUserTokens();
  }, [allTokens, address]);

  if (!address) {
    return (
      <Card>
        <CardContent className="pt-6">
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Please connect your wallet to manage your ERC20 tokens
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  if (userTokens.length === 0) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="text-center py-12 text-muted-foreground">
            <Coins className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p className="mb-2">No ERC20 tokens found</p>
            <p className="text-sm">Deploy a token using the Token Deployer to get started</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Discord Binding Alert */}
      {!discordLinked && (
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Link your Discord account to unlock V2 features (Vesting, Locking, Governance)
            <Button 
              variant="link" 
              className="ml-2"
              onClick={() => window.location.href = '/profile'}
            >
              Link Discord
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* Token List */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Your ERC20 Tokens</CardTitle>
              <CardDescription>
                Manage tokens you've deployed on Lumio
              </CardDescription>
            </div>
            <Button onClick={() => refetchTokens()} variant="outline" size="sm">
              <RefreshCw className="h-4 w-4 mr-2" />
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {userTokens.map((tokenAddr) => (
            <TokenCard
              key={tokenAddr}
              address={tokenAddr}
              onSelect={setSelectedToken}
              isSelected={selectedToken === tokenAddr}
              explorerBase={explorerBase}
              activeChainId={activeChain.id}
            />
          ))}
        </CardContent>
      </Card>

      {/* V2 Features */}
      {selectedToken && discordLinked && (
        <Card>
          <CardHeader>
            <CardTitle>V2 Features</CardTitle>
            <CardDescription>
              Advanced token management capabilities
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="vesting" className="space-y-4">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="vesting">
                  <Clock className="h-4 w-4 mr-2" />
                  Vesting
                </TabsTrigger>
                <TabsTrigger value="locking">
                  <Lock className="h-4 w-4 mr-2" />
                  Locking
                </TabsTrigger>
                <TabsTrigger value="governance">
                  <Vote className="h-4 w-4 mr-2" />
                  Governance
                </TabsTrigger>
              </TabsList>

              <TabsContent value="vesting">
                <VestingPanel tokenAddress={selectedToken} activeChain={activeChain} />
              </TabsContent>

              <TabsContent value="locking">
                <LockingPanel tokenAddress={selectedToken} activeChain={activeChain} />
              </TabsContent>

              <TabsContent value="governance">
                <GovernancePanel tokenAddress={selectedToken} activeChain={activeChain} />
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// Token Card Component
function TokenCard({ 
  address, 
  onSelect, 
  isSelected,
  explorerBase,
  activeChainId,
}: { 
  address: string; 
  onSelect: (addr: string) => void;
  isSelected: boolean;
  explorerBase: string;
  activeChainId: number;
}) {
  const { data: name } = useReadContract({
    address: address as `0x${string}`,
    abi: ERC20_TOKEN_ABI,
    functionName: 'name',
    chainId: activeChainId,
  });

  const { data: symbol } = useReadContract({
    address: address as `0x${string}`,
    abi: ERC20_TOKEN_ABI,
    functionName: 'symbol',
    chainId: activeChainId,
  });

  const { data: totalSupply } = useReadContract({
    address: address as `0x${string}`,
    abi: ERC20_TOKEN_ABI,
    functionName: 'totalSupply',
    chainId: activeChainId,
  });

  const { data: decimals } = useReadContract({
    address: address as `0x${string}`,
    abi: ERC20_TOKEN_ABI,
    functionName: 'decimals',
    chainId: activeChainId,
  });

  return (
    <Card className={isSelected ? 'border-primary' : ''}>
      <CardContent className="pt-6">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              <h3 className="font-semibold text-lg">{name as string || 'Loading...'}</h3>
              <Badge variant="secondary">{symbol as string || '...'}</Badge>
            </div>
            
            <div className="space-y-1 text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <CopyableAddress address={address} />
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => window.open(`${explorerBase}/address/${address}`, '_blank')}
                >
                  <ExternalLink className="h-3 w-3" />
                </Button>
              </div>
              
              {totalSupply && decimals && (
                <p>
                  Total Supply: {(Number(totalSupply) / Math.pow(10, Number(decimals))).toLocaleString()}
                </p>
              )}
            </div>
          </div>
          
          <Button
            variant={isSelected ? 'default' : 'outline'}
            size="sm"
            onClick={() => onSelect(address)}
          >
            {isSelected ? 'Selected' : 'Manage'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// Vesting Panel
function VestingPanel({ tokenAddress, activeChain }: { tokenAddress: string; activeChain: typeof gravityChain }) {
  const { address } = useAccount();
  const { toast } = useToast();
  const [beneficiary, setBeneficiary] = useState('');
  const [amount, setAmount] = useState('');
  const [cliff, setCliff] = useState('');
  const [duration, setDuration] = useState('');

  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const handleCreateVesting = () => {
    if (!beneficiary || !amount || !cliff || !duration) {
      toast({
        title: 'Missing fields',
        description: 'Please fill all fields',
        variant: 'destructive',
      });
      return;
    }

    writeContract({
      address: tokenAddress as `0x${string}`,
      abi: ERC20_TOKEN_ABI,
      functionName: 'createVestingSchedule',
      args: [
        beneficiary as `0x${string}`,
        parseEther(amount),
        BigInt(Number(cliff) * 86400),
        BigInt(Number(duration) * 86400),
      ],
      account: address,
      chain: activeChain,
    } as any);
  };

  useEffect(() => {
    if (error) {
      toast({
        title: 'Transaction failed',
        description: error.message,
        variant: 'destructive',
      });
    }
    if (isSuccess) {
      toast({
        title: 'Vesting schedule created',
        description: 'The vesting schedule has been created successfully',
      });
      setBeneficiary('');
      setAmount('');
      setCliff('');
      setDuration('');
    }
  }, [isSuccess, error, toast]);

  return (
    <div className="space-y-4">
      <Alert>
        <Clock className="h-4 w-4" />
        <AlertDescription>
          Create vesting schedules to gradually release tokens to team members or investors
        </AlertDescription>
      </Alert>

      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="beneficiary">Beneficiary Address</Label>
          <Input
            id="beneficiary"
            placeholder="0x..."
            value={beneficiary}
            onChange={(e) => setBeneficiary(e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="amount">Amount (tokens)</Label>
          <Input
            id="amount"
            type="number"
            placeholder="1000"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="cliff">Cliff Period (days)</Label>
            <Input
              id="cliff"
              type="number"
              placeholder="30"
              value={cliff}
              onChange={(e) => setCliff(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="duration">Duration (days)</Label>
            <Input
              id="duration"
              type="number"
              placeholder="365"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
            />
          </div>
        </div>

        <Button 
          onClick={handleCreateVesting} 
          disabled={isPending || isConfirming}
          className="w-full"
        >
          {isPending || isConfirming ? 'Creating...' : 'Create Vesting Schedule'}
        </Button>
      </div>
    </div>
  );
}

// Locking Panel
function LockingPanel({ tokenAddress, activeChain }: { tokenAddress: string; activeChain: typeof gravityChain }) {
  const { address } = useAccount();
  const { toast } = useToast();
  const [amount, setAmount] = useState('');
  const [duration, setDuration] = useState('');

  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const handleLockTokens = () => {
    if (!amount || !duration) {
      toast({
        title: 'Missing fields',
        description: 'Please fill all fields',
        variant: 'destructive',
      });
      return;
    }

    writeContract({
      address: tokenAddress as `0x${string}`,
      abi: ERC20_TOKEN_ABI,
      functionName: 'lockTokens',
      args: [
        parseEther(amount),
        BigInt(Number(duration) * 86400),
      ],
      account: address,
      chain: activeChain,
    } as any);
  };

  useEffect(() => {
    if (error) {
      toast({
        title: 'Transaction failed',
        description: error.message,
        variant: 'destructive',
      });
    }
    if (isSuccess) {
      toast({
        title: 'Tokens locked',
        description: 'Your tokens have been locked successfully',
      });
      setAmount('');
      setDuration('');
    }
  }, [isSuccess, error, toast]);

  return (
    <div className="space-y-4">
      <Alert>
        <Lock className="h-4 w-4" />
        <AlertDescription>
          Lock your tokens for a specific period to demonstrate commitment
        </AlertDescription>
      </Alert>

      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="lockAmount">Amount (tokens)</Label>
          <Input
            id="lockAmount"
            type="number"
            placeholder="1000"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="lockDuration">Lock Duration (days)</Label>
          <Input
            id="lockDuration"
            type="number"
            placeholder="90"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
          />
        </div>

        <Button 
          onClick={handleLockTokens} 
          disabled={isPending || isConfirming}
          className="w-full"
        >
          {isPending || isConfirming ? 'Locking...' : 'Lock Tokens'}
        </Button>
      </div>
    </div>
  );
}

// Governance Panel
function GovernancePanel({ tokenAddress, activeChain }: { tokenAddress: string; activeChain: typeof gravityChain }) {
  const { address } = useAccount();
  const { toast } = useToast();
  const [description, setDescription] = useState('');

  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const handleCreateProposal = () => {
    if (!description) {
      toast({
        title: 'Missing description',
        description: 'Please enter a proposal description',
        variant: 'destructive',
      });
      return;
    }

    writeContract({
      address: tokenAddress as `0x${string}`,
      abi: ERC20_TOKEN_ABI,
      functionName: 'createProposal',
      args: [description],
      account: address,
      chain: activeChain,
    } as any);
  };

  useEffect(() => {
    if (error) {
      toast({
        title: 'Transaction failed',
        description: error.message,
        variant: 'destructive',
      });
    }
    if (isSuccess) {
      toast({
        title: 'Proposal created',
        description: 'Your governance proposal has been created',
      });
      setDescription('');
    }
  }, [isSuccess, error, toast]);

  return (
    <div className="space-y-4">
      <Alert>
        <Vote className="h-4 w-4" />
        <AlertDescription>
          Create proposals and let token holders vote on important decisions
        </AlertDescription>
      </Alert>

      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="proposalDesc">Proposal Description</Label>
          <Textarea
            id="proposalDesc"
            placeholder="Describe your proposal..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={4}
          />
        </div>

        <Button 
          onClick={handleCreateProposal} 
          disabled={isPending || isConfirming}
          className="w-full"
        >
          {isPending || isConfirming ? 'Creating...' : 'Create Proposal'}
        </Button>
      </div>
    </div>
  );
}
