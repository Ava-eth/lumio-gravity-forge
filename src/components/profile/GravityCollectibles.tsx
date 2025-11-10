import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Package, List, RefreshCw } from "lucide-react";
import { useOpenMarketListings } from "@/hooks/useOpenMarketListings";
import { useWalletNFTs } from "@/hooks/useWalletNFTs";
import { ProfileNFTCard } from "@/components/ui/profile-nft-card";
import { formatEther } from "viem";
import { useNavigate } from "react-router-dom";

interface GravityCollectiblesProps {
  walletAddress: string;
  isOwnProfile: boolean;
}

export function GravityCollectibles({ walletAddress, isOwnProfile }: GravityCollectiblesProps) {
  const navigate = useNavigate();
  const { listings: allListings, loading: listingsLoading } = useOpenMarketListings();
  const { nfts: walletNFTs, loading: nftsLoading, refetch: refetchNFTs } = useWalletNFTs(walletAddress);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Filter listings for this user (seller)
  const userListings = allListings.filter(
    (listing) => listing.seller.toLowerCase() === walletAddress.toLowerCase() && listing.isActive
  );

  // Filter wallet NFTs to show only external collections (non-Lumio factory NFTs)
  // This would require checking against Lumio factory, for now show all
  const openMarketNFTs = walletNFTs;

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refetchNFTs();
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <div className="space-y-6 w-full max-w-7xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Gravity Collectibles</h2>
          <p className="text-muted-foreground mt-1">
            Your NFTs and active listings on the Open Marketplace
          </p>
        </div>
        {isOwnProfile && (
          <Button onClick={handleRefresh} disabled={isRefreshing} variant="outline" size="sm">
            <RefreshCw className={`w-4 h-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        )}
      </div>

      <Tabs defaultValue="nfts" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="nfts" className="flex items-center gap-2">
            <Package className="w-4 h-4" />
            My NFTs
            <Badge variant="secondary" className="ml-1">
              {openMarketNFTs.length}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="listings" className="flex items-center gap-2">
            <List className="w-4 h-4" />
            Active Listings
            <Badge variant="secondary" className="ml-1">
              {userListings.length}
            </Badge>
          </TabsTrigger>
        </TabsList>

        {/* My NFTs Tab */}
        <TabsContent value="nfts" className="mt-6">
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-semibold">My NFTs from External Collections</h3>
              <p className="text-sm text-muted-foreground">
                {openMarketNFTs.length} NFT{openMarketNFTs.length !== 1 ? 's' : ''}
              </p>
            </div>

            {nftsLoading ? (
              <div className="text-center py-16">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
                <p className="text-muted-foreground">Loading NFTs...</p>
              </div>
            ) : openMarketNFTs.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {openMarketNFTs.map((nft: any) => (
                  <div key={`${nft.contract_address}-${nft.token_id}`} className="aspect-square">
                    <ProfileNFTCard
                      nft={{
                        id: `${nft.contract_address}-${nft.token_id}`,
                        name: nft.name,
                        description: nft.description,
                        image_url: nft.image_url || nft.image,
                        token_id: parseInt(nft.token_id),
                        contract_address: nft.contract_address || nft.collection_address,
                        owner_id: walletAddress,
                        creator_id: walletAddress,
                        attributes: nft.attributes,
                        price: null,
                        is_listed: false,
                        created_at: new Date().toISOString()
                      }}
                      showActions={isOwnProfile}
                      canSell={isOwnProfile}
                      onUpdate={handleRefresh}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-16 border-2 border-dashed rounded-lg">
                <Package className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                <p className="text-muted-foreground mb-2">No NFTs found</p>
                <p className="text-sm text-muted-foreground">
                  NFTs from external collections will appear here
                </p>
              </div>
            )}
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
                    className="overflow-hidden hover:shadow-lg transition-shadow cursor-pointer"
                    onClick={() =>
                      navigate(`/nft/${listing.token}/${listing.tokenId}`)
                    }
                  >
                    <div className="aspect-square relative">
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
                    <CardContent className="p-4">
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
      </Tabs>
    </div>
  );
}
