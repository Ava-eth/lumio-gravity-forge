import { useState } from "react";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { DollarSign, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAccount, useWriteContract, useChainId, useSwitchChain } from "wagmi";
import { parseEther } from "viem";
import { MARKETPLACE_ABI, MARKETPLACE_CONTRACT_ADDRESS } from "@/config/contracts";
import { GRAVITY_CHAIN_CONFIG } from "@/config/chains";

interface ProfileNFTCardProps {
  nft: any;
  showActions?: boolean;
  canSell?: boolean;
  onUpdate?: () => void;
}

export function ProfileNFTCard({ nft, showActions = false, canSell = false, onUpdate }: ProfileNFTCardProps) {
  const { toast } = useToast();
  const { address: account } = useAccount();
  const chainId = useChainId();
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();

  const [isListingOpen, setIsListingOpen] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [listingForm, setListingForm] = useState({
    price: "",
    listing_type: "fixed_price",
    auction_duration: "24",
    isPrivate: false,
    allowedAddress: "",
  });

  // 🔹 Step 1 — Approve NFT for Marketplace
  const handleApproveNFT = async () => {
    try {
      if (chainId !== GRAVITY_CHAIN_CONFIG.id) {
        await switchChainAsync({ chainId: GRAVITY_CHAIN_CONFIG.id });
      }

      toast({ title: "Approval in progress...", description: "Confirm in wallet" });

      const tx = await writeContractAsync({
        address: MARKETPLACE_CONTRACT_ADDRESS,
        abi: MARKETPLACE_ABI,
        functionName: "approveNFTForMarketplace",
        args: [nft.contract_address, BigInt(nft.token_id)],
        chain: GRAVITY_CHAIN_CONFIG,
        account,
      });

      toast({
        title: "NFT Approved ✅",
        description: `NFT #${nft.token_id} approved for marketplace.`,
      });

      return tx;
    } catch (err: any) {
      console.error("Approval failed:", err);
      toast({
        title: "Error",
        description: err?.message || "Failed to approve NFT.",
        variant: "destructive",
      });
      throw err;
    }
  };

  // 🔹 Step 2 — List NFT
  const handleListNFT = async () => {
    if (!listingForm.price || parseFloat(listingForm.price) <= 0) {
      toast({
        title: "Error",
        description: "Please enter a valid price",
        variant: "destructive",
      });
      return;
    }

    if (!nft.contract_address || nft.token_id == null) {
      toast({
        title: "Error",
        description: "NFT must be minted first.",
        variant: "destructive",
      });
      return;
    }

    setIsUpdating(true);
    try {
      // Ensure correct chain
      if (chainId !== GRAVITY_CHAIN_CONFIG.id) {
        await switchChainAsync({ chainId: GRAVITY_CHAIN_CONFIG.id });
      }

      // ✅ Approve before listing
      await handleApproveNFT();

      const price = parseEther(listingForm.price);
      const tokenId = BigInt(nft.token_id);
      const collectionAddress = nft.contract_address;
      const allowed = listingForm.allowedAddress || "0x0000000000000000000000000000000000000000";

      toast({ title: "Listing in progress...", description: "Confirm in wallet" });

      if (listingForm.listing_type === "auction") {
        const duration = BigInt(parseInt(listingForm.auction_duration) * 3600);
        await writeContractAsync({
          address: MARKETPLACE_CONTRACT_ADDRESS,
          abi: MARKETPLACE_ABI,
          functionName: "createAuction",
          args: [collectionAddress, tokenId, price, duration, listingForm.isPrivate, allowed],
          chain: GRAVITY_CHAIN_CONFIG,
          account,
        });
      } else {
        await writeContractAsync({
          address: MARKETPLACE_CONTRACT_ADDRESS,
          abi: MARKETPLACE_ABI,
          functionName: "listNFT",
          args: [collectionAddress, tokenId, price, listingForm.isPrivate, allowed],
          chain: GRAVITY_CHAIN_CONFIG,
          account,
        });
      }

      toast({
        title: "Success ✅",
        description: `NFT listed for ${listingForm.listing_type === "auction" ? "auction" : "sale"}`,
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
      console.error("Listing error:", error);
      toast({
        title: "Error",
        description: error?.message || "Listing failed",
        variant: "destructive",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleRemoveListing = async () => {
    if (!nft.contract_address || nft.token_id == null) {
      toast({
        title: "Error",
        description: "Invalid NFT data",
        variant: "destructive",
      });
      return;
    }

    setIsUpdating(true);
    try {
      await writeContractAsync({
        address: MARKETPLACE_CONTRACT_ADDRESS,
        abi: MARKETPLACE_ABI,
        functionName: "delistNFT",
        args: [nft.contract_address, BigInt(nft.token_id)],
        chain: GRAVITY_CHAIN_CONFIG,
        account,
      });

      toast({
        title: "Removed",
        description: "Listing removed successfully.",
      });

      onUpdate?.();
    } catch (err: any) {
      console.error("Delist failed:", err);
      toast({
        title: "Error",
        description: err?.message || "Failed to remove listing.",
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

                  {listingForm.listing_type === "auction" && (
                    <div>
                      <label className="text-sm font-medium mb-2 block">Auction Duration (hours)</label>
                      <Select
                        value={listingForm.auction_duration}
                        onValueChange={(value) => setListingForm({ ...listingForm, auction_duration: value })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="1">1 hour</SelectItem>
                          <SelectItem value="6">6 hours</SelectItem>
                          <SelectItem value="24">24 hours</SelectItem>
                          <SelectItem value="72">3 days</SelectItem>
                          <SelectItem value="168">7 days</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}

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
                      <label className="text-sm font-medium mb-2 block">
                        Allowed {listingForm.listing_type === "auction" ? "Bidder" : "Buyer"} Address
                      </label>
                      <Input
                        type="text"
                        value={listingForm.allowedAddress}
                        onChange={(e) => setListingForm({ ...listingForm, allowedAddress: e.target.value })}
                        placeholder="0x..."
                      />
                    </div>
                  )}

                  <Button onClick={handleListNFT} disabled={isUpdating} className="w-full">
                    {isUpdating
                      ? "Listing..."
                      : `List for ${listingForm.listing_type === "auction" ? "Auction" : "Sale"}`}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          )}

          {nft.is_listed && (
            <Button onClick={handleRemoveListing} disabled={isUpdating} variant="outline" className="w-full">
              <Trash2 className="w-4 h-4 mr-2" />
              {isUpdating ? "Removing..." : "Remove Listing"}
            </Button>
          )}

          {!canSell && (
            <div className="text-center text-sm text-muted-foreground w-full">Verification required to sell</div>
          )}
        </CardFooter>
      )}
    </Card>
  );
}
