import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { LAUNCHPAD_FACTORY_ADDRESS, LAUNCHPAD_FACTORY_ABI } from '@/hooks/useLaunchpadFactory';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useAccount, useBalance, useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { formatEther } from 'viem';
import { Loader2, Wallet, ArrowDownToLine, Factory, ShoppingCart, Globe, RefreshCw, Rocket } from 'lucide-react';
import { 
  NFT_COLLECTION_FACTORY_CONFIG, 
  NFT_COLLECTION_FACTORY_V1_CONFIG,
  NFT_COLLECTION_FACTORY_V3_CONFIG,
  MARKETPLACE_V1_CONTRACT_ADDRESS, 
  MARKETPLACE_V1_ABI, 
  MARKETPLACE_V2_CONFIG,
  OPEN_MARKET_CONFIG,
  OPEN_MARKET_V1_CONFIG 
} from '@/config/contracts';
import { gravityChain } from '@/config/wagmi';

interface TreasuryCardProps {
  title: string;
  description: string;
  icon: React.ReactNode;
  contractAddress: string;
  contractName: string;
  withdrawFunctionName: string;
  abi: readonly any[];
  ownerAddress?: string;
  isOwner: boolean;
  requiresRecipient?: boolean; // For functions like withdrawDust(address to)
  onWithdrawSuccess?: () => void;
}

function TreasuryCard({
  title,
  description,
  icon,
  contractAddress,
  contractName,
  withdrawFunctionName,
  abi,
  isOwner,
  requiresRecipient = false,
  onWithdrawSuccess,
}: TreasuryCardProps) {
  const { toast } = useToast();
  const { address, chain } = useAccount();
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const [recipientAddress, setRecipientAddress] = useState('');

  const { writeContractAsync, data: hash } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  // Get contract balance
  const { data: balanceData, refetch: refetchBalance, isLoading: balanceLoading } = useBalance({
    address: contractAddress as `0x${string}`,
  });

  const balanceInG = balanceData ? formatEther(balanceData.value) : '0';
  const hasBalance = balanceData && balanceData.value > 0n;

  const handleWithdraw = async () => {
    if (!address || !isOwner) {
      toast({
        title: 'Not Authorized',
        description: 'Only the contract owner can withdraw funds.',
        variant: 'destructive',
      });
      return;
    }

    if (!hasBalance) {
      toast({
        title: 'No Funds',
        description: 'There are no funds to withdraw.',
        variant: 'destructive',
      });
      return;
    }

    // Validate recipient address if required
    const withdrawTo = requiresRecipient 
      ? (recipientAddress.trim() || address) 
      : undefined;
    
    if (requiresRecipient && withdrawTo) {
      if (!/^0x[a-fA-F0-9]{40}$/.test(withdrawTo)) {
        toast({
          title: 'Invalid Address',
          description: 'Please enter a valid Ethereum address for the recipient.',
          variant: 'destructive',
        });
        return;
      }
    }

    setIsWithdrawing(true);

    try {
      const txHash = await writeContractAsync({
        address: contractAddress as `0x${string}`,
        abi: abi,
        functionName: withdrawFunctionName,
        args: requiresRecipient ? [withdrawTo as `0x${string}`] : undefined,
        account: address as `0x${string}`,
        chain: chain || gravityChain,
      });

      toast({
        title: 'Transaction Submitted',
        description: `Withdrawing from ${contractName}...`,
      });

      // Wait a bit then refetch
      setTimeout(() => {
        refetchBalance();
        if (onWithdrawSuccess) onWithdrawSuccess();
      }, 3000);

      toast({
        title: 'Withdrawal Initiated! 🎉',
        description: `Transaction: ${txHash.slice(0, 10)}...`,
      });
    } catch (error: any) {
      console.error('Withdrawal error:', error);
      
      if (error.message?.includes('User rejected')) {
        toast({
          title: 'Transaction Cancelled',
          description: 'You rejected the transaction.',
        });
      } else {
        toast({
          title: 'Withdrawal Failed',
          description: error.shortMessage || error.message || 'Failed to withdraw funds.',
          variant: 'destructive',
        });
      }
    } finally {
      setIsWithdrawing(false);
    }
  };

  const isProcessing = isWithdrawing || isConfirming;

  return (
    <Card className="relative overflow-hidden">
      <div className="absolute top-0 right-0 w-32 h-32 opacity-5">
        {icon}
      </div>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10 text-primary">
            {icon}
          </div>
          <div>
            <CardTitle className="text-lg">{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Contract Address */}
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Contract:</span>
          <a
            href={`https://explorer.gravity.xyz/address/${contractAddress}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-500 hover:underline font-mono text-xs"
          >
            {contractAddress.slice(0, 10)}...{contractAddress.slice(-8)}
          </a>
        </div>

        {/* Balance */}
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Balance:</span>
          <div className="flex items-center gap-2">
            {balanceLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <span className="text-2xl font-bold text-primary">
                  {Number(balanceInG).toFixed(4)}
                </span>
                <span className="text-lg text-muted-foreground">G</span>
              </>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              onClick={() => refetchBalance()}
              disabled={balanceLoading}
            >
              <RefreshCw className={`w-3 h-3 ${balanceLoading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>

        {/* Owner Status */}
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Owner Status:</span>
          <Badge variant={isOwner ? 'default' : 'secondary'}>
            {isOwner ? 'You are owner' : 'Not owner'}
          </Badge>
        </div>

        <Separator />

        {/* Recipient Address Input (for withdrawDust) */}
        {requiresRecipient && (
          <div className="space-y-2">
            <Label htmlFor="recipient" className="text-sm">
              Recipient Address
            </Label>
            <Input
              id="recipient"
              type="text"
              placeholder={address || "0x..."}
              value={recipientAddress}
              onChange={(e) => setRecipientAddress(e.target.value)}
              className="font-mono text-sm"
            />
            <p className="text-xs text-muted-foreground">
              Leave empty to withdraw to your connected wallet
            </p>
          </div>
        )}

        {/* Withdraw Button */}
        <Button
          onClick={handleWithdraw}
          disabled={
            !isOwner || 
            !hasBalance || 
            isProcessing || 
            (requiresRecipient && recipientAddress.trim() !== '' && !/^0x[a-fA-F0-9]{40}$/.test(recipientAddress.trim()))
          }
          className="w-full"
          variant={hasBalance ? 'default' : 'secondary'}
        >
          {isProcessing ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              {isConfirming ? 'Confirming...' : 'Withdrawing...'}
            </>
          ) : (
            <>
              <ArrowDownToLine className="w-4 h-4 mr-2" />
              Withdraw {hasBalance ? `${Number(balanceInG).toFixed(4)} G` : '(No funds)'}
            </>
          )}
        </Button>

        {!isOwner && (
          <p className="text-xs text-muted-foreground text-center">
            Connect the contract owner wallet to withdraw
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export default function TreasuryManager() {
  const { address } = useAccount();

  // Get Factory V1 owner (deprecated, but may still have funds)
  const { data: factoryV1Owner } = useReadContract({
    address: NFT_COLLECTION_FACTORY_V1_CONFIG.address as `0x${string}`,
    abi: NFT_COLLECTION_FACTORY_V1_CONFIG.abi,
    functionName: 'owner',
  });

  // Get Factory V2 owner (current default)
  const { data: factoryV2Owner } = useReadContract({
    address: NFT_COLLECTION_FACTORY_CONFIG.address as `0x${string}`,
    abi: NFT_COLLECTION_FACTORY_CONFIG.abi,
    functionName: 'owner',
  });

  // Get Factory V3 owner (multi-phase minting)
  const { data: factoryV3Owner } = useReadContract({
    address: NFT_COLLECTION_FACTORY_V3_CONFIG.address as `0x${string}`,
    abi: NFT_COLLECTION_FACTORY_V3_CONFIG.abi,
    functionName: 'owner',
  });

  // Get Lumio Marketplace V1 treasury (not owner!)
  const { data: lumioMarketV1Treasury } = useReadContract({
    address: MARKETPLACE_V1_CONTRACT_ADDRESS as `0x${string}`,
    abi: MARKETPLACE_V1_ABI,
    functionName: 'treasury',
  });

  // Get Marketplace V2 owner (uses Ownable pattern)
  const { data: marketplaceV2Owner } = useReadContract({
    address: MARKETPLACE_V2_CONFIG.address as `0x${string}`,
    abi: MARKETPLACE_V2_CONFIG.abi,
    functionName: 'owner',
  });

  // Get Open Market V2 owner
  const { data: openMarketV2Owner } = useReadContract({
    address: OPEN_MARKET_CONFIG.address as `0x${string}`,
    abi: OPEN_MARKET_CONFIG.abi,
    functionName: 'owner',
  });

  // Get Open Market V1 owner
  const { data: openMarketV1Owner } = useReadContract({
    address: OPEN_MARKET_V1_CONFIG.address as `0x${string}`,
    abi: OPEN_MARKET_V1_CONFIG.abi,
    functionName: 'owner',
  });

  // Get Launchpad Factory owner
  const { data: launchpadFactoryOwner } = useReadContract({
    address: LAUNCHPAD_FACTORY_ADDRESS,
    abi: LAUNCHPAD_FACTORY_ABI,
    functionName: 'owner',
  });

  const isFactoryV1Owner = address && factoryV1Owner && address.toLowerCase() === (factoryV1Owner as string).toLowerCase();
  const isFactoryV2Owner = address && factoryV2Owner && address.toLowerCase() === (factoryV2Owner as string).toLowerCase();
  const isFactoryV3Owner = address && factoryV3Owner && address.toLowerCase() === (factoryV3Owner as string).toLowerCase();
  const isLumioMarketV1Treasury = address && lumioMarketV1Treasury && address.toLowerCase() === (lumioMarketV1Treasury as string).toLowerCase();
  const isMarketplaceV2Owner = address && marketplaceV2Owner && address.toLowerCase() === (marketplaceV2Owner as string).toLowerCase();
  const isOpenMarketV2Owner = address && openMarketV2Owner && address.toLowerCase() === (openMarketV2Owner as string).toLowerCase();
  const isOpenMarketV1Owner = address && openMarketV1Owner && address.toLowerCase() === (openMarketV1Owner as string).toLowerCase();
  const isLaunchpadFactoryOwner = address && launchpadFactoryOwner && address.toLowerCase() === (launchpadFactoryOwner as string).toLowerCase();

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wallet className="w-5 h-5" />
            Treasury Management
          </CardTitle>
          <CardDescription>
            View and withdraw accumulated platform fees from smart contracts.
            Each contract holds fees from different platform activities.
          </CardDescription>
        </CardHeader>
      </Card>

      {/* Treasury Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* NFT Collection Factory V2 - Current Default */}
        <TreasuryCard
          title="Factory V2 (Current)"
          description="Deployment fees + Mint platform fees"
          icon={<Factory className="w-6 h-6" />}
          contractAddress={NFT_COLLECTION_FACTORY_CONFIG.address}
          contractName="NFT Collection Factory V2"
          withdrawFunctionName="withdrawTreasury"
          abi={NFT_COLLECTION_FACTORY_CONFIG.abi}
          isOwner={!!isFactoryV2Owner}
        />

        {/* NFT Collection Factory V3 - Multi-phase minting */}
        <TreasuryCard
          title="Factory V3 (Multi-Phase)"
          description="OG/WL/Public phase minting fees"
          icon={<Factory className="w-6 h-6" />}
          contractAddress={NFT_COLLECTION_FACTORY_V3_CONFIG.address}
          contractName="NFT Collection Factory V3"
          withdrawFunctionName="withdrawTreasury"
          abi={NFT_COLLECTION_FACTORY_V3_CONFIG.abi}
          isOwner={!!isFactoryV3Owner}
        />

        {/* NFT Collection Factory V1 - Deprecated but may have funds */}
        <TreasuryCard
          title="Factory V1 (Legacy)"
          description="Deprecated - withdraw remaining funds"
          icon={<Factory className="w-6 h-6" />}
          contractAddress={NFT_COLLECTION_FACTORY_V1_CONFIG.address}
          contractName="NFT Collection Factory V1"
          withdrawFunctionName="withdrawTreasury"
          abi={NFT_COLLECTION_FACTORY_V1_CONFIG.abi}
          isOwner={!!isFactoryV1Owner}
        />

        {/* Lumio Marketplace V1 - Sales Fees for Factory Collections */}
        <TreasuryCard
          title="Marketplace V1"
          description="2.5% sales fees from V1 collections"
          icon={<ShoppingCart className="w-6 h-6" />}
          contractAddress={MARKETPLACE_V1_CONTRACT_ADDRESS}
          contractName="Lumio Marketplace V1"
          withdrawFunctionName="withdrawDust"
          abi={MARKETPLACE_V1_ABI}
          isOwner={!!isLumioMarketV1Treasury}
          requiresRecipient={true}
        />

        {/* Lumio Marketplace V2 - New features, multi-factory support */}
        <TreasuryCard
          title="Marketplace V2"
          description="2.5% sales fees, offers, auctions"
          icon={<ShoppingCart className="w-6 h-6" />}
          contractAddress={MARKETPLACE_V2_CONFIG.address}
          contractName="Lumio Marketplace V2"
          withdrawFunctionName="withdrawDust"
          abi={MARKETPLACE_V2_CONFIG.abi}
          isOwner={!!isMarketplaceV2Owner}
          requiresRecipient={true}
        />

        {/* Open Market V2 - Sales Fees for External Collections (with Collection Offers) */}
        <TreasuryCard
          title="Open Market V2"
          description="2.5% sales fees from external collections + collection offers"
          icon={<Globe className="w-6 h-6" />}
          contractAddress={OPEN_MARKET_CONFIG.address}
          contractName="Open Market V2"
          withdrawFunctionName="withdraw"
          abi={OPEN_MARKET_CONFIG.abi}
          isOwner={!!isOpenMarketV2Owner}
        />

        {/* Open Market V1 - Legacy Sales Fees */}
        <TreasuryCard
          title="Open Market V1"
          description="2.5% sales fees from legacy external listings"
          icon={<Globe className="w-6 h-6" />}
          contractAddress={OPEN_MARKET_V1_CONFIG.address}
          contractName="Open Market V1"
          withdrawFunctionName="withdraw"
          abi={OPEN_MARKET_V1_CONFIG.abi}
          isOwner={!!isOpenMarketV1Owner}
        />

        {/* Launchpad Factory - Deployment + Launch + Platform Fees */}
        <TreasuryCard
          title="Launchpad Factory"
          description="Deployment fees, launch fees, 10% platform cut"
          icon={<Rocket className="w-6 h-6" />}
          contractAddress={LAUNCHPAD_FACTORY_ADDRESS}
          contractName="Launchpad Factory"
          withdrawFunctionName="withdrawTreasury"
          abi={LAUNCHPAD_FACTORY_ABI}
          isOwner={!!isLaunchpadFactoryOwner}
        />
      </div>

      {/* Fee Breakdown Info */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Fee Structure</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
            <div className="space-y-2">
              <h4 className="font-semibold flex items-center gap-2">
                Factory V2 (Current)
              </h4>
              <ul className="list-disc list-inside text-muted-foreground space-y-1">
                <li>Collection Deployment: 50 G</li>
                <li>Mint Platform Fee: Variable %</li>
                <li>Bulk whitelist support</li>
              </ul>
            </div>
            <div className="space-y-2">
              <h4 className="font-semibold flex items-center gap-2">
                <Factory className="w-4 h-4" />
                Factory V3 (Multi-Phase)
              </h4>
              <ul className="list-disc list-inside text-muted-foreground space-y-1">
                <li>OG, WL, Public mint phases</li>
                <li>Per-phase pricing & limits</li>
                <li>Allowlist per phase</li>
              </ul>
            </div>
            <div className="space-y-2">
              <h4 className="font-semibold flex items-center gap-2">
                <Factory className="w-4 h-4" />
                Factory V1 (Legacy)
              </h4>
              <ul className="list-disc list-inside text-muted-foreground space-y-1">
                <li>Deprecated for new deployments</li>
                <li>Existing collections still work</li>
              </ul>
            </div>
            <div className="space-y-2">
              <h4 className="font-semibold flex items-center gap-2">
                <ShoppingCart className="w-4 h-4" />
                Marketplace V1
              </h4>
              <ul className="list-disc list-inside text-muted-foreground space-y-1">
                <li>Sales Fee: 2.5% of sale price</li>
                <li>V1 Factory collections only</li>
              </ul>
            </div>
            <div className="space-y-2">
              <h4 className="font-semibold flex items-center gap-2">
                Marketplace V2
              </h4>
              <ul className="list-disc list-inside text-muted-foreground space-y-1">
                <li>Sales Fee: 2.5% of sale price</li>
                <li>Offers, auctions, royalty splits</li>
                <li>Multi-factory support (V1 + V2)</li>
              </ul>
            </div>
            <div className="space-y-2">
              <h4 className="font-semibold flex items-center gap-2">
                <Globe className="w-4 h-4" />
                Open Market V2
              </h4>
              <ul className="list-disc list-inside text-muted-foreground space-y-1">
                <li>Sales Fee: 2.5% of sale price</li>
                <li>External/public collections</li>
                <li>Collection offers support</li>
              </ul>
            </div>
            <div className="space-y-2">
              <h4 className="font-semibold flex items-center gap-2">
                <Globe className="w-4 h-4" />
                Open Market V1 (Legacy)
              </h4>
              <ul className="list-disc list-inside text-muted-foreground space-y-1">
                <li>Sales Fee: 2.5% of sale price</li>
                <li>Legacy external listings</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
