import { useEffect, useState } from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { useAccount } from "wagmi";
import { ethers } from "ethers";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const GALXE_CONTRACT = "0xE84050261CB0A35982Ea0f6F3D9DFF4b8ED3C012";
const BNB_RPC_URL = "https://bsc-dataseed.binance.org"; // Public RPC for BNB Mainnet

const Terms = () => {
  const { address } = useAccount();
  const [verificationStatus, setVerificationStatus] = useState<"not_connected" | "checking" | "success" | "failed">(
    "not_connected",
  );

  useEffect(() => {
    const verifyContractOwnership = async () => {
      if (!address) {
        setVerificationStatus("not_connected");
        return;
      }

      try {
        setVerificationStatus("checking");

        // Connect to BNB Smart Chain
        const provider = new ethers.JsonRpcProvider(BNB_RPC_URL);
        const code = await provider.getCode(GALXE_CONTRACT);

        if (code === "0x") {
          console.warn("Contract not found on BNB chain.");
          setVerificationStatus("failed");
          return;
        }

        // Try checking if the wallet is the owner
        const abi = ["function owner() view returns (address)"];
        const contract = new ethers.Contract(GALXE_CONTRACT, abi, provider);

        try {
          const owner = await contract.owner();
          if (owner.toLowerCase() === address.toLowerCase()) {
            setVerificationStatus("success");
          } else {
            setVerificationStatus("failed");
          }
        } catch {
          // Fallback: If contract has no owner() method, check if wallet ever deployed or interacted with it
          const txs = await provider.getHistory(address);
          const interacted = txs.some((tx: any) => tx.to && tx.to.toLowerCase() === GALXE_CONTRACT.toLowerCase());
          setVerificationStatus(interacted ? "success" : "failed");
        }
      } catch (error) {
        console.error("Verification error:", error);
        setVerificationStatus("failed");
      }
    };

    verifyContractOwnership();
  }, [address]);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* ✅ Verification Banner */}
      <div className="w-full bg-gradient-to-r from-lumio-primary to-lumio-secondary py-4 text-white text-center font-semibold shadow-lg">
        {verificationStatus === "not_connected" && <p>🔌 Connect your wallet to verify your Galxe Passport.</p>}
        {verificationStatus === "checking" && <p>⏳ Verifying wallet on BNB chain...</p>}
        {verificationStatus === "success" && (
          <p className="text-green-200">✅ Verification successful — Galxe Passport contract detected!</p>
        )}
        {verificationStatus === "failed" && (
          <p className="text-red-200">
            ⚠️ Contract not detected for this wallet. Please ensure your wallet is linked to your Galxe Passport.
          </p>
        )}
      </div>

      <main className="container mx-auto px-4 py-12">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-4xl md:text-5xl font-bold mb-4 text-center">Terms of Service</h1>
          <p className="text-muted-foreground text-center mb-8">Last updated: {new Date().toLocaleDateString()}</p>

          {/* Example Terms content section */}
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>1. Acceptance of Terms</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                By connecting your wallet and using Lumio services, you agree to our Terms of Service and smart contract
                rules.
              </p>
            </CardContent>
          </Card>

          <Card className="mb-6">
            <CardHeader>
              <CardTitle>2. Contract Ownership Verification</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                Lumio verifies your wallet by checking your on-chain contract ownership or prior interactions with the
                Galxe smart contract on the BNB chain.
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
