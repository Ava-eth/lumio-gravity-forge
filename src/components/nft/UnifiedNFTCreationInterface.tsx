import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Rocket, Coins, Plus, Settings } from "lucide-react";
import { RealContractDeployment } from "@/components/contract/RealContractDeployment";
import { CollectionMintingInterface } from "@/components/nft/CollectionMintingInterface";
import { LiveNFTMintingInterface } from "@/components/nft/LiveNFTMintingInterface";
import { CollectionAdminPanel } from "@/components/profile/CollectionAdminPanel";
import { useUserContracts } from "@/hooks/useUserContracts";
import { useWallet } from "@/hooks/useWallet";
import { useUserData, useDeploymentRequirements } from "@/hooks/useUserData";

export const UnifiedNFTCreationInterface = () => {
  const { address, user } = useWallet();
  const { contracts, isLoading } = useUserContracts();
  const [activeTab, setActiveTab] = useState("deploy");
  const [selectedCollection, setSelectedCollection] = useState<string>("");

  // Use unified user data hook with auto-refresh
  const { data: userData } = useUserData(address);
  const { canDeploy, requirements } = useDeploymentRequirements(userData);

  if (!canDeploy) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <Rocket className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
          <h2 className="text-2xl font-bold mb-2">Complete Requirements to Create NFTs</h2>
          <p className="text-muted-foreground mb-4">
            You need to complete your profile and verify your Galxe Passport to create NFTs.
          </p>
          <div className="text-left max-w-sm mx-auto space-y-2 mt-4">
            <p className={requirements.profileComplete ? "text-green-500" : "text-muted-foreground"}>
              {requirements.profileComplete ? "✓" : "○"} Complete your profile
            </p>
            <p className={requirements.passportVerified ? "text-green-500" : "text-muted-foreground"}>
              {requirements.passportVerified ? "✓" : "○"} Verify your Galxe Passport
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Get the first collection if available
  const firstCollection = contracts?.[0];

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-8">
          <div className="animate-pulse space-y-4">
            <div className="h-8 bg-muted rounded w-1/2 mx-auto" />
            <div className="h-4 bg-muted rounded w-3/4 mx-auto" />
            <div className="h-32 bg-muted rounded" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Collection Overview */}
      {contracts && contracts.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Coins className="w-5 h-5" />
              Your Collections
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {contracts.map((contract) => (
                <Card
                  key={contract.contract_id}
                  className={`cursor-pointer transition-colors ${
                    selectedCollection === contract.contract_address ? "ring-2 ring-primary" : "hover:bg-muted/50"
                  }`}
                  onClick={() => setSelectedCollection(contract.contract_address)}
                >
                  <CardContent className="p-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <h3 className="font-semibold">{contract.contract_name}</h3>
                        <Badge variant="secondary">{contract.contract_symbol}</Badge>
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {contract.total_minted} / {contract.max_supply} minted
                      </div>
                      <div className="text-xs text-muted-foreground">Mint Price: {contract.mint_price} G</div>
                      {contract.is_verified && (
                        <Badge variant="default" className="text-xs">
                          Verified
                        </Badge>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {selectedCollection && (
              <div className="mt-4 p-4 bg-muted rounded-lg">
                <p className="text-sm text-muted-foreground">
                  Selected: {contracts.find((c) => c.contract_address === selectedCollection)?.contract_name}
                </p>
                <p className="text-xs text-muted-foreground">Address: {selectedCollection}</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Main Interface */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="deploy" className="flex items-center gap-2">
            <Rocket className="w-4 h-4" />
            Deploy Collection
          </TabsTrigger>
          <TabsTrigger value="mint" disabled={!selectedCollection} className="flex items-center gap-2">
            <Plus className="w-4 h-4" />
            Quick Mint
          </TabsTrigger>
          <TabsTrigger value="create" disabled={!selectedCollection} className="flex items-center gap-2">
            <Plus className="w-4 h-4" />
            Create NFT
          </TabsTrigger>
          <TabsTrigger value="manage" disabled={!selectedCollection} className="flex items-center gap-2">
            <Settings className="w-4 h-4" />
            Manage Collection
          </TabsTrigger>
          <TabsTrigger value="browse" className="flex items-center gap-2">
            <Coins className="w-4 h-4" />
            Browse Collections
          </TabsTrigger>
        </TabsList>

        <TabsContent value="deploy" className="space-y-6">
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-bold">Deploy New Collection</h2>
            <p className="text-muted-foreground">Create a new NFT collection with public minting capabilities</p>
          </div>
          <RealContractDeployment />
        </TabsContent>

        <TabsContent value="mint" className="space-y-6">
          {selectedCollection ? (
            <>
              <div className="text-center space-y-2">
                <h2 className="text-2xl font-bold">Quick Mint</h2>
                <p className="text-muted-foreground">Mint directly from your collection (bulk minting)</p>
              </div>
              <CollectionMintingInterface
                collectionAddress={selectedCollection}
                collectionName={contracts.find((c) => c.contract_address === selectedCollection)?.contract_name || ""}
                collectionSymbol={
                  contracts.find((c) => c.contract_address === selectedCollection)?.contract_symbol || ""
                }
              />
            </>
          ) : (
            <Card>
              <CardContent className="p-8 text-center">
                <h3 className="text-lg font-semibold mb-2">No Collection Selected</h3>
                <p className="text-muted-foreground mb-4">
                  Please select a collection from above to start quick minting
                </p>
                <Button onClick={() => setActiveTab("deploy")} variant="outline">
                  Deploy New Collection
                </Button>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="create" className="space-y-6">
          {selectedCollection ? (
            <>
              <div className="text-center space-y-2">
                <h2 className="text-2xl font-bold">Create NFT</h2>
                <p className="text-muted-foreground">Create individual NFTs with metadata and IPFS storage</p>
              </div>
              <LiveNFTMintingInterface
                collectionAddress={selectedCollection}
                collectionName={contracts.find((c) => c.contract_address === selectedCollection)?.contract_name || ""}
              />
            </>
          ) : (
            <Card>
              <CardContent className="p-8 text-center">
                <h3 className="text-lg font-semibold mb-2">No Collection Selected</h3>
                <p className="text-muted-foreground mb-4">Please select a collection from above to create NFTs</p>
                <Button onClick={() => setActiveTab("deploy")} variant="outline">
                  Deploy New Collection
                </Button>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="manage" className="space-y-6">
          {selectedCollection ? (
            <>
              <div className="text-center space-y-2">
                <h2 className="text-2xl font-bold">Manage Collection</h2>
                <p className="text-muted-foreground">Configure minting settings and withdraw funds</p>
              </div>
              <CollectionAdminPanel
                collectionAddress={selectedCollection}
                collectionName={contracts.find((c) => c.contract_address === selectedCollection)?.contract_name || ""}
              />
            </>
          ) : (
            <Card>
              <CardContent className="p-8 text-center">
                <h3 className="text-lg font-semibold mb-2">No Collection Selected</h3>
                <p className="text-muted-foreground">Please select a collection from above to manage its settings</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="browse" className="space-y-6">
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-bold">Browse All Collections</h2>
            <p className="text-muted-foreground">Explore and mint from other collections</p>
          </div>

          <Card>
            <CardContent className="p-8 text-center">
              <h3 className="text-lg font-semibold mb-2">Coming Soon</h3>
              <p className="text-muted-foreground">
                Collection browsing and marketplace features will be available soon
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Quick Actions */}
      {contracts && contracts.length === 0 && (
        <Card className="border-2 border-dashed">
          <CardContent className="p-8 text-center">
            <Rocket className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-semibold mb-2">Get Started</h3>
            <p className="text-muted-foreground mb-4">
              Deploy your first NFT collection to start creating and selling NFTs
            </p>
            <Button onClick={() => setActiveTab("deploy")}>Deploy Your First Collection</Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
