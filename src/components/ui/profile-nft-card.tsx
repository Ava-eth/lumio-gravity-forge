import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { DollarSign, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useWallet } from "@/hooks/useWallet";
import { useMarketplace } from "@/hooks/useMarketplace";
import { parseEther } from "viem";

// --- ADDED IMPORTS ---
import {
  MARKETPLACE_CONTRACT_ADDRESS,
  NFT_COLLECTION_ABI,
} from "@/config/contracts";
import { usePublicClient, useWalletClient } from "wagmi";
// --- END ADDED IMPORTS ---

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

  // --- ADDED HOOKS ---
  const publicClient = usePublicClient();
  const { data: walletClient } = useWalletClient();
  // --- END ADDED HOOKS ---

  const [isListingOpen, setIsListingOpen] = useState(false);
  const [listingForm, setListingForm] = useState({
    price: "",
    listing_type: "fixed_price",
    auction_duration: "24",
    isPrivate: false,
    allowedAddress: "",
  });
  const [isUpdating, setIsUpdating] = useState(false);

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

    // --- ADDED WALLET CHECK ---
    if (!walletClient || !address || !publicClient) {
      toast({
        title: "Error",
        description: "Wallet not connected properly",
        variant: "destructive",
      });
      return;
    }
    // --- END WALLET CHECK ---

    setIsUpdating(true);
    try {
      const price = parseEther(listingForm.price);
      const tokenId = BigInt(nft.token_id);
      const collectionAddress = nft.contract_address as `0x${string}`; // Type assertion for viem

      // --- ADDED APPROVAL LOGIC ---
      toast({ title: "Step 1: Checking approval...", description: "Verifying permissions..." });

      let isApproved = false;
      try {
        // Check for collection-wide approval first
        isApproved = await publicClient.readContract({
          address: collectionAddress,
          abi: NFT_COLLECTION_ABI, // Assumes this ABI has 'isApprovedForAll'
          functionName: 'isApprovedForAll',
          args: [address, MARKETPLACE_CONTRACT_ADDRESS],
        });
      } catch (readError) {
        console.warn("Could not read 'isApprovedForAll', falling back to single approval check...", readError);
        // Fallback to per-token approval check
        try {
          const approvedAddress = await publicClient.readContract({
            address: collectionAddress,
            abi: NFT_COLLECTION_ABI, // Assumes this ABI has 'getApproved'
            functionName: 'getApproved',
            args: [tokenId],
          });
          isApproved = approvedAddress.toLowerCase() === MARKETPLACE_CONTRACT_ADDRESS.toLowerCase();
        } catch (e) {
          console.error("Failed to check any approval", e);
          throw new Error("Failed to check NFT approval. The collection contract might not support standard approvals.");
        }
      }

      if (!isApproved) {
        toast({
          title: "Step 2: Approve Marketplace",
          description: "Please approve the transaction to allow the marketplace to manage your NFT.",
        });

        try {
          // Try to set collection-wide approval
          const { hash } = await walletClient.writeContract({
            address: collectionAddress,
            abi: NFT_COLLECTION_ABI, // Assumes this ABI has 'setApprovalForAll'
            functionName: 'setApprovalForAll',
            args: [MARKETPLACE_CONTRACT_ADDRESS, true],
            account: address,
          });

          toast({ title: "Processing approval...", description: "Waiting for transaction confirmation..." });
          await publicClient.waitForTransactionReceipt({ hash });
        } catch (approvalError) {
          console.warn("setApprovalForAll failed, trying single 'approve'...", approvalError);
          // Fallback to single per-token approval
          try {
            const { hash } = await walletClient.writeContract({
              address: collectionAddress,
              abi: NFT_COLLECTION_ABI, // Assumes this ABI has 'approve'
              functionName: 'approve',
              args: [MARKETPLACE_CONTRACT_ADDRESS, tokenId],
              account: address,
            });

            toast({ title: "Processing approval...", description: "Waiting for transaction confirmation..." });
            await publicClient.waitForTransactionReceipt({ hash });
          } catch (singleApprovalError) {
            console.error("All approval methods failed", singleApprovalError);
            throw new Error("Failed to approve NFT. Please try again.");
          }
        }

        toast({ title: "Approval successful!", description: "Now proceeding with listing." });
      }
      // --- END APPROVAL LOGIC ---

      // 3. LIST NFT (existing logic)
      toast({
        title: "Step 3: Listing NFT",
        description: "Please confirm the listing transaction in your wallet.",
      });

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
        title: "Success",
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
        title: "Success",
        description: "Listing removed",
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
    <div className="relative group w-full h-full rounded-2xl overflow-hidden border border-border shadow-md hover:shadow-xl transition-all duration-300">
      {/* NFT Image */}
      <img
        src={nft.image_url}
        alt={nft.name}
        className="w-full h-[512px] object-cover object-center transition-transform duration-500 group-hover:scale-105"
      />

      {/* Hover Overlay */}
      <div className="absolute inset-0 bg-black/70 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-4 text-white">
        <div className="space-y-1">
          <h3 className="text-lg font-semibold truncate">{nft.name}</h3>
          <p className="text-xs text-gray-300 truncate">{nft.description}</p>
          <p className="text-xs text-gray-400">
            #{nft.token_id} • {nft.contract_address?.slice(0, 6)}...
            {nft.contract_address?.slice(-4)}
          </p>
        </div>

        {showActions && (
          <div className="mt-4">
            {!nft.is_listed && canSell && (
              <Dialog open={isListingOpen} onOpenChange={setIsListingOpen}>
                <DialogTrigger asChild>
                  <Button
                    variant="default"
                    size="sm"
                    className="w-full bg-lumio-primary hover:bg-lumio-secondary text-white transition-colors"
                  >
                    <DollarSign className="w-4 h-4 mr-1" /> List NFT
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
                        onChange={(e) =>
                          setListingForm({
                            ...listingForm,
                            price: e.target.value,
                          })
                        }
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
                          onValueChange={(value) =>
                            setListingForm({
                              ...listingForm,
                              auction_duration: value,
                            })
                          }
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
                        onCheckedChange={(checked) =>
                          setListingForm({
                            ...listingForm,
                            isPrivate: checked,
                          })
                        }
                      />
                      <Label htmlFor="private-sale">Private Sale</Label>
                    </div>

                    {listingForm.isPrivate && (
                      <div>
                        <label className="text-sm font-medium mb-2 block">Allowed Address</label>
                        <Input
                          type="text"
                          value={listingForm.allowedAddress}
                          onChange={(e) =>
                            setListingForm({
                              ...listingForm,
                              allowedAddress: e.target.value,
                            })
                          }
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
              <Button
                onClick={handleRemoveListing}
                disabled={isUpdating}
                variant="outline"
                size="sm"
                className="w-full mt-2"
              >
                <Trash2 className="w-4 h-4 mr-2" />
                {isUpdating ? "Removing..." : "Remove Listing"}
              </Button>
            )}

            {!canSell && <div className="text-center text-sm text-gray-400 mt-2">Verification required to sell</div>}
          </div>
        )}
      </div>
    </div>
  );
}
