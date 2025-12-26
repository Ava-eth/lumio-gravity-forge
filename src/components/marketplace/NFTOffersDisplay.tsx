import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useMarketplace } from '@/hooks/useMarketplace';
import { useReadContract, useAccount } from 'wagmi';
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI } from '@/config/contracts';
import { formatEther } from 'viem';
import { Clock, User, CheckCircle, XCircle, Loader2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { useToast } from '@/hooks/use-toast';

interface NFTOffersDisplayProps {
  collectionAddress: string;
  tokenId: string;
  isOwner: boolean;
}

interface Offer {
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

export function NFTOffersDisplay({ collectionAddress, tokenId, isOwner }: NFTOffersDisplayProps) {
  const { address } = useAccount();
  const { toast } = useToast();
  const { acceptOffer, cancelOffer } = useMarketplace();
  const [offers, setOffers] = useState<readonly Offer[]>([]);
  const [acceptingOfferIndex, setAcceptingOfferIndex] = useState<number | null>(null);

  const { data: offersData, refetch } = useReadContract({
    address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
    abi: MARKETPLACE_ABI,
    functionName: 'getOffers',
    args: [collectionAddress as `0x${string}`, BigInt(tokenId)],
  });

  useEffect(() => {
    if (offersData) {
      // Map raw contract data to our interface
      const rawOffers = offersData as readonly RawOffer[];
      const mappedOffers: Offer[] = rawOffers.map(offer => ({
        offeror: offer.offeror,
        offerPrice: offer.offerPrice,
        expiryTime: offer.expiryTime,
        active: offer.active,
      }));
      setOffers(mappedOffers);
    }
  }, [offersData]);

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
      toast({
        title: "Accepting Offer",
        description: "Processing your transaction...",
      });

      // The smart contract handles everything:
      // - If NFT is listed: transfers from marketplace to buyer
      // - If NFT is unlisted: transfers from seller (msg.sender) to buyer
      // Note: For unlisted NFTs, you must have approved the marketplace first
      await acceptOffer(collectionAddress, BigInt(tokenId), BigInt(offerIndex));
      
      toast({
        title: "Success!",
        description: "Offer accepted! NFT transferred and payment received.",
      });
      
      setTimeout(() => refetch(), 2000);
    } catch (error: any) {
      console.error('Error accepting offer:', error);
      
      const errorMessage = error?.shortMessage || error?.message || "";
      if (errorMessage.toLowerCase().includes("approval") || errorMessage.toLowerCase().includes("not approved")) {
        toast({
          title: "Approval Required",
          description: "Please approve the marketplace to transfer your NFT first. You can do this from the NFT details page.",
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
    console.log("Attempting to cancel offer:", offerIndex);
    console.log("Collection:", collectionAddress, "TokenId:", tokenId);
    try {
      await cancelOffer(collectionAddress, BigInt(tokenId), BigInt(offerIndex));
      setTimeout(() => refetch(), 2000);
    } catch (error) {
      console.error("Cancel offer failed:", error);
    }
  };

  const activeOffers = offers.filter((offer) => 
    offer.active && BigInt(Math.floor(Date.now() / 1000)) < offer.expiryTime
  );
  
  // Create a map of active offers with their original indices
  const activeOffersWithIndices = offers
    .map((offer, originalIndex) => ({ offer, originalIndex }))
    .filter(({ offer }) => offer.active && BigInt(Math.floor(Date.now() / 1000)) < offer.expiryTime);

  // Expired but still active offers (can be cancelled/withdrawn by offeror)
  const expiredOffersWithIndices = offers
    .map((offer, originalIndex) => ({ offer, originalIndex }))
    .filter(({ offer }) => offer.active && BigInt(Math.floor(Date.now() / 1000)) >= offer.expiryTime);
  
  console.log("NFTOffersDisplay - isOwner:", isOwner, "address:", address);
  console.log("NFTOffersDisplay - activeOffers:", activeOffers.length);
  console.log("NFTOffersDisplay - expiredOffers:", expiredOffersWithIndices.length);
  console.log("NFTOffersDisplay - offers:", offers);

  const totalOffers = activeOffersWithIndices.length + expiredOffersWithIndices.length;

  if (totalOffers === 0) {
    return (
      <Card className="bg-card/50 border-border">
        <CardHeader>
          <CardTitle className="text-lg">Offers</CardTitle>
          <CardDescription>No active offers yet</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card className="bg-card/50 border-border">
      <CardHeader>
        <CardTitle className="text-lg">Offers ({totalOffers})</CardTitle>
        <CardDescription>
          {isOwner ? 'Accept an offer to sell instantly' : 'Current offers on this NFT'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Active Offers */}
        {activeOffersWithIndices.length > 0 && (
          <div className="space-y-3">
            {activeOffersWithIndices.length > 0 && expiredOffersWithIndices.length > 0 && (
              <h4 className="text-sm font-medium text-green-500 flex items-center gap-2">
                <CheckCircle className="w-4 h-4" />
                Active ({activeOffersWithIndices.length})
              </h4>
            )}
            {activeOffersWithIndices.map(({ offer, originalIndex }) => {
              const priceInG = formatEther(offer.offerPrice);
              const expiresIn = formatDistanceToNow(Number(offer.expiryTime) * 1000, { addSuffix: true });
              const sellerReceives = (parseFloat(priceInG) * 0.975).toFixed(4);

              return (
                <div
                  key={originalIndex}
                  className="p-4 rounded-lg border border-border bg-background/50 space-y-3"
                >
                  <div className="flex justify-between items-start">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4 text-muted-foreground" />
                        <span className="text-sm font-mono">
                          {offer.offeror.slice(0, 6)}...{offer.offeror.slice(-4)}
                        </span>
                      </div>
                      <p className="text-2xl font-bold bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
                        {priceInG} G
                      </p>
                      {isOwner && (
                        <p className="text-xs text-muted-foreground">
                          You receive: {sellerReceives} G (after 2.5% fee)
                        </p>
                      )}
                    </div>
                    <div className="text-right space-y-2">
                      <Badge variant="secondary" className="flex items-center gap-1 text-xs">
                        <Clock className="w-3 h-3" />
                        Expires {expiresIn}
                      </Badge>
                    </div>
                  </div>

                  {isOwner && (
                    <Button
                      onClick={() => handleAcceptOffer(originalIndex)}
                      className="w-full"
                      size="sm"
                      disabled={acceptingOfferIndex !== null}
                    >
                      {acceptingOfferIndex === originalIndex ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Accepting Offer...
                        </>
                      ) : (
                        <>
                          <CheckCircle className="w-4 h-4 mr-2" />
                          Accept Offer
                        </>
                      )}
                    </Button>
                  )}

                  {!isOwner && address && offer.offeror.toLowerCase() === address.toLowerCase() && (
                    <Button
                      onClick={() => {
                        console.log("Cancel button clicked for offer", originalIndex, "from", offer.offeror);
                        handleCancelOffer(originalIndex);
                      }}
                      variant="outline"
                      className="w-full"
                      size="sm"
                    >
                      <XCircle className="w-4 h-4 mr-2" />
                      Cancel My Offer
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Expired Offers - can be withdrawn by offeror */}
        {expiredOffersWithIndices.length > 0 && (
          <div className="space-y-3">
            <h4 className="text-sm font-medium text-orange-500 flex items-center gap-2">
              <Clock className="w-4 h-4" />
              Expired ({expiredOffersWithIndices.length})
            </h4>
            {expiredOffersWithIndices.map(({ offer, originalIndex }) => {
              const priceInG = formatEther(offer.offerPrice);
              const expiredAt = formatDistanceToNow(Number(offer.expiryTime) * 1000, { addSuffix: true });
              const isMyOffer = address && offer.offeror.toLowerCase() === address.toLowerCase();

              return (
                <div
                  key={originalIndex}
                  className="p-4 rounded-lg border border-orange-500/30 bg-orange-500/5 space-y-3"
                >
                  <div className="flex justify-between items-start">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4 text-muted-foreground" />
                        <span className="text-sm font-mono">
                          {offer.offeror.slice(0, 6)}...{offer.offeror.slice(-4)}
                        </span>
                        {isMyOffer && (
                          <Badge variant="outline" className="text-xs">You</Badge>
                        )}
                      </div>
                      <p className="text-xl font-bold text-muted-foreground">
                        {priceInG} G
                      </p>
                    </div>
                    <Badge variant="destructive" className="flex items-center gap-1 text-xs">
                      <Clock className="w-3 h-3" />
                      Expired {expiredAt}
                    </Badge>
                  </div>

                  {isMyOffer && (
                    <Button
                      onClick={() => {
                        console.log("Withdraw expired offer", originalIndex);
                        handleCancelOffer(originalIndex);
                      }}
                      variant="default"
                      className="w-full"
                      size="sm"
                    >
                      <XCircle className="w-4 h-4 mr-2" />
                      Withdraw {priceInG} G
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
