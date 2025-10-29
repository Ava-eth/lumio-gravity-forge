import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { useBlockchainCollectionStats } from "@/hooks/useBlockchainCollectionStats";
import { useAllMarketplaceListingsOptimized } from "@/hooks/useAllMarketplaceListingsOptimized";
import { formatEther } from "viem";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, Users, Package, TrendingUp, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const CollectionProfile = () => {
  const { collectionAddress } = useParams<{ collectionAddress: string }>();
  const navigate = useNavigate();
  const { data: allCollections, isLoading: statsLoading } = useBlockchainCollectionStats();
  const { listings: allListings, loading: listingsLoading } = useAllMarketplaceListingsOptimized();

  const [collection, setCollection] = useState<any>(null);
  const [listedNFTs, setListedNFTs] = useState<any[]>([]);

  useEffect(() => {
    if (!collectionAddress) return;

    // Find the collection from stats
    if (allCollections && allCollections.length > 0) {
      const found = allCollections.find(
        (c) => c.collection_address.toLowerCase() === collectionAddress.toLowerCase()
      );
      if (found) {
        console.log(`📊 Collection stats updated:`, {
          name: found.collection_name,
          floor: found.floor_price,
          listed: found.listed_count,
        });
      }
      setCollection(found || null);
    }

    // Filter marketplace listings for this collection
    if (allListings) {
      console.log(`🔍 Filtering ${allListings.length} total listings for collection ${collectionAddress}`);
      console.log('All listing collections:', allListings.map((l: any) => l.collection));
      
      const filtered = allListings.filter(
        (listing: any) => listing.collection.toLowerCase() === collectionAddress.toLowerCase()
      );
      setListedNFTs(filtered);
      console.log(`📋 Found ${filtered.length} listings for collection ${collectionAddress}`);
    } else {
      setListedNFTs([]);
    }
  }, [collectionAddress, allCollections, allListings]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const isLoading = statsLoading || listingsLoading;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Navbar />
        <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 flex-1">
          <Skeleton className="h-64 w-full rounded-lg" />
          <Skeleton className="h-96 w-full rounded-lg" />
        </main>
        <Footer />
      </div>
    );
  }

  if (!collection) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Navbar />
        <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1">
          <div className="text-center py-12">
            <h2 className="text-2xl font-bold text-foreground mb-4">Collection Not Found</h2>
            <p className="text-muted-foreground mb-6">
              The collection you're looking for doesn't exist or hasn't been indexed yet.
            </p>
            <Button onClick={() => navigate(-1)} variant="outline">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Go Back
            </Button>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />

      <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 flex-1">
        {/* Back Button */}
        <Button
          onClick={() => navigate(-1)}
          variant="ghost"
          className="mb-4"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </Button>

        {/* Collection Header */}
        <div className="relative rounded-2xl overflow-hidden bg-gradient-to-br from-primary/20 via-accent/20 to-background border border-border">
          <div className="p-8 sm:p-12">
            <div className="flex flex-col md:flex-row gap-8 items-start">
              {/* Collection Image */}
              <div className="w-32 h-32 rounded-full overflow-hidden border-4 border-background shadow-2xl flex-shrink-0">
                {collection.collection_image ? (
                  <img
                    src={collection.collection_image}
                    alt={collection.collection_name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-accent flex items-center justify-center">
                    <Package className="w-16 h-16 text-muted-foreground" />
                  </div>
                )}
              </div>

              {/* Collection Info */}
              <div className="flex-1 space-y-4">
                <h1 className="text-4xl font-bold text-foreground">
                  {collection.collection_name}
                </h1>
                <p className="text-sm text-muted-foreground font-mono">
                  {collectionAddress}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="p-6 space-y-2 bg-card/50 backdrop-blur">
            <div className="flex items-center gap-2 text-muted-foreground text-sm">
              <TrendingUp className="w-4 h-4" />
              Floor Price
            </div>
            <div className="text-2xl font-bold text-foreground">
              {collection.floor_price && collection.floor_price > 0 
                ? `${collection.floor_price.toFixed(3)} G`
                : "Not Listed"
              }
            </div>
          </Card>

          <Card className="p-6 space-y-2 bg-card/50 backdrop-blur">
            <div className="flex items-center gap-2 text-muted-foreground text-sm">
              <Users className="w-4 h-4" />
              Holders
            </div>
            <div className="text-2xl font-bold text-foreground">
              {collection.total_holders ?? 0}
            </div>
          </Card>

          <Card className="p-6 space-y-2 bg-card/50 backdrop-blur">
            <div className="flex items-center gap-2 text-muted-foreground text-sm">
              <Package className="w-4 h-4" />
              Total Supply
            </div>
            <div className="text-2xl font-bold text-foreground">
              {collection.total_supply ?? 0}
            </div>
          </Card>

          <Card className="p-6 space-y-2 bg-card/50 backdrop-blur">
            <div className="flex items-center gap-2 text-muted-foreground text-sm">
              <Eye className="w-4 h-4" />
              Listed
            </div>
            <div className="text-2xl font-bold text-foreground">
              {collection.listed_count ?? 0}
            </div>
          </Card>
        </div>

        {/* Listed NFTs Table */}
        <Card className="p-6 space-y-6 bg-card/50 backdrop-blur">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold text-foreground">Listed NFTs</h2>
            <span className="text-muted-foreground text-sm">
              {listedNFTs.length} {listedNFTs.length === 1 ? "item" : "items"}
            </span>
          </div>

          {listedNFTs.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              No NFTs currently listed for sale in this collection.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>NFT</TableHead>
                    <TableHead className="text-right">Token ID</TableHead>
                    <TableHead className="text-right">Price</TableHead>
                    <TableHead className="text-right">Seller</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {listedNFTs.map((nft) => (
                    <TableRow
                      key={`${nft.collection}-${nft.tokenId}`}
                      className="cursor-pointer hover:bg-accent/30"
                      onClick={() =>
                        navigate(`/nft/${nft.collection}/${nft.tokenId}`)
                      }
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <img
                            src={nft.metadata?.image || "/placeholder.svg"}
                            alt={nft.metadata?.name || `NFT #${nft.tokenId}`}
                            className="w-12 h-12 rounded-lg object-cover border border-border"
                          />
                          <div className="flex flex-col">
                            <span className="font-semibold text-foreground">
                              {nft.metadata?.name || `NFT #${nft.tokenId}`}
                            </span>
                            <span className="text-xs text-muted-foreground truncate max-w-[200px]">
                              {nft.metadata?.description || "No description"}
                            </span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-mono text-muted-foreground">
                        #{nft.tokenId.toString()}
                      </TableCell>
                      <TableCell className="text-right font-bold text-foreground">
                        {formatEther(nft.price)} G
                      </TableCell>
                      <TableCell className="text-right font-mono text-muted-foreground text-xs">
                        {nft.seller.slice(0, 6)}...{nft.seller.slice(-4)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/nft/${nft.collection}/${nft.tokenId}`);
                          }}
                        >
                          View
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </Card>
      </main>

      <Footer />
    </div>
  );
};

export default CollectionProfile;
