import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import { useReadContract, useWriteContract, useWaitForTransactionReceipt, useAccount } from 'wagmi';
import { parseEther, formatEther } from 'viem';
import { Loader2, RefreshCw, Save, AlertTriangle, CheckCircle } from 'lucide-react';
import { gravityChain, monadChain } from '@/config/chains';
import {
  NFT_COLLECTION_FACTORY_V2_CONFIG,
  NFT_COLLECTION_FACTORY_V3_CONFIG,
  MONAD_CONTRACTS,
} from '@/config/contracts';
import { LAUNCHPAD_FACTORY_ABI, LAUNCHPAD_FACTORY_ADDRESS, useLaunchpadFactory } from '@/hooks/useLaunchpadFactory';

// ============================================================
// Contract configurations for fee management
// ============================================================

interface ContractFeeConfig {
  label: string;
  address: `0x${string}`;
  abi: readonly any[];
  chainId: number;
  chainName: string;
  currency: string;
  type: 'nft-factory' | 'launchpad';
}

const NFT_FACTORY_CONTRACTS: ContractFeeConfig[] = [
  {
    label: 'NFT Factory V2 (Gravity)',
    address: NFT_COLLECTION_FACTORY_V2_CONFIG.address as `0x${string}`,
    abi: NFT_COLLECTION_FACTORY_V2_CONFIG.abi,
    chainId: gravityChain.id,
    chainName: 'Gravity',
    currency: 'G',
    type: 'nft-factory',
  },
  {
    label: 'NFT Factory V3 (Gravity)',
    address: NFT_COLLECTION_FACTORY_V3_CONFIG.address as `0x${string}`,
    abi: NFT_COLLECTION_FACTORY_V3_CONFIG.abi,
    chainId: gravityChain.id,
    chainName: 'Gravity',
    currency: 'G',
    type: 'nft-factory',
  },
  {
    label: 'NFT Factory V3 (Monad)',
    address: MONAD_CONTRACTS.NFT_COLLECTION_FACTORY_V3 as `0x${string}`,
    abi: NFT_COLLECTION_FACTORY_V3_CONFIG.abi,
    chainId: monadChain.id,
    chainName: 'Monad',
    currency: 'MON',
    type: 'nft-factory',
  },
];

// Launchpad contracts are constructed inside the component so we can include
// an optional legacy Gravity launchpad address when configured.

// ============================================================
// NFT Factory Fee Card
// ============================================================

function NFTFactoryFeeCard({ config }: { config: ContractFeeConfig }) {
  const { toast } = useToast();
  const { address } = useAccount();
  const [deployFee, setDeployFee] = useState('');
  const [collFee, setCollFee] = useState('');
  const [nftFee, setNftFee] = useState('');

  const { writeContract, data: hash, isPending } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  // Read current fees
  const { data: currentDeployFee, refetch: r1 } = useReadContract({
    address: config.address,
    abi: config.abi,
    functionName: 'deploymentFee',
    chainId: config.chainId,
  });

  const { data: currentCollFee, refetch: r2 } = useReadContract({
    address: config.address,
    abi: config.abi,
    functionName: 'collectionFee',
    chainId: config.chainId,
  });

  const { data: currentNftFee, refetch: r3 } = useReadContract({
    address: config.address,
    abi: config.abi,
    functionName: 'nftFee',
    chainId: config.chainId,
  });

  const { data: owner } = useReadContract({
    address: config.address,
    abi: config.abi,
    functionName: 'owner',
    chainId: config.chainId,
  });

  const isOwner = address && owner && address.toLowerCase() === String(owner).toLowerCase();

  const refetchAll = () => { r1(); r2(); r3(); };

  const handleSetFees = () => {
    if (!deployFee && !collFee && !nftFee) {
      toast({ title: 'Enter at least one fee value', variant: 'destructive' });
      return;
    }

    const newDeploy = deployFee ? parseEther(deployFee) : BigInt(currentDeployFee as any ?? 0);
    const newColl = collFee ? parseEther(collFee) : BigInt(currentCollFee as any ?? 0);
    const newNft = nftFee ? parseEther(nftFee) : BigInt(currentNftFee as any ?? 0);

    writeContract({
      address: config.address,
      abi: config.abi,
      functionName: 'setFees',
      args: [newDeploy, newColl, newNft],
      chainId: config.chainId,
    } as any);

    toast({ title: 'Transaction submitted', description: 'Setting fees on-chain...' });
  };

  const fmt = (val: unknown) => val != null ? formatEther(BigInt(val as any)) : '—';

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-base">{config.label}</CardTitle>
            <CardDescription className="text-xs font-mono mt-1">{config.address}</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-xs">{config.chainName}</Badge>
            <Button variant="ghost" size="sm" onClick={refetchAll} className="h-7 w-7 p-0">
              <RefreshCw className="w-3 h-3" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Current fees */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-muted/50 rounded-lg p-3">
            <p className="text-xs text-muted-foreground">Deploy Fee</p>
            <p className="text-sm font-semibold">{fmt(currentDeployFee)} {config.currency}</p>
          </div>
          <div className="bg-muted/50 rounded-lg p-3">
            <p className="text-xs text-muted-foreground">Collection Fee</p>
            <p className="text-sm font-semibold">{fmt(currentCollFee)} {config.currency}</p>
          </div>
          <div className="bg-muted/50 rounded-lg p-3">
            <p className="text-xs text-muted-foreground">NFT Mint Fee</p>
            <p className="text-sm font-semibold">{fmt(currentNftFee)} {config.currency}</p>
          </div>
        </div>

        {!isOwner && (
          <div className="flex items-center gap-2 text-xs text-amber-500">
            <AlertTriangle className="w-3 h-3" />
            <span>Connected wallet is not the contract owner</span>
          </div>
        )}

        {isSuccess && (
          <div className="flex items-center gap-2 text-xs text-green-500">
            <CheckCircle className="w-3 h-3" />
            <span>Fees updated successfully!</span>
          </div>
        )}

        <Separator />

        {/* Set new fees */}
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Deploy Fee ({config.currency})</Label>
            <Input
              type="number"
              step="0.01"
              placeholder={fmt(currentDeployFee)}
              value={deployFee}
              onChange={(e) => setDeployFee(e.target.value)}
              className="h-8 text-sm"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Collection Fee ({config.currency})</Label>
            <Input
              type="number"
              step="0.01"
              placeholder={fmt(currentCollFee)}
              value={collFee}
              onChange={(e) => setCollFee(e.target.value)}
              className="h-8 text-sm"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">NFT Mint Fee ({config.currency})</Label>
            <Input
              type="number"
              step="0.01"
              placeholder={fmt(currentNftFee)}
              value={nftFee}
              onChange={(e) => setNftFee(e.target.value)}
              className="h-8 text-sm"
            />
          </div>
        </div>

        <Button
          onClick={handleSetFees}
          disabled={isPending || isConfirming || !isOwner}
          className="w-full"
          size="sm"
        >
          {(isPending || isConfirming) ? (
            <><Loader2 className="w-3 h-3 mr-2 animate-spin" /> Confirming...</>
          ) : (
            <><Save className="w-3 h-3 mr-2" /> Update Fees</>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}

// ============================================================
// Launchpad Fee Card
// ============================================================

function LaunchpadFeeCard({ config }: { config: ContractFeeConfig }) {
  const { toast } = useToast();
  const { address } = useAccount();
  const [deployFee, setDeployFee] = useState('');
  const [launchFee, setLaunchFee] = useState('');
  const [platformFee, setPlatformFee] = useState('');

  const { writeContract, data: hash, isPending } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  // Second write for platform fee %
  const { writeContract: writePlatformFee, data: hash2, isPending: isPending2 } = useWriteContract();
  const { isLoading: isConfirming2, isSuccess: isSuccess2 } = useWaitForTransactionReceipt({ hash: hash2 });

  const { data: currentDeployFee, refetch: r1 } = useReadContract({
    address: config.address,
    abi: config.abi,
    functionName: 'deploymentFee',
    chainId: config.chainId,
  });

  const { data: currentLaunchFee, refetch: r2 } = useReadContract({
    address: config.address,
    abi: config.abi,
    functionName: 'launchFee',
    chainId: config.chainId,
  });

  const { data: currentPlatformFee, refetch: r3 } = useReadContract({
    address: config.address,
    abi: config.abi,
    functionName: 'platformFeePercent',
    chainId: config.chainId,
  });

  const { data: owner } = useReadContract({
    address: config.address,
    abi: config.abi,
    functionName: 'owner',
    chainId: config.chainId,
  });

  const isOwner = address && owner && address.toLowerCase() === String(owner).toLowerCase();

  const refetchAll = () => { r1(); r2(); r3(); };

  const fmt = (val: unknown) => val != null ? formatEther(BigInt(val as any)) : '—';

  const handleSetFees = () => {
    if (!deployFee && !launchFee) {
      toast({ title: 'Enter at least one fee value', variant: 'destructive' });
      return;
    }

    const newDeploy = deployFee ? parseEther(deployFee) : BigInt(currentDeployFee as any ?? 0);
    const newLaunch = launchFee ? parseEther(launchFee) : BigInt(currentLaunchFee as any ?? 0);

    writeContract({
      address: config.address,
      abi: config.abi,
      functionName: 'setFees',
      args: [newDeploy, newLaunch],
      chainId: config.chainId,
    } as any);

    toast({ title: 'Transaction submitted', description: 'Setting launchpad fees...' });
  };

  const handleSetPlatformFee = () => {
    if (!platformFee) {
      toast({ title: 'Enter a fee percentage', variant: 'destructive' });
      return;
    }

    writePlatformFee({
      address: config.address,
      abi: config.abi,
      functionName: 'setPlatformFeePercent',
      args: [BigInt(platformFee)],
      chainId: config.chainId,
    } as any);

    toast({ title: 'Transaction submitted', description: 'Setting platform fee %...' });
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-base">{config.label}</CardTitle>
            <CardDescription className="text-xs font-mono mt-1">{config.address}</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-xs">{config.chainName}</Badge>
            <Button variant="ghost" size="sm" onClick={refetchAll} className="h-7 w-7 p-0">
              <RefreshCw className="w-3 h-3" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Current fees */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-muted/50 rounded-lg p-3">
            <p className="text-xs text-muted-foreground">Deploy Fee</p>
            <p className="text-sm font-semibold">{fmt(currentDeployFee)} {config.currency}</p>
          </div>
          <div className="bg-muted/50 rounded-lg p-3">
            <p className="text-xs text-muted-foreground">Launch Fee</p>
            <p className="text-sm font-semibold">{fmt(currentLaunchFee)} {config.currency}</p>
          </div>
          <div className="bg-muted/50 rounded-lg p-3">
            <p className="text-xs text-muted-foreground">Platform Fee</p>
            <p className="text-sm font-semibold">{currentPlatformFee != null ? `${Number(currentPlatformFee)}%` : '—'}</p>
          </div>
        </div>

        {!isOwner && (
          <div className="flex items-center gap-2 text-xs text-amber-500">
            <AlertTriangle className="w-3 h-3" />
            <span>Connected wallet is not the contract owner</span>
          </div>
        )}

        {(isSuccess || isSuccess2) && (
          <div className="flex items-center gap-2 text-xs text-green-500">
            <CheckCircle className="w-3 h-3" />
            <span>Fees updated successfully!</span>
          </div>
        )}

        <Separator />

        {/* Deploy + Launch fees */}
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Deploy Fee ({config.currency})</Label>
            <Input
              type="number"
              step="0.01"
              placeholder={fmt(currentDeployFee)}
              value={deployFee}
              onChange={(e) => setDeployFee(e.target.value)}
              className="h-8 text-sm"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Launch Fee ({config.currency})</Label>
            <Input
              type="number"
              step="0.01"
              placeholder={fmt(currentLaunchFee)}
              value={launchFee}
              onChange={(e) => setLaunchFee(e.target.value)}
              className="h-8 text-sm"
            />
          </div>
        </div>

        <Button
          onClick={handleSetFees}
          disabled={isPending || isConfirming || !isOwner}
          className="w-full"
          size="sm"
        >
          {(isPending || isConfirming) ? (
            <><Loader2 className="w-3 h-3 mr-2 animate-spin" /> Confirming...</>
          ) : (
            <><Save className="w-3 h-3 mr-2" /> Update Deploy & Launch Fees</>
          )}
        </Button>

        <Separator />

        {/* Platform fee % */}
        <div className="space-y-2">
          <div className="space-y-1">
            <Label className="text-xs">Platform Fee % (on contributions, max 50)</Label>
            <Input
              type="number"
              min="0"
              max="50"
              placeholder={currentPlatformFee != null ? String(Number(currentPlatformFee)) : '10'}
              value={platformFee}
              onChange={(e) => setPlatformFee(e.target.value)}
              className="h-8 text-sm"
            />
          </div>
          <Button
            onClick={handleSetPlatformFee}
            disabled={isPending2 || isConfirming2 || !isOwner}
            variant="outline"
            className="w-full"
            size="sm"
          >
            {(isPending2 || isConfirming2) ? (
              <><Loader2 className="w-3 h-3 mr-2 animate-spin" /> Confirming...</>
            ) : (
              <><Save className="w-3 h-3 mr-2" /> Update Platform Fee %</>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// ============================================================
// Main Component
// ============================================================

export function AdminContractFeesManager() {
  const { legacyAddress } = useLaunchpadFactory();

  const LAUNCHPAD_CONTRACTS: ContractFeeConfig[] = [
    {
      label: 'Launchpad (Gravity V3)',
      address: LAUNCHPAD_FACTORY_ADDRESS,
      abi: LAUNCHPAD_FACTORY_ABI,
      chainId: gravityChain.id,
      chainName: 'Gravity',
      currency: 'G',
      type: 'launchpad',
    },
    // optional legacy Gravity launchpad (factory + createPresale)
    ...(legacyAddress
      ? ([
          {
            label: 'Launchpad Legacy (Gravity)',
            address: legacyAddress as `0x${string}`,
            abi: LAUNCHPAD_FACTORY_ABI,
            chainId: gravityChain.id,
            chainName: 'Gravity',
            currency: 'G',
            type: 'launchpad' as const,
          },
        ] as ContractFeeConfig[])
      : []),
    {
      label: 'Launchpad (Monad)',
      address: MONAD_CONTRACTS.LAUNCHPAD as `0x${string}`,
      abi: LAUNCHPAD_FACTORY_ABI,
      chainId: monadChain.id,
      chainName: 'Monad',
      currency: 'MON',
      type: 'launchpad',
    },
  ];

  return (
    <div className="space-y-8">
      {/* NFT Factory Fees */}
      <div className="space-y-4">
        <div>
          <h3 className="text-xl font-bold">NFT Collection Factory Fees</h3>
          <p className="text-sm text-muted-foreground">
            Set deployment, collection creation, and per-mint fees for each factory contract
          </p>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
          {NFT_FACTORY_CONTRACTS.map((config) => (
            <NFTFactoryFeeCard key={config.address + config.chainId} config={config} />
          ))}
        </div>
      </div>

      <Separator />

      {/* Launchpad Fees */}
      <div className="space-y-4">
        <div>
          <h3 className="text-xl font-bold">Launchpad Factory Fees</h3>
          <p className="text-sm text-muted-foreground">
            Set token deployment fee, presale launch fee, and platform contribution percentage
          </p>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {LAUNCHPAD_CONTRACTS.map((config) => (
            <LaunchpadFeeCard key={config.address + config.chainId} config={config} />
          ))}
        </div>
      </div>
    </div>
  );
}
