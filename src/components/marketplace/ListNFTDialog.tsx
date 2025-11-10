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
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, Tag, Clock, Lock } from "lucide-react";
import { OPEN_MARKET_CONFIG } from "@/config/contracts";

interface ListNFTDialogProps {
  nftAddress: string;
  tokenId: string;
  isERC1155?: boolean;
  userBalance?: bigint;
  children?: React.ReactNode;
}

export function ListNFTDialog({ nftAddress, tokenId, isERC1155 = false, userBalance = 1n, children }: ListNFTDialogProps) {
  const { address } = useAccount();
  const [open, setOpen] = useState(false);
  const [price, setPrice] = useState("");
  const [amount, setAmount] = useState("1");
  const [payToken, setPayToken] = useState<"native" | "usdc">("native");
  const [duration, setDuration] = useState("7"); // days
  const [isPrivate, setIsPrivate] = useState(false);
  const [allowedBuyer, setAllowedBuyer] = useState("");

  const { writeContract, data: hash, error, isPending } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const listingFee = parseEther("5"); // 5 G listing fee

  const handleList = async () => {
    if (!price || !amount) return;

    const pricePerUnit = payToken === "native" 
      ? parseEther(price)
      : parseUnits(price, 6); // USDC has 6 decimals

    const expiresAt = duration === "0" 
      ? 0n 
      : BigInt(Math.floor(Date.now() / 1000) + parseInt(duration) * 24 * 60 * 60);

    const payTokenAddress = payToken === "native" 
      ? "0x0000000000000000000000000000000000000000"
      : "0x..."; // Add USDC address here

    if (isPrivate && allowedBuyer) {
      writeContract({
        address: OPEN_MARKET_CONFIG.address as `0x${string}`,
        abi: OPEN_MARKET_CONFIG.abi,
        functionName: "listItemPrivate",
        args: [
          nftAddress as `0x${string}`,
          BigInt(tokenId),
          payTokenAddress as `0x${string}`,
          pricePerUnit,
          BigInt(amount),
          expiresAt,
          allowedBuyer as `0x${string}`,
        ],
        value: listingFee,
      } as any);
    } else {
      writeContract({
        address: OPEN_MARKET_CONFIG.address as `0x${string}`,
        abi: OPEN_MARKET_CONFIG.abi,
        functionName: "listItem",
        args: [
          nftAddress as `0x${string}`,
          BigInt(tokenId),
          payTokenAddress as `0x${string}`,
          pricePerUnit,
          BigInt(amount),
          expiresAt,
        ],
        value: listingFee,
      } as any);
    }
  };

  if (isSuccess) {
    setTimeout(() => {
      setOpen(false);
      setPrice("");
      setAmount("1");
    }, 2000);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {children || (
          <Button className="w-full gap-2">
            <Tag className="w-4 h-4" />
            List for Sale
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>List NFT for Sale</DialogTitle>
          <DialogDescription>
            Set your price and listing details. A 5 G listing fee is required.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Price */}
          <div className="space-y-2">
            <Label htmlFor="price">Price per Unit</Label>
            <div className="flex gap-2">
              <Input
                id="price"
                type="number"
                step="0.001"
                placeholder="0.0"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="flex-1"
              />
              <Select value={payToken} onValueChange={(v) => setPayToken(v as "native" | "usdc")}>
                <SelectTrigger className="w-[120px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="native">G (Native)</SelectItem>
                  <SelectItem value="usdc">USDC</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Amount (for ERC1155) */}
          {isERC1155 && (
            <div className="space-y-2">
              <Label htmlFor="amount">
                Amount to List
                <span className="ml-2 text-xs text-muted-foreground">
                  (You own: {userBalance.toString()})
                </span>
              </Label>
              <Input
                id="amount"
                type="number"
                min="1"
                max={userBalance.toString()}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
          )}

          {/* Duration */}
          <div className="space-y-2">
            <Label htmlFor="duration" className="flex items-center gap-2">
              <Clock className="w-4 h-4" />
              Listing Duration
            </Label>
            <Select value={duration} onValueChange={setDuration}>
              <SelectTrigger id="duration">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">1 Day</SelectItem>
                <SelectItem value="3">3 Days</SelectItem>
                <SelectItem value="7">7 Days</SelectItem>
                <SelectItem value="14">14 Days</SelectItem>
                <SelectItem value="30">30 Days</SelectItem>
                <SelectItem value="0">No Expiration</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Private Listing */}
          <div className="flex items-center justify-between space-x-2 rounded-lg border p-4">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4" />
              <div>
                <Label htmlFor="private" className="text-sm font-medium">
                  Private Listing
                </Label>
                <p className="text-xs text-muted-foreground">
                  Only allow specific buyer
                </p>
              </div>
            </div>
            <Switch
              id="private"
              checked={isPrivate}
              onCheckedChange={setIsPrivate}
            />
          </div>

          {/* Allowed Buyer */}
          {isPrivate && (
            <div className="space-y-2">
              <Label htmlFor="buyer">Allowed Buyer Address</Label>
              <Input
                id="buyer"
                placeholder="0x..."
                value={allowedBuyer}
                onChange={(e) => setAllowedBuyer(e.target.value)}
              />
            </div>
          )}

          {/* Fee Info */}
          <Alert>
            <AlertDescription className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span>Listing Fee:</span>
                <span className="font-mono">5 G</span>
              </div>
              <div className="flex justify-between">
                <span>Marketplace Fee (on sale):</span>
                <span className="font-mono">10%</span>
              </div>
              {price && (
                <div className="flex justify-between font-semibold border-t pt-1 mt-1">
                  <span>You'll receive (after fees):</span>
                  <span className="font-mono">
                    ~{(parseFloat(price) * 0.9 * parseFloat(amount)).toFixed(4)} {payToken === "native" ? "G" : "USDC"}
                  </span>
                </div>
              )}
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
                ✅ NFT listed successfully!
              </AlertDescription>
            </Alert>
          )}
        </div>

        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setOpen(false)} className="flex-1">
            Cancel
          </Button>
          <Button 
            onClick={handleList} 
            disabled={!price || !amount || isPending || isConfirming || isSuccess}
            className="flex-1 gap-2"
          >
            {isPending || isConfirming ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {isPending ? "Confirm in Wallet..." : "Listing..."}
              </>
            ) : (
              <>
                <Tag className="w-4 h-4" />
                List NFT
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
