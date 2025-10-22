import { useEffect, useState } from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { useAccount } from "wagmi";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// ✅ Contract + Chain Configuration
const GALXE_CONTRACT = "0xE84050261CB0A35982Ea0f6F3D9DFF4b8ED3C012"; // Galxe Passport
const GRAVITY_DOMAIN_CONTRACT = "0xF8D9d86A4594ffc975CA9C760c5887BD9A3b6232"; // .g Domain contract
const GRAVITY_CHAIN_ID = 1625;
const BNB_CHAIN_ID = 56;
const API_KEY = "TCF66SG1F89A2P82H5YHE1IVY12HTKFBG9"; // your Etherscan-style API key

const Terms = () => {
  const { address } = useAccount();

  // ✅ State variables
  const [externalAddress, setExternalAddress] = useState("");

  const [galxeStatus, setGalxeStatus] = useState<"not_connected" | "checking" | "success" | "failed">("not_connected");

  const [domainStatus, setDomainStatus] = useState<"not_connected" | "checking" | "has_domain" | "no_domain">(
    "not_connected",
  );

  // =========================================================
  // 🪪 1. GALXE PASSPORT VERIFICATION (BNB CHAIN)
  // =========================================================
  const verifyGalxePassport = async (walletAddress: string) => {
    if (!walletAddress) return;

    try {
      setGalxeStatus("checking");

      const response = await fetch(
        `https://api.etherscan.io/v2/api?chainid=${BNB_CHAIN_ID}&module=account&action=tokennfttx&address=${walletAddress}&contractaddress=${GALXE_CONTRACT}&page=1&offset=1&sort=desc&apikey=${API_KEY}`,
      );

      const data = await response.json();

      if (data.status === "1" && data.result && data.result.length > 0) {
        setGalxeStatus("success");
      } else {
        setGalxeStatus("failed");
      }
    } catch (error) {
      console.error("Galxe verification error:", error);
      setGalxeStatus("failed");
    }
  };

  // =========================================================
  // 🌐 2. .G DOMAIN VERIFICATION (GRAVITY CHAIN)
  // =========================================================
  const verifyGDomainOwnership = async (walletAddress: string) => {
    if (!walletAddress) return;

    try {
      setDomainStatus("checking");

      // 🔹 Uses Gravity Chain's API endpoint (replace with your own API URL)
      const response = await fetch(
        `https://api.gravitychain.io/v2/account/${walletAddress}/nfts?contract=${GRAVITY_DOMAIN_CONTRACT}&chainid=${GRAVITY_CHAIN_ID}`,
      );

      const data = await response.json();

      // ✅ Check for actual ownership of a .g domain
      const ownsDomain =
        data &&
        Array.isArray(data.result) &&
        data.result.some((item: any) => item.owner?.toLowerCase() === walletAddress.toLowerCase());

      if (ownsDomain) {
        setDomainStatus("has_domain");
      } else {
        setDomainStatus("no_domain");
      }
    } catch (error) {
      console.error(".g domain verification error:", error);
      setDomainStatus("no_domain");
    }
  };

  // =========================================================
  // 🔄 EFFECT — Auto-verify when wallet connects
  // =========================================================
  useEffect(() => {
    if (address) {
      verifyGalxePassport(address);
      verifyGDomainOwnership(address);
    } else {
      setGalxeStatus("not_connected");
      setDomainStatus("not_connected");
    }
  }, [address]);

  // =========================================================
  // 🧱 UI STRUCTURE
  // =========================================================
  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* ===================================================== */}
      {/* 🪪 GALXE PASSPORT VERIFICATION SECTION */}
      {/* ===================================================== */}
      <section className="w-full bg-gradient-to-r from-blue-600 to-indigo-700 py-16 px-6 text-white text-center font-semibold shadow-md">
        <div className="max-w-2xl mx-auto space-y-6">
          <h2 className="text-2xl font-bold">Galxe Passport Verification</h2>

          {galxeStatus === "not_connected" && <p>🔌 Connect your wallet to verify your Galxe Passport.</p>}
          {galxeStatus === "checking" && <p>⏳ Checking wallet on BNB Smart Chain...</p>}
          {galxeStatus === "success" && <p className="text-green-200">✅ Verified! Galxe Passport found.</p>}
          {galxeStatus === "failed" && (
            <p className="text-red-200">⚠️ No Galxe Passport found. Please get verified on Galxe.</p>
          )}

          {/* 🔹 External Wallet Input */}
          <div className="flex flex-col sm:flex-row gap-3 justify-center items-center mt-6">
            <Input
              placeholder="Enter wallet address to verify"
              value={externalAddress}
              onChange={(e) => setExternalAddress(e.target.value)}
              className="max-w-md bg-white text-black placeholder-gray-500"
            />
            <Button
              onClick={() => {
                verifyGalxePassport(externalAddress);
                verifyGDomainOwnership(externalAddress);
              }}
              className="bg-gradient-to-r from-lumio-primary to-lumio-secondary text-white px-6 py-2"
            >
              Verify Wallet
            </Button>
          </div>
        </div>
      </section>

      {/* ===================================================== */}
      {/* 🌐 .G DOMAIN VERIFICATION SECTION */}
      {/* ===================================================== */}
      <section className="w-full bg-gradient-to-r from-purple-600 to-pink-700 py-16 px-6 text-white text-center font-semibold shadow-md">
        <div className="max-w-2xl mx-auto space-y-6">
          <h2 className="text-2xl font-bold">.G Domain Verification</h2>

          {domainStatus === "not_connected" && <p>🔌 Connect your wallet to check for .g domain ownership.</p>}
          {domainStatus === "checking" && <p>⏳ Scanning the Gravity network for your .g domain...</p>}
          {domainStatus === "has_domain" && (
            <p className="text-green-200">🌐 Congrats! You own a .g domain on Gravity Chain.</p>
          )}
          {domainStatus === "no_domain" && (
            <p className="text-red-200">🚫 No .g domain found. Consider registering one to unlock features.</p>
          )}
        </div>
      </section>

      {/* ===================================================== */}
      {/* 📜 TERMS SECTION */}
      {/* ===================================================== */}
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
                Verification ensures your wallet has ownership or valid interaction with the Galxe Passport and .g
                Domain contracts on supported chains.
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
