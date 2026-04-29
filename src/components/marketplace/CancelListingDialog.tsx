import { useState } from "react";
import { useAccount, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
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
import { Loader2, X, AlertTriangle } from "lucide-react";
import { getOpenMarketConfigForChain } from "@/config/contracts";

interface CancelListingDialogProps {
  listingId: bigint;
  hasOffers?: boolean;
  children?: React.ReactNode;
}

export function CancelListingDialog({ 
  listingId,
  hasOffers = false,
  children 
}: CancelListingDialogProps) {
  const [open, setOpen] = useState(false);
  const { chain } = useAccount();
  const activeOpenMarket = getOpenMarketConfigForChain(chain?.id);

  const { writeContract, data: hash, error, isPending } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const handleCancel = async () => {
    writeContract({
      address: activeOpenMarket.address as `0x${string}`,
      abi: activeOpenMarket.abi,
      functionName: "cancelListing",
      args: [listingId],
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
          <Button variant="destructive" size="sm" className="gap-2">
            <X className="w-4 h-4" />
            Cancel Listing
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle>Cancel Listing</DialogTitle>
          <DialogDescription>
            Are you sure you want to cancel this listing?
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <Alert>
            <AlertDescription className="text-sm space-y-2">
              <p>✅ Your NFT will be returned to your wallet</p>
              <p>✅ Listing fee will NOT be refunded</p>
              {hasOffers && (
                <p className="text-yellow-600">⚠️ All active offers will be refunded</p>
              )}
            </AlertDescription>
          </Alert>

          {hasOffers && (
            <Alert variant="destructive">
              <AlertTriangle className="w-4 h-4" />
              <AlertDescription className="text-xs">
                This listing has active offers. Canceling will automatically refund all bidders.
              </AlertDescription>
            </Alert>
          )}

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
                ✅ Listing cancelled successfully!
              </AlertDescription>
            </Alert>
          )}
        </div>

        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setOpen(false)} className="flex-1">
            Keep Listing
          </Button>
          <Button 
            variant="destructive"
            onClick={handleCancel} 
            disabled={isPending || isConfirming || isSuccess}
            className="flex-1 gap-2"
          >
            {isPending || isConfirming ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {isPending ? "Confirm..." : "Canceling..."}
              </>
            ) : (
              <>
                <X className="w-4 h-4" />
                Cancel Listing
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
