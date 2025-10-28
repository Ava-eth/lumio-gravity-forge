import { useState, useEffect } from "react";
import { Lock, Trophy, Coins, TrendingUp, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useWallet } from "@/hooks/useWallet";
import { useWalletNFTsOptimized } from "@/hooks/useWalletNFTsOptimized";
import { useNFTStaking } from "@/hooks/useNFTStaking";
import { StakeNFTDialog } from "./StakeNFTDialog";
import { StakedNFTCard } from "./StakedNFTCard";

interface FunctionalStakingSectionProps {
  className?: string;
}

export function FunctionalStakingSection({ className }: FunctionalStakingSectionProps) {
  const { address } = useWallet();
  const { nfts, loading: loadingNFTs } = useWalletNFTsOptimized(address);
  const { userStakeCount, autoUnlockFee } = useNFTStaking();
  const [showStakingPanel, setShowStakingPanel] = useState(false);
  const [selectedNFT, setSelectedNFT] = useState<any>(null);
  const [stakeDialogOpen, setStakeDialogOpen] = useState(false);
  const [stakedNFTs, setStakedNFTs] = useState<any[]>([]);

  const stats = [
    {
      icon: Lock,
      label: "Your Staked NFTs",
      value: userStakeCount.toString(),
      suffix: "NFTs",
    },
    {
      icon: Trophy,
      label: "Available to Stake",
      value: nfts.length.toString(),
      suffix: "NFTs",
    },
    {
      icon: Coins,
      label: "Auto-Unlock Fee",
      value: autoUnlockFee.toString(),
      suffix: "G",
    },
    {
      icon: TrendingUp,
      label: "Rewards",
      value: "Coming Soon",
      suffix: "",
    },
  ];

  const handleStakeClick = (nft: any) => {
    setSelectedNFT(nft);
    setStakeDialogOpen(true);
  };

  return (
    <>
      <section className={cn("relative px-[16px] py-20", className)}>
        <div className="container mx-auto max-w-6xl">
          <div id="StakeNFT">
            <div className="relative w-full min-h-[650px] perspective-1000">
              <div
                className={`absolute inset-0 transition-transform duration-700 transform-style-preserve-3d ${showStakingPanel ? "rotate-y-180" : ""}`}
              >
                {/* === FRONT SIDE === */}
                <div className="absolute inset-0 backface-hidden flex flex-col justify-center">
                  <div className="text-left mb-12">
                    <h2 className="text-4xl font-bold text-center text-foreground">Stake Your NFTs</h2>
                    <p className="text-center text-muted-foreground mt-2">
                      Non-custodial staking - NFTs stay in your wallet
                    </p>
                  </div>

                  {/* Stats Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                    {stats.map((stat, index) => (
                      <Card
                        key={index}
                        className="p-6 bg-lumio-surface border-blue-220 hover:border-lumio-primary transition-all duration-300 hover:shadow-lg hover:shadow-lumio-primary/20"
                      >
                        <div className="flex items-center gap-4">
                          <div className="p-3 rounded-full bg-gradient-to-r from-lumio-primary/20 to-lumio-secondary/20">
                            <stat.icon className="w-6 h-6 text-lumio-primary" />
                          </div>
                          <div>
                            <p className="text-sm text-muted-foreground">{stat.label}</p>
                            <p className="text-2xl font-bold text-foreground">
                              {stat.value} <span className="text-sm text-muted-foreground">{stat.suffix}</span>
                            </p>
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>

                  <div className="text-center mt-10">
                    {!address ? (
                      <Button
                        onClick={() => {}}
                        className="bg-gradient-to-r from-lumio-primary to-lumio-secondary text-white px-8 py-6 text-lg font-semibold hover:shadow-lg hover:shadow-lumio-primary/50 transition-all duration-300"
                      >
                        Connect Wallet to Stake
                      </Button>
                    ) : (
                      <Button
                        onClick={() => setShowStakingPanel(true)}
                        className="bg-gradient-to-r from-lumio-primary to-lumio-secondary text-white px-8 py-6 text-lg font-semibold hover:shadow-lg hover:shadow-lumio-primary/50 transition-all duration-300"
                      >
                        View Your NFTs
                      </Button>
                    )}
                  </div>
                </div>

                {/* === BACK SIDE (Staking Panel) === */}
                <div className="absolute inset-0 rotate-y-180 backface-hidden backdrop-blur-lg rounded-xl p-8 shadow-lg overflow-y-auto">
                  <div className="flex items-center justify-between mb-6">
                    <h2 className="text-2xl font-bold text-foreground">Your NFTs</h2>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowStakingPanel(false)}
                      className="text-muted-foreground"
                    >
                      ✕
                    </Button>
                  </div>

                  <p className="text-muted-foreground mb-6">
                    Select an NFT to stake. Your NFT stays in your wallet during staking (non-custodial).
                  </p>

                  {loadingNFTs ? (
                    <div className="flex items-center justify-center py-12">
                      <Loader2 className="w-8 h-8 animate-spin text-lumio-primary" />
                    </div>
                  ) : nfts.length === 0 ? (
                    <div className="text-center py-12">
                      <p className="text-muted-foreground">No NFTs found in your wallet</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
                      {nfts.map((nft) => (
                        <Card
                          key={`${nft.contract_address}-${nft.token_id}`}
                          className="p-4 bg-lumio-surface/50 border-white/10 hover:bg-lumio-surface transition-all duration-300"
                        >
                          <img 
                            src={nft.image_url || '/placeholder.svg'} 
                            alt={nft.name || `NFT #${nft.token_id}`} 
                            className="w-full h-40 object-cover rounded-lg mb-3" 
                          />
                          <h3 className="text-foreground font-semibold mb-2">
                            {nft.name || `NFT #${nft.token_id}`}
                          </h3>
                          <p className="text-xs text-muted-foreground mb-3">
                            Token ID: #{nft.token_id}
                          </p>
                          <Button 
                            onClick={() => handleStakeClick(nft)}
                            className="w-full bg-gradient-to-r from-lumio-primary to-lumio-secondary text-white text-sm"
                          >
                            Stake This NFT
                          </Button>
                        </Card>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Flip Animation Styles */}
        <style>{`
          .perspective-1000 {
            perspective: 1000px;
          }
          .transform-style-preserve-3d {
            transform-style: preserve-3d;
          }
          .backface-hidden {
            backface-visibility: hidden;
          }
          .rotate-y-180 {
            transform: rotateY(180deg);
          }
        `}</style>
      </section>

      {/* Stake Dialog */}
      {selectedNFT && (
        <StakeNFTDialog
          open={stakeDialogOpen}
          onOpenChange={setStakeDialogOpen}
          nft={{
            collectionAddress: selectedNFT.contract_address,
            tokenId: Number(selectedNFT.token_id),
            name: selectedNFT.name || `NFT #${selectedNFT.token_id}`,
            image: selectedNFT.image_url || '/placeholder.svg',
          }}
        />
      )}
    </>
  );
}
