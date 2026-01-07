import { useState } from 'react';
import { useAccount } from 'wagmi';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useCollectionOffers, CollectionOffer } from '@/hooks/useCollectionOffers';
import { useToast } from '@/hooks/use-toast';
import { formatEther, parseEther } from 'viem';
import { formatDistanceToNow } from 'date-fns';
import { Zap, Plus, X, Clock, User, Hash, DollarSign, Layers, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useGTokenPrice } from '@/hooks/useGTokenPrice';

interface UserNFT {
  tokenId: string;
  name: string;
  image?: string;
}

interface CollectionOffersTabProps {
  collectionAddress: string;
  userNFTs?: UserNFT[];
  isOwner?: boolean;
  className?: string;
}

export function CollectionOffersTab({ 
  collectionAddress, 
  userNFTs = [],
  isOwner,
  className 
}: CollectionOffersTabProps) {
  const { address, isConnected } = useAccount();
  const { toast } = useToast();
  const { usdPrice } = useGTokenPrice();
  const { offers, bestOffer, isLoading, makeOffer, acceptOffer, cancelOffer, refetch } = useCollectionOffers(collectionAddress);
  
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
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-9 w-24" />
        </div>
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-20 w-full" />
        ))}
      </div>
    );
  }

  return (
    <div className={cn("space-y-6", className)}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <Layers className="w-5 h-5" />
            Collection Offers
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            {offers.length} active offer{offers.length !== 1 ? 's' : ''} for any NFT in this collection
          </p>
        </div>
        
        {isConnected && (
          <Button onClick={() => setIsMakeOfferOpen(true)} className="gap-2">
            <Plus className="w-4 h-4" />
            Make Offer
          </Button>
        )}
      </div>

      {/* Best Offer Highlight */}
      {bestOffer && (
        <Card className="border-lumio-primary/30 bg-gradient-to-r from-lumio-primary/10 to-transparent">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2 text-lumio-primary mb-1">
                  <Zap className="w-4 h-4" />
                  <span className="text-sm font-medium">Best Offer</span>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-bold">
                    {Number(formatEther(bestOffer.pricePerItem)).toFixed(4)}
                  </span>
                  <span className="text-sm text-muted-foreground">G</span>
                  {usdPrice && (
                    <span className="text-sm text-muted-foreground">
                      (${(Number(formatEther(bestOffer.pricePerItem)) * usdPrice).toFixed(2)})
                    </span>
                  )}
                </div>
              </div>
              {userNFTs.length > 0 && (
                <Button 
                  onClick={() => openAcceptDialog(bestOffer)}
                  className="bg-lumio-primary hover:bg-lumio-primary/90"
                >
                  <Zap className="w-4 h-4 mr-2" />
                  Sell Now
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Offers List */}
      {offers.length === 0 ? (
        <div className="text-center py-12">
          <Layers className="w-12 h-12 mx-auto mb-4 text-muted-foreground/50" />
          <p className="text-lg font-medium text-muted-foreground">No Collection Offers</p>
          <p className="text-sm text-muted-foreground mt-1">
            Be the first to make a collection-wide offer
          </p>
          {isConnected && (
            <Button onClick={() => setIsMakeOfferOpen(true)} className="mt-4 gap-2">
              <Plus className="w-4 h-4" />
              Make Offer
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {offers.map((offer, idx) => {
            const isMyOffer = offer.offerer.toLowerCase() === address?.toLowerCase();
            const priceInG = Number(formatEther(offer.pricePerItem));
            const expiresAt = new Date(Number(offer.expiryTime) * 1000);
            const isBest = idx === 0;

            return (
              <Card 
                key={offer.index} 
                className={cn(
                  "transition-colors",
                  isBest && "border-lumio-primary/30"
                )}
              >
                <CardContent className="p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-2">
                      {/* Price */}
                      <div className="flex items-center gap-3">
                        <div className="flex items-baseline gap-1">
                          <span className="text-lg font-semibold">{priceInG.toFixed(4)}</span>
                          <span className="text-sm text-muted-foreground">G</span>
                        </div>
                        {isBest && (
                          <Badge variant="default" className="bg-lumio-primary">Best</Badge>
                        )}
                        {isMyOffer && (
                          <Badge variant="secondary">Your Offer</Badge>
                        )}
                      </div>

                      {/* Details */}
                      <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <User className="w-3 h-3" />
                          {offer.offerer.slice(0, 6)}...{offer.offerer.slice(-4)}
                        </span>
                        <span className="flex items-center gap-1">
                          <Hash className="w-3 h-3" />
                          {offer.remainingQuantity.toString()} remaining
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatDistanceToNow(expiresAt, { addSuffix: true })}
                        </span>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2">
                      {userNFTs.length > 0 && !isMyOffer && (
                        <Button 
                          size="sm" 
                          onClick={() => openAcceptDialog(offer)}
                        >
                          Accept
                        </Button>
                      )}
                      {isMyOffer && (
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => handleCancelOffer(offer)}
                        >
                          <X className="w-4 h-4 mr-1" />
                          Cancel
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Make Offer Dialog */}
      <Dialog open={isMakeOfferOpen} onOpenChange={setIsMakeOfferOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Make Collection Offer</DialogTitle>
            <DialogDescription>
              Your offer applies to any NFT in this collection. Sellers can accept your offer instantly.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Price per NFT (G)</label>
              <Input
                type="number"
                placeholder="0.00"
                value={offerAmount}
                onChange={(e) => setOfferAmount(e.target.value)}
                step="0.01"
                min="0"
              />
              {usdPrice && offerAmount && (
                <p className="text-xs text-muted-foreground">
                  ≈ ${(Number(offerAmount) * usdPrice).toFixed(2)} USD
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
                Number of NFTs you want to buy at this price
              </p>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Duration</label>
              <Select value={duration} onValueChange={setDuration}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1 day</SelectItem>
                  <SelectItem value="3">3 days</SelectItem>
                  <SelectItem value="7">7 days</SelectItem>
                  <SelectItem value="14">14 days</SelectItem>
                  <SelectItem value="30">30 days</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {offerAmount && quantity && (
              <div className="p-3 bg-muted/50 rounded-lg">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Total deposit required</span>
                  <span className="font-semibold">
                    {(Number(offerAmount) * Number(quantity)).toFixed(4)} G
                  </span>
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setIsMakeOfferOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button 
              onClick={handleMakeOffer}
              disabled={!offerAmount || Number(offerAmount) <= 0 || isSubmitting}
            >
              {isSubmitting ? 'Submitting...' : 'Make Offer'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Accept Offer Dialog */}
      <Dialog open={isAcceptOpen} onOpenChange={setIsAcceptOpen}>
        <DialogContent>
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
