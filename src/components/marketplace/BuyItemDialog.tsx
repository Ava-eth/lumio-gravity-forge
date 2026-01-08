import { useState } from "react";
import { useAccount } from "wagmi";
import { formatEther, parseEther } from "viem";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Loader2, ShoppingCart } from "lucide-react";
import { useOpenMarketplace } from "@/hooks/useOpenMarketplace";
import { useToast } from "@/hooks/use-toast";

interface BuyItemDialogProps {
  isOpen: boolean;
  onClose: () => void;
  listing: {
    listId: bigint;
    seller: string;
    token: string;
    tokenId: bigint;
    pricePerUnit: bigint;
    amount: bigint;
    collectionName?: string;
    tokenName?: string;
    image?: string;
    marketplaceContract?: string; // V1/V2 contract
  };
}

export function BuyItemDialog({ isOpen, onClose, listing }: BuyItemDialogProps) {
  const { address } = useAccount();
  const { buyItem, isPending } = useOpenMarketplace();
  const { toast } = useToast();
  const [isProcessing, setIsProcessing] = useState(false);

  const price = formatEther(listing.pricePerUnit);
  const quantity = listing.amount > BigInt(1) ? listing.amount : BigInt(1);
  const totalPrice = listing.pricePerUnit * quantity;
  const totalPriceFormatted = formatEther(totalPrice);

  // Platform fee calculation (5%)
  const platformFee = (parseFloat(totalPriceFormatted) * 0.05).toFixed(4);
  const sellerReceives = (parseFloat(totalPriceFormatted) * 0.95).toFixed(4);

  const handleBuy = async () => {
    if (!address) {
      toast({
        title: "Wallet Not Connected",
        description: "Please connect your wallet to buy this NFT",
        variant: "destructive",
      });
      return;
    }

    if (address.toLowerCase() === listing.seller.toLowerCase()) {
      toast({
        title: "Cannot Buy Own NFT",
        description: "You cannot buy your own listing",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsProcessing(true);

      await buyItem(listing.listId, quantity, totalPrice, listing.marketplaceContract);

      toast({
        title: "Purchase Successful! 🎉",
        description: `You bought ${listing.tokenName || `Token #${listing.tokenId}`} for ${totalPriceFormatted} G`,
      });

      onClose();
    } catch (error: any) {
      console.error("Error buying NFT:", error);
      toast({
        title: "Purchase Failed",
        description: error.message || "Failed to buy NFT. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShoppingCart className="h-5 w-5" />
            Buy NFT
          </DialogTitle>
          <DialogDescription>
            Review the details and confirm your purchase
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* NFT Preview */}
          {listing.image && (
            <div className="flex justify-center">
              <img
                src={listing.image}
                alt={listing.tokenName || `Token #${listing.tokenId}`}
                className="w-48 h-48 object-cover rounded-lg border"
              />
            </div>
          )}

          {/* NFT Details */}
          <div className="space-y-3">
            <div>
              <Label className="text-muted-foreground">NFT</Label>
              <p className="text-lg font-semibold">
                {listing.tokenName || `Token #${listing.tokenId.toString()}`}
              </p>
              {listing.collectionName && (
                <p className="text-sm text-muted-foreground">{listing.collectionName}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-muted-foreground">Price per Unit</Label>
                <p className="text-lg font-bold">{price} G</p>
              </div>

              <div>
                <Label className="text-muted-foreground">Quantity</Label>
                <p className="text-lg font-bold">{quantity.toString()}</p>
              </div>
            </div>

            <div className="pt-4 border-t space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Subtotal:</span>
                <span className="font-medium">{totalPriceFormatted} G</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Platform Fee (5%):</span>
                <span className="font-medium">{platformFee} G</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Seller Receives:</span>
                <span className="font-medium text-green-600 dark:text-green-400">
                  {sellerReceives} G
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t">
                <span className="font-semibold">Total You Pay:</span>
                <span className="text-xl font-bold text-lumio-primary">
                  {totalPriceFormatted} G
                </span>
              </div>
            </div>

            <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-3 text-sm">
              <p className="text-blue-600 dark:text-blue-400">
                💡 <strong>Note:</strong> The NFT will be transferred to your wallet immediately after purchase confirmation.
              </p>
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            onClick={onClose}
            disabled={isProcessing || isPending}
          >
            Cancel
          </Button>
          <Button
            onClick={handleBuy}
            disabled={isProcessing || isPending || !address}
            className="bg-lumio-primary hover:bg-lumio-primary/90"
          >
            {isProcessing || isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <ShoppingCart className="mr-2 h-4 w-4" />
                Buy Now for {totalPriceFormatted} G
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
