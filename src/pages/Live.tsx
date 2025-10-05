import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Navbar } from "@/components/layout/navbar";
import { LiveCollections } from "@/components/sections/live-collections";
import { LiveNFTMintingInterface } from "@/components/nft/LiveNFTMintingInterface";
import { LiveMintInterface } from "@/components/profile/LiveMintInterface";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";

const Live = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const mintContract = searchParams.get("mint");
  const contractName = searchParams.get("name");
  const [showMinting, setShowMinting] = useState(false);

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
            {/* Public Minting Interface */}
            <div>
              <h2 className="text-xl font-bold mb-4">Quick Mint (No Metadata)</h2>
              <p className="text-sm text-muted-foreground mb-4">
                Mint NFTs without custom metadata. Token URIs will be set later.
              </p>
              <LiveMintInterface />
            </div>

            {/* Create NFT Interface with Metadata */}
            <div>
              <h2 className="text-xl font-bold mb-4">Create NFT with Metadata</h2>
              <p className="text-sm text-muted-foreground mb-4">
                Upload images and set metadata before minting.
              </p>
              <LiveNFTMintingInterface 
                collectionAddress={mintContract}
                collectionName={contractName || "Collection"}
              />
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