import { useState } from "react";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { DollarSign, Trash2, CheckCircle2, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useWallet } from "@/hooks/useWallet";
import { useMarketplace } from "@/hooks/useMarketplace";
import { parseEther } from "viem";
import { useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI } from "@/config/contracts";

interface ProfileNFTCardProps {
  nft: any;
  showActions?: boolean;
  canSell?: boolean;
  onUpdate?: () => void;
}

export function ProfileNFTCard({ nft, showActions = false, canSell = false, onUpdate }: ProfileNFTCardProps) {
  const { toast } = useToast();
  const { address } = useWallet();
  const marketplace = useMarketplace();
  const [isListingOpen, setIsListingOpen] = useState(false);
  const [listingForm, setListingForm] = useState({
    price: "",
    listing_type: "fixed_price",
    auction_duration: "24",
    isPrivate: false,
    allowedAddress: "",
  });
  const [isUpdating, setIsUpdating] = useState(false);
  const [isApproving, setIsApproving] = useState(false);

  const { writeContractAsync } = useWriteContract();

  // Format price for display
  const formatPrice = (price: number) => price.toFixed(4);

  // ✅ Step 1: Approve NFT for marketplace
  const handleApproveNFT = async () => {
    if (!nft.contract_address || nft.token_id === null) {
      toast({
        title: "Error",
        description: "Invalid NFT data",
        variant: "destructive",
      });
      return false;
    }

    setIsApproving(true);
    try {
      const tx = await writeContractAsync({
        address: MARKETPLACE_CONTRACT_ADDRESS,
        abi: MARKETPLACE_ABI,
        functionName: "approveNFTForMarketplace",
        args: [nft.contract_address, BigInt(nft.token_id)],
      });

      toast({
        title: "Approval Submitted",
        description: "Please wait for blockchain confirmation...",
      });

      // Wait for confirmation
      const { isSuccess } = await useWaitForTransactionReceipt({ hash: tx });
      if (!isSuccess) throw new Error("Approval not confirmed on-chain");

      toast({
        title: "NFT Approved",
        description: "You can now list this NFT on the marketplace",
      });

      return true;
    } catch (error: any) {
      console.error("Error approving NFT:", error);
      toast({
        title: "Error",
        description: error?.message || "Failed to approve NFT",
        variant: "destructive",
      });
      return false;
    } finally {
      setIsApproving(false);
    }
  };

  // ✅ Step 2: Handle NFT listing
  const handleListNFT = async () => {
    if (!listingForm.price || parseFloat(listingForm.price) <= 0) {
      toast({
        title: "Error",
        description: "Please enter a valid price",
        variant: "destructive",
      });
      return;
    }

    if (!nft.contract_address || nft.token_id === null) {
      toast({
        title: "Error",
        description: "NFT must be minted on-chain first",
        variant: "destructive",
      });
      return;
    }

    if (!address) {
      toast({
        title: "Wallet not connected",
        description: "Please connect your wallet",
        variant: "destructive",
      });
      return;
    }

    setIsUpdating(true);

    try {
      // 🪄 Approve first
      const approved = await handleApproveNFT();
      if (!approved) throw new Error("NFT approval failed");

      const price = parseEther(listingForm.price);
      const tokenId = BigInt(nft.token_id);
      const collectionAddress = nft.contract_address;

      if (listingForm.listing_type === "auction") {
        const duration = BigInt(parseInt(listingForm.auction_duration) * 3600);
        await marketplace.createAuction(
          collectionAddress,
          tokenId,
          price,
          duration,
          listingForm.isPrivate,
          listingForm.allowedAddress || "0x0000000000000000000000000000000000000000",
        );
      } else {
        await marketplace.listNFT(
          collectionAddress,
          tokenId,
          price,
          listingForm.isPrivate,
          listingForm.allowedAddress || "0x0000000000000000000000000000000000000000",
        );
      }

      toast({
        title: "NFT Listed",
        description: `NFT listed successfully for ${listingForm.listing_type === "auction" ? "auction" : "sale"}`,
      });

      setIsListingOpen(false);
      setListingForm({
        price: "",
        listing_type: "fixed_price",
        auction_duration: "24",
        isPrivate: false,
        allowedAddress: "",
      });

      onUpdate?.();
    } catch (error: any) {
      console.error("Error listing NFT:", error);
      toast({
        title: "Error",
        description: error?.message || "Failed to list NFT",
        variant: "destructive",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  // ✅ Step 3: Remove listing
  const handleRemoveListing = async () => {
    if (!nft.contract_address || nft.token_id === null) {
      toast({
        title: "Error",
        description: "Invalid NFT data",
        variant: "destructive",
      });
      return;
    }

    setIsUpdating(true);
    try {
      await marketplace.delistNFT(nft.contract_address, BigInt(nft.token_id));
      toast({
        title: "Listing Removed",
        description: "NFT delisted successfully",
      });
      onUpdate?.();
    } catch (error: any) {
      console.error("Error removing listing:", error);
      toast({
        title: "Error",
        description: error?.message || "Failed to remove listing",
        variant: "destructive",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <Card className="overflow-hidden hover:shadow-lg transition-shadow">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <Badge variant="secondary">{nft.name}</Badge>
          {nft.is_listed && (
            <Badge variant="default" className="flex items-center gap-1">
              <DollarSign className="w-3 h-3" /> Listed
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="aspect-square bg-muted rounded-lg overflow-hidden">
          {nft.image_url ? (
            <img src={nft.image_url} alt={nft.name} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-muted-foreground">NFT Preview</div>
          )}
        </div>

        <div className="space-y-2">
          <h3 className="font-semibold text-lg line-clamp-1">{nft.name}</h3>
          {nft.description && <p className="text-sm text-muted-foreground line-clamp-2">{nft.description}</p>}
        </div>
      </CardContent>

      {showActions && (
        <CardFooter className="pt-0 space-y-3">
          {!nft.is_listed && canSell && (
            <Dialog open={isListingOpen} onOpenChange={setIsListingOpen}>
              <DialogTrigger asChild>
                <Button className="w-full">
                  <DollarSign className="w-4 h-4 mr-2" />
                  List for Sale
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>List NFT for Sale</DialogTitle>
                </DialogHeader>

                <div className="space-y-4">
                  {/* Listing Type */}
                  <div>
                    <label className="text-sm font-medium mb-2 block">Listing Type</label>
                    <Select
                      value={listingForm.listing_type}
                      onValueChange={(value) => setListingForm({ ...listingForm, listing_type: value })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="fixed_price">Fixed Price</SelectItem>
                        <SelectItem value="auction">Auction</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Price */}
                  <div>
                    <label className="text-sm font-medium mb-2 block">
                      {listingForm.listing_type === "auction" ? "Starting Price (G)" : "Price (G)"}
                    </label>
                    <Input
                      type="number"
                      value={listingForm.price}
                      onChange={(e) => setListingForm({ ...listingForm, price: e.target.value })}
                      placeholder="0.001"
                      step="0.001"
                      min="0"
                    />
                  </div>

                  {/* Private Sale Switch */}
                  <div className="flex items-center space-x-2">
                    <Switch
                      id="private-sale"
                      checked={listingForm.isPrivate}
                      onCheckedChange={(checked) => setListingForm({ ...listingForm, isPrivate: checked })}
                    />
                    <Label htmlFor="private-sale">Private Sale</Label>
                  </div>

                  {listingForm.isPrivate && (
                    <div>
                      <label className="text-sm font-medium mb-2 block">Allowed Buyer</label>
                      <Input
                        type="text"
                        value={listingForm.allowedAddress}
                        onChange={(e) => setListingForm({ ...listingForm, allowedAddress: e.target.value })}
                        placeholder="0x..."
                      />
                    </div>
                  )}

                  {/* Buttons */}
                  <Button onClick={handleListNFT} disabled={isUpdating || isApproving} className="w-full">
                    {isUpdating || isApproving ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        {isApproving ? "Approving..." : "Listing..."}
                      </>
                    ) : (
                      `List for ${listingForm.listing_type === "auction" ? "Auction" : "Sale"}`
                    )}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          )}

          {nft.is_listed && (
            <Button onClick={handleRemoveListing} disabled={isUpdating} variant="outline" className="w-full">
              {isUpdating ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Removing...
                </>
              ) : (
                <>
                  <Trash2 className="w-4 h-4 mr-2" />
                  Remove Listing
                </>
              )}
            </Button>
          )}
        </CardFooter>
      )}
    </Card>
  );
}
