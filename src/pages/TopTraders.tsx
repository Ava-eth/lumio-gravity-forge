import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Trophy, TrendingUp, Users, Coins, ShoppingCart, Gavel, Layers, ArrowUpRight, Crown, Medal, Award, User } from 'lucide-react';
import { useMarketplaceStats, useMarketplaceLeaderboard, LeaderboardMetric, LeaderboardUser } from '@/hooks/useMarketplaceAPI';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

const truncateAddress = (address: string) => `${address.slice(0, 6)}...${address.slice(-4)}`;

const formatNumber = (num: number) => new Intl.NumberFormat('en-US').format(num);

const metricConfig: Record<LeaderboardMetric, { label: string; icon: React.ReactNode; valueLabel: string }> = {
  sales: { label: 'Top Sellers', icon: <TrendingUp className="h-4 w-4" />, valueLabel: 'Sales' },
  earned: { label: 'Top Earners', icon: <Coins className="h-4 w-4" />, valueLabel: 'Earned' },
  mints: { label: 'Top Minters', icon: <Layers className="h-4 w-4" />, valueLabel: 'Mints' },
  purchases: { label: 'Top Buyers', icon: <ShoppingCart className="h-4 w-4" />, valueLabel: 'Purchases' },
  spent: { label: 'Top Spenders', icon: <Coins className="h-4 w-4" />, valueLabel: 'Spent' },
  collections: { label: 'Top Creators', icon: <Gavel className="h-4 w-4" />, valueLabel: 'Collections' },
};

function RankBadge({ rank }: { rank: number }) {
  if (rank === 1) return <Crown className="h-5 w-5 text-yellow-500" />;
  if (rank === 2) return <Medal className="h-5 w-5 text-gray-400" />;
  if (rank === 3) return <Award className="h-5 w-5 text-amber-600" />;
  return <span className="text-muted-foreground font-medium">#{rank}</span>;
}

function StatsOverview() {
  const { data: stats, isLoading } = useMarketplaceStats();

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {[...Array(4)].map((_, i) => (
          <Card key={i} className="bg-card/50 backdrop-blur border-border/50">
            <CardContent className="p-6">
              <Skeleton className="h-8 w-24 mb-2" />
              <Skeleton className="h-4 w-16" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (!stats) return null;

  const statCards = [
    { label: 'Total Volume', value: `${formatNumber(stats.total_volume)} G`, icon: <TrendingUp className="h-5 w-5" />, highlight: true },
    { label: 'Total Sales', value: formatNumber(stats.total_sales), icon: <ShoppingCart className="h-5 w-5" /> },
    { label: 'Active Users', value: formatNumber(stats.total_users), icon: <Users className="h-5 w-5" /> },
    { label: 'Collections', value: formatNumber(stats.total_collections_deployed), icon: <Layers className="h-5 w-5" /> },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
      {statCards.map((stat, i) => (
        <Card 
          key={i} 
          className={`bg-card/50 backdrop-blur border-border/50 transition-all hover:scale-105 ${
            stat.highlight ? 'bg-gradient-to-br from-primary/20 to-primary/5 border-primary/30' : ''
          }`}
        >
          <CardContent className="p-6">
            <div className="flex items-center gap-2 text-muted-foreground mb-2">
              {stat.icon}
              <span className="text-sm">{stat.label}</span>
            </div>
            <p className={`text-2xl font-bold ${stat.highlight ? 'text-primary' : 'text-foreground'}`}>
              {stat.value}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function LeaderboardTable({ metric }: { metric: LeaderboardMetric }) {
  const { data, isLoading } = useMarketplaceLeaderboard(metric, 20);
  const config = metricConfig[metric];

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[...Array(10)].map((_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    );
  }

  if (!data?.leaderboard?.length) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <Trophy className="h-12 w-12 mx-auto mb-4 opacity-50" />
        <p>No traders data available yet</p>
      </div>
    );
  }

  const formatMetricValue = (user: LeaderboardUser) => {
    if (metric === 'earned' || metric === 'spent') {
      return `${formatNumber(user.metric_value)} G`;
    }
    return formatNumber(user.metric_value);
  };

  return (
    <div className="rounded-lg border border-border/50 overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/30 hover:bg-muted/30">
            <TableHead className="w-16">Rank</TableHead>
            <TableHead>Trader</TableHead>
            <TableHead className="text-right">{config.valueLabel}</TableHead>
            <TableHead className="text-right hidden md:table-cell">Total Earned</TableHead>
            <TableHead className="text-right hidden md:table-cell">Sales</TableHead>
            <TableHead className="w-20"></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.leaderboard.map((user) => (
            <TableRow 
              key={user.rank} 
              className={`transition-colors ${
                user.rank <= 3 ? 'bg-gradient-to-r from-primary/5 to-transparent' : ''
              }`}
            >
              <TableCell>
                <div className="flex items-center justify-center w-8">
                  <RankBadge rank={user.rank} />
                </div>
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-3">
                  {/* User Avatar */}
                  {user.avatar_url ? (
                    <img 
                      src={user.avatar_url} 
                      alt={user.display_name || 'User'} 
                      className="w-8 h-8 rounded-full object-cover"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
                      <User className="w-4 h-4 text-muted-foreground" />
                    </div>
                  )}
                  <div className="flex flex-col">
                    <span className="font-medium text-foreground">
                      {user.display_name || truncateAddress(user.wallet_address)}
                    </span>
                    {user.display_name && (
                      <span className="text-xs text-muted-foreground">
                        {truncateAddress(user.wallet_address)}
                      </span>
                    )}
                  </div>
                </div>
              </TableCell>
              <TableCell className="text-right">
                <Badge variant="secondary" className="font-mono">
                  {formatMetricValue(user)}
                </Badge>
              </TableCell>
              <TableCell className="text-right hidden md:table-cell text-muted-foreground">
                {formatNumber(user.total_earned)} G
              </TableCell>
              <TableCell className="text-right hidden md:table-cell text-muted-foreground">
                {formatNumber(user.total_sales)}
              </TableCell>
              <TableCell>
                <Link to={`/profile/${user.wallet_address}`}>
                  <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                    <ArrowUpRight className="h-4 w-4" />
                  </Button>
                </Link>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export default function TopTraders() {
  const [selectedMetric, setSelectedMetric] = useState<LeaderboardMetric>('sales');

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 mb-4">
            <Trophy className="h-4 w-4 text-primary" />
            <span className="text-sm font-medium text-primary">Marketplace Leaderboard</span>
          </div>
          <h1 className="text-4xl md:text-5xl font-bold mb-4 bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
            Top Traders
          </h1>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            Discover the most active traders on Lumio Marketplace. Rankings update in real-time based on marketplace activity.
          </p>
        </div>

        {/* Stats Overview */}
        <StatsOverview />

        {/* Leaderboard Section */}
        <Card className="bg-card/50 backdrop-blur border-border/50">
          <CardHeader className="pb-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <CardTitle className="flex items-center gap-2">
                {metricConfig[selectedMetric].icon}
                {metricConfig[selectedMetric].label}
              </CardTitle>
              
              <Tabs value={selectedMetric} onValueChange={(v) => setSelectedMetric(v as LeaderboardMetric)}>
                <TabsList className="grid grid-cols-3 md:grid-cols-6 h-auto">
                  {(Object.keys(metricConfig) as LeaderboardMetric[]).map((metric) => (
                    <TabsTrigger 
                      key={metric} 
                      value={metric}
                      className="text-xs md:text-sm px-2 md:px-3 py-1.5"
                    >
                      <span className="hidden md:inline">{metricConfig[metric].label.replace('Top ', '')}</span>
                      <span className="md:hidden">{metricConfig[metric].valueLabel}</span>
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            </div>
          </CardHeader>
          <CardContent>
            <LeaderboardTable metric={selectedMetric} />
          </CardContent>
        </Card>

        {/* Footer Note */}
        <p className="text-center text-sm text-muted-foreground mt-8">
          Data refreshes automatically every 30 seconds • Rankings based on verified marketplace activity
        </p>
      </div>
    </div>
  );
}
