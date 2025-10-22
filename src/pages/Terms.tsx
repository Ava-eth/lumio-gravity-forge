import { useEffect, useState } from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { useAccount } from "wagmi";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const GALXE_CONTRACT = "0xE84050261CB0A35982Ea0f6F3D9DFF4b8ED3C012";
const GRAVITY_CONTRACT = "0xf8d9d86a4594ffc975ca9c760c5887bd9a3b6232";

const BNB_CHAIN_ID = 56;
const GRAVITY_CHAIN_ID = 1625;
const API_KEY = "TCF66SG1F89A2P82H5YHE1IVY12HTKFBG9"; // replace with your API key

const Terms = () => {
  const { address } = useAccount();
  const [verificationStatus, setVerificationStatus] = useState<"not_connected" | "checking" | "success" | "failed">(
    "not_connected",
  );
  const [domainStatus, setDomainStatus] = useState<"unknown" | "checking" | "has_domain" | "no_domain">("unknown");
  const [externalAddress, setExternalAddress] = useState("");

  // --- Emit simple success/failure events for integrations
  const emitEvent = (eventName: string, detail: any) => {
    window.dispatchEvent(new CustomEvent(eventName, { detail }));
  };

  const verifyAddress = async (walletAddress: string) => {
    if (!walletAddress) return;

    try {
      setVerificationStatus("checking");
      setDomainStatus("checking");

      // --- Step 1: Check Galxe Passport (BNB Chain)
      const galxeResponse = await fetch(
        `https://api.etherscan.io/v2/api?chainid=${BNB_CHAIN_ID}&module=account&action=tokennfttx&address=${walletAddress}&contractaddress=${GALXE_CONTRACT}&page=1&offset=1&sort=desc&apikey=${API_KEY}`,
      );
      const galxeData = await galxeResponse.json();

      // --- Step 2: Check .g domain on Gravity Chain
      const gravityResponse = await fetch(
        `https://api.etherscan.io/v2/api?chainid=${GRAVITY_CHAIN_ID}&module=account&action=tokennfttx&address=${walletAddress}&contractaddress=${GRAVITY_CONTRACT}&page=1&offset=1&sort=desc&apikey=${API_KEY}`,
      );
      const gravityData = await gravityResponse.json();

      const galxeValid = galxeData.status === "1" && galxeData.result?.length > 0;
      const gravityValid = gravityData.status === "1" && gravityData.result?.length > 0;

      // --- Update Galxe verification
      if (galxeValid) {
        setVerificationStatus("success");
        emitEvent("galxeVerificationSuccess", { walletAddress });
      } else {
        setVerificationStatus("failed");
        emitEvent("galxeVerificationFailed", { walletAddress });
      }

      // --- Update .g Domain verification
      if (gravityValid) {
        setDomainStatus("has_domain");
        emitEvent("domainVerificationSuccess", { walletAddress });
      } else {
        setDomainStatus("no_domain");
        emitEvent("domainVerificationFailed", { walletAddress });
      }
    } catch (error) {
      console.error("Verification error:", error);
      setVerificationStatus("failed");
      setDomainStatus("no_domain");
      emitEvent("verificationError", { walletAddress, error });
    }
  };

  // --- Auto verify connected wallet
  useEffect(() => {
    if (address) {
      verifyAddress(address);
    } else {
      setVerificationStatus("not_connected");
      setDomainStatus("unknown");
    }
  }, [address]);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* ✅ Verification Panel */}
      <section className="w-full bg-gradient-to-r from-blue-600 to-indigo-700 py-16 px-6 text-white text-center font-semibold shadow-md">
        <div className="max-w-2xl mx-auto space-y-6">
          <h2 className="text-2xl font-bold">Verification Dashboard</h2>

          {/* Galxe Verification Messages */}
          {verificationStatus === "not_connected" && <p>🔌 Connect your wallet to verify your Galxe Passport.</p>}
          {verificationStatus === "checking" && <p>⏳ Checking Galxe Passport on BNB Smart Chain...</p>}
          {verificationStatus === "success" && (
            <p className="text-green-200">✅ Galxe Passport verified successfully!</p>
          )}
          {verificationStatus === "failed" && (
            <p className="text-red-200">⚠️ No Galxe Passport detected. Please apply for one.</p>
          )}

          {/* .G Domain Verification Messages */}
          {domainStatus === "checking" && <p>⏳ Checking your .g domain on Gravity Chain...</p>}
          {domainStatus === "has_domain" && (
            <p className="text-green-300">🌐 You own or have interacted with the .g domain contract.</p>
          )}
          {domainStatus === "no_domain" && (
            <p className="text-yellow-200">⚠️ You do not have a .g domain. Consider getting one on Gravity Chain.</p>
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
                the BNB chain and the .g domain on Gravity Chain.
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
