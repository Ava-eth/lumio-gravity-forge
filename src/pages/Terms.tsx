import { useEffect, useState } from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { useAccount } from "wagmi";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const GALXE_CONTRACT = "0xE84050261CB0A35982Ea0f6F3D9DFF4b8ED3C012";
const BNB_CHAIN_ID = 56;
const API_KEY = "TCF66SG1F89A2P82H5YHE1IVY12HTKFBG9"; // replace with your API key

const Terms = () => {
  const { address } = useAccount();
  const [verificationStatus, setVerificationStatus] = useState<"not_connected" | "checking" | "success" | "failed">(
    "not_connected",
  );
  const [externalAddress, setExternalAddress] = useState("");

  const verifyAddress = async (walletAddress: string) => {
    if (!walletAddress) return;

    try {
      setVerificationStatus("checking");

      const response = await fetch(
        `https://api.etherscan.io/v2/api?chainid=${BNB_CHAIN_ID}&module=account&action=tokennfttx&address=${walletAddress}&contractaddress=${GALXE_CONTRACT}&page=1&offset=1&sort=desc&apikey=${API_KEY}`,
      );

      const data = await response.json();

      if (data.status === "1" && data.result && data.result.length > 0) {
        setVerificationStatus("success");
      } else {
        setVerificationStatus("failed");
      }
    } catch (error) {
      console.error("Verification error:", error);
      setVerificationStatus("failed");
    }
  };

  useEffect(() => {
    if (address) {
      verifyAddress(address);
    } else {
      setVerificationStatus("not_connected");
    }
  }, [address]);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* ✅ Verification Panel */}
      <section className="w-full bg-gradient-to-r from-blue-600 to-indigo-700 py-16 px-6 text-white text-center font-semibold shadow-md">
        <div className="max-w-2xl mx-auto space-y-6">
          <h2 className="text-2xl font-bold">Galxe Passport Verification</h2>

          {verificationStatus === "not_connected" && <p>🔌 Connect your wallet to verify your Galxe Passport.</p>}
          {verificationStatus === "checking" && <p>⏳ Verifying wallet on BNB Smart Chain...</p>}
          {verificationStatus === "success" && (
            <p className="text-green-200">✅ Verification successful — Galxe Passport contract detected!</p>
          )}
          {verificationStatus === "failed" && (
            <p className="text-red-200">⚠️ No contract interaction detected. Please apply for a Galxe Passport.</p>
          )}

          {/* External Address Verification */}
          <div className="flex flex-col sm:flex-row gap-3 justify-center items-center mt-6">
            <Input
              placeholder="Enter wallet address to verify"
              value={externalAddress}
              onChange={(e) => setExternalAddress(e.target.value)}
              className="max-w-md bg-white text-black placeholder-gray-500"
            />
            <Button
              onClick={() => verifyAddress(externalAddress)}
              className="bg-gradient-to-r from-lumio-primary to-lumio-secondary text-white px-6 py-2"
            >
              Verify Wallet
            </Button>
          </div>
        </div>
      </section>

      {/* Terms Content */}
      <main className="container mx-auto px-4 py-12">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-4xl md:text-5xl font-bold mb-4 text-center">Terms of Service</h1>
          <p className="text-muted-foreground text-center mb-8">Last updated: {new Date().toLocaleDateString()}</p>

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
