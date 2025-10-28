import { useState } from 'react';
import { useReadContract, useAccount } from 'wagmi';
import { ERC20_FACTORY_CONFIG, ERC20_TOKEN_ABI } from '@/config/contracts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Coins, Clock, Lock, Vote, Wallet, RefreshCw, ExternalLink } from 'lucide-react';
import { formatEther } from 'viem';
import { CopyableAddress } from '@/components/ui/copyable-address';

export function ERC20TokensManager() {
  const { address } = useAccount();
  const [selectedToken, setSelectedToken] = useState<string>('');

  // Read all deployed tokens from factory
  const { data: deployedTokens, refetch: refetchTokens } = useReadContract({
    address: ERC20_FACTORY_CONFIG.address as `0x${string}`,
    abi: ERC20_FACTORY_CONFIG.abi,
    functionName: 'getDeployedTokens',
  });

  // Read factory treasury
  const { data: treasury } = useReadContract({
    address: ERC20_FACTORY_CONFIG.address as `0x${string}`,
    abi: ERC20_FACTORY_CONFIG.abi,
    functionName: 'treasury',
  });

  // Read deployment fee
  const { data: deploymentFee } = useReadContract({
    address: ERC20_FACTORY_CONFIG.address as `0x${string}`,
    abi: ERC20_FACTORY_CONFIG.abi,
    functionName: 'DEPLOYMENT_FEE',
  });

  // Read vesting schedule count
  const { data: vestingCount } = useReadContract({
    address: ERC20_FACTORY_CONFIG.address as `0x${string}`,
    abi: ERC20_FACTORY_CONFIG.abi,
    functionName: 'vestingScheduleCount',
  });

  const tokens = (deployedTokens as string[]) || [];

  return (
    <div className="space-y-6">
      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Coins className="h-4 w-4 text-primary" />
              Total Tokens
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{tokens.length}</div>
            <p className="text-xs text-muted-foreground mt-1">Deployed via factory</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Wallet className="h-4 w-4 text-primary" />
              Treasury
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-sm font-mono break-all">
              {treasury ? <CopyableAddress address={treasury as string} /> : 'Loading...'}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Coins className="h-4 w-4 text-primary" />
              Deployment Fee
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {deploymentFee ? formatEther(deploymentFee as bigint) : '0'} G
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary" />
              Vesting Schedules
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{vestingCount?.toString() || '0'}</div>
            <p className="text-xs text-muted-foreground mt-1">Active schedules</p>
          </CardContent>
        </Card>
      </div>

      {/* Main Content */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>ERC20 Token Management</CardTitle>
              <CardDescription>
                View and manage all deployed ERC20 tokens with V2 features
              </CardDescription>
            </div>
            <Button onClick={() => refetchTokens()} variant="outline" size="sm">
              <RefreshCw className="h-4 w-4 mr-2" />
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="tokens" className="space-y-4">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="tokens">
                <Coins className="h-4 w-4 mr-2" />
                Tokens
              </TabsTrigger>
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

            {/* Tokens Tab */}
            <TabsContent value="tokens" className="space-y-4">
              {tokens.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Coins className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No ERC20 tokens deployed yet</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {tokens.map((tokenAddr) => (
                    <TokenCard
                      key={tokenAddr}
                      address={tokenAddr}
                      onSelect={setSelectedToken}
                      isSelected={selectedToken === tokenAddr}
                    />
                  ))}
                </div>
              )}
            </TabsContent>

            {/* Vesting Tab */}
            <TabsContent value="vesting" className="space-y-4">
              <VestingManager factoryAddress={ERC20_FACTORY_CONFIG.address as `0x${string}`} />
            </TabsContent>

            {/* Locking Tab */}
            <TabsContent value="locking" className="space-y-4">
              <div className="text-center py-12 text-muted-foreground">
                <Lock className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p className="mb-2">Token Locking Feature</p>
                <p className="text-sm">Select a token to view its locking information</p>
              </div>
            </TabsContent>

            {/* Governance Tab */}
            <TabsContent value="governance" className="space-y-4">
              <div className="text-center py-12 text-muted-foreground">
                <Vote className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p className="mb-2">Governance & Voting</p>
                <p className="text-sm">Select a token to view its governance proposals</p>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}

// Token Card Component
function TokenCard({ 
  address, 
  onSelect, 
  isSelected 
}: { 
  address: string; 
  onSelect: (addr: string) => void;
  isSelected: boolean;
}) {
  const { data: name } = useReadContract({
    address: address as `0x${string}`,
    abi: ERC20_TOKEN_ABI,
    functionName: 'name',
  });

  const { data: symbol } = useReadContract({
    address: address as `0x${string}`,
    abi: ERC20_TOKEN_ABI,
    functionName: 'symbol',
  });

  const { data: totalSupply } = useReadContract({
    address: address as `0x${string}`,
    abi: ERC20_TOKEN_ABI,
    functionName: 'totalSupply',
  });

  const { data: decimals } = useReadContract({
    address: address as `0x${string}`,
    abi: ERC20_TOKEN_ABI,
    functionName: 'decimals',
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
                <span className="font-mono text-xs">
                  <CopyableAddress address={address} />
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => window.open(`https://explorer.gravity.xyz/address/${address}`, '_blank')}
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
            {isSelected ? 'Selected' : 'Select'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// Vesting Manager Component
function VestingManager({ factoryAddress }: { factoryAddress: `0x${string}` }) {
  const [scheduleId, setScheduleId] = useState('');

  const { data: vestingData } = useReadContract({
    address: factoryAddress,
    abi: ERC20_FACTORY_CONFIG.abi,
    functionName: 'getVestingSchedule',
    args: scheduleId ? [BigInt(scheduleId)] : undefined,
  });

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">View Vesting Schedule</CardTitle>
          <CardDescription>Enter a schedule ID to view details</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="scheduleId">Schedule ID</Label>
            <Input
              id="scheduleId"
              type="number"
              placeholder="0"
              value={scheduleId}
              onChange={(e) => setScheduleId(e.target.value)}
            />
          </div>

          {vestingData && (
            <div className="border rounded-lg p-4 space-y-2 text-sm">
              <div className="grid grid-cols-2 gap-2">
                <span className="text-muted-foreground">Token:</span>
                <CopyableAddress address={(vestingData as any)[0]} />
                
                <span className="text-muted-foreground">Beneficiary:</span>
                <CopyableAddress address={(vestingData as any)[1]} />
                
                <span className="text-muted-foreground">Total Amount:</span>
                <span className="font-mono">{formatEther((vestingData as any)[2])} tokens</span>
                
                <span className="text-muted-foreground">Released:</span>
                <span className="font-mono">{formatEther((vestingData as any)[3])} tokens</span>
                
                <span className="text-muted-foreground">Releasable:</span>
                <span className="font-mono">{formatEther((vestingData as any)[4])} tokens</span>
                
                <span className="text-muted-foreground">Revoked:</span>
                <Badge variant={(vestingData as any)[5] ? 'destructive' : 'secondary'}>
                  {(vestingData as any)[5] ? 'Yes' : 'No'}
                </Badge>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
