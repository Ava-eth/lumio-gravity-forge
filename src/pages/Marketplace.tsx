import { useState } from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { NFTMarketplaceCard } from "@/components/ui/nft-marketplace-card";
import { AuctionCard } from "@/components/ui/auction-card";
import { Button } from "@/components/ui/button";
import { RefreshCw, ShoppingCart, Gavel } from "lucide-react";
import { useMarketplace } from "@/hooks/useMarketplace";
import { useWallet } from "@/hooks/useWallet";

const Marketplace = () => {
  const { 
    marketItems, 
    activeAuctions, 
    refetchMarketItems, 
    refetchAuctions,
    isPending 
  } = useMarketplace();
  const { isConnected } = useWallet();

  const handleRefresh = () => {
    refetchMarketItems();
    refetchAuctions();
  };

  if (!isConnected) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-16">
          <Card className="max-w-2xl mx-auto">
            <CardContent className="p-8 text-center">
              <ShoppingCart className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <h2 className="text-2xl font-bold mb-2">Connect Your Wallet</h2>
              <p className="text-muted-foreground">
                Please connect your wallet to access the marketplace.
              </p>
            </CardContent>
          </Card>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      <div className="container mx-auto px-4 py-16">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-4xl font-bold mb-4">
              NFT{" "}
              <span className="bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
                Marketplace
              </span>
            </h1>
            <p className="text-muted-foreground">
              Discover, buy, and bid on unique NFTs from verified creators.
            </p>
          </div>
          
          <Button onClick={handleRefresh} variant="outline" disabled={isPending}>
            <RefreshCw className={`w-4 h-4 mr-2 ${isPending ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>

        <Tabs defaultValue="marketplace" className="space-y-6">
          <TabsList className="grid w-full grid-cols-2 max-w-md">
            <TabsTrigger value="marketplace" className="flex items-center gap-2">
              <ShoppingCart className="w-4 h-4" />
              Marketplace
            </TabsTrigger>
            <TabsTrigger value="auctions" className="flex items-center gap-2">
              <Gavel className="w-4 h-4" />
              Auctions
            </TabsTrigger>
          </TabsList>

          <TabsContent value="marketplace" className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-semibold">Available NFTs</h2>
              <span className="text-muted-foreground">
                {marketItems?.length || 0} items available
              </span>
            </div>

            {marketItems && marketItems.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {marketItems.map((item) => (
                  <NFTMarketplaceCard key={item.tokenId.toString()} item={item} />
                ))}
              </div>
            ) : (
              <Card>
                <CardContent className="p-12 text-center">
                  <ShoppingCart className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                  <h3 className="text-lg font-semibold mb-2">No NFTs Available</h3>
                  <p className="text-muted-foreground">
                    There are currently no NFTs for sale. Check back later or create your own!
                  </p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="auctions" className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-semibold">Active Auctions</h2>
              <span className="text-muted-foreground">
                {activeAuctions?.length || 0} active auctions
              </span>
            </div>

            {activeAuctions && activeAuctions.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {activeAuctions.map((auction) => (
                  <AuctionCard key={auction.auctionId.toString()} auction={auction} />
                ))}
              </div>
            ) : (
              <Card>
                <CardContent className="p-12 text-center">
                  <Gavel className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                  <h3 className="text-lg font-semibold mb-2">No Active Auctions</h3>
                  <p className="text-muted-foreground">
                    There are currently no active auctions. Check back later or start your own auction!
                  </p>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>

      <Footer />
    </div>
  );
};

export default Marketplace;