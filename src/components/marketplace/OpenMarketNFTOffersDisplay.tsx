import { useState, useEffect } from "react";
import { useAccount, usePublicClient, useReadContracts } from "wagmi";
import { formatEther, parseAbiItem, encodeFunctionData, decodeFunctionResult } from "viem";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useOpenMarketplace } from "@/hooks/useOpenMarketplace";
import { OPEN_MARKET_CONFIG } from "@/config/contracts";
import { formatDistanceToNow } from "date-fns";
import { Clock, User, Loader2 } from "lucide-react";

interface Offer {
  offerId: number;
  buyer: string;
  offerAmount: string;
  payToken: string;
  quantity: number;
  expiresAt: number;
  accepted: boolean;
  canceled: boolean;
}

interface OpenMarketNFTOffersDisplayProps {
  listId: bigint;
  isOwner: boolean;
}

export function OpenMarketNFTOffersDisplay({ listId, isOwner }: OpenMarketNFTOffersDisplayProps) {
  console.log("OpenMarketNFTOffersDisplay rendered with listId:", listId.toString(), "isOwner:", isOwner);
  
  const { address } = useAccount();
  const { toast } = useToast();
  const publicClient = usePublicClient();
  const { acceptOffer } = useOpenMarketplace();
  
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [acceptingOfferIndex, setAcceptingOfferIndex] = useState<number | null>(null);

  // Fetch offers using events
  useEffect(() => {
    async function fetchOffers() {
      if (!publicClient) {
        console.log("No publicClient available");
        return;
      }
      
      try {
        setLoading(true);
        
        console.log("Fetching offers for listId:", listId.toString());
        
        // Get all offer events for this listing
        const offerCreatedEvents = await publicClient.getLogs({
          address: OPEN_MARKET_CONFIG.address as `0x${string}`,
          event: parseAbiItem("event OfferCreated(uint256 indexed listId, uint256 indexed offerId, address indexed buyer, uint256 amount, address payToken, uint256 quantity)"),
          args: { listId },
          fromBlock: 0n,
          toBlock: 'latest',
        });
        
        console.log("OfferCreated events found:", offerCreatedEvents.length);
        console.log("Events:", offerCreatedEvents);

        const offerAcceptedEvents = await publicClient.getLogs({
          address: OPEN_MARKET_CONFIG.address as `0x${string}`,
          event: parseAbiItem("event OfferAccepted(uint256 indexed listId, uint256 indexed offerId, address indexed buyer, uint256 amount, uint256 quantity)"),
          args: { listId },
          fromBlock: 0n,
          toBlock: 'latest',
        });

        const offerCancelledEvents = await publicClient.getLogs({
          address: OPEN_MARKET_CONFIG.address as `0x${string}`,
          event: parseAbiItem("event OfferCancelled(uint256 indexed listId, uint256 indexed offerId, address buyer)"),
          args: { listId },
          fromBlock: 0n,
          toBlock: 'latest',
        });

        const offerRejectedEvents = await publicClient.getLogs({
          address: OPEN_MARKET_CONFIG.address as `0x${string}`,
          event: parseAbiItem("event OfferRejected(uint256 indexed listId, uint256 indexed offerId, address buyer)"),
          args: { listId },
          fromBlock: 0n,
          toBlock: 'latest',
        });

        // Create sets of accepted/cancelled/rejected offer IDs
        const acceptedOfferIds = new Set(offerAcceptedEvents.map(e => e.args.offerId?.toString()));
        const cancelledOfferIds = new Set(offerCancelledEvents.map(e => e.args.offerId?.toString()));
        const rejectedOfferIds = new Set(offerRejectedEvents.map(e => e.args.offerId?.toString()));

        // Process created offers
        const now = Date.now();
        const activeOffers: Offer[] = [];

        console.log("Processing", offerCreatedEvents.length, "created events");

        for (const event of offerCreatedEvents) {
          const offerId = Number(event.args.offerId);
          const offerIdStr = offerId.toString();
          
          // Skip if accepted, cancelled, or rejected
          if (acceptedOfferIds.has(offerIdStr) || 
              cancelledOfferIds.has(offerIdStr) || 
              rejectedOfferIds.has(offerIdStr)) {
            continue;
          }

          // Get offer details from contract to check expiration and current state
          try {
            const OFFERS_ABI = [{
              inputs: [
                { name: "", type: "uint256" },
                { name: "", type: "uint256" }
              ],
              name: "offers",
              outputs: [
                { name: "buyer", type: "address" },
                { name: "offerAmount", type: "uint256" },
                { name: "payToken", type: "address" },
                { name: "quantity", type: "uint256" },
                { name: "expiresAt", type: "uint256" },
                { name: "accepted", type: "bool" },
                { name: "canceled", type: "bool" }
              ],
              stateMutability: "view",
              type: "function"
            }] as const;

            const data = encodeFunctionData({
              abi: OFFERS_ABI,
              functionName: "offers",
              args: [listId, BigInt(offerId)],
            });

            const result = await publicClient.call({
              to: OPEN_MARKET_CONFIG.address as `0x${string}`,
              data,
            });

            if (!result.data) continue;

            const offerData = decodeFunctionResult({
              abi: OFFERS_ABI,
              functionName: "offers",
              data: result.data,
            }) as readonly [string, bigint, string, bigint, bigint, boolean, boolean];

            const expiresAt = Number(offerData[4]) * 1000;
            const isExpired = expiresAt < now;
            
            // Only include active offers
            if (!isExpired && !offerData[5] && !offerData[6]) {
              activeOffers.push({
                offerId,
                buyer: offerData[0],
                offerAmount: offerData[1].toString(),
                payToken: offerData[2],
                quantity: Number(offerData[3]),
                expiresAt,
                accepted: offerData[5],
                canceled: offerData[6],
              });
            }
          } catch (error) {
            console.error(`Error fetching offer ${offerId}:`, error);
          }
        }

        console.log("Active offers found:", activeOffers.length, activeOffers);
        setOffers(activeOffers);
      } catch (error: any) {
        console.error("Error fetching offers:", error);
        console.error("Error message:", error?.message);
        console.error("Error stack:", error?.stack);
        toast({
          title: "Error",
          description: "Failed to load offers",
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    }

    fetchOffers();
  }, [listId, publicClient, toast]);

  const handleAcceptOffer = async (offerIndex: number) => {
    try {
      setAcceptingOfferIndex(offerIndex);
      
      const success = await acceptOffer(listId, BigInt(offerIndex));
      
      if (success) {
        toast({
          title: "Offer accepted!",
          description: "The NFT has been sold",
        });
        // Refresh offers after accepting
        window.location.reload();
      }
    } catch (error: any) {
      console.error("Error accepting offer:", error);
      toast({
        title: "Transaction failed",
        description: error.message || "Failed to accept offer",
        variant: "destructive",
      });
    } finally {
      setAcceptingOfferIndex(null);
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="py-8">
          <div className="flex items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin" />
            <span className="ml-2">Loading offers...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (offers.length === 0) {
    return (
      <Card>
        <CardContent className="py-8">
          <p className="text-center text-muted-foreground">No active offers yet</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="text-sm text-muted-foreground mb-2">
        <strong>Note:</strong> Open Marketplace offers cannot be cancelled once submitted.
      </div>
      
      {offers.map((offer) => {
        const isMyOffer = offer.buyer.toLowerCase() === address?.toLowerCase();
        const offerAmountEth = formatEther(BigInt(offer.offerAmount));
        
        // Calculate what seller receives (95% after 5% platform fee)
        const sellerReceives = (Number(offerAmountEth) * 0.95).toFixed(4);

        return (
          <Card key={offer.offerId}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4" />
                  <CardTitle className="text-sm font-medium">
                    {offer.buyer.slice(0, 6)}...{offer.buyer.slice(-4)}
                  </CardTitle>
                  {isMyOffer && !isOwner && (
                    <Badge variant="secondary">Your Offer</Badge>
                  )}
                </div>
                <Badge variant="outline">
                  {offerAmountEth} G
                </Badge>
              </div>
              <CardDescription className="flex items-center gap-1 text-xs">
                <Clock className="h-3 w-3" />
                Expires {formatDistanceToNow(new Date(offer.expiresAt), { addSuffix: true })}
              </CardDescription>
            </CardHeader>
            
            <CardContent>
              {isOwner ? (
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">
                    You will receive: <strong>{sellerReceives} G</strong> (after 5% platform fee)
                  </p>
                  <Button
                    onClick={() => handleAcceptOffer(offer.offerId)}
                    disabled={acceptingOfferIndex === offer.offerId}
                    className="w-full"
                  >
                    {acceptingOfferIndex === offer.offerId ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Accepting...
                      </>
                    ) : (
                      "Accept Offer"
                    )}
                  </Button>
                </div>
              ) : isMyOffer ? (
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">
                    ⏳ Waiting for seller to accept your offer
                  </p>
                  <p className="text-xs text-muted-foreground italic">
                    Note: Open Marketplace offers cannot be cancelled once submitted
                  </p>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Offer from another user
                </p>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
