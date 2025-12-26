import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useMarketplace } from '@/hooks/useMarketplace';
import { useOpenMarketplace } from '@/hooks/useOpenMarketplace';
import { parseEther } from 'viem';
import { DollarSign, AlertCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface MakeOfferDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  collectionAddress: string;
  tokenId: string;
  isLumioCollection?: boolean;
  openMarketListId?: bigint;
}

export function MakeOfferDialog({ 
  open, 
  onOpenChange, 
  collectionAddress, 
  tokenId,
  isLumioCollection = true,
  openMarketListId 
}: MakeOfferDialogProps) {
  const { makeOffer: lumioMakeOffer } = useMarketplace();
  const { makeOffer: openMakeOffer } = useOpenMarketplace();
  const { toast } = useToast();
  const [offerPrice, setOfferPrice] = useState('');
  const [duration, setDuration] = useState('24'); // hours

  const handleSubmit = async () => {
    if (!offerPrice || parseFloat(offerPrice) <= 0) {
      toast({
        title: "Invalid Offer",
        description: "Please enter a valid offer amount",
        variant: "destructive",
      });
      return;
    }

    // For external collections, need a listId to make offer
    if (!isLumioCollection && openMarketListId === undefined) {
      toast({
        title: "Cannot Make Offer",
        description: "This NFT must be listed on the Open Marketplace before you can make an offer",
        variant: "destructive",
      });
      return;
    }

    try {
      const priceInWei = parseEther(offerPrice);
      
      if (isLumioCollection) {
        // Use Main Marketplace for Lumio collections
        const durationInSeconds = BigInt(parseInt(duration) * 3600);
        await lumioMakeOffer(collectionAddress, BigInt(tokenId), priceInWei, durationInSeconds);
      } else if (openMarketListId !== undefined) {
        // Use Open Marketplace for external collections
        const durationInDays = parseInt(duration) / 24; // Convert hours to days
        await openMakeOffer(
          openMarketListId, 
          '0x0000000000000000000000000000000000000000', // Native G token
          priceInWei, 
          BigInt(1), // quantity
          durationInDays
        );
      }
      
      onOpenChange(false);
      setOfferPrice('');
      setDuration('24');
    } catch (error) {
      console.error('Make offer error:', error);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <DollarSign className="w-5 h-5" />
            Make an Offer
          </DialogTitle>
          <DialogDescription>
            Your offer will be locked until it's accepted or expires. You can cancel it anytime.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Warning for external collections not yet listed */}
          {!isLumioCollection && openMarketListId === undefined && (
            <div className="flex items-start gap-2 p-3 bg-orange-500/10 border border-orange-500/30 rounded-lg">
              <AlertCircle className="w-5 h-5 text-orange-500 shrink-0 mt-0.5" />
              <p className="text-sm text-orange-500">
                This NFT is not currently listed on the Open Marketplace. 
                You can only make offers on listed items.
              </p>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="offer-price">Offer Amount (G)</Label>
            <Input
              id="offer-price"
              type="number"
              step="0.001"
              placeholder="0.0"
              value={offerPrice}
              onChange={(e) => setOfferPrice(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              This amount will be locked in the marketplace contract
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="duration">Offer Duration</Label>
            <Select value={duration} onValueChange={setDuration}>
              <SelectTrigger id="duration">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="24">24 Hours</SelectItem>
                <SelectItem value="48">2 Days</SelectItem>
                <SelectItem value="72">3 Days</SelectItem>
                <SelectItem value="168">7 Days</SelectItem>
                <SelectItem value="336">14 Days</SelectItem>
                <SelectItem value="720">30 Days</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="pt-2 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Your Offer</span>
              <span className="font-semibold">{offerPrice || '0'} G</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Marketplace Fee (2.5%)</span>
              <span>{offerPrice ? (parseFloat(offerPrice) * 0.025).toFixed(4) : '0'} G</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Seller Receives</span>
              <span className="font-semibold">
                {offerPrice ? (parseFloat(offerPrice) * 0.975).toFixed(4) : '0'} G
              </span>
            </div>
          </div>

          <Button 
            onClick={handleSubmit} 
            className="w-full" 
            disabled={!offerPrice || (!isLumioCollection && openMarketListId === undefined)}
          >
            Place Offer
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
