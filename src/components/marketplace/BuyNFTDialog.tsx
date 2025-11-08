import { useState } from "react";
import { useAccount, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { parseEther, parseUnits } from "viem";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Loader2, ShoppingCart, Wallet } from "lucide-react";
import { OPEN_MARKET_CONFIG } from "@/config/contracts";

interface BuyNFTDialogProps {
  listingId: bigint;
  price: bigint;
  payToken: `0x${string}`;
  maxQuantity: bigint;
  sellerAddress: string;
  children?: React.ReactNode;
}

export function BuyNFTDialog({ 
  listingId,
  price,
  payToken,
  maxQuantity,
  sellerAddress,
  children 
}: BuyNFTDialogProps) {
  const { address } = useAccount();
  const [open, setOpen] = useState(false);
  const [quantity, setQuantity] = useState("1");

  const { writeContract, data: hash, error, isPending } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const isNative = payToken === "0x0000000000000000000000000000000000000000";
  const pricePerUnit = Number(price) / 1e18; // Convert from wei to ether
  const totalPrice = pricePerUnit * parseInt(quantity || "1");

  const handleBuy = async () => {
    if (!quantity) return;

    const config: any = {
      ...OPEN_MARKET_CONFIG,
      functionName: "buy",
      args: [listingId, BigInt(quantity)],
    };

    if (isNative) {
      config.value = price * BigInt(quantity);
    }

    writeContract(config);
  };

  if (isSuccess) {
    setTimeout(() => {
      setOpen(false);
      setQuantity("1");
    }, 2000);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {children || (
          <Button className="w-full gap-2">
            <ShoppingCart className="w-4 h-4" />
            Buy Now
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[450px]">
        <DialogHeader>
          <DialogTitle>Buy NFT</DialogTitle>
          <DialogDescription>
            Complete your purchase
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Quantity */}
          {maxQuantity > 1n && (
            <div className="space-y-2">
              <Label htmlFor="quantity">
                Quantity
                <span className="ml-2 text-xs text-muted-foreground">
                  (Max: {maxQuantity.toString()})
                </span>
              </Label>
              <Input
                id="quantity"
                type="number"
                min="1"
                max={maxQuantity.toString()}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </div>
          )}

          {/* Price Breakdown */}
          <div className="rounded-lg border p-4 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Price per unit:</span>
              <span className="font-mono">
                {pricePerUnit.toFixed(4)} {isNative ? "G" : "USDC"}
              </span>
            </div>
            {parseInt(quantity) > 1 && (
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Quantity:</span>
                <span className="font-mono">×{quantity}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-semibold border-t pt-2">
              <span>Total:</span>
              <span className="font-mono">
                {totalPrice.toFixed(4)} {isNative ? "G" : "USDC"}
              </span>
            </div>
          </div>

          {/* Seller Info */}
          <div className="rounded-lg bg-muted p-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Seller:</span>
              <Badge variant="outline" className="font-mono text-xs">
                {sellerAddress.slice(0, 6)}...{sellerAddress.slice(-4)}
              </Badge>
            </div>
          </div>

          {/* Warnings */}
          {address?.toLowerCase() === sellerAddress.toLowerCase() && (
            <Alert variant="destructive">
              <AlertDescription className="text-xs">
                ⚠️ You are buying your own NFT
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
                ✅ Purchase successful! NFT transferred to your wallet.
              </AlertDescription>
            </Alert>
          )}
        </div>

        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setOpen(false)} className="flex-1">
            Cancel
          </Button>
          <Button 
            onClick={handleBuy} 
            disabled={!quantity || isPending || isConfirming || isSuccess}
            className="flex-1 gap-2"
          >
            {isPending || isConfirming ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {isPending ? "Confirm..." : "Buying..."}
              </>
            ) : (
              <>
                <Wallet className="w-4 h-4" />
                Buy for {totalPrice.toFixed(4)} {isNative ? "G" : "USDC"}
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
