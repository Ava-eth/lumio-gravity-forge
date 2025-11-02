import { useState, useEffect } from "react";
import { Lock, Trophy, Coins, TrendingUp, Loader2, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { useWallet } from "@/hooks/useWallet";
import { useWalletNFTsOptimized } from "@/hooks/useWalletNFTsOptimized";
import { useNFTStaking } from "@/hooks/useNFTStaking";
import { useRewardCalculator } from "@/hooks/useRewardCalculator";
import { StakeNFTDialog } from "./StakeNFTDialog";
import { StakedNFTCard } from "./StakedNFTCard";
import { StakedNFTsPanel } from "./StakedNFTsPanel";

interface FunctionalStakingSectionProps {
  className?: string;
}

export function FunctionalStakingSection({ className }: FunctionalStakingSectionProps) {
  const { address } = useWallet();
  const { nfts, loading: loadingNFTs } = useWalletNFTsOptimized(address);
  const { userStakeCount, autoUnlockFee } = useNFTStaking();
  const { rewards, loading: loadingRewards } = useRewardCalculator(address);
  const [showStakingPanel, setShowStakingPanel] = useState(false);
  const [selectedNFT, setSelectedNFT] = useState<any>(null);
  const [stakeDialogOpen, setStakeDialogOpen] = useState(false);
  const [stakedNFTs, setStakedNFTs] = useState<any[]>([]);

  const stats = [
    {
      icon: Lock,
      label: "Staked NFTs",
      value: userStakeCount.toString(),
      suffix: "NFTs",
      color: "from-blue-500 to-cyan-500",
    },
    {
      icon: Coins,
      label: "Staking Rewards",
      value: loadingRewards ? "..." : rewards.staking_rewards.toFixed(4),
      suffix: "G",
      color: "from-primary to-secondary",
    },
    {
      icon: Trophy,
      label: "Available",
      value: nfts.length.toString(),
      suffix: "NFTs",
      color: "from-purple-500 to-pink-500",
    },
    {
      icon: Zap,
      label: "Monthly Rate",
      value: (userStakeCount * 0.2).toFixed(2),
      suffix: "G",
      color: "from-yellow-500 to-orange-500",
    },
  ];

  const handleStakeClick = (nft: any) => {
    setSelectedNFT(nft);
    setStakeDialogOpen(true);
  };

  return (
    <>
      <section className={cn("relative px-[16px] py-20 bg-gradient-to-b from-background via-accent/5 to-background", className)}>
        <div className="container mx-auto max-w-7xl">
          <div id="StakeNFT">
            {/* Header */}
            <div className="text-center mb-12">
              <h2 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-primary via-secondary to-primary bg-clip-text text-transparent mb-4">
                Stake Your NFTs
              </h2>
              <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
                Non-custodial staking — your NFTs stay safe in your wallet while earning rewards
              </p>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
              {stats.map((stat, index) => (
                <Card
                  key={index}
                  className="relative overflow-hidden group hover:shadow-xl transition-all duration-300 hover:scale-105 border-border/50 bg-gradient-to-br from-background to-accent/20"
                >
                  <div className={`absolute inset-0 bg-gradient-to-br ${stat.color} opacity-0 group-hover:opacity-10 transition-opacity duration-300`} />
                  <div className="p-6 relative z-10">
                    <div className="flex items-center gap-4">
                      <div className={`p-4 rounded-xl bg-gradient-to-br ${stat.color} shadow-lg`}>
                        <stat.icon className="w-7 h-7 text-white" />
                      </div>
                      <div className="flex-1">
                        <p className="text-sm text-muted-foreground font-medium mb-1">{stat.label}</p>
                        <div className="flex items-baseline gap-2">
                          <p className="text-3xl font-bold text-foreground">
                            {stat.value}
                          </p>
                          <span className="text-sm text-muted-foreground font-semibold">{stat.suffix}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>

            {/* Tabs for Staking Interface */}
            {address ? (
              <Tabs defaultValue="stake" className="w-full">
                <TabsList className="grid w-full max-w-md mx-auto grid-cols-2 mb-8">
                  <TabsTrigger value="stake" className="text-base">
                    <Trophy className="w-4 h-4 mr-2" />
                    Stake NFTs
                  </TabsTrigger>
                  <TabsTrigger value="staked" className="text-base">
                    <Lock className="w-4 h-4 mr-2" />
                    Staked ({userStakeCount})
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="stake" className="mt-0">
                  <Card className="border-primary/20">
                    <div className="p-6">
                      <h3 className="text-xl font-semibold mb-4">Your Available NFTs</h3>
                      <p className="text-muted-foreground mb-6">
                        Select an NFT to stake. Your NFT stays in your wallet during staking (non-custodial).
                      </p>

                      {loadingNFTs ? (
                        <div className="flex items-center justify-center py-12">
                          <Loader2 className="w-8 h-8 animate-spin text-primary" />
                        </div>
                      ) : nfts.length === 0 ? (
                        <div className="text-center py-12">
                          <Trophy className="w-16 h-16 text-muted-foreground mx-auto mb-4 opacity-50" />
                          <p className="text-muted-foreground">No NFTs found in your wallet</p>
                          <p className="text-xs text-muted-foreground mt-2">
                            Mint or purchase NFTs to start staking
                          </p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                          {nfts.map((nft) => (
                            <Card
                              key={`${nft.contract_address}-${nft.token_id}`}
                              className="group hover:shadow-lg transition-all duration-300 hover:scale-105 cursor-pointer overflow-hidden"
                              onClick={() => handleStakeClick(nft)}
                            >
                              <div className="aspect-square overflow-hidden">
                                <img
                                  src={nft.image_url || '/placeholder.svg'}
                                  alt={nft.name || `NFT #${nft.token_id}`}
                                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                                />
                              </div>
                              <div className="p-4 space-y-3">
                                <h4 className="font-semibold truncate">
                                  {nft.name || `NFT #${nft.token_id}`}
                                </h4>
                                <p className="text-xs text-muted-foreground">
                                  Token ID: #{nft.token_id}
                                </p>
                                <Button
                                  className="w-full bg-gradient-to-r from-primary to-secondary hover:from-primary/90 hover:to-secondary/90"
                                  size="sm"
                                >
                                  <Lock className="w-3 h-3 mr-2" />
                                  Stake NFT
                                </Button>
                              </div>
                            </Card>
                          ))}
                        </div>
                      )}
                    </div>
                  </Card>
                </TabsContent>

                <TabsContent value="staked" className="mt-0">
                  <StakedNFTsPanel userAddress={address} />
                </TabsContent>
              </Tabs>
            ) : (
              <div className="text-center mt-12">
                <Card className="max-w-md mx-auto border-primary/30">
                  <div className="p-8 space-y-4">
                    <Lock className="w-16 h-16 text-primary mx-auto" />
                    <h3 className="text-xl font-semibold">Connect Your Wallet</h3>
                    <p className="text-muted-foreground text-sm">
                      Connect your wallet to start staking NFTs and earning rewards
                    </p>
                    <Button
                      onClick={() => {}}
                      className="w-full bg-gradient-to-r from-primary to-secondary text-white text-lg font-semibold py-6 hover:shadow-lg transition-all"
                    >
                      Connect Wallet
                    </Button>
                  </div>
                </Card>
              </div>
            )}
          </div>
        </div>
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
