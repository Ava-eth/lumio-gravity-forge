import { useEffect, useState } from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAccount } from "wagmi";

// ✅ Gravity chain configuration
const GRAVITY_CHAIN_ID_DEC = 1625;

const Terms = () => {
  const { address } = useAccount();

  const [domainAddress, setDomainAddress] = useState("");
  const [domainStatus, setDomainStatus] = useState<
    "not_connected" | "checking" | "has_domain" | "expired" | "no_domain"
  >("not_connected");
  const [domainInfo, setDomainInfo] = useState<{ name?: string; expiration?: string } | null>(null);

  // =========================================================
  // 🌐 .G DOMAIN VERIFICATION (SPACE ID API)
  // =========================================================
  const verifyGDomainOwnership = async (walletAddress: string) => {
    if (!walletAddress) return;
    setDomainStatus("checking");
    setDomainInfo(null);

    try {
      // ✅ Use SPACE ID API to verify .g domain ownership
      const res = await fetch(
        `https://nameapi.space.id/getName?chainid=${GRAVITY_CHAIN_ID_DEC}&address=${walletAddress}`,
      );

      if (!res.ok) {
        throw new Error("Failed to fetch from SPACE ID API");
      }

      const data = await res.json();

      if (data.code === 0 && data.data?.name && data.data.name.endsWith(".g")) {
        setDomainStatus("has_domain");
        setDomainInfo({
          name: data.data.name,
          expiration: "N/A",
        });
      } else {
        setDomainStatus("no_domain");
      }
    } catch (error) {
      console.error(".g domain verification error:", error);
      setDomainStatus("no_domain");
    }
  };

  // =========================================================
  // 🔄 Auto Verify on Wallet Connect
  // =========================================================
  useEffect(() => {
    if (address) {
      verifyGDomainOwnership(address);
    } else {
      setDomainStatus("not_connected");
    }
  }, [address]);

  // =========================================================
  // 🧱 UI
  // =========================================================
  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* 🌐 .G DOMAIN VERIFICATION SECTION */}
      <section className="w-full bg-gradient-to-r from-purple-600 to-pink-700 py-16 px-6 text-white text-center font-semibold shadow-md">
        <div className="max-w-2xl mx-auto space-y-6">
          <h2 className="text-2xl font-bold">.G Domain Verification</h2>

          {domainStatus === "not_connected" && <p>🔌 Connect your wallet to check .g domain ownership.</p>}
          {domainStatus === "checking" && <p>⏳ Scanning Gravity chain...</p>}
          {domainStatus === "has_domain" && (
            <div>
              <p className="text-green-200">🌐 You own a .g domain on Gravity Chain.</p>
              {domainInfo && (
                <p className="text-sm text-blue-200 mt-2">
                  Domain: <strong>{domainInfo.name}</strong>
                  {domainInfo.expiration !== "N/A" && (
                    <>
                      {" "}
                      — Expires: <strong>{domainInfo.expiration}</strong>
                    </>
                  )}
                </p>
              )}
            </div>
          )}
          {domainStatus === "expired" && (
            <p className="text-yellow-200">
              ⚠️ Your .g domain <strong>{domainInfo?.name}</strong> has expired.
            </p>
          )}
          {domainStatus === "no_domain" && <p className="text-red-200">🚫 No .g domain found.</p>}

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

      {/* 📜 TERMS OF SERVICE */}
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
                By connecting your wallet and using Lumio services, you agree to our Terms of Service and verification
                process.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>2. Creator Verification</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                Verification ensures your wallet owns a valid .g Domain NFT on Gravity Chain.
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
