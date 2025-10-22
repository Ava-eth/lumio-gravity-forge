import { useEffect, useState } from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { useAccount } from "wagmi";
import { ethers } from "ethers";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const GALXE_CONTRACT = "0xE84050261CB0A35982Ea0f6F3D9DFF4b8ED3C012";
const BNB_RPC_URL = "https://bsc-dataseed.binance.org"; // Public BNB RPC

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

        // 1️⃣ Connect to the BNB Smart Chain
        const provider = new ethers.JsonRpcProvider(BNB_RPC_URL);

        // 2️⃣ Check if contract exists on BNB
        const code = await provider.getCode(GALXE_CONTRACT);
        if (code === "0x") {
          console.warn("Contract not found on BNB chain.");
          setVerificationStatus("failed");
          return;
        }

        // 3️⃣ Try to read owner() function
        const abi = ["function owner() view returns (address)"];
        const contract = new ethers.Contract(GALXE_CONTRACT, abi, provider);

        try {
          const owner = await contract.owner();
          if (owner.toLowerCase() === address.toLowerCase()) {
            setVerificationStatus("success");
            return;
          }
        } catch {
          // If no owner() method, continue to next check
        }

        // 4️⃣ Fallback: check if wallet ever interacted with the contract
        const logs = await provider.getLogs({
          address: GALXE_CONTRACT,
          fromBlock: 0n,
          toBlock: "latest",
        });

        const interacted = logs.some(
          (log: any) =>
            log.topics.some((t: string) => t.toLowerCase().includes(address.toLowerCase().slice(2))) ||
            log.data.toLowerCase().includes(address.toLowerCase().slice(2)),
        );

        setVerificationStatus(interacted ? "success" : "failed");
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
      <div className="w-full bg-gradient-to-r from-blue-600 to-indigo-700 py-4 text-white text-center font-semibold shadow-md">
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
