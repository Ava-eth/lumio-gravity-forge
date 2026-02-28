import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { TrendingUp, Users, Coins, Activity, Rocket } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLaunchpadStats } from "@/hooks/useLaunchpadProjects";
import { useGTokenPrice } from "@/hooks/useGTokenPrice";
import { UsdEquivalent } from "@/components/ui/UsdEquivalent";

interface LaunchpadStatsProps {
  className?: string;
}

const LaunchpadStats = ({ className }: LaunchpadStatsProps) => {
  const { data: stats, isLoading } = useLaunchpadStats();
  const { usdPrice: gPrice } = useGTokenPrice();

  const statItems = [
    {
      label: "Total Projects",
      value: (stats?.totalProjects || 0).toLocaleString(),
      icon: Coins,
      suffix: "",
      color: "text-blue-500",
      bgColor: "bg-blue-500/10",
    },
    {
      label: "Total Raised",
      value: (stats?.totalRaised || 0).toLocaleString(undefined, { maximumFractionDigits: 1 }),
      icon: TrendingUp,
      suffix: " G / USDT",
      color: "text-green-500",
      bgColor: "bg-green-500/10",
    },
    {
      label: "Live Presales",
      value: (stats?.liveProjects || 0).toString(),
      icon: Rocket,
      suffix: "",
      color: "text-purple-500",
      bgColor: "bg-purple-500/10",
      pulse: true,
    },
    {
      label: "Participants",
      value: (stats?.totalParticipants || 0).toLocaleString(),
      icon: Users,
      suffix: "",
      color: "text-orange-500",
      bgColor: "bg-orange-500/10",
    },
  ];

  if (isLoading) {
    return (
      <div className={cn("grid grid-cols-2 md:grid-cols-4 gap-4", className)}>
        {[1, 2, 3, 4].map((i) => (
          <Card key={i} className="overflow-hidden">
            <CardContent className="p-4">
              <Skeleton className="h-4 w-20 mb-2" />
              <Skeleton className="h-8 w-24" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className={cn("grid grid-cols-2 md:grid-cols-4 gap-4", className)}>
      {statItems.map((stat, index) => {
        const Icon = stat.icon;
        return (
          <Card 
            key={index} 
            className="bg-card/50 backdrop-blur border-border/50 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5 transition-all duration-300 group"
          >
            <CardContent className="p-4">
              <div className="flex items-center gap-2 text-muted-foreground mb-2">
                <div className={cn(
                  "h-8 w-8 rounded-lg flex items-center justify-center transition-transform duration-300 group-hover:scale-110",
                  stat.bgColor
                )}>
                  <Icon className={cn("h-4 w-4", stat.color)} />
                </div>
                <span className="text-xs font-medium">{stat.label}</span>
                {stat.pulse && (
                  <span className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                )}
              </div>
              <div className="text-2xl font-bold flex items-baseline gap-1">
                <span className="group-hover:text-primary transition-colors">{stat.value}</span>
                {stat.suffix && (
                  <span className="text-sm font-normal text-muted-foreground">
                    {stat.suffix}
                  </span>
                )}
              </div>
              {stat.label === "Total Raised" && (
                <UsdEquivalent amount={stats?.totalRaised} tokenPriceUsd={gPrice} size="xs" />
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
};

export default LaunchpadStats;
