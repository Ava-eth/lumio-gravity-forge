import { Lock, Trophy, Coins, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useNavigate } from "react-router-dom";

export function StakingSection() {
  const navigate = useNavigate();

  const stats = [
    { icon: Lock, label: "Total Staked", value: "1,234", suffix: "NFTs" },
    { icon: Trophy, label: "Active Stakers", value: "567", suffix: "Users" },
    { icon: Coins, label: "Rewards Pool", value: "10,000", suffix: "G" },
    { icon: TrendingUp, label: "APY", value: "45", suffix: "%" },
  ];

  return (
    <section className="relative py-[20px] pb-30 px-[16px]">
      <div className="text-Left mb-12">
        <h2 className="text-2xl font-bold text-foreground">Stake</h2>
      </div>
      <div className="container mx-auto max-w-6xl">
        {/* Header */}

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
        <div className="text-center">
          <Button
            onClick={() => navigate("/staking")}
            className="bg-gradient-to-r from-lumio-primary to-lumio-secondary text-white px-8 py-6 text-lg font-semibold hover:shadow-lg hover:shadow-lumio-primary/50 transition-all duration-300"
          >
            Start Staking Now
          </Button>
        </div>
      </div>
    </section>
  );
}
