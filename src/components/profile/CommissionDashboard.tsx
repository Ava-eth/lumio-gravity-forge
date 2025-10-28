import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useCommissions } from '@/hooks/useCommissions';
import { Coins, TrendingUp, Heart, ShoppingBag, Loader2 } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

export function CommissionDashboard() {
  const { commissionSummary, isLoading } = useCommissions();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold mb-2">Rewards & Commissions</h2>
          <p className="text-muted-foreground">Track your earnings from staking, engagement, and sales</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      </div>
    );
  }

  const stats = [
    {
      label: 'Staking Rewards',
      value: commissionSummary.staking_rewards,
      icon: TrendingUp,
      color: 'text-blue-500',
      bgColor: 'bg-blue-500/10',
      description: '10% APY on staked NFTs',
    },
    {
      label: 'Engagement Rewards',
      value: commissionSummary.engagement_rewards,
      icon: Heart,
      color: 'text-pink-500',
      bgColor: 'bg-pink-500/10',
      description: 'From likes & views',
    },
    {
      label: 'Sales Commission',
      value: commissionSummary.sales_commission,
      icon: ShoppingBag,
      color: 'text-green-500',
      bgColor: 'bg-green-500/10',
      description: 'From NFT sales',
    },
    {
      label: 'Total Pending',
      value: commissionSummary.total_pending,
      icon: Coins,
      color: 'text-yellow-500',
      bgColor: 'bg-yellow-500/10',
      description: 'Ready to claim',
      highlight: true,
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold mb-2">Rewards & Commissions</h2>
          <p className="text-muted-foreground">Track your earnings from staking, engagement, and sales</p>
        </div>
        <Badge variant="secondary" className="bg-primary/20 text-primary">
          <Coins className="w-3 h-3 mr-1" />
          Lifetime: {commissionSummary.lifetime_total.toFixed(4)} G
        </Badge>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <Card
            key={stat.label}
            className={`transition-all duration-300 hover:shadow-lg ${
              stat.highlight ? 'border-primary ring-2 ring-primary/20' : ''
            }`}
          >
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <div className={`p-2 rounded-lg ${stat.bgColor}`}>
                  <stat.icon className={`w-5 h-5 ${stat.color}`} />
                </div>
                {stat.highlight && (
                  <Badge variant="secondary" className="text-xs">
                    Active
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">{stat.label}</p>
                <p className="text-2xl font-bold">
                  {stat.value.toFixed(4)} <span className="text-sm text-muted-foreground">G</span>
                </p>
                <p className="text-xs text-muted-foreground">{stat.description}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* APY Information Card */}
      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-background">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-primary" />
            Staking APY Information
          </CardTitle>
          <CardDescription>Earn 10% annual rewards on your staked NFTs</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Current APY</p>
              <p className="text-2xl font-bold text-primary">10%</p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Reward Calculation</p>
              <p className="text-sm">1 G base × 10% × time staked</p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Auto-Unlock Fee</p>
              <p className="text-sm">2 G (optional feature)</p>
            </div>
          </div>

          <div className="pt-4 border-t border-border">
            <h4 className="font-semibold mb-2">How Rewards Work:</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li className="flex items-start gap-2">
                <span className="text-primary mt-1">•</span>
                <span>
                  <strong>Staking Rewards:</strong> Earn 10% APY on each NFT staked. Rewards accumulate over time.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary mt-1">•</span>
                <span>
                  <strong>Engagement Rewards:</strong> 100 likes = 1 G, 100 views = 0.5 G
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary mt-1">•</span>
                <span>
                  <strong>Sales Commission:</strong> Earn from your NFT sales on the marketplace
                </span>
              </li>
            </ul>
          </div>

          {commissionSummary.total_pending > 0 && (
            <Button className="w-full" size="lg">
              <Coins className="w-4 h-4 mr-2" />
              Claim {commissionSummary.total_pending.toFixed(4)} G
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
