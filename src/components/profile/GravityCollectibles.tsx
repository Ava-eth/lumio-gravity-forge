import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Package, List, RefreshCw, Trash2, Shield } from "lucide-react";
import { useOpenMarketListings } from "@/hooks/useOpenMarketListings";
import { useOpenMarketplace } from "@/hooks/useOpenMarketplace";
import { WalletNFTsSection } from "@/components/marketplace/WalletNFTsSection";
import { CollectionVerificationStatus } from "@/components/marketplace/CollectionVerificationStatus";
import { formatEther } from "viem";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useUserContracts } from "@/hooks/useUserContracts";

interface GravityCollectiblesProps {
  walletAddress: string;
  isOwnProfile: boolean;
}

export function GravityCollectibles({ walletAddress, isOwnProfile }: GravityCollectiblesProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { listings: allListings, loading: listingsLoading } = useOpenMarketListings();
  const { cancelListing, isPending } = useOpenMarketplace();
  const { contracts, isLoading: contractsLoading } = useUserContracts();
  const [delistingId, setDelistingId] = useState<number | null>(null);

  // Filter listings for this user (seller)
  const userListings = allListings.filter(
    (listing) => listing.seller.toLowerCase() === walletAddress.toLowerCase() && listing.isActive
  );

  const handleDelist = async (listId: number, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent card click navigation
    
    try {
      setDelistingId(listId);
      await cancelListing(BigInt(listId));
      
      // Refetch listings after successful delist
      queryClient.invalidateQueries({ queryKey: ['openMarketListings'] });
    } catch (error) {
      console.error('Failed to delist:', error);
    } finally {
      setDelistingId(null);
    }
  };

  return (
    <div className="space-y-6 w-full max-w-7xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Gravity Collectibles</h2>
          <p className="text-muted-foreground mt-1">
            All your NFTs from Gravity Chain and active listings on the Open Marketplace
          </p>
        </div>
      </div>

      <Tabs defaultValue="nfts" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="nfts" className="flex items-center gap-2">
            <Package className="w-4 h-4" />
            My NFTs
          </TabsTrigger>
          <TabsTrigger value="listings" className="flex items-center gap-2">
            <List className="w-4 h-4" />
            Active Listings
            <Badge variant="secondary" className="ml-1">
              {userListings.length}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="verification" className="flex items-center gap-2">
            <Shield className="w-4 h-4" />
            Verification
          </TabsTrigger>
        </TabsList>

        {/* My NFTs Tab - Using WalletNFTsSection from Open Market test page */}
        <TabsContent value="nfts" className="mt-6">
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">All NFTs in Your Wallet</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Showing all NFTs from Gravity Chain, including external collections
            </p>
            <WalletNFTsSection 
              address={walletAddress as `0x${string}`} 
              isConnected={true}
            />
          </div>
        </TabsContent>

        {/* Active Listings Tab */}
        <TabsContent value="listings" className="mt-6">
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-semibold">My Active Listings</h3>
              <p className="text-sm text-muted-foreground">
                {userListings.length} listing{userListings.length !== 1 ? 's' : ''}
              </p>
            </div>

            {listingsLoading ? (
              <div className="text-center py-16">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
                <p className="text-muted-foreground">Loading listings...</p>
              </div>
            ) : userListings.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {userListings.map((listing) => (
                  <Card
                    key={listing.listId}
                    className="overflow-hidden hover:shadow-lg transition-shadow"
                  >
                    <div 
                      className="aspect-square relative cursor-pointer"
                      onClick={() => navigate(`/nft/${listing.token}/${listing.tokenId}`)}
                    >
                      {listing.image ? (
                        <img
                          src={listing.image}
                          alt={listing.name || `NFT #${listing.tokenId}`}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-primary/20 to-secondary/20 flex items-center justify-center">
                          <Package className="w-16 h-16 text-muted-foreground" />
                        </div>
                      )}
                      <Badge className="absolute top-2 right-2 bg-green-500">
                        Active
                      </Badge>
                    </div>
                    <CardContent className="p-4 space-y-3">
                      <div 
                        className="cursor-pointer"
                        onClick={() => navigate(`/nft/${listing.token}/${listing.tokenId}`)}
                      >
                        <h4 className="font-semibold truncate mb-2">
                          {listing.name || `NFT #${listing.tokenId}`}
                        </h4>
                        <div className="flex justify-between items-center">
                          <span className="text-sm text-muted-foreground">Price</span>
                          <span className="font-bold text-lg">
                            {formatEther(BigInt(listing.pricePerUnit))} G
                          </span>
                        </div>
                        {listing.collectionName && (
                          <p className="text-xs text-muted-foreground mt-2 truncate">
                            {listing.collectionName}
                          </p>
                        )}
                        <div className="text-xs text-muted-foreground mt-2">
                          Expires: {new Date(listing.expiresAt).toLocaleDateString()}
                        </div>
                      </div>
                      
                      {isOwnProfile && (
                        <Button
                          variant="destructive"
                          size="sm"
                          className="w-full"
                          disabled={isPending || delistingId === listing.listId}
                          onClick={(e) => handleDelist(listing.listId, e)}
                        >
                          {delistingId === listing.listId ? (
                            <>
                              <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                              Delisting...
                            </>
                          ) : (
                            <>
                              <Trash2 className="w-4 h-4 mr-2" />
                              Delist
                            </>
                          )}
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="text-center py-16 border-2 border-dashed rounded-lg">
                <List className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                <p className="text-muted-foreground mb-2">No active listings</p>
                <p className="text-sm text-muted-foreground">
                  Your active listings on the Open Marketplace will appear here
                </p>
              </div>
            )}
          </div>
        </TabsContent>

        {/* Verification Tab */}
        <TabsContent value="verification" className="mt-6">
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-semibold mb-2">Collection Verification</h3>
              <p className="text-sm text-muted-foreground">
                Request verification for your deployed collections to list them on the Open Marketplace
              </p>
            </div>

            {contractsLoading ? (
              <div className="text-center py-16">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
                <p className="text-muted-foreground">Loading your collections...</p>
              </div>
            ) : contracts.length > 0 ? (
              <div className="space-y-4">
                {contracts.map((contract) => (
                  <Card key={contract.contract_id}>
                    <CardContent className="p-6">
                      <div className="flex items-start gap-4">
                        {contract.display_image ? (
                          <img
                            src={contract.display_image}
                            alt={contract.contract_name}
                            className="w-20 h-20 rounded-lg object-cover"
                          />
                        ) : (
                          <div className="w-20 h-20 rounded-lg bg-gradient-to-br from-primary/20 to-secondary/20 flex items-center justify-center">
                            <Package className="w-10 h-10 text-muted-foreground" />
                          </div>
                        )}
                        <div className="flex-1 space-y-4">
                          <div>
                            <h4 className="font-semibold text-lg">{contract.contract_name}</h4>
                            <p className="text-sm text-muted-foreground font-mono">
                              {contract.contract_address.slice(0, 8)}...{contract.contract_address.slice(-6)}
                            </p>
                            <div className="flex gap-4 mt-2 text-sm text-muted-foreground">
                              <span>Symbol: {contract.contract_symbol}</span>
                              <span>•</span>
                              <span>Supply: {contract.total_minted}/{contract.max_supply}</span>
                            </div>
                          </div>
                          
                          <CollectionVerificationStatus
                            collectionAddress={contract.contract_address}
                            collectionName={contract.contract_name}
                            collectionSymbol={contract.contract_symbol}
                            isOwner={isOwnProfile}
                          />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="text-center py-16 border-2 border-dashed rounded-lg">
                <Package className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                <p className="text-muted-foreground mb-2">No collections deployed</p>
                <p className="text-sm text-muted-foreground">
                  Deploy a collection first to request verification
                </p>
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
