import { useState } from "react";
import { useAccount } from "wagmi";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Wallet, ListOrdered, Store } from "lucide-react";
import { WalletNFTsSection } from "@/components/marketplace/WalletNFTsSection";
import { ActiveListingsSection } from "@/components/marketplace/ActiveListingsSection";
import { AllMarketItemsSection } from "@/components/marketplace/AllMarketItemsSection";
import { IndexerProgress } from "@/components/marketplace/IndexerProgress";
import { WalletScanButton } from "@/components/marketplace/WalletScanButton";

export default function OpenMarketTest() {
  const { address, isConnected } = useAccount();
  const [activeTab, setActiveTab] = useState("wallet");

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      
      <main className="flex-1 container mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-4xl font-bold bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
              Open Market Test
            </h1>
            <Badge variant="outline" className="font-mono text-xs">
              0x1548...bCA1
            </Badge>
          </div>
          <p className="text-muted-foreground">
            Testing Open Market Contract - Fetching all NFTs from Gravity Chain (not just Lumio-created ones)
          </p>
          
          {!isConnected && (
            <div className="mt-4 p-4 border border-yellow-500/20 bg-yellow-500/5 rounded-lg">
              <p className="text-sm text-yellow-600 dark:text-yellow-400">
                ⚠️ Please connect your wallet to test the Open Market functionality
              </p>
            </div>
          )}
        </div>

        {/* Indexer Progress */}
        <div className="mb-6">
          <IndexerProgress />
        </div>

        {/* Wallet Scan Button */}
        <div className="mb-6">
          <WalletScanButton />
        </div>

        {/* Main Content */}
        <Card className="border-lumio-primary/20">
          <CardHeader>
            <CardTitle>Test Sections</CardTitle>
            <CardDescription>
              Three testing modes to verify cross-platform NFT fetching on Gravity Chain
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="wallet" className="flex items-center gap-2">
                  <Wallet className="w-4 h-4" />
                  <span className="hidden sm:inline">Wallet NFTs</span>
                  <span className="sm:hidden">Wallet</span>
                </TabsTrigger>
                <TabsTrigger value="listings" className="flex items-center gap-2">
                  <ListOrdered className="w-4 h-4" />
                  <span className="hidden sm:inline">Active Listings</span>
                  <span className="sm:hidden">Listings</span>
                </TabsTrigger>
                <TabsTrigger value="marketplace" className="flex items-center gap-2">
                  <Store className="w-4 h-4" />
                  <span className="hidden sm:inline">All Market Items</span>
                  <span className="sm:hidden">Market</span>
                </TabsTrigger>
              </TabsList>

              {/* Section 1: Wallet NFTs */}
              <TabsContent value="wallet" className="mt-6">
                <WalletNFTsSection address={address} isConnected={isConnected} />
              </TabsContent>

              {/* Section 2: Active Listings */}
              <TabsContent value="listings" className="mt-6">
                <ActiveListingsSection />
              </TabsContent>

              {/* Section 3: All Marketplace Items */}
              <TabsContent value="marketplace" className="mt-6">
                <AllMarketItemsSection />
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* Info Box */}
        <Card className="mt-6 border-blue-500/20 bg-blue-500/5">
          <CardHeader>
            <CardTitle className="text-lg">📋 Testing Checklist</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex items-start gap-2">
              <Badge variant="outline" className="mt-0.5">1</Badge>
              <p><strong>Wallet NFTs:</strong> Should show ALL ERC721/ERC1155 tokens from any Gravity project (not just Lumio)</p>
            </div>
            <div className="flex items-start gap-2">
              <Badge variant="outline" className="mt-0.5">2</Badge>
              <p><strong>Active Listings:</strong> Shows NFTs currently listed on Open Market contract</p>
            </div>
            <div className="flex items-start gap-2">
              <Badge variant="outline" className="mt-0.5">3</Badge>
              <p><strong>All Market Items:</strong> Historical view of all marketplace activity (sold, active, expired)</p>
            </div>
          </CardContent>
        </Card>
      </main>

      <Footer />
    </div>
  );
}
