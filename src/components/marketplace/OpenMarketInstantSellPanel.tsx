import { useState } from 'react';
import { useAccount, useReadContract, useWriteContract } from 'wagmi';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useOpenMarketCollectionOffers } from '@/hooks/useOpenMarketCollectionOffers';
import { useToast } from '@/hooks/use-toast';
import { formatEther } from 'viem';
import { Zap, Eye, ChevronRight, Wallet, AlertCircle } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { cn } from '@/lib/utils';
import { useGTokenPrice } from '@/hooks/useGTokenPrice';
import { OPEN_MARKET_V2_CONFIG, MONAD_CONTRACTS } from '@/config/contracts';
import { gravityChain, monadChain } from '@/config/chains';

interface UserNFT {
  tokenId: string;
  name: string;
  image?: string;
}

interface OpenMarketInstantSellPanelProps {
  collectionAddress: string;
  userNFTs?: UserNFT[];
  onViewAllOffers?: () => void;
  className?: string;
  chainId?: number;
}

// ABI for checking approval and approving
const ERC721_ABI = [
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
      { name: "to", type: "address" },
      { name: "tokenId", type: "uint256" }
    ],
    name: "approve",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
] as const;

export function OpenMarketInstantSellPanel({ 
  collectionAddress, 
  userNFTs = [], 
  onViewAllOffers,
  className,
  chainId,
}: OpenMarketInstantSellPanelProps) {
  const { address, isConnected } = useAccount();
  const { toast } = useToast();
  const { usdPrice } = useGTokenPrice();
  const isMonad = chainId === monadChain.id;
  const currencySymbol = isMonad ? 'MON' : 'G';
  const openMarketAddr = isMonad ? MONAD_CONTRACTS.OPEN_MARKET : OPEN_MARKET_V2_CONFIG.address;
  const txChain = isMonad ? (monadChain as any) : gravityChain;
  const { bestOffer, offers, isLoading, acceptOffer } = useOpenMarketCollectionOffers(collectionAddress);
  const { writeContractAsync } = useWriteContract();
  
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedNFT, setSelectedNFT] = useState<string>('');
  const [isSelling, setIsSelling] = useState(false);

  // Check if user has NFTs they can sell
  const hasNFTsToSell = userNFTs.length > 0;

  // Format offer price - Open Market uses offerPrice instead of pricePerItem
  const bestOfferPrice = bestOffer ? Number(formatEther(bestOffer.offerPrice)) : 0;
  const bestOfferUSD = bestOfferPrice * (usdPrice || 0);

  // Check approval for selected NFT
  const { data: isApproved } = useReadContract({
    address: collectionAddress as `0x${string}`,
    abi: ERC721_ABI,
    functionName: 'isApprovedForAll',
    args: [address as `0x${string}`, openMarketAddr as `0x${string}`],
    query: {
      enabled: !!address && !!selectedNFT,
    },
  });

  const handleInstantSell = async () => {
    if (!bestOffer || !selectedNFT) return;

    setIsSelling(true);
    try {
      // Check and handle approval - approve the specific token
      if (!isApproved) {
        toast({
          title: "Step 1/2: Approving NFT",
          description: "Please approve the marketplace to transfer your NFT...",
        });
        await writeContractAsync({
          address: collectionAddress as `0x${string}`,
          abi: ERC721_ABI,
          functionName: 'approve',
          args: [openMarketAddr as `0x${string}`, BigInt(selectedNFT)],
          account: address as `0x${string}`,
          chain: txChain,
        });
        // Wait for approval to be confirmed
        await new Promise(resolve => setTimeout(resolve, 3000));
        
        toast({
          title: "Step 2/2: Accepting Offer",
          description: "Now selling your NFT...",
        });
      }

      // Accept the collection offer - Open Market uses offerId instead of index
      await acceptOffer(BigInt(selectedNFT), bestOffer.offerId);
      
      toast({
        title: "🎉 NFT Sold!",
        description: `Successfully sold NFT #${selectedNFT} for ${bestOfferPrice.toFixed(4)} ${currencySymbol}`,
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
      <Card className={cn("border-border/50 bg-card/50 backdrop-blur-sm", className)}>
        <CardContent className="p-4 space-y-3">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-9 w-full" />
        </CardContent>
      </Card>
    );
  }

  // No offers available
  if (!bestOffer) {
    return (
      <Card className={cn("border-border/50 bg-card/50 backdrop-blur-sm", className)}>
        <CardContent className="p-4">
          <div className="flex items-center gap-2 text-muted-foreground mb-3">
            <Zap className="w-4 h-4" />
            <span className="text-sm font-medium">Instant Sell</span>
          </div>
          <p className="text-sm text-muted-foreground">
            No collection offers available
          </p>
          {onViewAllOffers && (
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={onViewAllOffers}
              className="mt-2 w-full justify-between text-muted-foreground hover:text-foreground"
            >
              View All Offers
              <ChevronRight className="w-4 h-4" />
            </Button>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card className={cn(
        "border-lumio-primary/30 bg-gradient-to-br from-lumio-primary/5 to-transparent",
        "hover:border-lumio-primary/50 transition-colors",
        className
      )}>
        <CardContent className="p-4">
          {/* Header */}
          <div className="flex items-center gap-2 text-lumio-primary mb-3">
            <Zap className="w-4 h-4" />
            <span className="text-sm font-medium">Instant Sell</span>
          </div>

          {/* Best Offer Price */}
          <div className="mb-3">
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold">{bestOfferPrice.toFixed(4)}</span>
              <span className="text-sm text-muted-foreground">{currencySymbol}</span>
            </div>
            {usdPrice && (
              <span className="text-xs text-muted-foreground">
                ≈ ${bestOfferUSD.toFixed(2)} USD
              </span>
            )}
          </div>

          {/* Offer Details */}
          <div className="text-xs text-muted-foreground mb-4 space-y-1">
            <div className="flex items-center justify-between">
              <span>Offers available</span>
              <span className="font-medium text-foreground">{offers.length}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Remaining quantity</span>
              <span className="font-medium text-foreground">{bestOffer.quantity.toString()}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Expires</span>
              <span className="font-medium text-foreground">
                {formatDistanceToNow(Number(bestOffer.expiresAt) * 1000, { addSuffix: true })}
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          {isConnected && hasNFTsToSell ? (
            <Button 
              onClick={() => setIsDialogOpen(true)}
              className="w-full bg-lumio-primary hover:bg-lumio-primary/90 text-white"
            >
              <Zap className="w-4 h-4 mr-2" />
              Sell Now
            </Button>
          ) : isConnected ? (
            <Button 
              variant="outline" 
              className="w-full"
              disabled
            >
              <Wallet className="w-4 h-4 mr-2" />
              No NFTs to Sell
            </Button>
          ) : (
            <Button 
              variant="outline" 
              className="w-full"
              disabled
            >
              Connect Wallet to Sell
            </Button>
          )}

          {/* View All Offers Link */}
          {onViewAllOffers && (
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={onViewAllOffers}
              className="mt-2 w-full justify-between text-muted-foreground hover:text-foreground"
            >
              <span className="flex items-center gap-1">
                <Eye className="w-3 h-3" />
                View All Offers
              </span>
              <ChevronRight className="w-4 h-4" />
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Sell Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Zap className="w-5 h-5 text-lumio-primary" />
              Instant Sell
            </DialogTitle>
            <DialogDescription>
              Sell your NFT instantly at the best collection offer price
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* Price Display */}
            <div className="p-4 bg-lumio-primary/10 rounded-lg border border-lumio-primary/20">
              <div className="text-sm text-muted-foreground mb-1">You will receive</div>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold text-lumio-primary">
                  {bestOfferPrice.toFixed(4)}
                </span>
                <span className="text-lg">{currencySymbol}</span>
              </div>
              {usdPrice && (
                <div className="text-sm text-muted-foreground mt-1">
                  ≈ ${bestOfferUSD.toFixed(2)} USD
                </div>
              )}
            </div>

            {/* NFT Selection */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Select NFT to Sell</label>
              <Select value={selectedNFT} onValueChange={setSelectedNFT}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose an NFT" />
                </SelectTrigger>
                <SelectContent>
                  {userNFTs.map((nft) => (
                    <SelectItem key={nft.tokenId} value={nft.tokenId}>
                      <div className="flex items-center gap-2">
                        {nft.image && (
                          <img 
                            src={nft.image} 
                            alt={nft.name} 
                            className="w-6 h-6 rounded object-cover"
                          />
                        )}
                        <span>{nft.name || `#${nft.tokenId}`}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Warning */}
            <div className="flex items-start gap-2 p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-lg text-sm">
              <AlertCircle className="w-4 h-4 text-yellow-500 mt-0.5 flex-shrink-0" />
              <div className="text-muted-foreground">
                This action is irreversible. Your NFT will be sold immediately to the offer maker.
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setIsDialogOpen(false)}
              disabled={isSelling}
            >
              Cancel
            </Button>
            <Button 
              onClick={handleInstantSell}
              disabled={!selectedNFT || isSelling}
              className="bg-lumio-primary hover:bg-lumio-primary/90"
            >
              {isSelling ? (
                <>Selling...</>
              ) : (
                <>
                  <Zap className="w-4 h-4 mr-2" />
                  Confirm Sale
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
