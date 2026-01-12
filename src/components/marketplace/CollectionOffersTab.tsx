import { useState, useMemo } from 'react';
import { useAccount } from 'wagmi';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import { useCollectionOffers, CollectionOffer } from '@/hooks/useCollectionOffers';
import { useToast } from '@/hooks/use-toast';
import { formatEther, parseEther } from 'viem';
import { formatDistanceToNow } from 'date-fns';
import { Zap, Plus, X, Clock, User, RefreshCw, BarChart3, List, AlertCircle, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useGTokenPrice } from '@/hooks/useGTokenPrice';

interface UserNFT {
  tokenId: string;
  name: string;
  image?: string;
}

interface CollectionOffersTabProps {
  collectionAddress: string;
  collectionName?: string;
  floorPrice?: number;
  userNFTs?: UserNFT[];
  className?: string;
}

// Group offers by price for aggregated view
interface AggregatedOffer {
  pricePerItem: bigint;
  priceInG: number;
  floorDifference: number;
  fillableOffers: number;
  totalSize: bigint;
  bidders: number;
  offers: CollectionOffer[];
}

export function CollectionOffersTab({ 
  collectionAddress,
  collectionName,
  floorPrice = 0,
  userNFTs = [],
  className 
}: CollectionOffersTabProps) {
  const { address, isConnected } = useAccount();
  const { toast } = useToast();
  const { usdPrice } = useGTokenPrice();
  const { offers, bestOffer, isLoading, makeOffer, acceptOffer, cancelOffer, refetch } = useCollectionOffers(collectionAddress);
  
  // Sub-tab state
  const [activeSubTab, setActiveSubTab] = useState<'collection' | 'my'>('collection');
  const [viewMode, setViewMode] = useState<'chart' | 'list'>('list');
  
  // Make offer form state
  const [isMakeOfferOpen, setIsMakeOfferOpen] = useState(false);
  const [offerAmount, setOfferAmount] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [duration, setDuration] = useState('7');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Accept offer state
  const [isAcceptOpen, setIsAcceptOpen] = useState(false);
  const [selectedOffer, setSelectedOffer] = useState<CollectionOffer | null>(null);
  const [selectedNFT, setSelectedNFT] = useState('');
  const [isAccepting, setIsAccepting] = useState(false);

  // Aggregate offers by price (like Magic Eden)
  const aggregatedOffers = useMemo((): AggregatedOffer[] => {
    const priceMap = new Map<string, AggregatedOffer>();
    
    offers.forEach(offer => {
      const priceKey = offer.pricePerItem.toString();
      // Safely convert bigint to number with validation
      let priceInG = 0;
      try {
        const priceBigInt = typeof offer.pricePerItem === 'bigint' 
          ? offer.pricePerItem 
          : BigInt(String(offer.pricePerItem));
        priceInG = Number(formatEther(priceBigInt));
        // Guard against invalid values
        if (!isFinite(priceInG) || priceInG > 1e15) {
          console.warn('Invalid price detected:', offer.pricePerItem.toString());
          priceInG = 0;
        }
      } catch {
        priceInG = 0;
      }
      
      if (priceMap.has(priceKey)) {
        const existing = priceMap.get(priceKey)!;
        existing.fillableOffers += Number(offer.remainingQuantity);
        existing.totalSize += offer.pricePerItem * offer.remainingQuantity;
        existing.bidders += 1;
        existing.offers.push(offer);
      } else {
        const floorDiff = floorPrice > 0 && priceInG > 0
          ? ((priceInG - floorPrice) / floorPrice) * 100 
          : 0;
        
        priceMap.set(priceKey, {
          pricePerItem: offer.pricePerItem,
          priceInG,
          floorDifference: isFinite(floorDiff) ? floorDiff : 0,
          fillableOffers: Number(offer.remainingQuantity),
          totalSize: offer.pricePerItem * offer.remainingQuantity,
          bidders: 1,
          offers: [offer],
        });
      }
    });
    
    // Sort by price descending (best offers first), filter out invalid prices
    return Array.from(priceMap.values())
      .filter(agg => agg.priceInG > 0)
      .sort((a, b) => b.priceInG - a.priceInG);
  }, [offers, floorPrice]);

  // Filter for "My Offers" tab
  const myOffers = useMemo(() => {
    if (!address) return [];
    return offers.filter(o => o.offerer.toLowerCase() === address.toLowerCase());
  }, [offers, address]);

  // Get max fillable for bar width calculation
  const maxFillable = useMemo(() => {
    return Math.max(...aggregatedOffers.map(o => o.fillableOffers), 1);
  }, [aggregatedOffers]);

  const handleMatchTop = () => {
    if (bestOffer) {
      const topPrice = Number(formatEther(bestOffer.pricePerItem));
      // Set slightly higher than top offer
      setOfferAmount((topPrice * 1.001).toFixed(6));
    }
  };

  const handleMakeOffer = async () => {
    if (!offerAmount || Number(offerAmount) <= 0 || Number(quantity) <= 0) return;

    setIsSubmitting(true);
    try {
      const priceInWei = parseEther(offerAmount);
      const durationSeconds = BigInt(Number(duration) * 24 * 60 * 60);
      
      await makeOffer(BigInt(quantity), priceInWei, durationSeconds);
      
      toast({
        title: "Offer Submitted!",
        description: `Your collection offer of ${offerAmount} G has been placed`,
      });
      
      setIsMakeOfferOpen(false);
      setOfferAmount('');
      setQuantity('1');
      setTimeout(() => refetch(), 2000);
    } catch (error: any) {
      toast({
        title: "Offer Failed",
        description: error.shortMessage || error.message || "Failed to make offer",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAcceptOffer = async () => {
    if (!selectedOffer || !selectedNFT) return;

    setIsAccepting(true);
    try {
      await acceptOffer(BigInt(selectedNFT), BigInt(selectedOffer.index));
      
      toast({
        title: "🎉 NFT Sold!",
        description: `Successfully sold NFT #${selectedNFT}`,
      });
      
      setIsAcceptOpen(false);
      setSelectedOffer(null);
      setSelectedNFT('');
      setTimeout(() => refetch(), 2000);
    } catch (error: any) {
      toast({
        title: "Sale Failed",
        description: error.shortMessage || error.message || "Failed to accept offer",
        variant: "destructive",
      });
    } finally {
      setIsAccepting(false);
    }
  };

  const handleCancelOffer = async (offer: CollectionOffer) => {
    try {
      await cancelOffer(BigInt(offer.index));
      toast({
        title: "Offer Cancelled",
        description: "Your collection offer has been cancelled",
      });
      setTimeout(() => refetch(), 2000);
    } catch (error: any) {
      toast({
        title: "Cancel Failed",
        description: error.shortMessage || error.message || "Failed to cancel offer",
        variant: "destructive",
      });
    }
  };

  const openAcceptDialog = (offer: CollectionOffer) => {
    setSelectedOffer(offer);
    setIsAcceptOpen(true);
  };

  if (isLoading) {
    return (
      <div className={cn("space-y-4", className)}>
        <div className="flex items-center justify-between">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-10 w-32" />
        </div>
        <Skeleton className="h-12 w-full" />
        {[1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  }

  return (
    <div className={cn("space-y-4", className)}>
      {/* Header with sub-tabs and actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          {/* View Mode Toggle */}
          <div className="flex items-center border border-border rounded-lg overflow-hidden">
            <button
              onClick={() => setViewMode('chart')}
              className={cn(
                "h-9 w-9 flex items-center justify-center transition-colors",
                viewMode === 'chart'
                  ? "bg-foreground text-background"
                  : "hover:bg-muted/50"
              )}
            >
              <BarChart3 className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={cn(
                "h-9 w-9 flex items-center justify-center transition-colors",
                viewMode === 'list'
                  ? "bg-foreground text-background"
                  : "hover:bg-muted/50"
              )}
            >
              <List className="w-4 h-4" />
            </button>
          </div>

          {/* Sub-tabs */}
          <div className="flex items-center gap-1 bg-card border border-border rounded-lg p-1">
            <button
              onClick={() => setActiveSubTab('collection')}
              className={cn(
                "px-4 py-1.5 text-sm font-medium rounded-md transition-colors",
                activeSubTab === 'collection'
                  ? "bg-foreground text-background"
                  : "hover:bg-muted/50"
              )}
            >
              Collection Offers
            </button>
            <button
              onClick={() => setActiveSubTab('my')}
              className={cn(
                "px-4 py-1.5 text-sm font-medium rounded-md transition-colors",
                activeSubTab === 'my'
                  ? "bg-foreground text-background"
                  : "hover:bg-muted/50"
              )}
            >
              My Offers
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isConnected && (
            <Button 
              onClick={() => setIsMakeOfferOpen(true)} 
              className="gap-2 bg-lumio-primary hover:bg-lumio-primary/90"
            >
              <Sparkles className="w-4 h-4" />
              Make Offer
            </Button>
          )}
          <Button 
            variant="outline" 
            size="icon" 
            onClick={() => refetch()}
            className="h-9 w-9"
          >
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Collection Offers Table */}
      {activeSubTab === 'collection' && (
        <>
          {aggregatedOffers.length === 0 ? (
            <div className="text-center py-16 border border-border rounded-lg bg-card/50">
              <Zap className="w-12 h-12 mx-auto mb-4 text-muted-foreground/50" />
              <p className="text-lg font-medium text-muted-foreground">No Collection Offers</p>
              <p className="text-sm text-muted-foreground mt-1 mb-4">
                Be the first to make a collection-wide offer
              </p>
              {isConnected && (
                <Button onClick={() => setIsMakeOfferOpen(true)} className="gap-2">
                  <Plus className="w-4 h-4" />
                  Make Offer
                </Button>
              )}
            </div>
          ) : (
            <div className="border border-border rounded-lg overflow-hidden">
              {/* Table Header */}
              <div className="grid grid-cols-5 gap-4 px-4 py-3 bg-muted/30 text-sm font-medium text-muted-foreground border-b border-border">
                <div>Price</div>
                <div>Floor Difference</div>
                <div>Fillable Offers</div>
                <div>Total Size</div>
                <div className="text-right">Bidders</div>
              </div>

              {/* Table Body */}
              <div className="divide-y divide-border">
                {aggregatedOffers.map((agg, idx) => {
                  const barWidth = (agg.fillableOffers / maxFillable) * 100;
                  const isMyOffer = agg.offers.some(o => o.offerer.toLowerCase() === address?.toLowerCase());
                  const isBest = idx === 0;

                  return (
                    <div 
                      key={agg.pricePerItem.toString()} 
                      className={cn(
                        "grid grid-cols-5 gap-4 px-4 py-3 items-center relative group hover:bg-muted/20 transition-colors",
                        isMyOffer && "bg-lumio-primary/5"
                      )}
                    >
                      {/* Price bar background */}
                      <div 
                        className="absolute left-0 top-0 bottom-0 bg-lumio-primary/10 transition-all"
                        style={{ width: `${barWidth}%` }}
                      />

                      {/* Price */}
                      <div className="relative z-10 flex items-center gap-2">
                        <span className="font-mono font-medium">
                          {agg.priceInG.toFixed(5)}
                        </span>
                        <span className="text-muted-foreground text-sm">G</span>
                        {isBest && (
                          <Badge variant="default" className="bg-lumio-primary text-xs">Best</Badge>
                        )}
                      </div>

                      {/* Floor Difference */}
                      <div className="relative z-10">
                        <span className={cn(
                          "font-medium",
                          agg.floorDifference >= 0 ? "text-green-500" : "text-red-500"
                        )}>
                          {agg.floorDifference >= 0 ? '+' : ''}{agg.floorDifference.toFixed(2)}%
                        </span>
                      </div>

                      {/* Fillable Offers */}
                      <div className="relative z-10">
                        <span className="text-foreground">{agg.fillableOffers}</span>
                      </div>

                      {/* Total Size */}
                      <div className="relative z-10 font-mono">
                        {Number(formatEther(agg.totalSize)).toFixed(5)} <span className="text-muted-foreground text-sm">G</span>
                      </div>

                      {/* Bidders + Actions */}
                      <div className="relative z-10 flex items-center justify-end gap-2">
                        <span className="text-foreground">{agg.bidders}</span>
                        
                        {/* Accept button for NFT owners */}
                        {userNFTs.length > 0 && !isMyOffer && (
                          <Button 
                            size="sm" 
                            variant="ghost"
                            className="opacity-0 group-hover:opacity-100 transition-opacity"
                            onClick={() => openAcceptDialog(agg.offers[0])}
                          >
                            Accept
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* My Offers Tab */}
      {activeSubTab === 'my' && (
        <>
          {!isConnected ? (
            <div className="text-center py-16 border border-border rounded-lg bg-card/50">
              <User className="w-12 h-12 mx-auto mb-4 text-muted-foreground/50" />
              <p className="text-lg font-medium text-muted-foreground">Connect Wallet</p>
              <p className="text-sm text-muted-foreground mt-1">
                Connect your wallet to see your offers
              </p>
            </div>
          ) : myOffers.length === 0 ? (
            <div className="text-center py-16 border border-border rounded-lg bg-card/50">
              <Zap className="w-12 h-12 mx-auto mb-4 text-muted-foreground/50" />
              <p className="text-lg font-medium text-muted-foreground">No Active Offers</p>
              <p className="text-sm text-muted-foreground mt-1 mb-4">
                You haven't made any offers on this collection
              </p>
              <Button onClick={() => setIsMakeOfferOpen(true)} className="gap-2">
                <Plus className="w-4 h-4" />
                Make Offer
              </Button>
            </div>
          ) : (
            <div className="border border-border rounded-lg overflow-hidden">
              {/* Table Header */}
              <div className="grid grid-cols-5 gap-4 px-4 py-3 bg-muted/30 text-sm font-medium text-muted-foreground border-b border-border">
                <div>Price</div>
                <div>Quantity</div>
                <div>Total Size</div>
                <div>Expires</div>
                <div className="text-right">Actions</div>
              </div>

              {/* Table Body */}
              <div className="divide-y divide-border">
                {myOffers.map((offer) => {
                  const priceInG = Number(formatEther(offer.pricePerItem));
                  const totalSize = Number(formatEther(offer.pricePerItem * offer.remainingQuantity));
                  const expiresAt = new Date(Number(offer.expiryTime) * 1000);

                  return (
                    <div 
                      key={offer.index} 
                      className="grid grid-cols-5 gap-4 px-4 py-3 items-center hover:bg-muted/20 transition-colors"
                    >
                      {/* Price */}
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-medium">
                          {priceInG.toFixed(5)}
                        </span>
                        <span className="text-muted-foreground text-sm">G</span>
                      </div>

                      {/* Quantity */}
                      <div>
                        <span>{offer.remainingQuantity.toString()}</span>
                      </div>

                      {/* Total Size */}
                      <div className="font-mono">
                        {totalSize.toFixed(5)} <span className="text-muted-foreground text-sm">G</span>
                      </div>

                      {/* Expires */}
                      <div className="flex items-center gap-1 text-sm text-muted-foreground">
                        <Clock className="w-3 h-3" />
                        {formatDistanceToNow(expiresAt, { addSuffix: true })}
                      </div>

                      {/* Actions */}
                      <div className="flex items-center justify-end">
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => handleCancelOffer(offer)}
                        >
                          <X className="w-4 h-4 mr-1" />
                          Cancel
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* Make Offer Dialog - Magic Eden Style */}
      <Dialog open={isMakeOfferOpen} onOpenChange={setIsMakeOfferOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Collection Offer</DialogTitle>
            {/* Collection info with floor price */}
            <div className="flex items-center gap-2 text-sm text-muted-foreground pt-1">
              <span className="font-medium text-foreground">{collectionName || 'Collection'}</span>
              <span>•</span>
              <span>Floor Price: {floorPrice.toFixed(4)} G</span>
            </div>
          </DialogHeader>

          <div className="space-y-5 py-4">
            {/* Price Input */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Price</label>
              <div className="relative">
                <Input
                  type="number"
                  placeholder="0.00"
                  value={offerAmount}
                  onChange={(e) => setOfferAmount(e.target.value)}
                  step="0.0001"
                  min="0"
                  className="pr-24"
                />
                <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center gap-1">
                  <Button 
                    type="button"
                    variant="ghost" 
                    size="sm"
                    onClick={handleMatchTop}
                    className="h-7 text-xs text-muted-foreground hover:text-foreground"
                  >
                    Match Top
                  </Button>
                  <span className="px-2 py-1 bg-muted rounded text-sm font-medium">G</span>
                </div>
              </div>
              {offerAmount && floorPrice > 0 && (
                <p className="text-xs text-muted-foreground">
                  This will {Number(offerAmount) >= floorPrice ? 'match' : 'be below'} the floor price.
                  {usdPrice && ` Seller sees ${(Number(offerAmount) * 0.975).toFixed(4)} G after fees.`}
                </p>
              )}
            </div>

            {/* Quantity */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Quantity</label>
              <Input
                type="number"
                placeholder="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                min="1"
              />
              <p className="text-xs text-muted-foreground">
                Number of NFTs you want to buy at this price
              </p>
            </div>

            {/* Duration */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Expires In</label>
              <Select value={duration} onValueChange={setDuration}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1 day</SelectItem>
                  <SelectItem value="3">3 days</SelectItem>
                  <SelectItem value="7">1 Week</SelectItem>
                  <SelectItem value="14">2 Weeks</SelectItem>
                  <SelectItem value="30">1 Month</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Separator />

            {/* Summary */}
            {offerAmount && quantity && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">You Pay</span>
                  <span className="font-mono font-semibold">
                    {(Number(offerAmount) * Number(quantity)).toFixed(5)} G
                  </span>
                </div>
                {usdPrice && (
                  <div className="flex items-center justify-between text-sm text-muted-foreground">
                    <span>USD Value</span>
                    <span>≈ ${(Number(offerAmount) * Number(quantity) * usdPrice).toFixed(2)}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button 
              onClick={handleMakeOffer}
              disabled={!offerAmount || Number(offerAmount) <= 0 || isSubmitting}
              className="w-full bg-lumio-primary hover:bg-lumio-primary/90"
            >
              {isSubmitting ? 'Submitting...' : 'Submit Collection Offer'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Accept Offer Dialog */}
      <Dialog open={isAcceptOpen} onOpenChange={setIsAcceptOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Zap className="w-5 h-5 text-lumio-primary" />
              Accept Collection Offer
            </DialogTitle>
            <DialogDescription>
              Select an NFT to sell at this offer price
            </DialogDescription>
          </DialogHeader>

          {selectedOffer && (
            <div className="space-y-4 py-4">
              {/* Price Display */}
              <div className="p-4 bg-lumio-primary/10 rounded-lg border border-lumio-primary/20">
                <div className="text-sm text-muted-foreground mb-1">You will receive</div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-lumio-primary">
                    {Number(formatEther(selectedOffer.pricePerItem)).toFixed(4)}
                  </span>
                  <span className="text-lg">G</span>
                </div>
                {usdPrice && (
                  <div className="text-sm text-muted-foreground mt-1">
                    ≈ ${(Number(formatEther(selectedOffer.pricePerItem)) * usdPrice).toFixed(2)} USD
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
          )}

          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setIsAcceptOpen(false)}
              disabled={isAccepting}
            >
              Cancel
            </Button>
            <Button 
              onClick={handleAcceptOffer}
              disabled={!selectedNFT || isAccepting}
              className="bg-lumio-primary hover:bg-lumio-primary/90"
            >
              {isAccepting ? (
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
    </div>
  );
}
