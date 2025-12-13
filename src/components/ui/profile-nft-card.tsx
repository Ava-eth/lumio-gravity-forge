import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { DollarSign, Trash2, Tag, TrendingDown } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { useWallet } from "@/hooks/useWallet";
import { useMarketplace } from "@/hooks/useMarketplace";
import { useNFTLastSale } from "@/hooks/useNFTLastSale";
import { useFloorPrice } from "@/hooks/useCollectionStatsHelper";
import { parseEther, formatEther } from "viem";
import { useWriteContract, useWaitForTransactionReceipt, useReadContract } from "wagmi";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI } from "@/config/contracts";
import { gravityChain } from "@/config/wagmi";

// Standard ERC721 ABI for approval
const ERC721_APPROVE_ABI = [
  {
    inputs: [
      { name: "to", type: "address" },
      { name: "tokenId", type: "uint256" }
    ],
    name: "approve",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
] as const;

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
  const navigate = useNavigate();
  const { writeContractAsync } = useWriteContract();
  const [txHash, setTxHash] = React.useState<`0x${string}` | undefined>();
  const { isSuccess: txConfirmed } = useWaitForTransactionReceipt({ hash: txHash });

  const [isListingOpen, setIsListingOpen] = useState(false);
  const [listingForm, setListingForm] = useState({
    price: "",
    listing_type: "fixed_price",
    auction_duration: "24",
    isPrivate: false,
    allowedAddress: "",
  });
  const [isUpdating, setIsUpdating] = useState(false);
  const [approvalStep, setApprovalStep] = useState<'idle' | 'approving' | 'approved' | 'listing'>('idle');

  // Fetch last sale price
  const { data: lastSale } = useNFTLastSale(nft?.contract_address || "", nft?.token_id?.toString() || "0");

  // Fetch collection floor price - hybrid approach
  const { data: onChainFloorPrice } = useFloorPrice(nft?.contract_address || "");
  
  // Fetch floor price from database (active listings + cache)
  // Checks BOTH marketplace_items (Lumio) and external_marketplace_items (Open Market)
  const { data: dbFloorPrice } = useQuery({
    queryKey: ['card-floor-price-db', nft?.contract_address?.toLowerCase()],
    queryFn: async () => {
      if (!nft?.contract_address) return null;
      
      const prices: number[] = [];
      
      // Check marketplace_items (Lumio Factory listings)
      const { data: lumioListings } = await supabase
        .from('marketplace_items')
        .select('price')
        .eq('contract_address', nft.contract_address.toLowerCase())
        .eq('is_active', true)
        .gt('price', 0)
        .order('price', { ascending: true })
        .limit(1);
      
      if (lumioListings && lumioListings.length > 0 && lumioListings[0].price) {
        prices.push(Number(lumioListings[0].price));
      }
      
      // Check external_marketplace_items (Open Market listings)
      const { data: externalListings } = await supabase
        .from('external_marketplace_items')
        .select('price')
        .eq('collection_address', nft.contract_address.toLowerCase())
        .eq('is_active', true)
        .gt('price', 0)
        .order('price', { ascending: true })
        .limit(1);
      
      if (externalListings && externalListings.length > 0 && externalListings[0].price) {
        prices.push(Number(externalListings[0].price));
      }
      
      // Return minimum floor from both sources
      if (prices.length > 0) {
        return Math.min(...prices);
      }
      
      // Fallback to floor price cache
      const { data: cacheData } = await supabase
        .from('collection_floor_price_cache')
        .select('floor_price')
        .eq('collection_address', nft.contract_address.toLowerCase())
        .order('recorded_at', { ascending: false })
        .limit(1);
      
      if (cacheData && cacheData.length > 0 && cacheData[0].floor_price) {
        return Number(cacheData[0].floor_price);
      }
      
      return null;
    },
    enabled: !!nft?.contract_address,
    staleTime: 60000,
  });
  
  // Use on-chain price ALWAYS if the query succeeded (even if 0 means no listings)
  // Only fallback to DB if on-chain query failed/is undefined
  const onChainFloorFormatted = onChainFloorPrice !== undefined 
    ? Number(formatEther(onChainFloorPrice)) 
    : null;
  
  // On-chain is authoritative - if it returns 0, that means no active listings
  // Only use DB if on-chain query hasn't returned yet
  const floorPrice = onChainFloorFormatted !== null 
    ? (onChainFloorFormatted > 0 ? onChainFloorFormatted : null)
    : dbFloorPrice;

  // Early return if nft is not provided
  if (!nft) {
    console.warn('ProfileNFTCard: nft prop is undefined');
    return null;
  }

  // Check if collection is allowed in marketplace
  const { data: isCollectionAllowed } = useReadContract({
    address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
    abi: MARKETPLACE_ABI,
    functionName: 'allowedCollections',
    args: nft?.contract_address ? [nft.contract_address as `0x${string}`] : undefined,
    query: {
      enabled: !!nft?.contract_address,
    },
  });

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

    if (!marketplace || !address) {
      toast({
        title: "Error",
        description: "Wallet not connected or marketplace not loaded",
        variant: "destructive",
      });
      return;
    }

    setIsUpdating(true);
    try {
      const price = parseEther(listingForm.price);
      const tokenId = BigInt(nft.token_id);
      const collectionAddress = nft.contract_address;

      // Check if collection is verified in marketplace
      if (!isCollectionAllowed) {
        toast({
          title: "Collection Not Verified",
          description: "This NFT collection must be verified in the marketplace before listing. Please contact support or wait for verification.",
          variant: "destructive",
        });
        setIsUpdating(false);
        return;
      }

      // Step 1: Approve NFT using ERC721 approve function
      setApprovalStep('approving');
      toast({
        title: "Step 1/2: Approve NFT",
        description: "Approving marketplace to transfer your NFT...",
      });

      const approvalTx = await writeContractAsync({
        address: collectionAddress as `0x${string}`,
        abi: ERC721_APPROVE_ABI,
        functionName: "approve",
        args: [MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`, tokenId],
        account: address as `0x${string}`,
        chain: gravityChain,
      });

      setTxHash(approvalTx);
      
      // Wait for approval to be confirmed
      toast({
        title: "Approval Pending",
        description: "Waiting for confirmation...",
      });

      // Wait a bit for the transaction to confirm
      await new Promise(resolve => setTimeout(resolve, 3000));

      setApprovalStep('approved');
      toast({
        title: "Approval Confirmed",
        description: "Now listing your NFT on the marketplace...",
      });

      // Step 2: List the NFT on marketplace
      setApprovalStep('listing');
      
      // Log exact values being sent to contract
      console.log('📝 LISTING NFT:', {
        priceInput: listingForm.price,
        priceInWei: price.toString(),
        priceInG: parseFloat(listingForm.price),
        thisIsWhatBuyersWillPay: parseFloat(listingForm.price),
        sellerWillReceive: parseFloat(listingForm.price) * 0.975
      });
      
      if (listingForm.listing_type === "auction") {
        const duration = BigInt(parseInt(listingForm.auction_duration) * 3600);
        // V2 Marketplace: createAuction(collection, tokenId, startingPrice, duration)
        // Note: V2 removed private auction support
        await marketplace.createAuction(
          collectionAddress,
          tokenId,
          price,
          duration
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
        title: "Success!",
        description: `NFT listed for ${listingForm.listing_type === "auction" ? "auction" : "sale"}`,
      });

      setApprovalStep('idle');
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
      setApprovalStep('idle');
      toast({
        title: "Error",
        description: error?.shortMessage || error?.message || "Failed to list NFT",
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

  const handleCardClick = () => {
    if (nft.contract_address && nft.token_id !== null) {
      navigate(`/nft/${nft.contract_address}/${nft.token_id}`);
    }
  };

  return (
    <div 
      className="relative group w-full h-full rounded-2xl overflow-hidden border border-border shadow-md hover:shadow-xl transition-all duration-300 cursor-pointer"
      onClick={handleCardClick}
    >
      {/* NFT Image */}
      {(nft.image_url || nft.image) ? (
        <img
          src={nft.image_url || nft.image}
          alt={nft.name}
          className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
            e.currentTarget.nextElementSibling?.classList.remove('hidden');
          }}
        />
      ) : null}
      
      {/* Fallback placeholder */}
      <div className={`absolute inset-0 bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center ${(nft.image_url || nft.image) ? 'hidden' : ''}`}>
        <div className="text-center p-4">
          <div className="text-4xl font-bold mb-2">{nft.name}</div>
          <div className="text-sm text-muted-foreground">#{nft.token_id}</div>
        </div>
      </div>

      {/* Hover Overlay */}
      <div className="absolute inset-0 bg-black/70 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-4 text-white">
        <div className="space-y-1">
          <h3 className="text-lg font-semibold truncate">{nft.name}</h3>
          <p className="text-xs text-gray-300 truncate">{nft.description}</p>
          <p className="text-xs text-gray-400">
            #{nft.token_id} • {nft.contract_address?.slice(0, 6)}...
            {nft.contract_address?.slice(-4)}
          </p>
          {lastSale && (
            <div className="flex items-center gap-1 mt-1">
              <Tag className="w-3 h-3 text-gray-400" />
              <span className="text-xs text-gray-300">
                Last sold: {lastSale.price.toLocaleString()} {lastSale.currency}
              </span>
            </div>
          )}
          {floorPrice !== null && floorPrice > 0 && (
            <div className="flex items-center gap-1 mt-1">
              <TrendingDown className="w-3 h-3 text-blue-400" />
              <span className="text-xs text-blue-300">
                Floor: {floorPrice.toLocaleString(undefined, { maximumFractionDigits: 2 })} G
              </span>
            </div>
          )}
        </div>

        {showActions && (
          <div className="mt-4">
            {!nft.is_listed && canSell && (
              <>
                {!isCollectionAllowed && nft.contract_address && (
                  <div className="mb-2 text-xs text-yellow-400 bg-yellow-400/10 p-2 rounded">
                    ⚠️ Collection not verified in marketplace yet
                  </div>
                )}
                <Dialog open={isListingOpen} onOpenChange={setIsListingOpen}>
                <DialogTrigger asChild>
                  <Button
                    variant="default"
                    size="sm"
                    className="w-full bg-lumio-primary hover:bg-lumio-secondary text-white transition-colors"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <DollarSign className="w-4 h-4 mr-1" /> List NFT
                  </Button>
                </DialogTrigger>

                <DialogContent onClick={(e) => e.stopPropagation()}>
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
                        onClick={(e) => e.stopPropagation()}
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
                          onClick={(e) => e.stopPropagation()}
                        />
                      </div>
                    )}

                    <Button onClick={handleListNFT} disabled={isUpdating || approvalStep !== 'idle'} className="w-full">
                      {approvalStep === 'approving' && "Approving..."}
                      {approvalStep === 'approved' && "Approved ✓"}
                      {approvalStep === 'listing' && "Listing..."}
                      {approvalStep === 'idle' && !isUpdating && `List for ${listingForm.listing_type === "auction" ? "Auction" : "Sale"}`}
                      {approvalStep === 'idle' && isUpdating && "Processing..."}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
              </>
            )}

            {nft.is_listed && (
              <Button
                onClick={(e) => {
                  e.stopPropagation();
                  handleRemoveListing();
                }}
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
