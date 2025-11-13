import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { Navbar } from "@/components/layout/navbar";
import { FunctionalStakingSection } from "@/components/staking/FunctionalStakingSection";
import { useWallet } from "@/hooks/useWallet";
import { Button } from "@/components/ui/button";
import { Wallet } from "lucide-react";

export default function Staking() {
  const location = useLocation();
  const { address, connectWallet } = useWallet();

  useEffect(() => {
    // Scroll to top when page loads
    window.scrollTo(0, 0);
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />
      
      <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1">
        {/* Page Header */}
        <div className="mb-8">
          <h1 className="text-3xl sm:text-4xl font-bold text-foreground mb-3">
            NFT Staking
          </h1>
          <p className="text-muted-foreground text-lg">
            Stake your NFTs to earn rewards and participate in the Lumio ecosystem
          </p>
        </div>

        {/* Staking Section */}
        {address ? (
          <FunctionalStakingSection className="mb-8" />
        ) : (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="bg-primary/10 backdrop-blur-sm border border-primary/20 rounded-lg p-8 max-w-md text-center">
              <Wallet className="w-16 h-16 mx-auto mb-4 text-primary" />
              <h2 className="text-2xl font-bold text-foreground mb-3">
                Connect Your Wallet
              </h2>
              <p className="text-muted-foreground mb-6">
                Connect your wallet to start staking your NFTs and earning rewards
              </p>
              <Button 
                onClick={() => connectWallet()} 
                size="lg"
                className="w-full"
              >
                Connect Wallet
              </Button>
            </div>
          </div>
        )}

        {/* Information Section */}
        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-primary/10 backdrop-blur-sm border border-primary/20 rounded-lg p-6">
            <h3 className="text-xl font-semibold text-foreground mb-3">
              How Staking Works
            </h3>
            <p className="text-muted-foreground">
              Lock your NFTs in the staking contract to earn passive rewards. Your NFTs remain secure and you can unstake them at any time.
            </p>
          </div>

          <div className="bg-primary/10 backdrop-blur-sm border border-primary/20 rounded-lg p-6">
            <h3 className="text-xl font-semibold text-foreground mb-3">
              Reward Calculation
            </h3>
            <p className="text-muted-foreground">
              Earn 0.2 G per NFT per month. Rewards accumulate automatically and can be claimed at any time directly to your wallet.
            </p>
          </div>

          <div className="bg-primary/10 backdrop-blur-sm border border-primary/20 rounded-lg p-6">
            <h3 className="text-xl font-semibold text-foreground mb-3">
              Flexible Terms
            </h3>
            <p className="text-muted-foreground">
              No lock-in periods. Unstake your NFTs whenever you want. A small auto-unlock fee applies for instant unstaking.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
