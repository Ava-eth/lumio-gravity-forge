import { useState, useEffect } from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { CreatorVerification } from "@/components/sections/creator-verification";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Shield, Plus } from "lucide-react";
import { useWallet } from "@/hooks/useWallet";
import { useCreatorVerification } from "@/hooks/useCreatorVerification";

const Create = () => {
  const { user, isConnected } = useWallet();
  const { getVerificationStatus } = useCreatorVerification();
  const [verificationStatus, setVerificationStatus] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isConnected && user) {
      checkVerificationStatus();
    } else {
      setLoading(false);
    }
  }, [isConnected, user]);

  const checkVerificationStatus = async () => {
    setLoading(true);
    const status = await getVerificationStatus();
    setVerificationStatus(status);
    setLoading(false);
  };

  if (!isConnected) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-16">
          <Card className="max-w-2xl mx-auto">
            <CardContent className="p-8 text-center">
              <Shield className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <h2 className="text-2xl font-bold mb-2">Connect Your Wallet</h2>
              <p className="text-muted-foreground">
                Please connect your wallet to access creator features.
              </p>
            </CardContent>
          </Card>
        </div>
        <Footer />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-16">
          <div className="max-w-2xl mx-auto">
            <div className="animate-pulse space-y-4">
              <div className="h-8 bg-muted rounded w-1/2 mx-auto" />
              <div className="h-4 bg-muted rounded w-3/4 mx-auto" />
              <div className="h-32 bg-muted rounded" />
            </div>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  if (verificationStatus?.isVerifiedCreator) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-16">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-8">
              <h1 className="text-4xl font-bold mb-4">
                Create{" "}
                <span className="bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
                  NFTs
                </span>
              </h1>
              <p className="text-muted-foreground">
                Welcome, verified creator! Start creating amazing NFTs and collections.
              </p>
            </div>

            {/* Create NFT Form will go here */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Plus className="w-5 h-5" />
                  Create New NFT
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-center py-12 text-muted-foreground">
                  NFT creation form coming soon...
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="container mx-auto px-4 py-16">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold mb-4">
            Become a{" "}
            <span className="bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
              Verified Creator
            </span>
          </h1>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            To create NFTs and collections on LUMIO, you need to complete your profile and verify your Galxe passport. 
            This ensures quality and authenticity on our platform.
          </p>
        </div>

        {!verificationStatus?.isVerifiedCreator && (
          <Alert className="max-w-2xl mx-auto mb-8">
            <Shield className="h-4 w-4" />
            <AlertDescription>
              <strong>Creator verification required:</strong> Complete the steps below to start creating NFTs and collections.
            </AlertDescription>
          </Alert>
        )}

        <CreatorVerification />
      </div>
      <Footer />
    </div>
  );
};

export default Create;