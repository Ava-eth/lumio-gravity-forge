import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckCircle, XCircle, Loader2 } from "lucide-react";
import { useAccount } from "wagmi"; // Make sure wagmi is installed

export default function VerificationPanel() {
  const { address } = useAccount();
  const [galxeStatus, setGalxeStatus] = useState<"checking" | "verified" | "unverified" | "not_connected">(
    "not_connected",
  );

  // Simulated Galxe Passport verification (replace with real API)
  const verifyGalxePassport = async (walletAddress: string) => {
    if (!walletAddress) return;
    try {
      setGalxeStatus("checking");
      // Simulate async verification delay
      await new Promise((resolve) => setTimeout(resolve, 1500));

      // ✅ Replace this mock logic with your actual verification call
      const isVerified = Math.random() > 0.5; // temporary random result for testing

      setGalxeStatus(isVerified ? "verified" : "unverified");
    } catch (err) {
      setGalxeStatus("unverified");
    }
  };

  // Auto-check when wallet connects
  useEffect(() => {
    let timeout: NodeJS.Timeout;
    if (address) {
      timeout = setTimeout(() => verifyGalxePassport(address), 800);
    } else {
      setGalxeStatus("not_connected");
    }
    return () => clearTimeout(timeout);
  }, [address]);

  // Requirements
  const requirements = [
    { title: "A username", met: false },
    { title: "Add a profile picture and banner image", met: false },
    {
      title: "Verify your Galxe Passport",
      met: galxeStatus === "verified",
    },
    {
      title: "Own a high volume collection",
      met: false,
      sub: ["Own at least one collection with at minimum 50,000 G (or equivalent) of secondary volume sold"],
    },
  ];

  return (
    <div className="space-y-6 w-full max-w-4xl mx-auto">
      <Card className="border border-border/50">
        <CardHeader>
          <CardTitle className="text-xl font-semibold">Verification</CardTitle>
        </CardHeader>

        <CardContent className="space-y-5">
          <p className="text-sm text-muted-foreground">
            A verified account has a badge that appears next to the account name. Below are the minimum requirements to
            apply for verification and badging. Approval is not guaranteed.
          </p>

          <p className="text-sm text-muted-foreground">
            Applying for account verification will also send any eligible collections for badge review. Creators don't
            need to separately apply for account verification and collection badging. To be eligible to apply, your
            account must meet the following requirements.
          </p>

          {/* Requirements Table */}
          <div className="border rounded-lg divide-y divide-border/50">
            {requirements.map((req, i) => (
              <div key={i} className="flex justify-between items-start p-4">
                <div>
                  <h3 className="font-medium">{req.title}</h3>
                  {req.sub && (
                    <ul className="text-xs text-muted-foreground mt-1 list-disc ml-4 space-y-1">
                      {req.sub.map((s, j) => (
                        <li key={j}>{s}</li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {req.met ? (
                    <>
                      <CheckCircle className="w-4 h-4 text-green-500" />
                      <Badge variant="secondary" className="bg-green-500/10 text-green-600 border-green-500/20">
                        MET
                      </Badge>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-4 h-4 text-red-500" />
                      <Badge variant="outline" className="text-muted-foreground">
                        NOT MET
                      </Badge>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-3">
            <Button
              onClick={() => (address ? verifyGalxePassport(address) : alert("Connect your wallet first"))}
              disabled={galxeStatus === "checking"}
            >
              {galxeStatus === "checking" ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Checking...
                </>
              ) : (
                "Recheck Verification"
              )}
            </Button>

            <Button variant="outline" onClick={() => (window.location.href = "/apply-verification")}>
              Apply for Verification
            </Button>
          </div>

          {/* Status Display */}
          <div className="pt-2 text-xs text-muted-foreground">
            {galxeStatus === "verified" && "✅ Galxe Passport verified."}
            {galxeStatus === "unverified" && "❌ Not verified. Please check again or complete your Galxe Passport."}
            {galxeStatus === "not_connected" && "🔌 Connect your wallet to check verification."}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
