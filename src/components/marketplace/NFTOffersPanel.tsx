import { useState } from 'react';
import { useReadContract, useAccount } from 'wagmi';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useMarketplace } from '@/hooks/useMarketplace';
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI } from '@/config/contracts';
import { formatDistanceToNow } from 'date-fns';
import { DollarSign, Clock, User, Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface NFTOffersPanelProps {
  collectionAddress: string;
  tokenId: bigint;
  isOwner: boolean;
}

interface Offer {
  collection: string;
  tokenId: bigint;
  offeror: string;
  offerPrice: bigint;
  expiryTime: bigint;
  active: boolean;
}

// Raw type from contract - matches LumioMarketplaceV2.Offer struct
interface RawOffer {
  collection: `0x${string}`;
  tokenId: bigint;
  offeror: `0x${string}`;
  offerPrice: bigint;
  expiryTime: bigint;
  active: boolean;
}

export function NFTOffersPanel({ collectionAddress, tokenId, isOwner }: NFTOffersPanelProps) {
  const { address } = useAccount();
  const { toast } = useToast();
  const { makeOffer, acceptOffer, cancelOffer } = useMarketplace();
  const [offerAmount, setOfferAmount] = useState('');
  const [duration, setDuration] = useState('7'); // days
  const [acceptingOfferIndex, setAcceptingOfferIndex] = useState<number | null>(null);

  // Read offers for this NFT
  const { data: offers, refetch } = useReadContract({
    address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
    abi: MARKETPLACE_ABI,
    functionName: 'getOffers',
    args: [collectionAddress as `0x${string}`, tokenId],
  });

  // Map raw contract data to our interface
  const rawOffers = (offers as readonly RawOffer[] | undefined) || [];
  const activeOffers: Offer[] = rawOffers
    .filter(offer => offer.active && Number(offer.expiryTime) * 1000 > Date.now())
    .map(offer => ({
      collection: collectionAddress,
      tokenId: tokenId,
      offeror: offer.offeror,
      offerPrice: offer.offerPrice,
      expiryTime: offer.expiryTime,
      active: offer.active,
    }));

  const handleMakeOffer = async () => {
    if (!offerAmount || Number(offerAmount) <= 0) return;
    
    const offerPriceWei = BigInt(Math.floor(Number(offerAmount) * 1e18));
    const durationSeconds = BigInt(Number(duration) * 24 * 60 * 60);
    
    await makeOffer(collectionAddress, tokenId, offerPriceWei, durationSeconds);
    setOfferAmount('');
    setTimeout(() => refetch(), 2000);
  };

  const handleAcceptOffer = async (offerIndex: number) => {
    if (!address) {
      toast({
        title: "Error",
        description: "Please connect your wallet",
        variant: "destructive",
      });
      return;
    }

    setAcceptingOfferIndex(offerIndex);
    
    try {
      // Check if NFT is already in marketplace (listed/auctioned)
      // If it's in marketplace, no approval needed
      // If it's in user's wallet, approval is needed
      
      toast({
        title: "Accepting Offer",
        description: "Processing your transaction...",
      });

      // The smart contract handles everything:
      // - If NFT is listed: transfers from marketplace to buyer
      // - If NFT is unlisted: transfers from seller (msg.sender) to buyer
      // - In both cases, the seller must have approved marketplace if NFT is not listed
      await acceptOffer(collectionAddress, tokenId, BigInt(offerIndex));
      
      toast({
        title: "Success!",
        description: "Offer accepted! NFT transferred and payment received.",
      });
      
      setTimeout(() => refetch(), 2000);
    } catch (error: any) {
      console.error('Error accepting offer:', error);
      
      // Check if error is about approval
      const errorMessage = error?.shortMessage || error?.message || "";
      if (errorMessage.toLowerCase().includes("approval") || errorMessage.toLowerCase().includes("not approved")) {
        toast({
          title: "Approval Required",
          description: "Please approve the marketplace to transfer your NFT first. Go to your NFT and click 'Approve for Marketplace'.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Error",
          description: errorMessage || "Failed to accept offer",
          variant: "destructive",
        });
      }
    } finally {
      setAcceptingOfferIndex(null);
    }
  };

  const handleCancelOffer = async (offerIndex: number) => {
    await cancelOffer(collectionAddress, tokenId, BigInt(offerIndex));
    setTimeout(() => refetch(), 2000);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <DollarSign className="w-5 h-5" />
          Offers
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Make Offer Form */}
        {!isOwner && address && (
          <div className="space-y-3 p-4 bg-muted/50 rounded-lg">
            <p className="text-sm font-medium">Make an Offer</p>
            <div className="flex gap-2">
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
                placeholder="Days"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="w-24"
                min="1"
              />
            </div>
            <Button 
              onClick={handleMakeOffer} 
              className="w-full"
              disabled={!offerAmount || Number(offerAmount) <= 0}
            >
              Submit Offer
            </Button>
          </div>
        )}

        {/* Active Offers List */}
        <div className="space-y-2">
          {activeOffers.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              No active offers yet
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
                        <Clock className="w-3 h-3" />
                        Expires {formatDistanceToNow(expiresAt, { addSuffix: true })}
                      </span>
                    </div>
                  </div>
                  <div>
                    {isOwner && (
                      <Button 
                        size="sm" 
                        onClick={() => handleAcceptOffer(index)}
                        disabled={acceptingOfferIndex !== null}
                      >
                        {acceptingOfferIndex === index ? (
                          <>
                            <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                            Accepting...
                          </>
                        ) : (
                          'Accept Offer'
                        )}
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
