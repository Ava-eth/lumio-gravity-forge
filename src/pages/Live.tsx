import { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { Navbar } from "@/components/layout/navbar";
import { LiveCollections } from "@/components/sections/live-collections";
import { PublicCollectionMintInterface } from "@/components/nft/PublicCollectionMintInterface";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Globe, Users } from "lucide-react";
import { useWallet } from "@/hooks/useWallet";
import { usePublicLiveContracts } from "@/hooks/usePublicLiveContracts";

const Live = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const mintContract = searchParams.get("mint");
  const contractName = searchParams.get("name");
  const [showMinting, setShowMinting] = useState(false);
  const { user, isConnected } = useWallet();
  const { publicContracts, loading } = usePublicLiveContracts();

  useEffect(() => {
    if (mintContract) {
      setShowMinting(true);
    }
  }, [mintContract]);

  const handleBack = () => {
    setShowMinting(false);
    setSearchParams({});
  };

  if (showMinting && mintContract) {
    // Find the contract details from publicContracts
    const selectedContract = publicContracts.find(
      c => c.contract_address.toLowerCase() === mintContract.toLowerCase()
    );

    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-8">
          <Button 
            variant="ghost" 
            onClick={handleBack}
            className="mb-6"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Live Collections
          </Button>

          {/* Collection Info Header */}
          {selectedContract && (
            <Card className="mb-8 border-primary/20 bg-gradient-to-br from-primary/5 to-background">
              <CardContent className="p-8">
                <div className="flex flex-col md:flex-row items-start justify-between gap-6">
                  <div className="flex-1 space-y-4">
                    <div className="flex items-center gap-3 flex-wrap">
                      <h1 className="text-4xl font-bold">{selectedContract.contract_name}</h1>
                      {selectedContract.is_verified && (
                        <Badge variant="default" className="text-sm">✓ Verified Creator</Badge>
                      )}
                      <Badge className="bg-green-500 text-white text-sm">
                        <Globe className="w-3 h-3 mr-1" />
                        Live Public Minting
                      </Badge>
                    </div>
                    
                    <div className="flex items-center gap-2">
                      {selectedContract.creator_avatar && (
                        <img
                          src={selectedContract.creator_avatar}
                          alt={selectedContract.creator_name}
                          className="w-8 h-8 rounded-full border-2 border-primary"
                        />
                      )}
                      <div>
                        <p className="text-xs text-muted-foreground">Created by</p>
                        <p className="text-sm font-medium">
                          {selectedContract.creator_name || selectedContract.creator_wallet.slice(0, 6) + '...'}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-6 pt-4">
                      <div className="space-y-1">
                        <p className="text-xs text-muted-foreground uppercase tracking-wide">Mint Price</p>
                        <p className="text-3xl font-bold text-primary">
                          {selectedContract.mint_price} G
                        </p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs text-muted-foreground uppercase tracking-wide">Progress</p>
                        <p className="text-3xl font-bold">
                          {selectedContract.total_minted}<span className="text-lg text-muted-foreground">/{selectedContract.max_supply}</span>
                        </p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs text-muted-foreground uppercase tracking-wide">Symbol</p>
                        <Badge variant="outline" className="text-xl font-mono px-3 py-1">
                          {selectedContract.contract_symbol}
                        </Badge>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
          
          <div className="max-w-2xl mx-auto">
            <PublicCollectionMintInterface 
              collectionAddress={mintContract}
              collectionName={contractName || selectedContract?.contract_name || "Collection"}
              collectionSymbol={selectedContract?.contract_symbol || "NFT"}
              description="Mint NFTs directly from this public collection. Metadata is managed by the creator."
            />
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      {/* Public Live Contracts Section */}
      <section className="py-16 bg-background">
        <div className="container mx-auto px-4">
          <div className="flex items-center gap-3 mb-8">
            <Globe className="w-6 h-6 text-primary" />
            <h2 className="text-3xl font-bold">Public Live Minting</h2>
            <Badge variant="secondary" className="bg-primary/20">
              {publicContracts.length} Public
            </Badge>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((i) => (
                <Card key={i} className="animate-pulse">
                  <div className="aspect-square bg-muted rounded-t-lg" />
                  <CardContent className="p-4">
                    <div className="h-4 bg-muted rounded mb-2" />
                    <div className="h-3 bg-muted rounded w-2/3" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : publicContracts.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Globe className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="text-lg font-semibold mb-2">No Public Contracts</h3>
                <p className="text-muted-foreground">
                  No contracts are currently available for public minting
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {publicContracts.map((contract) => (
                <Card key={contract.contract_id} className="group overflow-hidden hover:shadow-lg transition-all">
                  <div className="relative aspect-square bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center">
                    <div className="text-center p-6">
                      <h3 className="text-2xl font-bold mb-2">{contract.contract_name}</h3>
                      <Badge variant="secondary" className="text-sm">
                        {contract.contract_symbol}
                      </Badge>
                    </div>
                    <div className="absolute top-3 left-3">
                      <Badge className="bg-green-500 text-white">
                        <Globe className="w-3 h-3 mr-1" />
                        Public
                      </Badge>
                    </div>
                    {contract.is_verified && (
                      <div className="absolute top-3 right-3">
                        <Badge variant="default">Verified</Badge>
                      </div>
                    )}
                  </div>
                  
                  <CardContent className="p-4">
                    <div className="flex items-center gap-2 mb-3">
                      {contract.creator_avatar ? (
                        <img
                          src={contract.creator_avatar}
                          alt={contract.creator_name}
                          className="w-6 h-6 rounded-full"
                        />
                      ) : (
                        <div className="w-6 h-6 rounded-full bg-primary/20" />
                      )}
                      <span className="text-sm text-muted-foreground">
                        by {contract.creator_name || contract.creator_wallet.slice(0, 6) + '...'}
                      </span>
                    </div>
                    
                    <div className="space-y-2 mb-4">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Minted:</span>
                        <span className="font-medium">{contract.total_minted} / {contract.max_supply}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Price:</span>
                        <Badge variant="outline" className="font-mono">
                          {contract.mint_price} G
                        </Badge>
                      </div>
                    </div>
                    
                    <Button 
                      className="w-full"
                      onClick={() => {
                        setSearchParams({ mint: contract.contract_address, name: contract.contract_name });
                        setShowMinting(true);
                      }}
                    >
                      <Users className="w-4 h-4 mr-2" />
                      Mint Now
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </section>

      <LiveCollections />
      <Footer />
    </div>
  );
};

export default Live;