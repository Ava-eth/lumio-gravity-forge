import { useState, useEffect, useRef, useMemo } from "react";
import { Lock, Trophy, Coins, TrendingUp, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import nft1 from "@/assets/nft-1.jpg";
import nft2 from "@/assets/nft-2.jpg";
import nft3 from "@/assets/nft-3.jpg";

export function StakingSection() {
  const [showStakingPanel, setShowStakingPanel] = useState(false);
  // State to hold the dynamic height of the active panel
  const [panelHeight, setPanelHeight] = useState(0);

  // Refs for measuring the height of the front and back panels
  const frontRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLDivElement>(null);

  const stats = [
    { icon: Lock, label: "Total Staked", value: "TBD", suffix: "NFTs" },
    { icon: Trophy, label: "Active Stakers", value: "TBD", suffix: "Users" },
    { icon: Coins, label: "Rewards Pool", value: "TBD", suffix: "G" },
    { icon: TrendingUp, label: "APY", value: "TBD", suffix: "%" },
  ];

  const nfts = useMemo(
    () => [
      { id: 1, name: "NFT #001", image: nft1 },
      { id: 2, name: "NFT #002", image: nft2 },
      { id: 3, name: "NFT #003", image: nft3 },
    ],
    [],
  );

  // Effect to measure and set the container height
  useEffect(() => {
    // We need to run this *after* the flip state changes (and the DOM updates)
    const updateHeight = () => {
      let height = 0;
      if (showStakingPanel && backRef.current) {
        // Measure back panel if visible
        height = backRef.current.offsetHeight;
      } else if (!showStakingPanel && frontRef.current) {
        // Measure front panel if visible
        height = frontRef.current.offsetHeight;
      }

      // Add padding/margin space to ensure flip doesn't clip
      setPanelHeight(height > 0 ? height + 10 : 0);
    };

    // Use a small delay to ensure rendering is complete before measuring
    const timeout = setTimeout(updateHeight, 50);

    // Also run on window resize
    window.addEventListener("resize", updateHeight);

    // Initial measurement
    updateHeight();

    return () => {
      clearTimeout(timeout);
      window.removeEventListener("resize", updateHeight);
    };
  }, [showStakingPanel, nfts.length]); // Dependency on flip state and content length

  return (
    <section className="relative px-[16px] py-20">
      <div className="container mx-auto max-w-6xl perspective-1000">
        <div
          // Apply dynamic height to the flipper container
          style={{ height: panelHeight > 0 ? `${panelHeight}px` : "auto" }}
          className={`
            relative transition-transform duration-700 transform-style-preserve-3d
            ${showStakingPanel ? "rotate-y-180" : ""}
          `}
        >
          {/* Front Side - Stats View */}
          <div
            ref={frontRef} // Attach ref for height measurement
            className={`backface-hidden ${showStakingPanel ? "absolute w-full invisible" : "relative"}`}
          >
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

            {/* CTA */}
            <div className="text-center mt-12">
              <Button
                onClick={() => setShowStakingPanel(true)}
                className="bg-gradient-to-r from-lumio-primary to-lumio-secondary text-white px-8 py-6 text-lg font-semibold hover:shadow-lg hover:shadow-lumio-primary/50 transition-all duration-300"
              >
                Stake NFT
              </Button>
            </div>
          </div>

          {/* Back Side - Staking Panel */}
          <div
            ref={backRef} // Attach ref for height measurement
            // Use absolute inset-0 to position over the front side.
            className={`absolute inset-0 rotate-y-180 backface-hidden rounded-xl p-8 shadow-lg border border-white/10`}
            // We use 'opacity-0 pointer-events-none' when it's hidden to ensure it doesn't affect layout
            style={{
              opacity: showStakingPanel ? 1 : 0,
              pointerEvents: showStakingPanel ? "auto" : "none",
              transform: showStakingPanel ? "rotateY(180deg)" : "rotateY(180deg)",
            }}
          >
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-foreground">Stake NFTs</h2>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowStakingPanel(false)}
                className="text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back
              </Button>
            </div>

            <p className="text-muted-foreground mb-6">
              Select NFTs you wish to stake. Rewards, duration, and APY are TBD.
            </p>

            {/* NFT Selection Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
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

            <div className="text-center">
              <Button variant="secondary" className="bg-white/20 hover:bg-white/30 text-white text-sm px-8 py-3">
                Confirm Staking
              </Button>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        /* Essential 3D styles */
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
