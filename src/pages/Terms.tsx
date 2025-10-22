import { useEffect, useState } from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { useAccount } from "wagmi";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const GALXE_CONTRACT = "0xE84050261CB0A35982Ea0f6F3D9DFF4b8ED3C012";
const BNB_CHAIN_ID = 56;
const API_KEY = "TCF66SG1F89A2P82H5YHE1IVY12HTKFBG9"; // <-- Replace with any Etherscan-like API key (ok for testing)

const Terms = () => {
  const { address } = useAccount();
  const [verificationStatus, setVerificationStatus] = useState<"not_connected" | "checking" | "success" | "failed">(
    "not_connected",
  );

  useEffect(() => {
    const verifyContractViaAPI = async () => {
      if (!address) {
        setVerificationStatus("not_connected");
        return;
      }

      try {
        setVerificationStatus("checking");

        // 👇 Etherscan V2 API call (using your provided example)
        const response = await fetch(
          `https://api.etherscan.io/v2/api?chainid=${BNB_CHAIN_ID}&module=account&action=tokennfttx&address=${address}&contractaddress=${GALXE_CONTRACT}&page=1&offset=1&sort=desc&apikey=${API_KEY}`,
        );

        const data = await response.json();

        if (data.status === "1" && data.result && data.result.length > 0) {
          // ✅ Wallet has interacted with the contract
          setVerificationStatus("success");
        } else {
          // ❌ No transaction found with contract
          setVerificationStatus("failed");
        }
      } catch (error) {
        console.error("Verification error:", error);
        setVerificationStatus("failed");
      }
    };

    verifyContractViaAPI();
  }, [address]);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* ✅ Verification Banner */}
      <div className="w-full bg-gradient-to-r from-blue-600 to-indigo-700 py-24 text-white text-center font-semibold shadow-md">
        {verificationStatus === "not_connected" && <p>🔌 Connect your wallet to verify your Galxe Passport.</p>}
        {verificationStatus === "checking" && <p>⏳ Verifying wallet on BNB Smart Chain...</p>}
        {verificationStatus === "success" && (
          <p className="text-green-200">✅ Verification successful — Galxe Passport contract detected!</p>
        )}
        {verificationStatus === "failed" && (
          <p className="text-red-200">⚠️ No contract interaction detected. Please apply for a Galxe Passport.</p>
        )}
      </div>

      <main className="container mx-auto px-4 py-12">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-4xl md:text-5xl font-bold mb-4 text-center">Terms of Service</h1>
          <p className="text-muted-foreground text-center mb-8">Last updated: {new Date().toLocaleDateString()}</p>

          {/* Example content */}
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>1. Acceptance of Terms</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                By connecting your wallet and using Lumio services, you agree to our Terms of Service and on-chain
                verification process.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>2. Creator Verification</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                Verification ensures your wallet has ownership or valid interaction with the Galxe Passport contract on
                the BNB chain.
              </p>
            </CardContent>
          </Card>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default Terms;
