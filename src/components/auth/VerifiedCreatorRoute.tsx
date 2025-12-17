import { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useWallet } from "@/hooks/useWallet";
import { Card, CardContent } from "@/components/ui/card";
import { Shield, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

interface VerifiedCreatorRouteProps {
  children: ReactNode;
}

export function VerifiedCreatorRoute({ children }: VerifiedCreatorRouteProps) {
  const { user, isConnected, loading } = useWallet();

  // Show loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-48" />
          <div className="h-4 bg-muted rounded w-32" />
        </div>
      </div>
    );
  }

  // Redirect to home if not connected
  if (!isConnected) {
    return <Navigate to="/" replace />;
  }

  // Check deployment requirements: profile_completed AND galxe_passport_verified
  // Note: is_verified_creator requires a deployed collection, so we can't check that here (chicken-egg problem)
  const canDeploy = !!(user?.profile_completed && user?.galxe_passport_verified);

  // Show access denied if deployment requirements not met
  if (!canDeploy) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="max-w-md mx-auto">
          <CardContent className="p-6 text-center">
            <AlertTriangle className="w-12 h-12 mx-auto mb-4 text-yellow-500" />
            <h2 className="text-xl font-bold mb-2">Verification Required</h2>
            <p className="text-muted-foreground mb-4">
              You need to be a verified creator to access this feature. 
              Complete your creator verification to deploy contracts and create NFTs.
            </p>
            <div className="space-y-2">
              <Button 
                onClick={() => window.location.href = '/create'}
                className="w-full"
              >
                <Shield className="w-4 h-4 mr-2" />
                Get Verified
              </Button>
              <Button 
                variant="outline" 
                onClick={() => window.location.href = '/'}
                className="w-full"
              >
                Back to Marketplace
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Render children for users who meet deployment requirements
  return <>{children}</>;
}