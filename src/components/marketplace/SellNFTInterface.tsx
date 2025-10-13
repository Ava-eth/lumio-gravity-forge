import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useLiveMarketplace } from '@/hooks/useLiveMarketplace';
import { useWalletBalance } from '@/hooks/useWalletBalance';
import { useToast } from '@/hooks/use-toast';
import { DollarSign, Clock, TrendingUp, Coins } from 'lucide-react';

interface SellNFTInterfaceProps {
  nft: any;
  onClose: () => void;
}

export function SellNFTInterface({ nft, onClose }: SellNFTInterfaceProps) {
  const { toast } = useToast();
  const { gTokenBalance } = useWalletBalance();
  const { listNFT, loading } = useLiveMarketplace();
  
  const [listingType, setListingType] = useState<'fixed_price' | 'auction'>('fixed_price');
  const [price, setPrice] = useState('');
  const [auctionDuration, setAuctionDuration] = useState('24');

  const handleListNFT = async () => {
    if (!price) {
      toast({
        title: "Price required",
        description: "Please enter a price for your NFT",
        variant: "destructive",
      });
      return;
    }

    try {
      await listNFT({
        nftId: nft.id,
        tokenId: BigInt(nft.token_id || 1),
        price,
        listingType,
        contractAddress: nft.contract_address || '0x...',
        auctionDuration: listingType === 'auction' ? parseInt(auctionDuration) : undefined
      });
      
      onClose();
    } catch (error) {
      console.error('Failed to list NFT:', error);
    }
  };

  return (
    <Card className="w-full max-w-md mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <DollarSign className="w-5 h-5" />
          Sell NFT: {nft.name}
        </CardTitle>
        <div className="text-sm text-muted-foreground">
          Your G Token Balance: <span className="font-medium">{gTokenBalance}G</span>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {/* Listing Type */}
        <div className="space-y-2">
          <Label>Listing Type</Label>
          <Select value={listingType} onValueChange={(value: 'fixed_price' | 'auction') => setListingType(value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select listing type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="fixed_price">
                <div className="flex items-center gap-2">
                  <Coins className="w-4 h-4" />
                  Fixed Price
                </div>
              </SelectItem>
              <SelectItem value="auction">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4" />
                  Auction
                </div>
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Price */}
        <div className="space-y-2">
          <Label htmlFor="price">
            {listingType === 'auction' ? 'Starting Price' : 'Price'} (G)
          </Label>
          <Input
            id="price"
            type="number"
            placeholder="0.00"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            min="0"
            step="0.01"
          />
        </div>

        {/* Auction Duration */}
        {listingType === 'auction' && (
          <div className="space-y-2">
            <Label htmlFor="duration">Auction Duration (hours)</Label>
            <Select value={auctionDuration} onValueChange={setAuctionDuration}>
              <SelectTrigger>
                <SelectValue placeholder="Select duration" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">1 hour</SelectItem>
                <SelectItem value="6">6 hours</SelectItem>
                <SelectItem value="12">12 hours</SelectItem>
                <SelectItem value="24">24 hours</SelectItem>
                <SelectItem value="48">48 hours</SelectItem>
                <SelectItem value="168">7 days</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Preview */}
        <div className="bg-muted/50 p-4 rounded-lg">
          <div className="text-sm font-medium mb-2">Listing Preview</div>
          <div className="space-y-1 text-sm">
            <div className="flex justify-between">
              <span>Type:</span>
              <Badge variant="outline">
                {listingType === 'fixed_price' ? 'Fixed Price' : 'Auction'}
              </Badge>
            </div>
            <div className="flex justify-between">
              <span>{listingType === 'auction' ? 'Starting Price:' : 'Price:'}</span>
              <span className="font-medium">{price || '0'}G</span>
            </div>
            {listingType === 'auction' && (
              <div className="flex justify-between">
                <span>Duration:</span>
                <span>{auctionDuration} hours</span>
              </div>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3">
          <Button variant="outline" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button 
            onClick={handleListNFT} 
            disabled={loading || !price}
            className="flex-1"
          >
            {loading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                Listing...
              </>
            ) : (
              <>
                <TrendingUp className="w-4 h-4 mr-2" />
                List NFT
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}