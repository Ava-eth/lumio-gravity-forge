import { useState } from 'react';
import { useReadContract, useAccount } from 'wagmi';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useMarketplace } from '@/hooks/useMarketplace';
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI } from '@/config/contracts';
import { formatDistanceToNow } from 'date-fns';
import { Layers, DollarSign, Clock, User, Hash } from 'lucide-react';

interface CollectionOffersPanelProps {
  collectionAddress: string;
  tokenId?: bigint;
  isOwner?: boolean;
}

interface CollectionOffer {
  collection: string;
  offeror: string;
  offerPrice: bigint;
  quantity: bigint;
  expiryTime: bigint;
  active: boolean;
}

// Raw type from contract - matches actual contract return fields
interface RawCollectionOffer {
  offeror: `0x${string}`;
  offerPrice: bigint;
  quantity: bigint;
  expiryTime: bigint;
  active: boolean;
  collection: `0x${string}`;
}

export function CollectionOffersPanel({ collectionAddress, tokenId, isOwner }: CollectionOffersPanelProps) {
  const { address } = useAccount();
  const { makeCollectionOffer, acceptCollectionOffer, cancelCollectionOffer } = useMarketplace();
  const [offerAmount, setOfferAmount] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [duration, setDuration] = useState('7'); // days

  // Read collection offers
  const { data: offers, refetch } = useReadContract({
    address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
    abi: MARKETPLACE_ABI,
    functionName: 'getCollectionOffers',
    args: [collectionAddress as `0x${string}`],
  });

  // Map raw contract data to our interface
  const rawOffers = (offers as readonly RawCollectionOffer[] | undefined) || [];
  const activeOffers: CollectionOffer[] = rawOffers
    .filter(offer => offer.active && Number(offer.expiryTime) * 1000 > Date.now() && Number(offer.quantity) > 0)
    .map(offer => ({
      collection: collectionAddress,
      offeror: offer.offeror,
      offerPrice: offer.offerPrice,
      quantity: offer.quantity,
      expiryTime: offer.expiryTime,
      active: offer.active,
    }));

  const handleMakeOffer = async () => {
    if (!offerAmount || Number(offerAmount) <= 0 || Number(quantity) <= 0) return;
    
    const offerPriceWei = BigInt(Math.floor(Number(offerAmount) * 1e18));
    const durationSeconds = BigInt(Number(duration) * 24 * 60 * 60);
    
    await makeCollectionOffer(collectionAddress, BigInt(quantity), offerPriceWei, durationSeconds);
    setOfferAmount('');
    setQuantity('1');
    setTimeout(() => refetch(), 2000);
  };

  const handleAcceptOffer = async (offerIndex: number) => {
    if (!tokenId) return;
    await acceptCollectionOffer(collectionAddress, tokenId, BigInt(offerIndex));
    setTimeout(() => refetch(), 2000);
  };

  const handleCancelOffer = async (offerIndex: number) => {
    await cancelCollectionOffer(collectionAddress, BigInt(offerIndex));
    setTimeout(() => refetch(), 2000);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Layers className="w-5 h-5" />
          Collection Offers
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Make Collection Offer Form */}
        {address && !tokenId && (
          <div className="space-y-3 p-4 bg-muted/50 rounded-lg">
            <p className="text-sm font-medium">Make Collection-Wide Offer</p>
            <div className="grid grid-cols-3 gap-2">
              <Input
                type="number"
                placeholder="Amount in G"
                value={offerAmount}
                onChange={(e) => setOfferAmount(e.target.value)}
                step="0.01"
                min="0"
              />
              <Input
                type="number"
                placeholder="Quantity"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                min="1"
              />
              <Input
                type="number"
                placeholder="Days"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                min="1"
              />
            </div>
            <Button 
              onClick={handleMakeOffer} 
              className="w-full"
              disabled={!offerAmount || Number(offerAmount) <= 0 || Number(quantity) <= 0}
            >
              Submit Collection Offer
            </Button>
          </div>
        )}

        {/* Active Collection Offers List */}
        <div className="space-y-2">
          {activeOffers.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              No active collection offers
            </p>
          ) : (
            activeOffers.map((offer, index) => {
              const isMyOffer = offer.offeror.toLowerCase() === address?.toLowerCase();
              const priceInG = Number(offer.offerPrice) / 1e18;
              const expiresAt = new Date(Number(offer.expiryTime) * 1000);

              return (
                <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{priceInG.toFixed(4)} G</span>
                      {isMyOffer && <Badge variant="secondary">Your Offer</Badge>}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <User className="w-3 h-3" />
                        {offer.offeror.slice(0, 6)}...{offer.offeror.slice(-4)}
                      </span>
                      <span className="flex items-center gap-1">
                        <Hash className="w-3 h-3" />
                        {Number(offer.quantity)} remaining
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatDistanceToNow(expiresAt, { addSuffix: true })}
                      </span>
                    </div>
                  </div>
                  <div>
                    {isOwner && tokenId && (
                      <Button size="sm" onClick={() => handleAcceptOffer(index)}>
                        Accept
                      </Button>
                    )}
                    {isMyOffer && (
                      <Button size="sm" variant="outline" onClick={() => handleCancelOffer(index)}>
                        Cancel
                      </Button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </CardContent>
    </Card>
  );
}
