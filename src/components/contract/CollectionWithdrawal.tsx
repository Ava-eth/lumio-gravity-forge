import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { useWallet } from '@/hooks/useWallet';
import { useWriteContract, useReadContract, useAccount, useBalance } from 'wagmi';
import { formatEther } from 'viem';
import { Loader2, Wallet, ArrowDownToLine } from 'lucide-react';
import { NFT_COLLECTION_ABI } from '@/config/contracts';
import { monadChain } from '@/config/chains';

interface CollectionWithdrawalProps {
  contractAddress: string;
  collectionName: string;
  chainId?: number | null;
  onWithdrawSuccess?: () => void;
}

export function CollectionWithdrawal({ contractAddress, collectionName, chainId, onWithdrawSuccess }: CollectionWithdrawalProps) {
  const { toast } = useToast();
  const { address } = useWallet();
  const { chain } = useAccount();
  const [isWithdrawing, setIsWithdrawing] = useState(false);

  const contractChainId = chainId || 1625;
  const currencySymbol = contractChainId === 8453 ? 'ETH' : contractChainId === monadChain.id ? 'MON' : 'G';

  const { writeContractAsync } = useWriteContract();

  // Get contract balance using native balance query
  const { data: balanceData, refetch: refetchBalance } = useBalance({
    address: contractAddress as `0x${string}`,
    chainId: contractChainId,
  });

  // Get owner
  const { data: owner } = useReadContract({
    address: contractAddress as `0x${string}`,
    abi: NFT_COLLECTION_ABI,
    functionName: 'owner',
    chainId: contractChainId,
  });

  const isOwner = address && owner && address.toLowerCase() === (owner as string).toLowerCase();
  const balanceFormatted = balanceData ? formatEther(balanceData.value) : '0';
  const hasBalance = balanceData && balanceData.value > 0n;

  const handleWithdraw = async () => {
    if (!address || !isOwner) {
      toast({
        title: 'Not Authorized',
        description: 'You must be the collection owner to withdraw funds.',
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

    setIsWithdrawing(true);

    try {
      if (!chain) {
        toast({
          title: 'Connection Error',
          description: 'Please connect to the correct network.',
          variant: 'destructive',
        });
        return;
      }

      const hash = await writeContractAsync({
        address: contractAddress as `0x${string}`,
        abi: NFT_COLLECTION_ABI,
        functionName: 'withdraw',
        account: address as `0x${string}`,
        chain: chain,
      });

      toast({
        title: 'Transaction Submitted',
        description: 'Waiting for confirmation...',
      });

      await refetchBalance();
      
      toast({
        title: 'Withdrawal Successful! 🎉',
        description: `Successfully withdrew ${balanceFormatted} ${currencySymbol} to your wallet.`,
      });

      if (onWithdrawSuccess) {
        onWithdrawSuccess();
      }
    } catch (error: any) {
      console.error('Withdrawal error:', error);
      
      let errorMessage = 'Failed to withdraw funds';
      
      if (error.message?.includes('User rejected') || error.message?.includes('user rejected')) {
        errorMessage = 'Transaction cancelled';
      } else if (error.message) {
        errorMessage = error.message;
      }

      toast({
        title: 'Withdrawal Failed',
        description: errorMessage,
        variant: 'destructive',
      });
    } finally {
      setIsWithdrawing(false);
    }
  };

  if (!isOwner) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Wallet className="w-5 h-5" />
          Collection Funds
        </CardTitle>
        <CardDescription>
          Withdraw accumulated minting revenue from {collectionName}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
          <div>
            <p className="text-sm text-muted-foreground">Available Balance</p>
            <p className="text-2xl font-bold">{balanceFormatted} {currencySymbol}</p>
          </div>
          <Wallet className="w-8 h-8 text-muted-foreground" />
        </div>

        <Button
          onClick={handleWithdraw}
          disabled={!hasBalance || isWithdrawing}
          className="w-full"
          size="lg"
        >
          {isWithdrawing ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Withdrawing...
            </>
          ) : (
            <>
              <ArrowDownToLine className="w-4 h-4 mr-2" />
              Withdraw Funds
            </>
          )}
        </Button>

        {!hasBalance && (
          <p className="text-sm text-muted-foreground text-center">
            No funds available to withdraw. Minting revenue will accumulate here.
          </p>
        )}

        <div className="text-xs text-muted-foreground space-y-1 pt-2 border-t">
          <p>• Funds come from users minting NFTs</p>
          <p>• Platform fees are automatically deducted</p>
          <p>• You receive the mint price you set per NFT</p>
        </div>
      </CardContent>
    </Card>
  );
}
