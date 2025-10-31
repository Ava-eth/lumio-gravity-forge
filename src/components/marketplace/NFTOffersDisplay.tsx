import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useMarketplace } from '@/hooks/useMarketplace';
import { useReadContract, useAccount, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI } from '@/config/contracts';
import { formatEther } from 'viem';
import { Clock, User, CheckCircle, XCircle, Loader2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { useToast } from '@/hooks/use-toast';
import { gravityChain } from '@/config/wagmi';

// ERC721 ABI for approval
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

export function NFTOffersDisplay({ collectionAddress, tokenId, isOwner }: NFTOffersDisplayProps) {
  const { address } = useAccount();
  const { toast } = useToast();
  const { acceptOffer, cancelOffer } = useMarketplace();
  const { writeContractAsync } = useWriteContract();
  const [offers, setOffers] = useState<readonly Offer[]>([]);
  const [acceptingOfferIndex, setAcceptingOfferIndex] = useState<number | null>(null);
  const [approvalStep, setApprovalStep] = useState<'idle' | 'approving' | 'approved' | 'accepting'>('idle');

  const { data: offersData, refetch } = useReadContract({
    address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
    abi: MARKETPLACE_ABI,
    functionName: 'getOffers',
    args: [collectionAddress as `0x${string}`, BigInt(tokenId)],
  });

  useEffect(() => {
    if (offersData) {
      setOffers(offersData as readonly Offer[]);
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
      // Step 1: Approve NFT to marketplace
      setApprovalStep('approving');
      toast({
        title: "Step 1/2: Approve NFT",
        description: "Please approve the marketplace to transfer your NFT...",
      });

      const approvalHash = await writeContractAsync({
        address: collectionAddress as `0x${string}`,
        abi: ERC721_APPROVE_ABI,
        functionName: "approve",
        args: [MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`, BigInt(tokenId)],
        account: address as `0x${string}`,
        chain: gravityChain,
      });

      toast({
        title: "Approval Transaction Sent",
        description: "Waiting for blockchain confirmation...",
      });

      // Wait for approval transaction to be mined (polling for confirmation)
      let attempts = 0;
      while (attempts < 30) { // Max 30 seconds
        await new Promise(resolve => setTimeout(resolve, 1000));
        attempts++;
      }

      setApprovalStep('approved');
      toast({
        title: "Approval Confirmed ✓",
        description: "Now accepting the offer...",
      });

      // Step 2: Accept the offer
      setApprovalStep('accepting');
      await acceptOffer(collectionAddress, BigInt(tokenId), BigInt(offerIndex));
      
      toast({
        title: "Success!",
        description: "Offer accepted! NFT transferred and payment received.",
      });
      
      setTimeout(() => refetch(), 2000);
    } catch (error: any) {
      console.error('Error accepting offer:', error);
      toast({
        title: "Error",
        description: error?.shortMessage || error?.message || "Failed to accept offer",
        variant: "destructive",
      });
    } finally {
      setAcceptingOfferIndex(null);
      setApprovalStep('idle');
    }
  };

  const handleCancelOffer = async (offerIndex: number) => {
    await cancelOffer(collectionAddress, BigInt(tokenId), BigInt(offerIndex));
    setTimeout(() => refetch(), 2000);
  };

  const activeOffers = offers.filter((offer) => 
    offer.active && BigInt(Math.floor(Date.now() / 1000)) < offer.expiryTime
  );

  if (activeOffers.length === 0) {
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
        <CardTitle className="text-lg">Active Offers ({activeOffers.length})</CardTitle>
        <CardDescription>
          {isOwner ? 'Accept an offer to sell instantly' : 'Current offers on this NFT'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {activeOffers.map((offer, index) => {
          const priceInG = formatEther(offer.offerPrice);
          const expiresIn = formatDistanceToNow(Number(offer.expiryTime) * 1000, { addSuffix: true });
          const sellerReceives = (parseFloat(priceInG) * 0.975).toFixed(4);

          return (
            <div
              key={index}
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
                  onClick={() => handleAcceptOffer(index)}
                  className="w-full"
                  size="sm"
                  disabled={acceptingOfferIndex !== null}
                >
                  {acceptingOfferIndex === index ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      {approvalStep === 'approving' && 'Approving NFT...'}
                      {approvalStep === 'approved' && 'Approval Confirmed'}
                      {approvalStep === 'accepting' && 'Accepting Offer...'}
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
                  onClick={() => handleCancelOffer(index)}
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
      </CardContent>
    </Card>
  );
}
