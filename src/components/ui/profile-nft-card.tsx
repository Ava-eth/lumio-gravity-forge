import { useState } from "react";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ShoppingCart, DollarSign, Gavel, Edit, Timer, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useWallet } from "@/hooks/useWallet";
import { supabase } from "@/integrations/supabase/client";

interface ProfileNFTCardProps {
  nft: any;
  showActions?: boolean;
  canSell?: boolean;
  onUpdate?: () => void;
}

export function ProfileNFTCard({ nft, showActions = false, canSell = false, onUpdate }: ProfileNFTCardProps) {
  const { toast } = useToast();
  const { address } = useWallet();
  const [isListingOpen, setIsListingOpen] = useState(false);
  const [listingForm, setListingForm] = useState({
    price: "",
    listing_type: "fixed_price",
    auction_duration: "24",
  });
  const [isUpdating, setIsUpdating] = useState(false);

  const handleListNFT = async () => {
    if (!listingForm.price || parseFloat(listingForm.price) <= 0) {
      toast({
        title: "Error",
        description: "Please enter a valid price",
        variant: "destructive",
      });
      return;
    }

    setIsUpdating(true);
    try {
      // First, create marketplace item
      const marketplaceData: any = {
        nft_id: nft.id,
        price: parseFloat(listingForm.price),
        listing_type: listingForm.listing_type,
        seller_wallet_address: address || "", // Use current wallet address
        currency: "ETH",
        is_active: true,
      };

      if (listingForm.listing_type === "auction") {
        const auctionEndTime = new Date();
        auctionEndTime.setHours(auctionEndTime.getHours() + parseInt(listingForm.auction_duration));
        marketplaceData.auction_end_time = auctionEndTime.toISOString();
        marketplaceData.start_price = parseFloat(listingForm.price);
        marketplaceData.highest_bid = 0;
      }

      const { error: marketplaceError } = await supabase
        .from('marketplace_items')
        .insert([marketplaceData]);

      if (marketplaceError) {
        console.error('Error creating marketplace item:', marketplaceError);
        toast({
          title: "Error",
          description: "Failed to list NFT for sale",
          variant: "destructive",
        });
        return;
      }

      // Update NFT as listed
      const { error: nftError } = await supabase
        .from('nfts')
        .update({ 
          is_listed: true,
          price: parseFloat(listingForm.price)
        })
        .eq('id', nft.id);

      if (nftError) {
        console.error('Error updating NFT:', nftError);
        toast({
          title: "Error",
          description: "Failed to update NFT status",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Success",
        description: `NFT listed for ${listingForm.listing_type === 'auction' ? 'auction' : 'sale'}`,
      });

      setIsListingOpen(false);
      setListingForm({ price: "", listing_type: "fixed_price", auction_duration: "24" });
      onUpdate?.();
    } catch (error) {
      console.error('Error listing NFT:', error);
      toast({
        title: "Error",
        description: "Failed to list NFT",
        variant: "destructive",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleRemoveListing = async () => {
    setIsUpdating(true);
    try {
      // Remove from marketplace
      const { error: marketplaceError } = await supabase
        .from('marketplace_items')
        .update({ is_active: false })
        .eq('nft_id', nft.id);

      if (marketplaceError) {
        console.error('Error removing marketplace item:', marketplaceError);
        toast({
          title: "Error",
          description: "Failed to remove listing",
          variant: "destructive",
        });
        return;
      }

      // Update NFT as not listed
      const { error: nftError } = await supabase
        .from('nfts')
        .update({ is_listed: false })
        .eq('id', nft.id);

      if (nftError) {
        console.error('Error updating NFT:', nftError);
        toast({
          title: "Error",
          description: "Failed to update NFT status",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Success",
        description: "Listing removed successfully",
      });

      onUpdate?.();
    } catch (error) {
      console.error('Error removing listing:', error);
      toast({
        title: "Error",
        description: "Failed to remove listing",
        variant: "destructive",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const formatPrice = (price: number) => {
    return price.toFixed(4);
  };

  return (
    <Card className="overflow-hidden hover:shadow-lg transition-shadow">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <Badge variant="secondary">
            {nft.name}
          </Badge>
          {nft.is_listed && (
            <Badge variant="default" className="flex items-center gap-1">
              <DollarSign className="w-3 h-3" />
              Listed
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="aspect-square bg-muted rounded-lg overflow-hidden">
          {nft.image_url ? (
            <img 
              src={nft.image_url} 
              alt={nft.name}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-muted-foreground">
              NFT Preview
            </div>
          )}
        </div>

        <div className="space-y-2">
          <h3 className="font-semibold text-lg line-clamp-1">{nft.name}</h3>
          {nft.description && (
            <p className="text-sm text-muted-foreground line-clamp-2">
              {nft.description}
            </p>
          )}

          {nft.price && (
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Price</span>
              <span className="font-semibold text-lg">
                {formatPrice(nft.price)} {nft.currency || "ETH"}
              </span>
            </div>
          )}

          {nft.attributes && nft.attributes.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {nft.attributes.slice(0, 3).map((attr: any, index: number) => (
                <Badge key={index} variant="outline" className="text-xs">
                  {attr.trait_type}: {attr.value}
                </Badge>
              ))}
            </div>
          )}
        </div>
      </CardContent>

      {showActions && (
        <CardFooter className="pt-0 space-y-3">
          {!nft.is_listed && canSell && (
            <Dialog open={isListingOpen} onOpenChange={setIsListingOpen}>
              <DialogTrigger asChild>
                <Button className="w-full">
                  <DollarSign className="w-4 h-4 mr-2" />
                  List for Sale
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>List NFT for Sale</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-medium mb-2 block">Listing Type</label>
                    <Select 
                      value={listingForm.listing_type} 
                      onValueChange={(value) => setListingForm({...listingForm, listing_type: value})}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="fixed_price">Fixed Price</SelectItem>
                        <SelectItem value="auction">Auction</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div>
                    <label className="text-sm font-medium mb-2 block">
                      {listingForm.listing_type === 'auction' ? 'Starting Price (ETH)' : 'Price (ETH)'}
                    </label>
                    <Input
                      type="number"
                      value={listingForm.price}
                      onChange={(e) => setListingForm({...listingForm, price: e.target.value})}
                      placeholder="0.001"
                      step="0.001"
                      min="0"
                    />
                  </div>

                  {listingForm.listing_type === 'auction' && (
                    <div>
                      <label className="text-sm font-medium mb-2 block">Auction Duration (hours)</label>
                      <Select 
                        value={listingForm.auction_duration} 
                        onValueChange={(value) => setListingForm({...listingForm, auction_duration: value})}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="1">1 hour</SelectItem>
                          <SelectItem value="6">6 hours</SelectItem>
                          <SelectItem value="24">24 hours</SelectItem>
                          <SelectItem value="72">3 days</SelectItem>
                          <SelectItem value="168">7 days</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  <Button onClick={handleListNFT} disabled={isUpdating} className="w-full">
                    {isUpdating ? "Listing..." : `List for ${listingForm.listing_type === 'auction' ? 'Auction' : 'Sale'}`}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          )}

          {nft.is_listed && (
            <Button 
              onClick={handleRemoveListing} 
              disabled={isUpdating}
              variant="outline" 
              className="w-full"
            >
              <Trash2 className="w-4 h-4 mr-2" />
              {isUpdating ? "Removing..." : "Remove Listing"}
            </Button>
          )}

          {!canSell && (
            <div className="text-center text-sm text-muted-foreground w-full">
              Verification required to sell
            </div>
          )}
        </CardFooter>
      )}
    </Card>
  );
}