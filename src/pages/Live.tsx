import { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { Navbar } from "@/components/layout/navbar";
import { LiveCollections } from "@/components/sections/live-collections";
import { LiveNFTMintingInterface } from "@/components/nft/LiveNFTMintingInterface";
import { LiveMintInterface } from "@/components/profile/LiveMintInterface";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowLeft, Shield } from "lucide-react";
import { useWallet } from "@/hooks/useWallet";

const Live = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const mintContract = searchParams.get("mint");
  const contractName = searchParams.get("name");
  const [showMinting, setShowMinting] = useState(false);
  const { user, isConnected } = useWallet();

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
    // Check if user is verified for metadata minting
    const canMintWithMetadata = isConnected && user?.is_verified_creator;

    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-8">
          <Button 
            variant="ghost" 
            onClick={handleBack}
            className="mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Live Minting
          </Button>
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Public Minting Interface - Available to Everyone */}
            <div>
              <h2 className="text-xl font-bold mb-4">Quick Mint (No Metadata)</h2>
              <p className="text-sm text-muted-foreground mb-4">
                Mint NFTs without custom metadata. Token URIs will be set later.
              </p>
              <LiveMintInterface />
            </div>

            {/* Create NFT Interface with Metadata - Verified Creators Only */}
            <div>
              <h2 className="text-xl font-bold mb-4">Create NFT with Metadata</h2>
              {canMintWithMetadata ? (
                <>
                  <p className="text-sm text-muted-foreground mb-4">
                    Upload images and set metadata before minting.
                  </p>
                  <LiveNFTMintingInterface 
                    collectionAddress={mintContract}
                    collectionName={contractName || "Collection"}
                  />
                </>
              ) : (
                <Card>
                  <CardContent className="p-6 text-center">
                    <Shield className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                    <h3 className="text-lg font-semibold mb-2">Verified Creators Only</h3>
                    <p className="text-sm text-muted-foreground mb-4">
                      Only verified creators can create NFTs with custom metadata and images.
                    </p>
                    <Button 
                      onClick={() => navigate('/create')}
                      variant="outline"
                    >
                      Become a Verified Creator
                    </Button>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <LiveCollections />
      <Footer />
    </div>
  );
};

export default Live;