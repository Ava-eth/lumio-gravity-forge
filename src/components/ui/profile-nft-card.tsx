import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { DollarSign, Trash2, Loader2 } from "lucide-react";
import { ChainBadge } from "@/components/ui/chain-badge";
import verifiedBadge from "@/assets/verified.png";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { useWallet } from "@/hooks/useWallet";
import { useMarketplace } from "@/hooks/useMarketplace";
import { parseEther } from "viem";
import { useWriteContract, useWaitForTransactionReceipt, useReadContract, useChainId, useSwitchChain } from "wagmi";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI, getMarketplaceConfigForChain } from "@/config/contracts";
import { gravityChain } from "@/config/wagmi";
import { monadChain } from "@/config/chains";
import { useCollectionChain } from "@/hooks/useCollectionChain";
import { formatGAmount } from "@/hooks/useGTokenPrice";
import { resolveUrl } from "@/lib/ipfs-resolver";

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
  variant?: "grid" | "list";
}

export function ProfileNFTCard({ nft, showActions = false, canSell = false, onUpdate, variant = "grid" }: ProfileNFTCardProps) {
  const { toast } = useToast();
  const { address } = useWallet();
  const marketplace = useMarketplace();
  const navigate = useNavigate();
  const { writeContractAsync } = useWriteContract();
  const { switchChainAsync } = useSwitchChain();
  const walletChainId = useChainId();
  const [txHash, setTxHash] = React.useState<`0x${string}` | undefined>();
  const { isSuccess: txConfirmed } = useWaitForTransactionReceipt({ hash: txHash });

  // Detect the NFT's native chain (Gravity / Monad / Base)
  const { chainId: collectionChainId, isMonad, currencySymbol, chain: collectionChain, chainName } = useCollectionChain(nft?.contract_address);
  const marketplaceCfg = getMarketplaceConfigForChain(collectionChainId);
  const marketplaceAddress = marketplaceCfg.address;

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

  // Fetch collection info (name and verification status)
  const { data: collectionInfo } = useQuery({
    queryKey: ['collection-info', nft?.contract_address?.toLowerCase()],
    queryFn: async () => {
      if (!nft?.contract_address) return null;
      
      const contractAddr = nft.contract_address.toLowerCase();
      
      // Try user_contracts first (Lumio Factory collections)
      const { data: lumioCollection } = await supabase
        .from('user_contracts')
        .select('contract_name, contract_symbol, is_verified')
        .eq('contract_address', contractAddr)
        .maybeSingle();
      
      if (lumioCollection) {
        return {
          name: lumioCollection.contract_name || lumioCollection.contract_symbol,
          isVerified: lumioCollection.is_verified || false
        };
      }
      
      // Try marketplace_collections (external and all collections)
      const { data: marketplaceCollection } = await supabase
        .from('marketplace_collections')
        .select('collection_name, is_verified')
        .eq('collection_address', contractAddr)
        .maybeSingle();
      
      if (marketplaceCollection) {
        return {
          name: marketplaceCollection.collection_name,
          isVerified: marketplaceCollection.is_verified || false
        };
      }
      
      // Fallback - no collection name found
      return {
        name: null,
        isVerified: false
      };
    },
    enabled: !!nft?.contract_address,
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  });

  // Get collection name: priority is nft.collection_name > collectionInfo?.name > null (hide if no name)
  const collectionName = nft?.collection_name || collectionInfo?.name;

  // Early return if nft is not provided
  if (!nft) {
    console.warn('ProfileNFTCard: nft prop is undefined');
    return null;
  }

  // Check if collection is allowed in the marketplace ON THE CORRECT CHAIN.
  // Hardcoding Gravity caused Monad collections to look "not verified".
  const { data: isCollectionAllowed } = useReadContract({
    address: marketplaceAddress,
    abi: marketplaceCfg.abi,
    functionName: 'allowedCollections',
    args: nft?.contract_address ? [nft.contract_address as `0x${string}`] : undefined,
    chainId: collectionChainId,
    query: {
      enabled: !!nft?.contract_address,
      staleTime: 5 * 60 * 1000,
      gcTime: 10 * 60 * 1000,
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

      // Ensure wallet is on the NFT's native chain (Monad NFTs need Monad, etc.)
      if (walletChainId !== collectionChainId) {
        toast({
          title: `Switching to ${chainName}`,
          description: `This NFT lives on ${chainName}. Switching networks...`,
        });
        await switchChainAsync({ chainId: collectionChainId });
      }

      // Step 1: Approve NFT using ERC721 approve function (on the correct chain marketplace)
      setApprovalStep('approving');
      toast({
        title: "Step 1/2: Approve NFT",
        description: `Approving ${chainName} marketplace to transfer your NFT...`,
      });

      const approvalTx = await writeContractAsync({
        address: collectionAddress as `0x${string}`,
        abi: ERC721_APPROVE_ABI,
        functionName: "approve",
        args: [marketplaceAddress, tokenId],
        account: address as `0x${string}`,
        chain: collectionChain as any,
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

  // Image loading state
  const [imageLoading, setImageLoading] = useState(true);
  const [imageError, setImageError] = useState(false);

  // Optimize image for card display
  const imageUrl = nft.image_url || nft.image;
  const optimizedImage = imageUrl ? resolveUrl(imageUrl, { 
    size: 'thumb',
    format: 'webp',
    quality: 85
  }) : undefined;

  // Get listing price if listed
  const listingPrice = nft.listed_price || nft.listing_price || nft.price;

  // Helper function to truncate address
  const truncateAddress = (addr?: string) => {
    if (!addr) return '\u2014';
    return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
  };

  // List variant - OpenSea-style table row
  if (variant === "list") {
    return (
      <div
        className="group border-b border-border/50 hover:bg-muted/30 transition-all duration-200 cursor-pointer"
        onClick={handleCardClick}
      >
        <div className="flex items-center p-3 gap-4 min-w-max">
          {/* Item: Thumbnail + Name (fixed width) */}
          <div className="flex items-center gap-3 w-[200px] flex-shrink-0">
            <div className="relative w-12 h-12 flex-shrink-0 rounded-md overflow-hidden">
              <img
                src={imageError ? '/placeholder.svg' : (optimizedImage || '/placeholder.svg')}
                alt={nft.name || 'NFT'}
                className="w-full h-full object-cover"
                loading="lazy"
                decoding="async"
                onLoad={() => setImageLoading(false)}
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  if (target.src !== '/placeholder.svg') {
                    setImageLoading(false);
                    setImageError(true);
                  }
                }}
              />
              {imageLoading && !imageError && (
                <div className="absolute inset-0 bg-background flex items-center justify-center">
                  <Loader2 className="w-3 h-3 text-primary animate-spin" />
                </div>
              )}
            </div>
            <span className="font-medium text-sm text-foreground truncate">{nft.name || `#${nft.token_id}`}</span>
          </div>

          {/* Collection */}
          <div className="w-[140px] flex-shrink-0">
            {collectionName ? (
              <div className="flex items-center gap-1">
                <span className="text-sm text-muted-foreground truncate">{collectionName}</span>
                {collectionInfo?.isVerified && (
                  <img src={verifiedBadge} alt="" className="w-3.5 h-3.5 flex-shrink-0" />
                )}
              </div>
            ) : (
              <span className="text-sm text-muted-foreground">\u2014</span>
            )}
          </div>

          {/* Status */}
          <div className="w-[80px] flex-shrink-0 text-center">
            {nft.is_listed ? (
              <Badge className="bg-green-500/90 text-white text-xs">Listed</Badge>
            ) : (
              <span className="text-xs text-muted-foreground">Not listed</span>
            )}
          </div>

          {/* Price */}
          <div className="w-[120px] flex-shrink-0">
            {nft.is_listed && listingPrice ? (
              <div className="flex items-center gap-1.5">
                <span className="font-mono font-semibold text-sm text-foreground">
                  {formatGAmount(listingPrice, { showG: false })}
                </span>
                <span className="text-xs text-muted-foreground px-1.5 py-0.5 bg-muted/50 rounded">{currencySymbol}</span>
              </div>
            ) : (
              <span className="text-sm text-muted-foreground">\u2014</span>
            )}
          </div>

          {/* Contract */}
          <div className="w-[120px] flex-shrink-0">
            <span className="text-sm text-muted-foreground font-mono">
              {truncateAddress(nft.contract_address)}
            </span>
          </div>

          {/* Token ID */}
          <div className="w-[80px] flex-shrink-0 text-right">
            <span className="text-sm text-muted-foreground">#{nft.token_id}</span>
          </div>
        </div>
      </div>
    );
  }

  // Grid variant - default
  return (
    <Card
      className="group w-full overflow-hidden border-border bg-transparent hover:border-primary/50 transition-all duration-200 cursor-pointer"
      onClick={handleCardClick}
    >
      {/* Image Container */}
      <div className="relative aspect-square overflow-hidden">
        <img
          src={imageError ? '/placeholder.svg' : (optimizedImage || '/placeholder.svg')}
          alt={nft.name || 'NFT'}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          loading="lazy"
          decoding="async"
          onLoad={() => setImageLoading(false)}
          onError={(e) => {
            const target = e.target as HTMLImageElement;
            if (target.src !== '/placeholder.svg') {
              setImageLoading(false);
              setImageError(true);
            }
          }}
        />

        {/* Loading spinner overlay */}
        {imageLoading && !imageError && (
          <div className="absolute inset-0 bg-background flex items-center justify-center z-10">
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
          </div>
        )}

        {/* Listed badge */}
        {nft.is_listed && (
          <Badge className="absolute top-2 right-2 bg-green-500/90 text-white text-xs">
            Listed
          </Badge>
        )}
        
        {/* Chain badge for Monad NFTs */}
        {!nft.is_listed && (
          <div className="absolute top-2 right-2">
            <ChainBadge chainId={nft.chain_id} size="sm" />
          </div>
        )}
      </div>

      {/* Content below image - OpenSea style */}
      <CardContent className="p-3 space-y-0.5">
        {/* NFT Name */}
        <h3 className="font-medium text-sm text-foreground truncate">{nft.name || `#${nft.token_id}`}</h3>
        
        {/* Collection name with verification badge - only show if name exists */}
        {collectionName && (
          <div className="flex items-center gap-1 text-xs text-muted-foreground truncate">
            <span className="truncate">{collectionName}</span>
            {collectionInfo?.isVerified && (
              <img src={verifiedBadge} alt="" className="w-3.5 h-3.5 flex-shrink-0" />
            )}
          </div>
        )}
        
        {/* Price / Status row with hover List/Delist button */}
        <div className="relative min-h-[24px] pt-1">
          {/* Price info or Not listed - always visible */}
          <div className="flex flex-col gap-0.5">
            {nft.is_listed && listingPrice ? (
              <div className="flex items-baseline gap-1.5">
                <span className="font-mono font-semibold text-foreground">
                  {formatGAmount(listingPrice, { showG: false })}
                </span>
                <span className="text-muted-foreground text-sm">{nft.chain_id === 8453 ? 'ETH' : nft.chain_id === 143 ? 'MON' : 'G'}</span>
              </div>
            ) : (
              <span className="text-xs text-muted-foreground">Not listed</span>
            )}
          </div>

          {/* List/Delist button - appears on hover, overlays price */}
          {showActions && canSell && (
            <div className="absolute inset-0 flex items-center opacity-0 group-hover:opacity-100 transition-opacity duration-200">
              {!nft.is_listed ? (
                <Dialog open={isListingOpen} onOpenChange={setIsListingOpen}>
                  <DialogTrigger asChild>
                    <Button
                      onClick={(e) => e.stopPropagation()}
                      className="w-full h-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs sm:text-sm rounded-none"
                      size="sm"
                    >
                      <DollarSign className="w-4 h-4 sm:mr-1 shrink-0" />
                      <span className="hidden sm:inline">List for sale</span>
                      <span className="sm:hidden">List</span>
                    </Button>
                  </DialogTrigger>
                  <DialogContent onClick={(e) => e.stopPropagation()}>
                    <DialogHeader>
                      <DialogTitle className="flex items-center gap-2">
                        List NFT for Sale
                        <Badge variant="outline" className={isMonad ? "border-purple-500/40 text-purple-300" : "border-orange-500/40 text-orange-300"}>
                          {chainName}
                        </Badge>
                      </DialogTitle>
                      <p className="text-xs text-muted-foreground">
                        Listing on {chainName} marketplace · Price in {currencySymbol}
                      </p>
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
                          {listingForm.listing_type === "auction" ? `Starting Price (${currencySymbol})` : `Price (${currencySymbol})`}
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

                      {!isCollectionAllowed && nft.contract_address && (
                        <div className="text-xs text-yellow-400 bg-yellow-400/10 p-2 rounded">
                          ⚠️ Collection not verified in {chainName} marketplace yet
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
              ) : (
                <Button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemoveListing();
                  }}
                  disabled={isUpdating}
                  variant="destructive"
                  className="w-full h-full font-semibold text-sm rounded-none"
                  size="sm"
                >
                  <Trash2 className="w-4 h-4 mr-1" />
                  {isUpdating ? "Removing..." : "Delist"}
                </Button>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
