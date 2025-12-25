import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Loader2, Coins, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useLPMint } from '@/hooks/useLPMint';
import { cn } from '@/lib/utils';

interface LPMintButtonProps {
  collectionAddress: string;
  lpPrice: number;
  lpEnabled: boolean;
  walletAddress: string | undefined;
  isConnected: boolean;
  quantity: number;
  onMintSuccess?: () => void;
  onMintStart?: () => void;
  disabled?: boolean;
  className?: string;
  mint: (params: { amount: number; collectionAddress: string }) => void;
  isLoading: boolean;
}

export function LPMintButton({
  collectionAddress,
  lpPrice,
  lpEnabled,
  walletAddress,
  isConnected,
  quantity,
  onMintSuccess,
  onMintStart,
  disabled = false,
  className,
  mint,
  isLoading,
}: LPMintButtonProps) {
  const { toast } = useToast();
  const [isLPMinting, setIsLPMinting] = useState(false);
  const [currentReferenceId, setCurrentReferenceId] = useState<string | null>(null);
  
  const {
    lpBalance,
    isLoadingBalance,
    isPurchasing,
    fetchLPBalance,
    initiateLPPurchase,
    confirmLPPurchase,
    cancelLPPurchase,
    checkSufficientBalance,
  } = useLPMint();

  // Fetch LP balance on mount
  useEffect(() => {
    if (walletAddress && lpEnabled) {
      fetchLPBalance(walletAddress);
    }
  }, [walletAddress, lpEnabled, fetchLPBalance]);

  const totalLPCost = lpPrice * quantity;
  const hasSufficientLP = checkSufficientBalance(totalLPCost);

  const handleLPMint = async () => {
    if (!walletAddress || !lpEnabled) return;
    
    // Check balance first
    if (!hasSufficientLP) {
      toast({
        title: 'Insufficient LP Balance',
        description: `You need ${totalLPCost} LP but only have ${lpBalance?.balance || 0} LP`,
        variant: 'destructive',
      });
      return;
    }

    setIsLPMinting(true);
    onMintStart?.();

    try {
      // Step 1: Initiate LP purchase
      toast({
        title: 'Initiating LP Purchase',
        description: `Reserving ${totalLPCost} LP for mint...`,
      });

      const purchaseResult = await initiateLPPurchase({
        walletAddress,
        lpAmount: totalLPCost,
        type: 'nft',
        itemId: `${collectionAddress}/${quantity}`,
      });

      if (!purchaseResult) {
        setIsLPMinting(false);
        return;
      }

      setCurrentReferenceId(purchaseResult.referenceId);

      // Step 2: Execute the on-chain mint (price should be 0 for LP collections)
      toast({
        title: 'Minting NFT',
        description: 'Please confirm the transaction in your wallet...',
      });

      mint({
        amount: quantity,
        collectionAddress,
      });

    } catch (error: any) {
      console.error('LP mint error:', error);
      
      // Cancel the LP purchase if mint failed
      if (currentReferenceId) {
        await cancelLPPurchase(currentReferenceId);
        setCurrentReferenceId(null);
      }
      
      toast({
        title: 'Mint Failed',
        description: error.message || 'Failed to mint with LP',
        variant: 'destructive',
      });
      setIsLPMinting(false);
    }
  };

  // Effect to confirm LP purchase after successful mint
  useEffect(() => {
    const confirmPurchase = async (txHash: string) => {
      if (currentReferenceId) {
        const success = await confirmLPPurchase(currentReferenceId, txHash);
        if (success) {
          // Refresh LP balance
          if (walletAddress) {
            fetchLPBalance(walletAddress);
          }
          onMintSuccess?.();
        }
        setCurrentReferenceId(null);
      }
      setIsLPMinting(false);
    };

    // This would need to be triggered by the parent component when mint succeeds
    // For now, we'll expose the confirm function
  }, [currentReferenceId, confirmLPPurchase, walletAddress, fetchLPBalance, onMintSuccess]);

  if (!lpEnabled) return null;

  return (
    <div className="space-y-3">
      {/* LP Balance Display */}
      {walletAddress && (
        <div className="flex items-center justify-between p-3 bg-lumio-primary/10 rounded-lg border border-lumio-primary/20">
          <div className="flex items-center gap-2">
            <Coins className="w-4 h-4 text-lumio-primary" />
            <span className="text-sm font-medium">Your LP Balance</span>
          </div>
          <div className="flex items-center gap-2">
            {isLoadingBalance ? (
              <Loader2 className="w-4 h-4 animate-spin text-lumio-primary" />
            ) : (
              <>
                <span className={cn(
                  "font-bold",
                  hasSufficientLP ? "text-green-500" : "text-red-500"
                )}>
                  {lpBalance?.balance || 0}
                </span>
                <Badge variant="secondary" className="text-xs">LP</Badge>
              </>
            )}
          </div>
        </div>
      )}

      {/* LP Cost Display */}
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">LP Cost ({quantity}x)</span>
        <span className="font-semibold text-lumio-primary">{totalLPCost} LP</span>
      </div>

      {/* Insufficient Balance Warning */}
      {walletAddress && !isLoadingBalance && !hasSufficientLP && (
        <div className="flex items-center gap-2 p-2 bg-red-500/10 rounded-lg text-red-500 text-sm">
          <AlertCircle className="w-4 h-4" />
          <span>Insufficient LP. Need {totalLPCost - (lpBalance?.balance || 0)} more LP</span>
        </div>
      )}

      {/* LP Mint Button */}
      <Button
        onClick={handleLPMint}
        disabled={disabled || !isConnected || !hasSufficientLP || isLPMinting || isLoading || isPurchasing}
        className={cn(
          "w-full h-14 text-lg font-bold rounded-xl transition-all",
          "bg-gradient-to-r from-lumio-primary to-lumio-secondary hover:opacity-90",
          "shadow-lg shadow-lumio-primary/25",
          className
        )}
        size="lg"
      >
        {!isConnected ? (
          "Connect Wallet"
        ) : isLPMinting || isPurchasing ? (
          <>
            <Loader2 className="w-5 h-5 mr-2 animate-spin" />
            {isPurchasing ? 'Processing LP...' : 'Minting...'}
          </>
        ) : !hasSufficientLP ? (
          <>
            <AlertCircle className="w-5 h-5 mr-2" />
            Insufficient LP
          </>
        ) : (
          <>
            <Coins className="w-5 h-5 mr-2" />
            Mint with {totalLPCost} LP
          </>
        )}
      </Button>
    </div>
  );
}

// Export a function to confirm LP purchase (for use by parent component)
export function useConfirmLPPurchase() {
  const { confirmLPPurchase, cancelLPPurchase } = useLPMint();
  return { confirmLPPurchase, cancelLPPurchase };
}
