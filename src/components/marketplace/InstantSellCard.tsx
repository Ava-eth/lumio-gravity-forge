import { useState } from 'react';
import { useAccount, useWriteContract, useReadContract, useConfig } from 'wagmi';
import { getPublicClient } from 'wagmi/actions';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useCollectionOffers } from '@/hooks/useCollectionOffers';
import { useOpenMarketCollectionOffers } from '@/hooks/useOpenMarketCollectionOffers';
import { useToast } from '@/hooks/use-toast';
import { formatEther } from 'viem';
import { Zap, Eye, Wallet, AlertCircle, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatGAmount, useGTokenPrice } from '@/hooks/useGTokenPrice';
import { MARKETPLACE_CONTRACT_ADDRESS, OPEN_MARKET_V2_CONFIG } from '@/config/contracts';
import { gravityChain } from '@/config/wagmi';
import { resolveUrl } from '@/lib/ipfs-resolver';

interface UserNFT {
  tokenId: string;
  name: string;
  image?: string;
}

interface InstantSellCardProps {
  collectionAddress: string;
  isLumioCollection: boolean;
  userNFTs?: UserNFT[];
  onViewAllOffers?: () => void;
  className?: string;
}

// ABI for checking approval and approving
const ERC721_ABI = [
  {
    inputs: [{ name: "tokenId", type: "uint256" }],
    name: "ownerOf",
    outputs: [{ name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "tokenId", type: "uint256" }],
    name: "getApproved",
    outputs: [{ name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { name: "owner", type: "address" },
      { name: "operator", type: "address" }
    ],
    name: "isApprovedForAll",
    outputs: [{ name: "", type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { name: "operator", type: "address" },
      { name: "approved", type: "bool" }
    ],
    name: "setApprovalForAll",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
] as const;

export function InstantSellCard({ 
  collectionAddress, 
  isLumioCollection,
  userNFTs = [], 
  onViewAllOffers,
  className 
}: InstantSellCardProps) {
  const { address, isConnected } = useAccount();
  const { toast } = useToast();
  const { usdPrice } = useGTokenPrice();
  const { writeContractAsync } = useWriteContract();
  const config = useConfig();
  
  // Use appropriate hook based on collection type
  const lumioOffers = useCollectionOffers(isLumioCollection ? collectionAddress : undefined);
  const openMarketOffers = useOpenMarketCollectionOffers(!isLumioCollection ? collectionAddress : undefined);
  
  const isLoading = isLumioCollection ? lumioOffers.isLoading : openMarketOffers.isLoading;
  const bestOffer = isLumioCollection ? lumioOffers.bestOffer : openMarketOffers.bestOffer;
  
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedNFT, setSelectedNFT] = useState<string>('');
  const [isSelling, setIsSelling] = useState(false);

  // Check if user has NFTs they can sell
  const hasNFTsToSell = userNFTs.length > 0;

  // Format offer price based on collection type - safely handle bigint to number conversion
  const bestOfferPrice = (() => {
    if (!bestOffer) return 0;
    try {
      const rawPrice = isLumioCollection 
        ? (bestOffer as any).pricePerItem 
        : (bestOffer as any).offerPrice;
      if (!rawPrice) return 0;
      // Ensure it's a bigint before formatting
      const priceBigInt = typeof rawPrice === 'bigint' ? rawPrice : BigInt(String(rawPrice));
      const formatted = Number(formatEther(priceBigInt));
      // Guard against NaN, Infinity, or unreasonably large values
      if (!isFinite(formatted) || formatted > 1e15) return 0;
      return formatted;
    } catch {
      return 0;
    }
  })();
  const bestOfferUSD = bestOfferPrice * (usdPrice || 0);

  // Marketplace address for approval
  const marketplaceAddress = isLumioCollection 
    ? MARKETPLACE_CONTRACT_ADDRESS 
    : OPEN_MARKET_V2_CONFIG.address;

  // Check approval for selected NFT
  const { data: isApproved } = useReadContract({
    address: collectionAddress as `0x${string}`,
    abi: ERC721_ABI,
    functionName: 'isApprovedForAll',
    args: [address as `0x${string}`, marketplaceAddress as `0x${string}`],
    query: {
      enabled: !!address && !!selectedNFT,
    },
  });

  const handleInstantSell = async () => {
    if (!bestOffer || !selectedNFT || !address) return;

    setIsSelling(true);
    try {
      // Step 0: Verify real-time ownership on-chain before proceeding
      const publicClient = getPublicClient(config, { chainId: gravityChain.id });
      if (publicClient) {
        const actualOwner = await publicClient.readContract({
          address: collectionAddress as `0x${string}`,
          abi: ERC721_ABI,
          functionName: 'ownerOf',
          args: [BigInt(selectedNFT)],
        }) as string;
        
        if (actualOwner.toLowerCase() !== address.toLowerCase()) {
          toast({
            title: "Ownership Mismatch",
            description: `You no longer own NFT #${selectedNFT}. The displayed data may be outdated.`,
            variant: "destructive",
          });
          setIsSelling(false);
          setIsDialogOpen(false);
          return;
        }

        // Step 0.5: Verify contract has sufficient balance to pay out the offer
        const offerPrice = isLumioCollection 
          ? (bestOffer as any).pricePerItem 
          : (bestOffer as any).offerPrice;
        
        if (offerPrice && typeof offerPrice === 'bigint') {
          const contractBalance = await publicClient.getBalance({ 
            address: marketplaceAddress as `0x${string}` 
          });
          
          if (contractBalance < offerPrice) {
            toast({
              title: "Offer Temporarily Unavailable",
              description: "This offer cannot be processed right now. Please contact the Lumio team on Discord for assistance.",
              variant: "destructive",
            });
            setIsSelling(false);
            setIsDialogOpen(false);
            // Refetch offers to get updated state
            if (isLumioCollection) {
              lumioOffers.refetch();
            } else {
              openMarketOffers.refetch();
            }
            return;
          }
        }
      }

      // Check and handle approval
      if (!isApproved) {
        toast({
          title: "Step 1/2: Approving NFT",
          description: "Please approve the marketplace to transfer your NFTs...",
        });
        await writeContractAsync({
          address: collectionAddress as `0x${string}`,
          abi: ERC721_ABI,
          functionName: 'setApprovalForAll',
          args: [marketplaceAddress as `0x${string}`, true],
          account: address as `0x${string}`,
          chain: gravityChain,
        });
        // Wait for approval to be confirmed
        await new Promise(resolve => setTimeout(resolve, 3000));
        
        toast({
          title: "Step 2/2: Accepting Offer",
          description: "Now selling your NFT...",
        });
      }

      // Accept the collection offer based on collection type
      if (isLumioCollection) {
        await lumioOffers.acceptOffer(BigInt(selectedNFT), BigInt((bestOffer as any).index));
      } else {
        await openMarketOffers.acceptOffer(BigInt(selectedNFT), (bestOffer as any).offerId);
      }
      
      toast({
        title: "🎉 NFT Sold!",
        description: `Successfully sold NFT #${selectedNFT} for ${bestOfferPrice.toFixed(4)} G`,
      });
      
      setIsDialogOpen(false);
      setSelectedNFT('');
    } catch (error: any) {
      toast({
        title: "Sale Failed",
        description: error.shortMessage || error.message || "Failed to sell NFT",
        variant: "destructive",
      });
    } finally {
      setIsSelling(false);
    }
  };

  // Loading state
  if (isLoading) {
    return (
      <Card className={cn(
        "overflow-hidden border-2 border-dashed border-primary/30 bg-gradient-to-br from-primary/5 via-accent/5 to-background",
        "hover:border-primary/50 transition-all duration-300",
        className
      )}>
        {/* Image Area - Square aspect */}
        <div className="relative aspect-square overflow-hidden bg-gradient-to-br from-primary/5 via-accent/5 to-background">
          <div className="w-full h-full flex flex-col items-center justify-center">
            <Skeleton className="h-12 w-12 rounded-full mb-2" />
            <Skeleton className="h-5 w-20 mb-2" />
          </div>
        </div>
        {/* Content Area - Same as NFT card */}
        <div className="p-3 space-y-1">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-6 w-16" />
        </div>
      </Card>
    );
  }

  // No offers state
  if (!bestOffer || bestOfferPrice <= 0) {
    return (
      <Card className={cn(
        "overflow-hidden border-2 border-dashed border-muted-foreground/20 bg-gradient-to-br from-muted/20 via-background to-background",
        className
      )}>
        {/* Image Area - Square aspect */}
        <div className="relative aspect-square overflow-hidden bg-gradient-to-br from-muted/10 via-background to-background">
          <div className="w-full h-full flex flex-col items-center justify-center">
            <div className="w-12 h-12 rounded-full bg-muted/50 flex items-center justify-center mb-2">
              <Zap className="w-6 h-6 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium text-muted-foreground">No Offers</p>
          </div>
        </div>
        {/* Content Area - Same height as NFT card */}
        <div className="p-3 space-y-1">
          <p className="text-sm text-muted-foreground/70 text-center">No collection offers</p>
        </div>
      </Card>
    );
  }

  return (
    <>
      <Card 
        className={cn(
          "overflow-hidden border-2 border-primary/40 bg-card",
          "hover:border-primary/50 hover:shadow-lg hover:shadow-primary/10 transition-all duration-300 cursor-pointer group",
          className
        )}
        onClick={() => isConnected && hasNFTsToSell && setIsDialogOpen(true)}
      >
        {/* Image Area - Square aspect, matches NFT card structure */}
        <div className="relative aspect-square overflow-hidden bg-gradient-to-br from-primary/10 via-accent/5 to-background">
          <div className="w-full h-full flex flex-col items-center justify-center p-4">
            {/* Lightning Icon */}
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
              <Zap className="w-6 h-6 text-primary" />
            </div>
            
            {/* Title */}
            <h3 className="text-base font-bold text-foreground mb-2">Instant Sell</h3>
            
            {/* Best Offer Price */}
            <div className="text-center">
              <p className="text-xl font-bold text-primary">
                {formatGAmount(bestOfferPrice, { showG: false })} <span className="text-sm font-medium">G</span>
              </p>
              {bestOfferUSD > 0 && (
                <p className="text-xs text-muted-foreground">
                  ≈ ${bestOfferUSD.toFixed(2)} USD
                </p>
              )}
            </div>
          </div>
        </div>
        
        {/* Content Area - Same structure as NFT card */}
        <div className="p-3 space-y-1">
          <h3 className="font-medium text-sm text-foreground truncate">Best Collection Offer</h3>
          
          {/* Action Area - matches NFT card height */}
          <div className="relative min-h-[2.5rem] flex items-center">
            {isConnected && hasNFTsToSell ? (
              <Button
                className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm"
                size="sm"
              >
                Sell Now
              </Button>
            ) : !isConnected ? (
              <div className="text-sm text-muted-foreground flex items-center gap-1">
                <Wallet className="w-4 h-4" />
                Connect wallet
              </div>
            ) : (
              <div className="text-sm text-muted-foreground flex items-center gap-1">
                <AlertCircle className="w-4 h-4" />
                No NFTs to sell
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* Sell Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Zap className="w-5 h-5 text-primary" />
              Instant Sell
            </DialogTitle>
            <DialogDescription>
              Sell your NFT instantly for the best collection offer of{' '}
              <span className="font-semibold text-foreground">{formatGAmount(bestOfferPrice, { showG: false })} G</span>
              {bestOfferUSD > 0 && (
                <span className="text-muted-foreground"> (≈ ${bestOfferUSD.toFixed(2)})</span>
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* NFT Selection */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Select NFT to Sell</label>
              <Select value={selectedNFT} onValueChange={setSelectedNFT}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose an NFT..." />
                </SelectTrigger>
                <SelectContent>
                  {userNFTs.map((nft) => (
                    <SelectItem key={nft.tokenId} value={nft.tokenId}>
                      <div className="flex items-center gap-2">
                        {nft.image && (
                          <img 
                            src={resolveUrl(nft.image, { size: 'thumb', format: 'webp' }) || nft.image} 
                            alt={nft.name} 
                            className="w-6 h-6 rounded object-cover"
                          />
                        )}
                        <span>{nft.name}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Warning */}
            <div className="flex items-start gap-2 p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/20">
              <AlertCircle className="w-4 h-4 text-yellow-500 mt-0.5 shrink-0" />
              <p className="text-xs text-muted-foreground">
                This will immediately transfer your NFT to the buyer. This action cannot be undone.
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleInstantSell}
              disabled={!selectedNFT || isSelling}
              className="bg-primary hover:bg-primary/90"
            >
              {isSelling ? (
                <>
                  <span className="animate-spin mr-2">⏳</span>
                  Selling...
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4 mr-2" />
                  Sell for {formatGAmount(bestOfferPrice, { showG: false })} G
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
