import { useState, useMemo } from 'react';
import { useAccount } from 'wagmi';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useOpenMarketCollectionOffers, OpenMarketCollectionOffer } from '@/hooks/useOpenMarketCollectionOffers';
import { useToast } from '@/hooks/use-toast';
import { formatEther } from 'viem';
import { formatDistanceToNow } from 'date-fns';
import { Zap, Plus, X, Clock, User, RefreshCw, Sparkles, ExternalLink, Wallet, TrendingUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useGTokenPrice } from '@/hooks/useGTokenPrice';

interface UserNFT {
  tokenId: string;
  name: string;
  image?: string;
}

interface OpenMarketCollectionOffersProps {
  collectionAddress: string;
  collectionName?: string;
  floorPrice?: number;
  userNFTs?: UserNFT[];
  className?: string;
  isOwner?: boolean;
}

// Group offers by price for aggregated view
interface AggregatedOffer {
  offerPrice: bigint;
  priceInG: number;
  floorDifference: number;
  fillableOffers: number;
  totalSize: bigint;
  bidders: number;
  offers: OpenMarketCollectionOffer[];
}

/**
 * OpenMarketCollectionOffers - Collection offer panel for external/imported NFT collections
 * Uses TheOpenMarketV2 contract (0x041e455Ab27EDc47b46592dBCEF4f43415029daD)
 * 
 * Features:
 * - Make collection-wide offers
 * - View all active offers sorted by price
 * - Accept offers (instant sell) if you own NFTs
 * - Cancel your own offers
 */
export function OpenMarketCollectionOffers({ 
  collectionAddress,
  collectionName,
  floorPrice = 0,
  userNFTs = [],
  className,
  isOwner = false,
}: OpenMarketCollectionOffersProps) {
  const { address, isConnected } = useAccount();
  const { toast } = useToast();
  const { usdPrice } = useGTokenPrice();
  const { 
    offers, 
    bestOffer, 
    isLoading, 
    makeOffer, 
    acceptOffer, 
    cancelOffer, 
    refetch,
    isPending 
  } = useOpenMarketCollectionOffers(collectionAddress);
  
  // Sub-tab state
  const [activeSubTab, setActiveSubTab] = useState<'collection' | 'my'>('collection');
  
  // Make offer form state
  const [isMakeOfferOpen, setIsMakeOfferOpen] = useState(false);
  const [offerAmount, setOfferAmount] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [duration, setDuration] = useState('7');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Accept offer state
  const [isAcceptOpen, setIsAcceptOpen] = useState(false);
  const [selectedOffer, setSelectedOffer] = useState<OpenMarketCollectionOffer | null>(null);
  const [selectedNFT, setSelectedNFT] = useState('');
  const [isAccepting, setIsAccepting] = useState(false);

  // Aggregate offers by price
  const aggregatedOffers = useMemo((): AggregatedOffer[] => {
    const priceMap = new Map<string, AggregatedOffer>();
    
    offers.forEach(offer => {
      const priceKey = offer.offerPrice.toString();
      const priceInG = Number(formatEther(offer.offerPrice));
      
      if (priceMap.has(priceKey)) {
        const existing = priceMap.get(priceKey)!;
        existing.fillableOffers += Number(offer.quantity);
        existing.totalSize += offer.offerPrice * offer.quantity;
        existing.bidders += 1;
        existing.offers.push(offer);
      } else {
        const floorDiff = floorPrice > 0 
          ? ((priceInG - floorPrice) / floorPrice) * 100 
          : 0;
        
        priceMap.set(priceKey, {
          offerPrice: offer.offerPrice,
          priceInG,
          floorDifference: floorDiff,
          fillableOffers: Number(offer.quantity),
          totalSize: offer.offerPrice * offer.quantity,
          bidders: 1,
          offers: [offer],
        });
      }
    });
    
    // Sort by price descending (best offers first)
    return Array.from(priceMap.values()).sort((a, b) => b.priceInG - a.priceInG);
  }, [offers, floorPrice]);

  // Filter for "My Offers" tab
  const myOffers = useMemo(() => {
    if (!address) return [];
    return offers.filter(o => o.offeror.toLowerCase() === address.toLowerCase());
  }, [offers, address]);

  // Get max fillable for bar width calculation
  const maxFillable = useMemo(() => {
    return Math.max(...aggregatedOffers.map(o => o.fillableOffers), 1);
  }, [aggregatedOffers]);

  const handleMatchTop = () => {
    if (bestOffer) {
      const topPrice = Number(formatEther(bestOffer.offerPrice));
      // Set slightly higher than top offer
      setOfferAmount((topPrice * 1.001).toFixed(6));
    }
  };

  const handleMakeOffer = async () => {
    if (!offerAmount || Number(offerAmount) <= 0 || Number(quantity) <= 0) return;

    setIsSubmitting(true);
    try {
      await makeOffer(
        Number(quantity),
        Number(duration),
        Number(offerAmount)
      );
      
      setIsMakeOfferOpen(false);
      setOfferAmount('');
      setQuantity('1');
    } catch (error: any) {
      // Error already handled in hook
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAcceptOffer = async () => {
    if (!selectedOffer || !selectedNFT) return;

    setIsAccepting(true);
    try {
      await acceptOffer(BigInt(selectedNFT), selectedOffer.offerId);
      
      setIsAcceptOpen(false);
      setSelectedOffer(null);
      setSelectedNFT('');
    } catch (error: any) {
      // Error already handled in hook
    } finally {
      setIsAccepting(false);
    }
  };

  const handleCancelOffer = async (offer: OpenMarketCollectionOffer) => {
    try {
      await cancelOffer(offer.offerId);
    } catch (error: any) {
      // Error already handled in hook
    }
  };

  const openAcceptDialog = (offer: OpenMarketCollectionOffer) => {
    setSelectedOffer(offer);
    setIsAcceptOpen(true);
    // Pre-select first NFT if only one
    if (userNFTs.length === 1) {
      setSelectedNFT(userNFTs[0].tokenId);
    }
  };

  const formatTimeRemaining = (expiresAt: bigint) => {
    const expiry = new Date(Number(expiresAt) * 1000);
    if (expiry < new Date()) return 'Expired';
    return formatDistanceToNow(expiry, { addSuffix: true });
  };

  const formatPrice = (priceWei: bigint) => {
    const priceG = Number(formatEther(priceWei));
    return priceG.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 });
  };

  const formatUSD = (priceG: number) => {
    if (!usdPrice) return null;
    const usd = priceG * usdPrice;
    return usd.toLocaleString(undefined, { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  // Loading state
  if (isLoading) {
    return (
      <Card className={cn("bg-card/50 border-border/50", className)}>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Sparkles className="w-5 h-5 text-lumio-primary" />
            Collection Offers
            <Badge variant="outline" className="ml-2 text-xs">Open Market</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {[1, 2, 3].map(i => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cn("bg-card/50 border-border/50", className)}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Sparkles className="w-5 h-5 text-lumio-primary" />
            Collection Offers
            <Badge variant="outline" className="ml-2 text-xs bg-lumio-primary/10 text-lumio-primary border-lumio-primary/30">
              Open Market V2
            </Badge>
          </CardTitle>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => refetch()}
              disabled={isPending}
            >
              <RefreshCw className={cn("w-4 h-4", isPending && "animate-spin")} />
            </Button>
            {isConnected && (
              <Button
                size="sm"
                onClick={() => setIsMakeOfferOpen(true)}
                className="bg-lumio-primary hover:bg-lumio-primary/90"
              >
                <Plus className="w-4 h-4 mr-1" />
                Make Offer
              </Button>
            )}
          </div>
        </div>

        {/* Best offer banner */}
        {bestOffer && (
          <div className="flex items-center justify-between p-3 mt-3 rounded-lg bg-lumio-primary/10 border border-lumio-primary/20">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-lumio-primary" />
              <span className="text-sm font-medium">Best Offer</span>
            </div>
            <div className="text-right">
              <div className="font-bold text-lumio-primary">
                {formatPrice(bestOffer.offerPrice)} G
              </div>
              {usdPrice && (
                <div className="text-xs text-muted-foreground">
                  ≈ {formatUSD(Number(formatEther(bestOffer.offerPrice)))}
                </div>
              )}
            </div>
          </div>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Sub-tabs */}
        <div className="flex gap-2 border-b border-border/50 pb-2">
          <button
            className={cn(
              "px-3 py-1.5 text-sm font-medium rounded-md transition-colors",
              activeSubTab === 'collection' 
                ? "bg-lumio-primary/10 text-lumio-primary" 
                : "text-muted-foreground hover:text-foreground"
            )}
            onClick={() => setActiveSubTab('collection')}
          >
            All Offers ({offers.length})
          </button>
          {isConnected && (
            <button
              className={cn(
                "px-3 py-1.5 text-sm font-medium rounded-md transition-colors",
                activeSubTab === 'my' 
                  ? "bg-lumio-primary/10 text-lumio-primary" 
                  : "text-muted-foreground hover:text-foreground"
              )}
              onClick={() => setActiveSubTab('my')}
            >
              My Offers ({myOffers.length})
            </button>
          )}
        </div>

        {/* No offers state */}
        {aggregatedOffers.length === 0 && (
          <div className="py-8 text-center">
            <Wallet className="w-12 h-12 mx-auto text-muted-foreground/50 mb-3" />
            <p className="text-muted-foreground">No active offers</p>
            {isConnected && (
              <p className="text-sm text-muted-foreground mt-1">
                Be the first to make a collection offer!
              </p>
            )}
          </div>
        )}

        {/* Collection offers list */}
        {activeSubTab === 'collection' && aggregatedOffers.length > 0 && (
          <div className="space-y-2">
            {/* Header */}
            <div className="grid grid-cols-5 gap-2 px-3 py-2 text-xs font-medium text-muted-foreground uppercase">
              <div>Price</div>
              <div>Floor Diff</div>
              <div>Quantity</div>
              <div>Expiry</div>
              <div className="text-right">Action</div>
            </div>

            {/* Offers */}
            {aggregatedOffers.map((agg, idx) => (
              <div
                key={agg.offerPrice.toString()}
                className={cn(
                  "grid grid-cols-5 gap-2 px-3 py-3 rounded-lg transition-colors relative overflow-hidden",
                  idx === 0 ? "bg-lumio-primary/5 border border-lumio-primary/20" : "bg-muted/30 hover:bg-muted/50"
                )}
              >
                {/* Depth bar */}
                <div 
                  className="absolute inset-y-0 left-0 bg-lumio-primary/10"
                  style={{ width: `${(agg.fillableOffers / maxFillable) * 100}%` }}
                />

                <div className="relative flex flex-col">
                  <span className="font-medium">{agg.priceInG.toFixed(4)} G</span>
                  {usdPrice && (
                    <span className="text-xs text-muted-foreground">
                      {formatUSD(agg.priceInG)}
                    </span>
                  )}
                </div>

                <div className="relative flex items-center">
                  <Badge 
                    variant="outline" 
                    className={cn(
                      "text-xs",
                      agg.floorDifference >= 0 
                        ? "bg-green-500/10 text-green-500 border-green-500/30" 
                        : "bg-red-500/10 text-red-500 border-red-500/30"
                    )}
                  >
                    {agg.floorDifference >= 0 ? '+' : ''}{agg.floorDifference.toFixed(1)}%
                  </Badge>
                </div>

                <div className="relative flex items-center text-sm">
                  {agg.fillableOffers} NFT{agg.fillableOffers !== 1 ? 's' : ''}
                  <span className="text-xs text-muted-foreground ml-1">
                    ({agg.bidders} bidder{agg.bidders !== 1 ? 's' : ''})
                  </span>
                </div>

                <div className="relative flex items-center text-sm text-muted-foreground">
                  <Clock className="w-3 h-3 mr-1" />
                  {formatTimeRemaining(agg.offers[0].expiresAt)}
                </div>

                <div className="relative flex justify-end">
                  {userNFTs.length > 0 && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openAcceptDialog(agg.offers[0])}
                      className="border-lumio-primary/50 text-lumio-primary hover:bg-lumio-primary/10"
                    >
                      <Zap className="w-3 h-3 mr-1" />
                      Sell
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* My offers list */}
        {activeSubTab === 'my' && (
          <div className="space-y-2">
            {myOffers.length === 0 ? (
              <div className="py-6 text-center text-muted-foreground">
                You haven't made any offers on this collection
              </div>
            ) : (
              myOffers.map((offer) => (
                <div
                  key={offer.offerId}
                  className="flex items-center justify-between p-3 rounded-lg bg-muted/30"
                >
                  <div className="flex flex-col">
                    <span className="font-medium">
                      {formatPrice(offer.offerPrice)} G × {Number(offer.quantity)}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      Expires {formatTimeRemaining(offer.expiresAt)}
                    </span>
                  </div>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => handleCancelOffer(offer)}
                  >
                    <X className="w-4 h-4 mr-1" />
                    Cancel
                  </Button>
                </div>
              ))
            )}
          </div>
        )}
      </CardContent>

      {/* Make Offer Dialog */}
      <Dialog open={isMakeOfferOpen} onOpenChange={setIsMakeOfferOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Make Collection Offer</DialogTitle>
            <DialogDescription>
              Offer to buy any NFT from {collectionName || 'this collection'} at your price.
              Your G will be held in escrow until someone accepts or you cancel.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Offer Amount (G per NFT)</label>
              <div className="flex gap-2">
                <Input
                  type="number"
                  placeholder="0.00"
                  value={offerAmount}
                  onChange={(e) => setOfferAmount(e.target.value)}
                  step="0.01"
                  min="0"
                />
                {bestOffer && (
                  <Button 
                    variant="outline" 
                    onClick={handleMatchTop}
                    className="whitespace-nowrap"
                  >
                    Match Top
                  </Button>
                )}
              </div>
              {offerAmount && usdPrice && (
                <p className="text-xs text-muted-foreground">
                  ≈ {formatUSD(Number(offerAmount))} per NFT
                </p>
              )}
            </div>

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
                Number of NFTs you're willing to buy at this price
              </p>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Duration</label>
              <Select value={duration} onValueChange={setDuration}>
                <SelectTrigger>
                  <SelectValue placeholder="Select duration" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1 day</SelectItem>
                  <SelectItem value="3">3 days</SelectItem>
                  <SelectItem value="7">7 days</SelectItem>
                  <SelectItem value="14">14 days</SelectItem>
                  <SelectItem value="30">30 days</SelectItem>
                  <SelectItem value="90">90 days</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {offerAmount && quantity && (
              <div className="p-3 rounded-lg bg-muted/50 space-y-1">
                <div className="flex justify-between text-sm">
                  <span>Total Escrow</span>
                  <span className="font-medium">
                    {(Number(offerAmount) * Number(quantity)).toFixed(4)} G
                  </span>
                </div>
                {usdPrice && (
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>USD Value</span>
                    <span>{formatUSD(Number(offerAmount) * Number(quantity))}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsMakeOfferOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleMakeOffer}
              disabled={!offerAmount || Number(offerAmount) <= 0 || isSubmitting}
              className="bg-lumio-primary hover:bg-lumio-primary/90"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                  Submitting...
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4 mr-2" />
                  Make Offer
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Accept Offer Dialog */}
      <Dialog open={isAcceptOpen} onOpenChange={setIsAcceptOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Accept Collection Offer</DialogTitle>
            <DialogDescription>
              Sell one of your NFTs to this collection offer. 
              The buyer's escrowed G will be transferred to you.
            </DialogDescription>
          </DialogHeader>

          {selectedOffer && (
            <div className="space-y-4 py-4">
              <div className="p-3 rounded-lg bg-muted/50">
                <div className="flex justify-between items-center">
                  <span className="text-sm">Offer Price</span>
                  <span className="font-bold text-lg text-lumio-primary">
                    {formatPrice(selectedOffer.offerPrice)} G
                  </span>
                </div>
                <div className="flex justify-between items-center mt-1">
                  <span className="text-xs text-muted-foreground">Buyer</span>
                  <span className="text-xs font-mono">
                    {selectedOffer.offeror.slice(0, 6)}...{selectedOffer.offeror.slice(-4)}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Select NFT to Sell</label>
                {userNFTs.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    You don't own any NFTs from this collection
                  </p>
                ) : (
                  <Select value={selectedNFT} onValueChange={setSelectedNFT}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose an NFT" />
                    </SelectTrigger>
                    <SelectContent>
                      {userNFTs.map((nft) => (
                        <SelectItem key={nft.tokenId} value={nft.tokenId}>
                          {nft.name || `#${nft.tokenId}`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAcceptOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleAcceptOffer}
              disabled={!selectedNFT || isAccepting}
              className="bg-green-600 hover:bg-green-700"
            >
              {isAccepting ? (
                <>
                  <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                  Selling...
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4 mr-2" />
                  Sell NFT
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
