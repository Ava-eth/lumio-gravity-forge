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
import { useLaunchpadFactory } from '@/hooks/useLaunchpadFactory';
import { Loader2, Wallet, ArrowDownToLine, Factory, ShoppingCart, Globe, RefreshCw, Rocket } from 'lucide-react';
import { 
  NFT_COLLECTION_FACTORY_CONFIG, 
  NFT_COLLECTION_FACTORY_V1_CONFIG,
  NFT_COLLECTION_FACTORY_V3_CONFIG,
  MARKETPLACE_V1_CONTRACT_ADDRESS, 
  MARKETPLACE_V1_ABI, 
  MARKETPLACE_V2_CONFIG,
  OPEN_MARKET_CONFIG,
  OPEN_MARKET_V1_CONFIG,
  MONAD_CONTRACTS,
} from '@/config/contracts';
import { gravityChain, monadChain } from '@/config/chains';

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
  requiresRecipient?: boolean;
  onWithdrawSuccess?: () => void;
  chainId?: number;
  chainName?: string;
  currency?: string;
  explorerBase?: string;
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
  chainId,
  chainName = 'Gravity',
  currency = 'G',
  explorerBase = 'https://explorer.gravity.xyz',
}: TreasuryCardProps) {
  const { toast } = useToast();
  const { address, chain } = useAccount();
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const [recipientAddress, setRecipientAddress] = useState('');

  const { writeContractAsync, data: hash } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  // Get contract balance on the correct chain
  const { data: balanceData, refetch: refetchBalance, isLoading: balanceLoading } = useBalance({
    address: contractAddress as `0x${string}`,
    chainId,
  });

  const balanceFormatted = balanceData ? formatEther(balanceData.value) : '0';
  const hasBalance = balanceData && balanceData.value > 0n;

  const handleWithdraw = async () => {
    if (!address || !isOwner) {
      toast({ title: 'Not Authorized', description: 'Only the contract owner can withdraw funds.', variant: 'destructive' });
      return;
    }
    if (!hasBalance) {
      toast({ title: 'No Funds', description: 'There are no funds to withdraw.', variant: 'destructive' });
      return;
    }

    const withdrawTo = requiresRecipient ? (recipientAddress.trim() || address) : undefined;
    if (requiresRecipient && withdrawTo && !/^0x[a-fA-F0-9]{40}$/.test(withdrawTo)) {
      toast({ title: 'Invalid Address', description: 'Please enter a valid address.', variant: 'destructive' });
      return;
    }

    setIsWithdrawing(true);
    try {
      const txHash = await writeContractAsync({
        address: contractAddress as `0x${string}`,
        abi,
        functionName: withdrawFunctionName,
        args: requiresRecipient ? [withdrawTo as `0x${string}`] : undefined,
        chainId,
      } as any);

      toast({ title: 'Transaction Submitted', description: `Withdrawing from ${contractName}...` });
      setTimeout(() => {
        refetchBalance();
        if (onWithdrawSuccess) onWithdrawSuccess();
      }, 3000);
      toast({ title: 'Withdrawal Initiated! 🎉', description: `Transaction: ${txHash.slice(0, 10)}...` });
    } catch (error: any) {
      console.error('Withdrawal error:', error);
      if (error.message?.includes('User rejected')) {
        toast({ title: 'Transaction Cancelled', description: 'You rejected the transaction.' });
      } else {
        toast({ title: 'Withdrawal Failed', description: error.shortMessage || error.message || 'Failed to withdraw funds.', variant: 'destructive' });
      }
    } finally {
      setIsWithdrawing(false);
    }
  };

  const isProcessing = isWithdrawing || isConfirming;

  return (
    <Card className="relative overflow-hidden">
      <div className="absolute top-0 right-0 w-32 h-32 opacity-5">{icon}</div>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10 text-primary">{icon}</div>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <CardTitle className="text-lg">{title}</CardTitle>
              <Badge variant="outline" className="text-xs">{chainName}</Badge>
            </div>
            <CardDescription>{description}</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Contract:</span>
          <a href={`${explorerBase}/address/${contractAddress}`} target="_blank" rel="noopener noreferrer" className="text-blue-500 hover:underline font-mono text-xs">
            {contractAddress.slice(0, 10)}...{contractAddress.slice(-8)}
          </a>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Balance:</span>
          <div className="flex items-center gap-2">
            {balanceLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <span className="text-2xl font-bold text-primary">{Number(balanceFormatted).toFixed(4)}</span>
                <span className="text-lg text-muted-foreground">{currency}</span>
              </>
            )}
            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => refetchBalance()} disabled={balanceLoading}>
              <RefreshCw className={`w-3 h-3 ${balanceLoading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>

        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Owner Status:</span>
          <Badge variant={isOwner ? 'default' : 'secondary'}>{isOwner ? 'You are owner' : 'Not owner'}</Badge>
        </div>

        <Separator />

        {requiresRecipient && (
          <div className="space-y-2">
            <Label htmlFor={`recipient-${contractAddress}`} className="text-sm">Recipient Address</Label>
            <Input
              id={`recipient-${contractAddress}`}
              type="text"
              placeholder={address || "0x..."}
              value={recipientAddress}
              onChange={(e) => setRecipientAddress(e.target.value)}
              className="font-mono text-sm"
            />
            <p className="text-xs text-muted-foreground">Leave empty to withdraw to your connected wallet</p>
          </div>
        )}

        <Button
          onClick={handleWithdraw}
          disabled={!isOwner || !hasBalance || isProcessing || (requiresRecipient && recipientAddress.trim() !== '' && !/^0x[a-fA-F0-9]{40}$/.test(recipientAddress.trim()))}
          className="w-full"
          variant={hasBalance ? 'default' : 'secondary'}
        >
          {isProcessing ? (
            <><Loader2 className="w-4 h-4 mr-2 animate-spin" />{isConfirming ? 'Confirming...' : 'Withdrawing...'}</>
          ) : (
            <><ArrowDownToLine className="w-4 h-4 mr-2" />Withdraw {hasBalance ? `${Number(balanceFormatted).toFixed(4)} ${currency}` : '(No funds)'}</>
          )}
        </Button>

        {!isOwner && (
          <p className="text-xs text-muted-foreground text-center">Connect the contract owner wallet to withdraw</p>
        )}
      </CardContent>
    </Card>
  );
}

export default function TreasuryManager() {
  const { address } = useAccount();

  // ── Gravity Contracts ──
  const { data: factoryV1Owner } = useReadContract({ address: NFT_COLLECTION_FACTORY_V1_CONFIG.address as `0x${string}`, abi: NFT_COLLECTION_FACTORY_V1_CONFIG.abi, functionName: 'owner', chainId: gravityChain.id });
  const { data: factoryV2Owner } = useReadContract({ address: NFT_COLLECTION_FACTORY_CONFIG.address as `0x${string}`, abi: NFT_COLLECTION_FACTORY_CONFIG.abi, functionName: 'owner', chainId: gravityChain.id });
  const { data: factoryV3Owner } = useReadContract({ address: NFT_COLLECTION_FACTORY_V3_CONFIG.address as `0x${string}`, abi: NFT_COLLECTION_FACTORY_V3_CONFIG.abi, functionName: 'owner', chainId: gravityChain.id });
  const { data: lumioMarketV1Treasury } = useReadContract({ address: MARKETPLACE_V1_CONTRACT_ADDRESS as `0x${string}`, abi: MARKETPLACE_V1_ABI, functionName: 'treasury', chainId: gravityChain.id });
  const { data: marketplaceV2Owner } = useReadContract({ address: MARKETPLACE_V2_CONFIG.address as `0x${string}`, abi: MARKETPLACE_V2_CONFIG.abi, functionName: 'owner', chainId: gravityChain.id });
  const { data: openMarketV2Owner } = useReadContract({ address: OPEN_MARKET_CONFIG.address as `0x${string}`, abi: OPEN_MARKET_CONFIG.abi, functionName: 'owner', chainId: gravityChain.id });
  const { data: openMarketV1Owner } = useReadContract({ address: OPEN_MARKET_V1_CONFIG.address as `0x${string}`, abi: OPEN_MARKET_V1_CONFIG.abi, functionName: 'owner', chainId: gravityChain.id });
  const { data: launchpadFactoryOwner } = useReadContract({ address: LAUNCHPAD_FACTORY_ADDRESS, abi: LAUNCHPAD_FACTORY_ABI, functionName: 'owner', chainId: gravityChain.id });
  const { legacyAddress } = useLaunchpadFactory();
  const { data: legacyLaunchpadOwner } = useReadContract({ address: legacyAddress as `0x${string}` | undefined, abi: LAUNCHPAD_FACTORY_ABI, functionName: 'owner', chainId: gravityChain.id, query: { enabled: Boolean(legacyAddress) } });

  // ── Monad Contracts ──
  const { data: monadFactoryOwner } = useReadContract({ address: MONAD_CONTRACTS.NFT_COLLECTION_FACTORY_V3 as `0x${string}`, abi: NFT_COLLECTION_FACTORY_V3_CONFIG.abi, functionName: 'owner', chainId: monadChain.id });
  const { data: monadMarketplaceOwner } = useReadContract({ address: MONAD_CONTRACTS.MARKETPLACE as `0x${string}`, abi: MARKETPLACE_V2_CONFIG.abi, functionName: 'owner', chainId: monadChain.id });
  const { data: monadOpenMarketOwner } = useReadContract({ address: MONAD_CONTRACTS.OPEN_MARKET as `0x${string}`, abi: OPEN_MARKET_CONFIG.abi, functionName: 'owner', chainId: monadChain.id });
  const { data: monadLaunchpadOwner } = useReadContract({ address: MONAD_CONTRACTS.LAUNCHPAD as `0x${string}`, abi: LAUNCHPAD_FACTORY_ABI, functionName: 'owner', chainId: monadChain.id });

  const isOwnerOf = (owner: unknown) => address && owner && address.toLowerCase() === String(owner).toLowerCase();

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Wallet className="w-5 h-5" />Treasury Management</CardTitle>
          <CardDescription>View and withdraw accumulated platform fees from smart contracts across all chains.</CardDescription>
        </CardHeader>
      </Card>

      {/* ── Gravity Chain ── */}
      <div className="space-y-3">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Badge variant="outline">Gravity</Badge>
          Gravity Chain Contracts
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <TreasuryCard title="Factory V2 (Current)" description="Deployment fees + Mint platform fees" icon={<Factory className="w-6 h-6" />} contractAddress={NFT_COLLECTION_FACTORY_CONFIG.address} contractName="NFT Collection Factory V2" withdrawFunctionName="withdrawTreasury" abi={NFT_COLLECTION_FACTORY_CONFIG.abi} isOwner={!!isOwnerOf(factoryV2Owner)} chainId={gravityChain.id} chainName="Gravity" currency="G" explorerBase="https://explorer.gravity.xyz" />
          <TreasuryCard title="Factory V3 (Multi-Phase)" description="OG/WL/Public phase minting fees" icon={<Factory className="w-6 h-6" />} contractAddress={NFT_COLLECTION_FACTORY_V3_CONFIG.address} contractName="NFT Collection Factory V3" withdrawFunctionName="withdrawTreasury" abi={NFT_COLLECTION_FACTORY_V3_CONFIG.abi} isOwner={!!isOwnerOf(factoryV3Owner)} chainId={gravityChain.id} chainName="Gravity" currency="G" explorerBase="https://explorer.gravity.xyz" />
          <TreasuryCard title="Factory V1 (Legacy)" description="Deprecated - withdraw remaining funds" icon={<Factory className="w-6 h-6" />} contractAddress={NFT_COLLECTION_FACTORY_V1_CONFIG.address} contractName="NFT Collection Factory V1" withdrawFunctionName="withdrawTreasury" abi={NFT_COLLECTION_FACTORY_V1_CONFIG.abi} isOwner={!!isOwnerOf(factoryV1Owner)} chainId={gravityChain.id} chainName="Gravity" currency="G" explorerBase="https://explorer.gravity.xyz" />
          <TreasuryCard title="Marketplace V1" description="2.5% sales fees from V1 collections" icon={<ShoppingCart className="w-6 h-6" />} contractAddress={MARKETPLACE_V1_CONTRACT_ADDRESS} contractName="Lumio Marketplace V1" withdrawFunctionName="withdrawDust" abi={MARKETPLACE_V1_ABI} isOwner={!!isOwnerOf(lumioMarketV1Treasury)} requiresRecipient={true} chainId={gravityChain.id} chainName="Gravity" currency="G" explorerBase="https://explorer.gravity.xyz" />
          <TreasuryCard title="Marketplace V2" description="2.5% sales fees, offers, auctions" icon={<ShoppingCart className="w-6 h-6" />} contractAddress={MARKETPLACE_V2_CONFIG.address} contractName="Lumio Marketplace V2" withdrawFunctionName="withdrawDust" abi={MARKETPLACE_V2_CONFIG.abi} isOwner={!!isOwnerOf(marketplaceV2Owner)} requiresRecipient={true} chainId={gravityChain.id} chainName="Gravity" currency="G" explorerBase="https://explorer.gravity.xyz" />
          <TreasuryCard title="Open Market V2" description="2.5% sales fees from external collections" icon={<Globe className="w-6 h-6" />} contractAddress={OPEN_MARKET_CONFIG.address} contractName="Open Market V2" withdrawFunctionName="withdraw" abi={OPEN_MARKET_CONFIG.abi} isOwner={!!isOwnerOf(openMarketV2Owner)} chainId={gravityChain.id} chainName="Gravity" currency="G" explorerBase="https://explorer.gravity.xyz" />
          <TreasuryCard title="Open Market V1" description="2.5% sales fees from legacy listings" icon={<Globe className="w-6 h-6" />} contractAddress={OPEN_MARKET_V1_CONFIG.address} contractName="Open Market V1" withdrawFunctionName="withdraw" abi={OPEN_MARKET_V1_CONFIG.abi} isOwner={!!isOwnerOf(openMarketV1Owner)} chainId={gravityChain.id} chainName="Gravity" currency="G" explorerBase="https://explorer.gravity.xyz" />
          <TreasuryCard title="Launchpad Factory (Active)" description="Deployment fees, launch fees, 10% platform cut" icon={<Rocket className="w-6 h-6" />} contractAddress={LAUNCHPAD_FACTORY_ADDRESS} contractName="Launchpad Factory" withdrawFunctionName="withdrawTreasury" abi={LAUNCHPAD_FACTORY_ABI} isOwner={!!isOwnerOf(launchpadFactoryOwner)} chainId={gravityChain.id} chainName="Gravity" currency="G" explorerBase="https://explorer.gravity.xyz" />
          {/* Optional legacy launchpad treasury (Gravity) */}
          {(() => {
            const { legacyAddress } = useLaunchpadFactory();
            if (!legacyAddress) return null;
            return (
              <TreasuryCard title="Launchpad Factory (Legacy)" description="Legacy factory (deploy + presale)" icon={<Rocket className="w-6 h-6" />} contractAddress={legacyAddress} contractName="Launchpad Factory (Legacy)" withdrawFunctionName="withdrawTreasury" abi={LAUNCHPAD_FACTORY_ABI} isOwner={!!isOwnerOf(legacyLaunchpadOwner)} chainId={gravityChain.id} chainName="Gravity" currency="G" explorerBase="https://explorer.gravity.xyz" />
            );
          })()}
        </div>
      </div>

      <Separator />

      {/* ── Monad Chain ── */}
      <div className="space-y-3">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Badge variant="outline" className="border-purple-500 text-purple-500">Monad</Badge>
          Monad Chain Contracts
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <TreasuryCard title="Factory V3 (Monad)" description="OG/WL/Public phase minting fees" icon={<Factory className="w-6 h-6" />} contractAddress={MONAD_CONTRACTS.NFT_COLLECTION_FACTORY_V3} contractName="Monad NFT Factory V3" withdrawFunctionName="withdrawTreasury" abi={NFT_COLLECTION_FACTORY_V3_CONFIG.abi} isOwner={!!isOwnerOf(monadFactoryOwner)} chainId={monadChain.id} chainName="Monad" currency="MON" explorerBase="https://explorer.monad.xyz" />
          <TreasuryCard title="Marketplace (Monad)" description="2.5% sales fees from Monad collections" icon={<ShoppingCart className="w-6 h-6" />} contractAddress={MONAD_CONTRACTS.MARKETPLACE} contractName="Monad Marketplace" withdrawFunctionName="withdrawDust" abi={MARKETPLACE_V2_CONFIG.abi} isOwner={!!isOwnerOf(monadMarketplaceOwner)} requiresRecipient={true} chainId={monadChain.id} chainName="Monad" currency="MON" explorerBase="https://explorer.monad.xyz" />
          <TreasuryCard title="Open Market (Monad)" description="2.5% sales fees from Monad external collections" icon={<Globe className="w-6 h-6" />} contractAddress={MONAD_CONTRACTS.OPEN_MARKET} contractName="Monad Open Market" withdrawFunctionName="withdraw" abi={OPEN_MARKET_CONFIG.abi} isOwner={!!isOwnerOf(monadOpenMarketOwner)} chainId={monadChain.id} chainName="Monad" currency="MON" explorerBase="https://explorer.monad.xyz" />
          <TreasuryCard title="Launchpad (Monad)" description="Deployment fees, launch fees, platform cut" icon={<Rocket className="w-6 h-6" />} contractAddress={MONAD_CONTRACTS.LAUNCHPAD} contractName="Monad Launchpad" withdrawFunctionName="withdrawTreasury" abi={LAUNCHPAD_FACTORY_ABI} isOwner={!!isOwnerOf(monadLaunchpadOwner)} chainId={monadChain.id} chainName="Monad" currency="MON" explorerBase="https://explorer.monad.xyz" />
        </div>
      </div>

      <Separator />

      {/* Fee Breakdown Info */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Fee Structure</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
            <div className="space-y-2">
              <h4 className="font-semibold flex items-center gap-2">Factory V2 (Current)</h4>
              <ul className="list-disc list-inside text-muted-foreground space-y-1">
                <li>Collection Deployment: 50 G / 1000 MON</li>
                <li>Mint Platform Fee: Variable %</li>
                <li>Bulk whitelist support</li>
              </ul>
            </div>
            <div className="space-y-2">
              <h4 className="font-semibold flex items-center gap-2"><Factory className="w-4 h-4" />Factory V3 (Multi-Phase)</h4>
              <ul className="list-disc list-inside text-muted-foreground space-y-1">
                <li>OG, WL, Public mint phases</li>
                <li>Per-phase pricing & limits</li>
                <li>Allowlist per phase</li>
              </ul>
            </div>
            <div className="space-y-2">
              <h4 className="font-semibold flex items-center gap-2"><Factory className="w-4 h-4" />Factory V1 (Legacy)</h4>
              <ul className="list-disc list-inside text-muted-foreground space-y-1">
                <li>Deprecated for new deployments</li>
                <li>Existing collections still work</li>
              </ul>
            </div>
            <div className="space-y-2">
              <h4 className="font-semibold flex items-center gap-2"><ShoppingCart className="w-4 h-4" />Marketplace</h4>
              <ul className="list-disc list-inside text-muted-foreground space-y-1">
                <li>Sales Fee: 2.5% of sale price</li>
                <li>Both Gravity and Monad</li>
              </ul>
            </div>
            <div className="space-y-2">
              <h4 className="font-semibold flex items-center gap-2"><Globe className="w-4 h-4" />Open Market</h4>
              <ul className="list-disc list-inside text-muted-foreground space-y-1">
                <li>Sales Fee: 2.5% of sale price</li>
                <li>External/public collections</li>
                <li>Collection offers support</li>
              </ul>
            </div>
            <div className="space-y-2">
              <h4 className="font-semibold flex items-center gap-2"><Rocket className="w-4 h-4" />Launchpad</h4>
              <ul className="list-disc list-inside text-muted-foreground space-y-1">
                <li>Deploy Fee + Launch Fee</li>
                <li>10% platform cut on contributions</li>
                <li>Gravity & Monad support</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
