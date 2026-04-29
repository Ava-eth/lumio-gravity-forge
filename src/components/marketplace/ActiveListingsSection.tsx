import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAccount } from "wagmi";
import { monadChain } from "@/config/chains";
import { useOpenMarketListings } from "@/hooks/useOpenMarketListings";
import { useOpenMarketplace } from "@/hooks/useOpenMarketplace";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Clock, ExternalLink, Image as ImageIcon, Trash2 } from "lucide-react";
import { formatEther } from "viem";
import { BuyItemDialog } from "./BuyItemDialog";
import { useToast } from "@/hooks/use-toast";

export function ActiveListingsSection() {
  const navigate = useNavigate();
  const { address, chain } = useAccount();
  const explorerBase = chain?.id === monadChain.id ? 'https://explorer.monad.xyz' : 'https://explorer.gravity.xyz';
  const { listings, loading, error } = useOpenMarketListings();
  const { cancelListing, isPending } = useOpenMarketplace();
  const { toast } = useToast();
  const [selectedListing, setSelectedListing] = useState<any>(null);
  const [isBuyDialogOpen, setIsBuyDialogOpen] = useState(false);
  const [delistingId, setDelistingId] = useState<number | null>(null);

  const handleBuyClick = (e: React.MouseEvent, listing: any) => {
    e.stopPropagation(); // Prevent card click
    setSelectedListing({
      listId: BigInt(listing.listId),
      seller: listing.seller,
      token: listing.token,
      tokenId: BigInt(listing.tokenId),
      pricePerUnit: BigInt(listing.pricePerUnit),
      amount: BigInt(listing.quantity || 1),
      collectionName: listing.collectionName,
      tokenName: listing.name,
      image: listing.image,
      marketplaceContract: listing.marketplaceContract, // V1/V2 contract
    });
    setIsBuyDialogOpen(true);
  };

  const handleDelistClick = async (e: React.MouseEvent, listing: any) => {
    e.stopPropagation(); // Prevent card click
    
    try {
      setDelistingId(listing.listId);
      
      // Pass marketplace_contract for V1/V2 detection
      await cancelListing(BigInt(listing.listId), listing.marketplaceContract);
      
      toast({
        title: "Listing Cancelled",
        description: "Your NFT has been delisted successfully",
      });
      
      // Reload to refresh listings
      setTimeout(() => window.location.reload(), 2000);
    } catch (error: any) {
      console.error("Error delisting NFT:", error);
      toast({
        title: "Delist Failed",
        description: error.message || "Failed to delist NFT",
        variant: "destructive",
      });
    } finally {
      setDelistingId(null);
    }
  };

  const handleCardClick = (listing: any) => {
    // Navigate to NFT profile page
    navigate(`/nft/${listing.token}/${listing.tokenId}`);
  };

  if (loading) {
    return (
      <div className="grid grid-cols-3 md:grid-cols-3 lg:grid-cols-4 gap-3">
        {[...Array(6)].map((_, i) => (
          <Card key={i}>
            <CardContent className="p-4">
              <Skeleton className="w-full aspect-square rounded-lg mb-3" />
              <Skeleton className="h-4 w-3/4 mb-2" />
              <Skeleton className="h-3 w-1/2" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <p className="text-red-500">Error loading listings: {error}</p>
      </div>
    );
  }

  const activeListings = listings.filter(l => l.isActive);

  if (activeListings.length === 0) {
    return (
      <div className="text-center py-12">
        <ImageIcon className="w-16 h-16 mx-auto mb-4 text-muted-foreground/50" />
        <p className="text-muted-foreground">No active listings on Open Market</p>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4">
        <p className="text-sm text-muted-foreground">
          <strong>{activeListings.length}</strong> active listing{activeListings.length !== 1 ? "s" : ""}
        </p>
      </div>

      <div className="grid grid-cols-3 md:grid-cols-3 lg:grid-cols-4 gap-3">
        {activeListings.map((listing) => {
          const timeLeft = listing.expiresAt - Date.now();
          const daysLeft = Math.floor(timeLeft / (1000 * 60 * 60 * 24));
          const hoursLeft = Math.floor((timeLeft % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));

          return (
            <Card 
              key={listing.listId} 
              className="group hover:border-lumio-primary/50 transition-all cursor-pointer"
              onClick={() => handleCardClick(listing)}
            >
              <CardContent className="p-4">
                {/* NFT Image */}
                <div className="relative aspect-square rounded-lg overflow-hidden mb-3 bg-muted">
                  {listing.image ? (
                    <img
                      src={listing.image}
                      alt={listing.name || `Token #${listing.tokenId}`}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Crect fill='%23333' width='200' height='200'/%3E%3Ctext fill='%23666' font-size='14' x='50%25' y='50%25' text-anchor='middle' dominant-baseline='middle'%3ENo Image%3C/text%3E%3C/svg%3E";
                      }}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <ImageIcon className="w-12 h-12 text-muted-foreground/30" />
                    </div>
                  )}
                  {listing.verified && (
                    <Badge className="absolute top-2 right-2 bg-green-500">
                      ✓ Verified
                    </Badge>
                  )}
                </div>

                {/* Listing Info */}
                <div className="space-y-3">
                  <div>
                    <h3 className="font-semibold truncate">
                      {listing.name || `Token #${listing.tokenId}`}
                    </h3>
                    <p className="text-xs text-muted-foreground truncate">
                      {listing.collectionName || `${listing.token.slice(0, 6)}...${listing.token.slice(-4)}`}
                    </p>
                  </div>

                  {/* Price */}
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-bold text-lumio-primary">
                      {formatEther(BigInt(listing.pricePerUnit))}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {listing.payToken === "0x0000000000000000000000000000000000000000" ? "G" : "ERC20"}
                    </span>
                  </div>

                  {/* Quantity */}
                  {listing.quantity > 1 && (
                    <Badge variant="outline">
                      {listing.quantity} available
                    </Badge>
                  )}

                  {/* Time Left */}
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="w-3 h-3" />
                    <span>
                      {daysLeft > 0 ? `${daysLeft}d ${hoursLeft}h` : `${hoursLeft}h`} left
                    </span>
                  </div>

                  {/* Seller */}
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Seller:</span>
                    <a
                      href={`${explorerBase}/address/${listing.seller}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono flex items-center gap-1 hover:text-lumio-primary"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {listing.seller.slice(0, 6)}...{listing.seller.slice(-4)}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  {/* Buy or Delist Button */}
                  {address && listing.seller.toLowerCase() === address.toLowerCase() ? (
                    <Button 
                      variant="destructive"
                      className="w-full"
                      onClick={(e) => handleDelistClick(e, listing)}
                      disabled={isPending || delistingId === listing.listId}
                    >
                      {delistingId === listing.listId ? (
                        <>
                          <Clock className="mr-2 h-4 w-4 animate-spin" />
                          Delisting...
                        </>
                      ) : (
                        <>
                          <Trash2 className="mr-2 h-4 w-4" />
                          Delist
                        </>
                      )}
                    </Button>
                  ) : (
                    <Button 
                      className="w-full bg-lumio-primary hover:bg-lumio-primary/90"
                      onClick={(e) => handleBuyClick(e, listing)}
                    >
                      Buy Now
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Buy Dialog */}
      {selectedListing && (
        <BuyItemDialog
          isOpen={isBuyDialogOpen}
          onClose={() => {
            setIsBuyDialogOpen(false);
            setSelectedListing(null);
          }}
          listing={selectedListing}
        />
      )}
    </div>
  );
}
