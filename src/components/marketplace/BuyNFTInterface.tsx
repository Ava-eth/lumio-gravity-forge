import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { useLiveMarketplace } from '@/hooks/useLiveMarketplace';
import { useWalletBalance } from '@/hooks/useWalletBalance';
import { useToast } from '@/hooks/use-toast';
import { DollarSign, Gavel, Clock, ExternalLink } from 'lucide-react';

interface BuyNFTInterfaceProps {
  marketplaceItem: any;
  onClose: () => void;
  onSuccess: () => void;
}

export function BuyNFTInterface({ marketplaceItem, onClose, onSuccess }: BuyNFTInterfaceProps) {
  const { toast } = useToast();
  const { gTokenBalance } = useWalletBalance();
  const { buyNFT, placeBid, loading, isSuccess, hash } = useLiveMarketplace();
  
  const [bidAmount, setBidAmount] = useState('');
  const isAuction = marketplaceItem.listing_type === 'auction';
  const canAfford = parseFloat(gTokenBalance) >= parseFloat(marketplaceItem.price);
  const minBid = marketplaceItem.highest_bid ? (parseFloat(marketplaceItem.highest_bid) + 0.01).toFixed(2) : marketplaceItem.price;

  const handleBuyNow = async () => {
    if (!canAfford) {
      toast({
        title: "Insufficient balance",
        description: `You need ${marketplaceItem.price}G but only have ${gTokenBalance}G`,
        variant: "destructive",
      });
      return;
    }

    try {
      await buyNFT({
        marketplaceItemId: marketplaceItem.marketplace_item_id,
        price: marketplaceItem.price.toString(),
        contractAddress: marketplaceItem.contract_address,
        tokenId: BigInt(marketplaceItem.token_id)
      });
      
      onSuccess();
      onClose();
    } catch (error) {
      console.error('Failed to buy NFT:', error);
    }
  };

  const handlePlaceBid = async () => {
    if (!bidAmount || parseFloat(bidAmount) < parseFloat(minBid)) {
      toast({
        title: "Invalid bid amount",
        description: `Minimum bid is ${minBid}G`,
        variant: "destructive",
      });
      return;
    }

    if (parseFloat(bidAmount) > parseFloat(gTokenBalance)) {
      toast({
        title: "Insufficient balance",
        description: `You need ${bidAmount}G but only have ${gTokenBalance}G`,
        variant: "destructive",
      });
      return;
    }

    try {
      await placeBid({
        marketplaceItemId: marketplaceItem.marketplace_item_id,
        bidAmount
      });
      
      onSuccess();
      onClose();
    } catch (error) {
      console.error('Failed to place bid:', error);
    }
  };

  return (
    <Card className="w-full max-w-md mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {isAuction ? <Gavel className="w-5 h-5" /> : <DollarSign className="w-5 h-5" />}
          {isAuction ? 'Place Bid' : 'Buy NFT'}: {marketplaceItem.nft_name}
        </CardTitle>
        <div className="text-sm text-muted-foreground">
          Your G Token Balance: <span className="font-medium">{gTokenBalance}G</span>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {/* NFT Preview */}
        <div className="bg-muted/50 p-4 rounded-lg">
          <div className="text-sm font-medium mb-2">NFT Details</div>
          <div className="space-y-1 text-sm">
            <div className="flex justify-between">
              <span>Name:</span>
              <span className="font-medium">{marketplaceItem.nft_name}</span>
            </div>
            <div className="flex justify-between">
              <span>Creator:</span>
              <span className="text-xs font-mono">{marketplaceItem.creator_wallet?.substring(0, 8)}...</span>
            </div>
            <div className="flex justify-between">
              <span>Current {isAuction ? 'Bid' : 'Price'}:</span>
              <span className="font-medium text-primary">
                {isAuction ? (marketplaceItem.highest_bid || marketplaceItem.price) : marketplaceItem.price}G
              </span>
            </div>
            {isAuction && marketplaceItem.auction_end_time && (
              <div className="flex justify-between">
                <span>Ends:</span>
                <span className="text-xs">
                  {new Date(marketplaceItem.auction_end_time).toLocaleDateString()}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Auction Bidding */}
        {isAuction && (
          <div className="space-y-2">
            <Label htmlFor="bid-amount">Your Bid (G)</Label>
            <Input
              id="bid-amount"
              type="number"
              placeholder={minBid}
              value={bidAmount}
              onChange={(e) => setBidAmount(e.target.value)}
              min={minBid}
              step="0.01"
            />
            <div className="text-xs text-muted-foreground">
              Minimum bid: {minBid}G
            </div>
          </div>
        )}

        {/* Balance Warning */}
        {!canAfford && !isAuction && (
          <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-3">
            <div className="text-sm text-destructive font-medium">Insufficient Balance</div>
            <div className="text-xs text-destructive/80">
              You need {marketplaceItem.price}G but only have {gTokenBalance}G
            </div>
          </div>
        )}

        {/* Success Message */}
        {isSuccess && hash && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-3">
            <div className="text-sm text-green-800 font-medium">
              ✅ Transaction successful!
            </div>
            <a
              href={`https://explorer.gravity.xyz/tx/${hash}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-green-600 hover:text-green-800 text-xs flex items-center gap-1 mt-1"
            >
              View transaction <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex gap-3">
          <Button variant="outline" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          
          {isAuction ? (
            <Button 
              onClick={handlePlaceBid} 
              disabled={loading || !bidAmount || parseFloat(bidAmount) < parseFloat(minBid)}
              className="flex-1"
            >
              {loading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                  Bidding...
                </>
              ) : (
                <>
                  <Gavel className="w-4 h-4 mr-2" />
                  Place Bid
                </>
              )}
            </Button>
          ) : (
            <Button 
              onClick={handleBuyNow} 
              disabled={loading || !canAfford}
              className="flex-1"
            >
              {loading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                  Buying...
                </>
              ) : (
                <>
                  <DollarSign className="w-4 h-4 mr-2" />
                  Buy Now
                </>
              )}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}