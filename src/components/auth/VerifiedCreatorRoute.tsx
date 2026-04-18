import { ReactNode, useState, useEffect } from "react";
import { Navigate } from "react-router-dom";
import { useWallet } from "@/hooks/useWallet";
import { Card, CardContent } from "@/components/ui/card";
import { Shield, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

interface VerifiedCreatorRouteProps {
  children: ReactNode;
}

const BYPASS_KEY = "lumio_deploy_unverified_bypass";

export function VerifiedCreatorRoute({ children }: VerifiedCreatorRouteProps) {
  const { user, isConnected, loading, address } = useWallet();
  const [bypassed, setBypassed] = useState(false);

  // Per-wallet bypass flag (session-scoped)
  useEffect(() => {
    if (!address) {
      setBypassed(false);
      return;
    }
    setBypassed(
      sessionStorage.getItem(`${BYPASS_KEY}:${address.toLowerCase()}`) === "1"
    );
  }, [address]);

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

  if (!isConnected) {
    return <Navigate to="/" replace />;
  }

  const canDeploy = !!(
    user?.profile_completed && user?.galxe_passport_verified
  );

  if (!canDeploy && !bypassed) {
    const handleContinueUnverified = () => {
      if (!address) return;
      const ok = window.confirm(
        "Heads up: collections you deploy without Galxe Passport verification will NOT be marked as verified on Lumio. Verified collections get better visibility, badges, and buyer trust.\n\nContinue anyway?"
      );
      if (!ok) return;
      sessionStorage.setItem(
        `${BYPASS_KEY}:${address.toLowerCase()}`,
        "1"
      );
      setBypassed(true);
    };

    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="max-w-md mx-auto">
          <CardContent className="p-6 text-center">
            <AlertTriangle className="w-12 h-12 mx-auto mb-4 text-yellow-500" />
            <h2 className="text-xl font-bold mb-2">Verification Recommended</h2>
            <p className="text-muted-foreground mb-2">
              Verified creators (Galxe Passport + completed profile) get a
              verified badge, better discovery placement, and more buyer trust.
            </p>
            <p className="text-xs text-muted-foreground mb-4">
              You can still deploy without verification — your collection just
              won't be marked as verified on Lumio.
            </p>
            <div className="space-y-2">
              <Button
                onClick={() => (window.location.href = "/create")}
                className="w-full"
              >
                <Shield className="w-4 h-4 mr-2" />
                Get Verified
              </Button>
              <Button
                variant="outline"
                onClick={handleContinueUnverified}
                className="w-full"
              >
                Continue Without Verification
              </Button>
              <Button
                variant="ghost"
                onClick={() => (window.location.href = "/")}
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

  return <>{children}</>;
}
