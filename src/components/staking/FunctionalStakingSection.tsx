import { useState, useEffect } from "react";
import { Lock, Trophy, Coins, TrendingUp, Loader2, Zap, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useWallet } from "@/hooks/useWallet";
import { useWalletNFTsOptimized } from "@/hooks/useWalletNFTsOptimized";
import { useNFTStaking } from "@/hooks/useNFTStaking";
import { useRewardCalculator } from "@/hooks/useRewardCalculator";
import { StakeNFTDialog } from "./StakeNFTDialog";
import { StakedNFTsPanel } from "./StakedNFTsPanel";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel";
import { formatGAmount } from "@/hooks/useGTokenPrice";
interface FunctionalStakingSectionProps {
  className?: string;
}
export function FunctionalStakingSection({ className }: FunctionalStakingSectionProps) {
  const { address } = useWallet();
  const { nfts, loading: loadingNFTs } = useWalletNFTsOptimized(address);
  const { userStakeCount, autoUnlockFee } = useNFTStaking();
  const { rewards, loading: loadingRewards } = useRewardCalculator(address);
  const [isFlipped, setIsFlipped] = useState(false);
  const [selectedNFT, setSelectedNFT] = useState<any>(null);
  const [stakeDialogOpen, setStakeDialogOpen] = useState(false);
  const hasStakedNFTs = userStakeCount > 0;
  const stats = [
    {
      icon: Lock,
      label: "Staked NFTs",
      value: userStakeCount.toString(),
      suffix: "NFTs",
      color: "from-blue-600 to-blue-700",
    },
    {
      icon: Coins,
      label: "Staking Rewards",
      value: loadingRewards ? "..." : rewards.staking_rewards.toFixed(4),
      suffix: "G",
      color: "from-blue-600 to-blue-700",
    },
    {
      icon: Trophy,
      label: "Available",
      value: nfts.length.toString(),
      suffix: "NFTs",
      color: "from-blue-600 to-blue-700",
    },
    {
      icon: Zap,
      label: "Monthly Rate",
      value: (userStakeCount * 0.2).toFixed(2),
      suffix: "G",
      color: "from-blue-600 to-blue-700",
    },
  ];
  const handleStakeClick = (nft: any) => {
    setSelectedNFT(nft);
    setStakeDialogOpen(true);
  };
  const handleFlipCard = () => {
    if (address) {
      setIsFlipped(!isFlipped);
    }
  };
  const handleStakeSuccess = () => {
    // After successful stake, flip back to front
    setIsFlipped(false);
  };
  return (
    <>
      <section className={cn("relative px-[16px] py-20 ", className)}>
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
                  <div
                    className={`absolute inset-0 bg-gradient-to-br ${stat.color} opacity-0 group-hover:opacity-10 transition-opacity duration-300`}
                  />
                  <div className="p-6 relative z-10">
                    <div className="flex items-center gap-4">
                      <div className={`p-4 rounded-xl bg-gradient-to-br ${stat.color} shadow-lg`}>
                        <stat.icon className="w-7 h-7 text-white" />
                      </div>
                      <div className="flex-1">
                        <p className="text-sm text-muted-foreground font-medium mb-1">{stat.label}</p>
                        <div className="flex items-baseline gap-2">
                          <p className="text-3xl font-bold text-foreground">{stat.value}</p>
                          <span className="text-sm text-muted-foreground font-semibold">{stat.suffix}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>

            {/* Flip Card Container */}
            {address ? (
              <div
                className="relative w-full"
                style={{
                  perspective: "1500px",
                }}
              >
                <div
                  className={cn("relative w-full transition-transform duration-700 ease-in-out", "transform-style-3d")}
                  style={{
                    transformStyle: "preserve-3d",
                    transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)",
                  }}
                >
                  {/* Front Side - Details & Stats */}
                  <div
                    className="w-full"
                    style={{
                      backfaceVisibility: "hidden",
                      WebkitBackfaceVisibility: "hidden",
                    }}
                  >
                    <Card className="border-primary/20">
                      <div className="p-8">
                        <div className="flex items-center justify-between mb-6">
                          <h3 className="text-2xl font-bold">Staking Overview</h3>
                          <Button
                            onClick={handleFlipCard}
                            size="lg"
                            className="bg-gradient-to-r from-primary to-secondary hover:from-primary/90 hover:to-secondary/90"
                          >
                            {hasStakedNFTs ? (
                              <>
                                <Settings className="w-5 h-5 mr-2" />
                                Manage
                              </>
                            ) : (
                              <>
                                <Lock className="w-5 h-5 mr-2" />
                                Stake
                              </>
                            )}
                          </Button>
                        </div>

                        <div className="space-y-8">
                          {/* Staking Info */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-4">
                              <div className="flex items-center gap-3">
                                <div className="p-3 rounded-lg bg-gradient-to-br from-blue-600 to-blue-700">
                                  <Lock className="w-6 h-6 text-white" />
                                </div>
                                <div>
                                  <p className="text-sm text-muted-foreground">Total Staked</p>
                                  <p className="text-2xl font-bold">{userStakeCount} NFTs</p>
                                </div>
                              </div>
                              <div className="flex items-center gap-3">
                                <div className="p-3 rounded-lg bg-gradient-to-br from-blue-600 to-blue-700">
                                  <Zap className="w-6 h-6 text-white" />
                                </div>
                                <div>
                                  <p className="text-sm text-muted-foreground">Monthly Rate</p>
                                  <p className="text-2xl font-bold">{formatGAmount(userStakeCount * 0.2)}</p>
                                </div>
                              </div>
                            </div>

                            <div className="space-y-4">
                              <div className="flex items-center gap-3">
                                <div className="p-3 rounded-lg bg-gradient-to-br from-blue-600 to-blue-700">
                                  <Coins className="w-6 h-6 text-white" />
                                </div>
                                <div>
                                  <p className="text-sm text-muted-foreground">Staking Rewards</p>
                                  <p className="text-2xl font-bold">
                                    {loadingRewards ? "..." : formatGAmount(rewards.staking_rewards)}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-3">
                                <div className="p-3 rounded-lg bg-gradient-to-br from-blue-600 to-blue-700">
                                  <Trophy className="w-6 h-6 text-white" />
                                </div>
                                <div>
                                  <p className="text-sm text-muted-foreground">Available NFTs</p>
                                  <p className="text-2xl font-bold">{nfts.length}</p>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Features */}
                          <div className="border-t border-border/50 pt-6">
                            <h4 className="font-semibold text-lg mb-4">Staking Features</h4>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                              <div className="flex items-start gap-3 p-4 rounded-lg bg-accent/30">
                                <Lock className="w-5 h-5 text-primary mt-0.5" />
                                <div>
                                  <p className="font-medium text-sm mb-1">Non-Custodial</p>
                                  <p className="text-xs text-muted-foreground">NFTs stay in your wallet</p>
                                </div>
                              </div>
                              <div className="flex items-start gap-3 p-4 rounded-lg bg-accent/30">
                                <Coins className="w-5 h-5 text-primary mt-0.5" />
                                <div>
                                  <p className="font-medium text-sm mb-1">Earn Rewards</p>
                                  <p className="text-xs text-muted-foreground">0.2 G per NFT/month</p>
                                </div>
                              </div>
                              <div className="flex items-start gap-3 p-4 rounded-lg bg-accent/30">
                                <TrendingUp className="w-5 h-5 text-primary mt-0.5" />
                                <div>
                                  <p className="font-medium text-sm mb-1">Real-time</p>
                                  <p className="text-xs text-muted-foreground">Track rewards live</p>
                                </div>
                              </div>
                            </div>
                          </div>

                          {hasStakedNFTs && (
                            <div className="text-center pt-4">
                              <p className="text-sm text-muted-foreground mb-3">
                                You have {userStakeCount} NFT{userStakeCount !== 1 ? "s" : ""} staked
                              </p>
                              <Button
                                onClick={handleFlipCard}
                                variant="outline"
                                size="sm"
                                className="border-primary/50 hover:bg-primary/10"
                              >
                                View Staked NFTs
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>
                    </Card>
                  </div>

                  {/* Back Side - Available NFTs or Staked NFTs */}
                  <div
                    className="absolute top-0 left-0 w-full"
                    style={{
                      backfaceVisibility: "hidden",
                      WebkitBackfaceVisibility: "hidden",
                      transform: "rotateY(180deg)",
                    }}
                  >
                    <Card className="border-primary/20">
                      <div className="p-6">
                        <div className="flex items-center justify-between mb-6">
                          <h3 className="text-xl font-semibold">
                            {hasStakedNFTs ? "Your Staked NFTs" : "Available NFTs"}
                          </h3>
                          <Button onClick={handleFlipCard} variant="outline" size="sm">
                            Back to Details
                          </Button>
                        </div>

                        {hasStakedNFTs ? (
                          <StakedNFTsPanel userAddress={address} />
                        ) : (
                          <>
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
                              <div className="relative px-12">
                                <Carousel
                                  opts={{
                                    align: "start",
                                    loop: false,
                                  }}
                                  className="w-full"
                                >
                                  <CarouselContent className="-ml-4">
                                    {nfts.map((nft) => (
                                      <CarouselItem key={`${nft.contract_address}-${nft.token_id}`} className="pl-4 basis-full sm:basis-1/2 md:basis-1/3 lg:basis-1/4">
                                        <Card
                                          className="group hover:shadow-lg transition-all duration-300 hover:scale-105 cursor-pointer overflow-hidden"
                                          onClick={() => handleStakeClick(nft)}
                                        >
                                          <div className="aspect-square overflow-hidden bg-lumio-surface">
                                            {nft.image_url && (
                                              <img
                                                src={nft.image_url}
                                                alt={nft.name || `NFT #${nft.token_id}`}
                                                className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                                              />
                                            )}
                                          </div>
                                          <div className="p-4 space-y-3">
                                            <h4 className="font-semibold truncate">{nft.name || `NFT #${nft.token_id}`}</h4>
                                            <p className="text-xs text-muted-foreground">Token ID: #{nft.token_id}</p>
                                            <Button
                                              className="w-full bg-gradient-to-r from-primary to-secondary hover:from-primary/90 hover:to-secondary/90"
                                              size="sm"
                                            >
                                              <Lock className="w-3 h-3 mr-2" />
                                              Stake NFT
                                            </Button>
                                          </div>
                                        </Card>
                                      </CarouselItem>
                                    ))}
                                  </CarouselContent>
                                  <CarouselPrevious className="absolute left-0 top-1/2 -translate-y-1/2" />
                                  <CarouselNext className="absolute right-0 top-1/2 -translate-y-1/2" />
                                </Carousel>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </Card>
                  </div>
                </div>
              </div>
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
            image: selectedNFT.image_url || "",
          }}
        />
      )}
    </>
  );
}
