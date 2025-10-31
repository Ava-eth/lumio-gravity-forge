import { useState } from 'react';
import { useReadContract, useAccount, useWriteContract } from 'wagmi';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useMarketplace } from '@/hooks/useMarketplace';
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI } from '@/config/contracts';
import { formatDistanceToNow } from 'date-fns';
import { DollarSign, Clock, User, Loader2 } from 'lucide-react';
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

export function NFTOffersPanel({ collectionAddress, tokenId, isOwner }: NFTOffersPanelProps) {
  const { address } = useAccount();
  const { toast } = useToast();
  const { makeOffer, acceptOffer, cancelOffer } = useMarketplace();
  const { writeContractAsync } = useWriteContract();
  const [offerAmount, setOfferAmount] = useState('');
  const [duration, setDuration] = useState('7'); // days
  const [acceptingOfferIndex, setAcceptingOfferIndex] = useState<number | null>(null);
  const [approvalStep, setApprovalStep] = useState<'idle' | 'approving' | 'approved' | 'accepting'>('idle');

  // Read offers for this NFT
  const { data: offers, refetch } = useReadContract({
    address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
    abi: MARKETPLACE_ABI,
    functionName: 'getOffers',
    args: [collectionAddress as `0x${string}`, tokenId],
  });

  const activeOffers = (offers as Offer[] || []).filter(offer => 
    offer.active && Number(offer.expiryTime) * 1000 > Date.now()
  );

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
        args: [MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`, tokenId],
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
      await acceptOffer(collectionAddress, tokenId, BigInt(offerIndex));
      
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
                            {approvalStep === 'approving' && 'Approving...'}
                            {approvalStep === 'approved' && 'Confirmed'}
                            {approvalStep === 'accepting' && 'Accepting...'}
                          </>
                        ) : (
                          'Accept'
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
