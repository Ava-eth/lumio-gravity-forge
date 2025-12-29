import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Package, List, RefreshCw, Trash2, Shield, ExternalLink } from "lucide-react";
import { useUserMarketplaceListings } from "@/hooks/useUserMarketplaceListings";
import { useOpenMarketplace } from "@/hooks/useOpenMarketplace";
import { WalletNFTsSection } from "@/components/marketplace/WalletNFTsSection";
import { CollectionVerificationStatus } from "@/components/marketplace/CollectionVerificationStatus";
import { useIndexerNFTs } from "@/hooks/useIndexerNFTs";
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
  // ⚡ OPTIMIZED: Use database hook instead of slow blockchain queries
  const { listings: userListings, loading: listingsLoading } = useUserMarketplaceListings(walletAddress);
  const { cancelListing, isPending } = useOpenMarketplace();
  const { contracts, isLoading: contractsLoading } = useUserContracts();
  const { data: indexerData, isLoading: indexerLoading, refetch: refetchIndexer } = useIndexerNFTs(walletAddress);
  const [delistingId, setDelistingId] = useState<number | null>(null);

  const handleDelist = async (listId: number, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent card click navigation
    
    if (!listId && listId !== 0) {
      console.error('Cannot delist: listId is undefined');
      return;
    }
    
    try {
      console.log('Delisting item with listId:', listId);
      setDelistingId(listId);
      await cancelListing(BigInt(listId));
      
      // Refetch both listings and indexer NFTs after successful delist
      queryClient.invalidateQueries({ queryKey: ['user-marketplace-listings', walletAddress?.toLowerCase()] });
      queryClient.invalidateQueries({ queryKey: ['indexerNFTs', walletAddress] });
      refetchIndexer();
    } catch (error) {
      console.error('Failed to delist:', error);
    } finally {
      setDelistingId(null);
    }
  };

  const indexerNFTs = indexerData?.nfts || [];
  const pagination = indexerData?.pagination;

  // Filter out NFTs that are currently listed on the Open Marketplace
  // Filter out listed NFTs and NFTs with empty/null images
  const unlistedNFTs = indexerNFTs.filter((nft) => {
    // Skip NFTs with empty/null images
    if (!nft.image_url || nft.image_url.trim() === '') return false;
    
    return !userListings.some(
      (listing) =>
        listing.collection?.toLowerCase() === nft.collection_address?.toLowerCase() &&
        listing.tokenId?.toString() === nft.token_id &&
        listing.active
    );
  });

  return (
    <div className="space-y-6 w-full max-w-7xl mx-auto">
      <Tabs defaultValue="gravity" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="gravity" className="flex items-center gap-2">
            <Package className="w-4 h-4" />
            Gravity NFTs
            {unlistedNFTs.length > 0 && (
              <Badge variant="secondary" className="ml-1">
                {unlistedNFTs.length}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="nfts" className="flex items-center gap-2">
            <Package className="w-4 h-4" />
            Platform NFTs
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

        {/* Gravity NFTs Tab - Using Indexer API */}
        <TabsContent value="gravity" className="mt-6">
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-lg font-semibold">Gravity Chain Collectibles</h3>
                <p className="text-sm text-muted-foreground">
                  NFTs indexed from Gravity blockchain (Blocks 50M - 109M)
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => refetchIndexer()}
                disabled={indexerLoading}
              >
                <RefreshCw className={`w-4 h-4 mr-2 ${indexerLoading ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
            </div>

            {indexerLoading ? (
              <div className="text-center py-16">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
                <p className="text-muted-foreground">Loading Gravity NFTs...</p>
              </div>
            ) : unlistedNFTs.length > 0 ? (
              <>
                <div className="grid grid-cols-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
                  {unlistedNFTs.map((nft) => (
                    <Card 
                      key={nft.id} 
                      className="overflow-hidden hover:shadow-lg transition-shadow cursor-pointer"
                      onClick={() => navigate(`/nft/${nft.collection_address}/${nft.token_id}`)}
                    >
                      <CardContent className="p-0">
                        <div className="aspect-square relative bg-muted">
                          {nft.image_url ? (
                            <img
                              src={nft.image_url}
                              alt={nft.name || `${nft.collection_name} #${nft.token_id}`}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = '/lumio-logo.png';
                              }}
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <Package className="w-16 h-16 text-muted-foreground/50" />
                            </div>
                          )}
                          <Badge className="absolute top-2 right-2" variant="secondary">
                            #{nft.token_id}
                          </Badge>
                        </div>
                        <div className="p-4 space-y-2">
                          <h4 className="font-semibold text-sm truncate">
                            {nft.name || `${nft.collection_name} #${nft.token_id}`}
                          </h4>
                          <p className="text-xs text-muted-foreground truncate">
                            {nft.collection_name}
                          </p>
                          {nft.description && (
                            <p className="text-xs text-muted-foreground line-clamp-2">
                              {nft.description}
                            </p>
                          )}
                          <div className="flex items-center gap-2 pt-2">
                            <Badge variant="outline" className="text-xs">
                              {nft.contract_type}
                            </Badge>
                            {nft.token_uri && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-6 px-2"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  window.open(nft.token_uri, '_blank');
                                }}
                              >
                                <ExternalLink className="w-3 h-3" />
                              </Button>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
                {pagination && pagination.total_pages > 1 && (
                  <div className="flex justify-center items-center gap-2 pt-4">
                    <p className="text-sm text-muted-foreground">
                      Page {pagination.page} of {pagination.total_pages} ({pagination.total} total)
                    </p>
                  </div>
                )}
              </>
            ) : (
              <div className="text-center py-16">
                <Package className="w-16 h-16 mx-auto mb-4 text-muted-foreground/50" />
                <h3 className="text-lg font-semibold mb-2">No Gravity NFTs Found</h3>
                <p className="text-muted-foreground">
                  This wallet doesn't own any NFTs indexed from Gravity blockchain yet.
                </p>
              </div>
            )}
          </div>
        </TabsContent>

        {/* Platform NFTs Tab */}
        <TabsContent value="nfts" className="mt-6">
          <WalletNFTsSection 
            address={walletAddress as `0x${string}`} 
            isConnected={true}
          />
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
              <div className="grid grid-cols-3 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {userListings.map((listing) => (
                  <Card
                    key={`${listing.collection}-${listing.tokenId}`}
                    className="overflow-hidden hover:shadow-lg transition-shadow"
                  >
                    <div 
                      className="aspect-square relative cursor-pointer"
                      onClick={() => navigate(`/nft/${listing.collection}/${listing.tokenId}`)}
                    >
                      {listing.metadata?.image ? (
                        <img
                          src={listing.metadata.image}
                          alt={listing.metadata?.name || `NFT #${listing.tokenId}`}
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
                        onClick={() => navigate(`/nft/${listing.collection}/${listing.tokenId}`)}
                      >
                        <h4 className="font-semibold truncate mb-2">
                          {listing.metadata?.name || `NFT #${listing.tokenId}`}
                        </h4>
                        <div className="flex justify-between items-center">
                          <span className="text-sm text-muted-foreground">Price</span>
                          <span className="font-bold text-lg">
                            {formatEther(listing.price)} G
                          </span>
                        </div>
                        {listing.metadata?.description && (
                          <p className="text-xs text-muted-foreground mt-2 line-clamp-2">
                            {listing.metadata.description}
                          </p>
                        )}
                      </div>
                      
                      {isOwnProfile && listing.listId != null && (
                        <Button
                          variant="destructive"
                          size="sm"
                          className="w-full"
                          disabled={isPending || delistingId === listing.listId}
                          onClick={(e) => {
                            console.log('Delist clicked for listing:', { 
                              listId: listing.listId, 
                              collection: listing.collection, 
                              tokenId: listing.tokenId?.toString() 
                            });
                            handleDelist(listing.listId!, e);
                          }}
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
