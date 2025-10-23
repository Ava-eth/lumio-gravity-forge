import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckCircle, XCircle, Loader2 } from "lucide-react";
import { useAccount } from "wagmi";

const GALXE_CONTRACT = "0xE84050261CB0A35982Ea0f6F3D9DFF4b8ED3C012"; // Galxe Passport (BNB)
const BNB_CHAIN_ID = 56;
const ETHERSCAN_API_KEY = "TCF66SG1F89A2P82H5YHE1IVY12HTKFBG9";

export default function VerificationPanel() {
  const { address } = useAccount();

  const [galxeStatus, setGalxeStatus] = useState<"not_connected" | "checking" | "success" | "failed">("not_connected");

  // ✅ Galxe Passport verification using ethv2 API
  const verifyGalxePassport = async (walletAddress: string) => {
    if (!walletAddress) return;
    setGalxeStatus("checking");

    try {
      const response = await fetch(
        `https://api.etherscan.io/v2/api?chainid=${BNB_CHAIN_ID}&module=account&action=tokennfttx&address=${walletAddress}&contractaddress=${GALXE_CONTRACT}&page=1&offset=1&sort=desc&apikey=${ETHERSCAN_API_KEY}`,
      );
      const data = await response.json();

      if (data.status === "1" && data.result && data.result.length > 0) {
        const latestTx = data.result[0];
        const owns = latestTx.to?.toLowerCase() === walletAddress.toLowerCase();
        setGalxeStatus(owns ? "success" : "failed");
      } else {
        setGalxeStatus("failed");
      }
    } catch (error) {
      console.error("Galxe verification error:", error);
      setGalxeStatus("failed");
    }
  };

  // Auto verify on wallet connect
  useEffect(() => {
    if (address) {
      verifyGalxePassport(address);
    } else {
      setGalxeStatus("not_connected");
    }
  }, [address]);

  const requirements = [
    { title: "A username", met: false },
    { title: "Add a profile picture and banner image", met: false },
    {
      title: "Verify your Galxe Passport",
      met: galxeStatus === "success",
      note:
        galxeStatus === "checking"
          ? "Checking wallet on BNB Smart Chain..."
          : galxeStatus === "failed"
            ? "No Galxe Passport found"
            : galxeStatus === "not_connected"
              ? "Connect your wallet to check"
              : "Verified successfully",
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

          {/* Requirements Display */}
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
                  {req.note && <p className="text-xs text-muted-foreground mt-1">{req.note}</p>}
                </div>

                <div className="flex items-center gap-2">
                  {req.met ? (
                    <>
                      <CheckCircle className="w-4 h-4 text-green-500" />
                      <Badge variant="secondary" className="bg-green-500/10 text-green-600 border-green-500/20">
                        MET
                      </Badge>
                    </>
                  ) : galxeStatus === "checking" && req.title === "Verify your Galxe Passport" ? (
                    <>
                      <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />
                      <Badge variant="outline" className="text-blue-500 border-blue-500/30">
                        Checking...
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

          {/* Manual Verify Button */}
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
        </CardContent>
      </Card>
    </div>
  );
}
