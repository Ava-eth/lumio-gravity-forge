import { useState, useEffect } from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { CreatorVerification } from "@/components/sections/creator-verification";
import { CreationTypeSelector } from "@/components/creators/CreationTypeSelector";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Shield, Plus, Zap } from "lucide-react";
import { useWallet } from "@/hooks/useWallet";
import { useCreatorVerification } from "@/hooks/useCreatorVerification";
import { useUserData, useDeploymentRequirements } from "@/hooks/useUserData";

const Create = () => {
  const { user, isConnected, address } = useWallet();
  const { getVerificationStatus } = useCreatorVerification();
  const [verificationStatus, setVerificationStatus] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Use unified user data hook with auto-refresh
  const { data: userData } = useUserData(address);
  const { canDeploy: canDeployVerified } = useDeploymentRequirements(userData);

  // Check session bypass flag (set from VerifiedCreatorRoute "Continue Without Verification")
  const [bypassed, setBypassed] = useState(false);
  useEffect(() => {
    if (!address) {
      setBypassed(false);
      return;
    }
    const check = () =>
      setBypassed(
        sessionStorage.getItem(`lumio_deploy_unverified_bypass:${address.toLowerCase()}`) === "1"
      );
    check();
    window.addEventListener("storage", check);
    return () => window.removeEventListener("storage", check);
  }, [address]);

  const canDeploy = canDeployVerified || bypassed;

  // Scroll to top when component mounts
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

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
      <div className="min-h-screen bg-background flex flex-col">
        <Navbar />
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-16 flex-1">
          <Card className="max-w-2xl mx-auto">
            <CardContent className="p-6 sm:p-8 text-center">
              <Shield className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <h2 className="text-xl sm:text-2xl font-bold mb-2">Connect Your Wallet</h2>
              <p className="text-sm sm:text-base text-muted-foreground">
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
      <div className="min-h-screen bg-background flex flex-col">
        <Navbar />
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-16 flex-1">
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

  // Use unified deployment requirements check
  if (canDeploy) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Navbar />
         <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-16 flex-1">
           <CreationTypeSelector />
         </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-16 flex-1">
        <div className="text-center mb-8">
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-4">
            Become a{" "}
            <span className="bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
              Verified Creator
            </span>
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground max-w-2xl mx-auto px-4">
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