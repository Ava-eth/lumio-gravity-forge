import { useState } from "react";
import { Lock, Trophy, Coins, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import nft1 from "@/assets/nft-1.jpg";
import nft2 from "@/assets/nft-2.jpg";
import nft3 from "@/assets/nft-3.jpg";

export function StakingSection() {
  const [showStakingPanel, setShowStakingPanel] = useState(false);

  const stats = [
    { icon: Lock, label: "Total Staked", value: "TBD", suffix: "NFTs" },
    { icon: Trophy, label: "Active Stakers", value: "TBD", suffix: "Users" },
    { icon: Coins, label: "Rewards Pool", value: "TBD", suffix: "G" },
    { icon: TrendingUp, label: "APY", value: "TBD", suffix: "%" },
  ];

  const nfts = [
    { id: 1, name: "NFT #001", image: nft1 },
    { id: 2, name: "NFT #002", image: nft2 },
    { id: 3, name: "NFT #003", image: nft3 },
  ];

  return (
    <section className="relative px-[16px] py-20">
      <div className="container mx-auto max-w-6xl">
        <div className="relative w-full min-h-[650px] perspective-1000">
          <div
            className={`absolute inset-0 transition-transform duration-700 transform-style-preserve-3d ${
              showStakingPanel ? "rotate-y-180" : ""
            }`}
          >
            {/* === FRONT SIDE === */}
            <div className="absolute inset-0 backface-hidden flex flex-col justify-center">
              <div className="text-left mb-12">
                <h2 className="text-2xl font-bold text-foreground">Stake</h2>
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
                <Button
                  onClick={() => setShowStakingPanel(true)}
                  className="bg-gradient-to-r from-lumio-primary to-lumio-secondary text-white px-8 py-6 text-lg font-semibold hover:shadow-lg hover:shadow-lumio-primary/50 transition-all duration-300"
                >
                  Stake NFT
                </Button>
              </div>
            </div>

            {/* === BACK SIDE (Staking Panel) === */}
            <div className="absolute inset-0 rotate-y-180 backface-hidden backdrop-blur-lg rounded-xl p-8 shadow-lg overflow-y-auto">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-foreground">Stake NFTs</h2>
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
                Select NFTs you wish to stake. Rewards, duration, and APY are TBD.
              </p>

              {/* NFT Grid — scrollable on mobile */}
              <div className="block lg:grid lg:grid-cols-3 gap-6 mb-8 overflow-hidden">
                <div className="flex lg:hidden overflow-x-auto space-x-4 pb-4 -mx-2 px-2 snap-x snap-mandatory">
                  {nfts.map((nft) => (
                    <Card
                      key={nft.id}
                      className="min-w-[240px] snap-center flex-shrink-0 p-4 bg-white/5 border-white/10 hover:bg-white/10 transition-all duration-300"
                    >
                      <img src={nft.image} alt={nft.name} className="w-full h-40 object-cover rounded-lg mb-3" />
                      <h3 className="text-foreground font-semibold mb-2">{nft.name}</h3>
                      <Button className="w-full bg-gradient-to-r from-lumio-primary to-lumio-secondary text-white text-sm">
                        Stake This NFT
                      </Button>
                    </Card>
                  ))}
                </div>

                {/* Desktop grid */}
                <div className="hidden lg:grid lg:grid-cols-3 gap-6">
                  {nfts.map((nft) => (
                    <Card
                      key={nft.id}
                      className="p-4 bg-white/5 border-white/10 hover:bg-white/10 transition-all duration-300"
                    >
                      <img src={nft.image} alt={nft.name} className="w-full h-40 object-cover rounded-lg mb-3" />
                      <h3 className="text-foreground font-semibold mb-2">{nft.name}</h3>
                      <Button className="w-full bg-gradient-to-r from-lumio-primary to-lumio-secondary text-white text-sm">
                        Stake This NFT
                      </Button>
                    </Card>
                  ))}
                </div>
              </div>

              <div className="text-center">
                <Button variant="secondary" className="bg-white/20 hover:bg-white/30 text-white text-sm px-8 py-3">
                  Confirm Staking
                </Button>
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
  );
}
