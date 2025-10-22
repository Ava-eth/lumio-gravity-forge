import { useEffect, useState } from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { useAccount } from "wagmi";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// ✅ Contract + Chain Configuration
const GALXE_CONTRACT = "0xE84050261CB0A35982Ea0f6F3D9DFF4b8ED3C012"; // Galxe Passport (BNB)
const GRAVITY_DOMAIN_CONTRACT = "0xF8D9d86A4594ffc975CA9C760c5887BD9A3b6232"; // .g Domain contract
const GRAVITY_CHAIN_ID = 1625; // Gravity Chain
const BNB_CHAIN_ID = 56; // BNB Smart Chain
const API_KEY = "TCF66SG1F89A2P82H5YHE1IVY12HTKFBG9"; // Your API key

const Terms = () => {
  const { address } = useAccount();

  // ✅ State variables
  const [externalAddress, setExternalAddress] = useState("");
  const [domainAddress, setDomainAddress] = useState("");

  const [galxeStatus, setGalxeStatus] = useState<"not_connected" | "checking" | "success" | "failed">("not_connected");

  const [domainStatus, setDomainStatus] = useState<
    "not_connected" | "checking" | "has_domain" | "expired" | "no_domain"
  >("not_connected");

  const [domainInfo, setDomainInfo] = useState<{ name?: string; expiration?: string } | null>(null);

  // =========================================================
  // 🪪 1. GALXE PASSPORT VERIFICATION (BNB CHAIN)
  // =========================================================
  const verifyGalxePassport = async (walletAddress: string) => {
    if (!walletAddress) return;
    setGalxeStatus("checking");

    try {
      const response = await fetch(
        `https://api.etherscan.io/v2/api?chainid=${BNB_CHAIN_ID}&module=account&action=tokennfttx&address=${walletAddress}&contractaddress=${GALXE_CONTRACT}&page=1&offset=1&sort=desc&apikey=${API_KEY}`,
      );
      const data = await response.json();

      if (data.status === "1" && data.result && data.result.length > 0) {
        const latestTx = data.result[0];
        const owns = latestTx.to?.toLowerCase() === walletAddress.toLowerCase();
        if (owns) setGalxeStatus("success");
        else setGalxeStatus("failed");
      } else {
        setGalxeStatus("failed");
      }
    } catch (error) {
      console.error("Galxe verification error:", error);
      setGalxeStatus("failed");
    }
  };

  // =========================================================
  // 🌐 2. .G DOMAIN VERIFICATION (ETH v2 API on Gravity Chain)
  // =========================================================
  const verifyGDomainOwnership = async (walletAddress: string) => {
    if (!walletAddress) return;
    setDomainStatus("checking");
    setDomainInfo(null);

    try {
      // ✅ Fetch NFT transfer history via ETH v2 API
      const response = await fetch(
        `https://api.etherscan.io/v2/api?chainid=${GRAVITY_CHAIN_ID}&module=account&action=tokennfttx&address=${walletAddress}&contractaddress=${GRAVITY_DOMAIN_CONTRACT}&page=1&offset=10&sort=desc&apikey=${API_KEY}`,
      );
      const data = await response.json();

      if (data.status !== "1" || !data.result || data.result.length === 0) {
        setDomainStatus("no_domain");
        return;
      }

      // ✅ Find the most recent transfer related to .g domain ownership
      const latestTx = data.result.find((tx: any) => tx.to?.toLowerCase() === walletAddress.toLowerCase());

      if (!latestTx) {
        setDomainStatus("no_domain");
        return;
      }

      // ✅ Fetch metadata to extract domain name and expiration date
      const metadataRes = await fetch(
        `https://api.etherscan.io/v2/api?chainid=${GRAVITY_CHAIN_ID}&module=token&action=tokenmetadata&contractaddress=${GRAVITY_DOMAIN_CONTRACT}&tokenid=${latestTx.tokenID}&apikey=${API_KEY}`,
      );
      const metadata = await metadataRes.json();

      const name = metadata?.result?.name || metadata?.result?.metadata?.name || `Domain #${latestTx.tokenID}`;

      const expiration =
        metadata?.result?.attributes?.find(
          (attr: any) => attr.trait_type?.toLowerCase() === "expiration" || attr.trait_type?.toLowerCase() === "expiry",
        )?.value || null;

      // ✅ Check expiration validity
      if (expiration && new Date(expiration).getTime() < Date.now()) {
        setDomainStatus("expired");
      } else {
        setDomainStatus("has_domain");
      }

      setDomainInfo({
        name,
        expiration: expiration || "Unknown",
      });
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
      {/* 🪪 GALXE PASSPORT VERIFICATION */}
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

          {/* External wallet input for Galxe check */}
          <div className="flex flex-col sm:flex-row gap-3 justify-center items-center mt-6">
            <Input
              placeholder="Enter wallet address to verify Galxe"
              value={externalAddress}
              onChange={(e) => setExternalAddress(e.target.value)}
              className="max-w-md bg-white text-black placeholder-gray-500"
            />
            <Button
              onClick={() => verifyGalxePassport(externalAddress)}
              className="bg-gradient-to-r from-lumio-primary to-lumio-secondary text-white px-6 py-2"
            >
              Verify Galxe
            </Button>
          </div>
        </div>
      </section>

      {/* ===================================================== */}
      {/* 🌐 .G DOMAIN VERIFICATION */}
      {/* ===================================================== */}
      <section className="w-full bg-gradient-to-r from-purple-600 to-pink-700 py-16 px-6 text-white text-center font-semibold shadow-md">
        <div className="max-w-2xl mx-auto space-y-6">
          <h2 className="text-2xl font-bold">.G Domain Verification</h2>

          {domainStatus === "not_connected" && <p>🔌 Connect your wallet to check for .g domain ownership.</p>}
          {domainStatus === "checking" && <p>⏳ Scanning the Gravity network for your .g domain...</p>}
          {domainStatus === "has_domain" && (
            <div>
              <p className="text-green-200">🌐 Congrats! You own a .g domain on Gravity Chain.</p>
              {domainInfo && (
                <p className="text-sm text-blue-200 mt-2">
                  Domain: <strong>{domainInfo.name}</strong> — Expires: <strong>{domainInfo.expiration}</strong>
                </p>
              )}
            </div>
          )}
          {domainStatus === "expired" && (
            <p className="text-yellow-200">
              ⚠️ Your .g domain <strong>{domainInfo?.name}</strong> has expired on {domainInfo?.expiration}.
            </p>
          )}
          {domainStatus === "no_domain" && (
            <p className="text-red-200">🚫 No .g domain found. Consider registering one to unlock features.</p>
          )}

          {/* External wallet input for .g domain check */}
          <div className="flex flex-col sm:flex-row gap-3 justify-center items-center mt-6">
            <Input
              placeholder="Enter wallet address to verify .g domain"
              value={domainAddress}
              onChange={(e) => setDomainAddress(e.target.value)}
              className="max-w-md bg-white text-black placeholder-gray-500"
            />
            <Button
              onClick={() => verifyGDomainOwnership(domainAddress)}
              className="bg-gradient-to-r from-pink-500 to-purple-500 text-white px-6 py-2"
            >
              Check .G Domain
            </Button>
          </div>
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
