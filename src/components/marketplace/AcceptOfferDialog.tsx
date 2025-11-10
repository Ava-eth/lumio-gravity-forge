import { useState } from "react";
import { useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { formatEther } from "viem";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Loader2, Check, DollarSign } from "lucide-react";
import { OPEN_MARKET_CONFIG } from "@/config/contracts";

interface AcceptOfferDialogProps {
  listingId: bigint;
  offerId: bigint;
  offerAmount: bigint;
  offerToken: string;
  offerQuantity: bigint;
  buyerAddress: string;
  children?: React.ReactNode;
}

export function AcceptOfferDialog({ 
  listingId,
  offerId,
  offerAmount,
  offerToken,
  offerQuantity,
  buyerAddress,
  children 
}: AcceptOfferDialogProps) {
  const [open, setOpen] = useState(false);

  const { writeContract, data: hash, error, isPending } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const isNative = offerToken === "0x0000000000000000000000000000000000000000";
  const tokenSymbol = isNative ? "G" : "Token";
  const totalAmount = formatEther(offerAmount);
  const perUnitAmount = formatEther(offerAmount / offerQuantity);

  // Calculate estimated receive (after 10% marketplace fee)
  const marketplaceFee = Number(totalAmount) * 0.10;
  const estimatedReceive = Number(totalAmount) - marketplaceFee;

  const handleAccept = async () => {
    writeContract({
      address: OPEN_MARKET_CONFIG.address as `0x${string}`,
      abi: OPEN_MARKET_CONFIG.abi,
      functionName: "acceptOffer",
      args: [listingId, offerId],
    } as any);
  };

  if (isSuccess) {
    setTimeout(() => {
      setOpen(false);
    }, 2000);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {children || (
          <Button variant="default" size="sm" className="gap-2">
            <Check className="w-4 h-4" />
            Accept Offer
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[450px]">
        <DialogHeader>
          <DialogTitle>Accept Offer</DialogTitle>
          <DialogDescription>
            Review and accept this offer from buyer
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Buyer Info */}
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Buyer:</span>
              <span className="font-mono text-xs">
                {buyerAddress.slice(0, 6)}...{buyerAddress.slice(-4)}
              </span>
            </div>
          </div>

          {/* Offer Details */}
          <Alert>
            <DollarSign className="w-4 h-4" />
            <AlertDescription className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-sm">Offer Amount:</span>
                <div className="text-right">
                  <div className="font-mono font-semibold">{totalAmount} {tokenSymbol}</div>
                  {offerQuantity > 1n && (
                    <div className="text-xs text-muted-foreground">
                      {perUnitAmount} × {offerQuantity.toString()} units
                    </div>
                  )}
                </div>
              </div>
            </AlertDescription>
          </Alert>

          {/* Fee Breakdown */}
          <div className="space-y-2 p-3 bg-muted rounded-lg text-sm">
            <div className="flex justify-between">
              <span>Offer Amount:</span>
              <span className="font-mono">{totalAmount} {tokenSymbol}</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Marketplace Fee (10%):</span>
              <span className="font-mono">-{marketplaceFee.toFixed(4)} {tokenSymbol}</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Royalty (if any):</span>
              <span className="font-mono">Variable</span>
            </div>
            <div className="flex justify-between pt-2 border-t font-semibold">
              <span>You Receive (est.):</span>
              <span className="font-mono text-green-600">
                ~{estimatedReceive.toFixed(4)} {tokenSymbol}
              </span>
            </div>
          </div>

          {/* Warning */}
          <Alert>
            <AlertDescription className="text-xs">
              ⚠️ Once accepted, the NFT will be immediately transferred to the buyer and payment will be processed. This action cannot be undone.
            </AlertDescription>
          </Alert>

          {/* Error */}
          {error && (
            <Alert variant="destructive">
              <AlertDescription className="text-xs">
                {error.message}
              </AlertDescription>
            </Alert>
          )}

          {/* Success */}
          {isSuccess && (
            <Alert>
              <AlertDescription className="text-xs text-green-600">
                ✅ Offer accepted! NFT sold successfully!
              </AlertDescription>
            </Alert>
          )}
        </div>

        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setOpen(false)} className="flex-1">
            Cancel
          </Button>
          <Button 
            onClick={handleAccept} 
            disabled={isPending || isConfirming || isSuccess}
            className="flex-1 gap-2"
          >
            {isPending || isConfirming ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {isPending ? "Confirm..." : "Accepting..."}
              </>
            ) : (
              <>
                <Check className="w-4 h-4" />
                Accept Offer
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
